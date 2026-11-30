import { useState, useEffect, useCallback } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type {
  ArticleSummary,
  CuratedHomepageSectionKey,
  EditionPreference,
  PublicationLink,
  PublicHomepagePresentation
} from "../../src/domain/models";
import { AdSlot, HeroStory, LiveRail, StoryGrid, StoryList, TopStoriesList, VideoCard } from "../../src/ui/Cards";
import { EmptyState, HomeSkeleton, LoadingBlock, Page, Section, SectionHeader } from "../../src/ui/Layout";
import { services, serviceMode } from "../../src/services";
import { sourceParityPublicManifestState } from "../../src/services/source-parity";
import { useAsync } from "../../src/hooks/useAsync";
import { radius, spacing } from "../../src/theme/tokens";
import { useAppearance } from "../../src/theme/AppearanceProvider";
import { sortByPublicationDesc } from "../../src/reader/feed-order";

type HomeFilter="for-you"|"latest"|"zimbabwe"|"world"|"premium";

function normalized(value:string){
  return value.trim().toLowerCase();
}

function storyIdentity(story: ArticleSummary): string {
  return story.canonicalStoryId || story.slug || story.id;
}

function sourceTerms(story:ArticleSummary){
  return new Set((story.legacyTaxonomy ?? story.topics).map((term)=>normalized(term.name)));
}

function hasSourceTerm(story:ArticleSummary,...names:string[]){
  const terms=sourceTerms(story);
  return names.some((name)=>terms.has(normalized(name)));
}

function matchesPreferences(story:ArticleSummary,preferences:EditionPreference){
  const countries=new Set(preferences.followedCountries.map((item)=>item.toLowerCase()));
  const topics=new Set(preferences.followedTopics.map((item)=>item.toLowerCase()));
  if(preferences.primaryEdition && preferences.primaryEdition.toLowerCase()!=="global"){
    countries.add(preferences.primaryEdition.toLowerCase());
  }
  return (
    story.geography.some((zone)=>countries.has(zone.name.toLowerCase())) ||
    story.topics.some((topic)=>topics.has(topic.name.toLowerCase()))
  );
}

function isZimbabweStory(story:ArticleSummary){
  return story.geography.some((zone)=>
    normalized(zone.name)==="zimbabwe" || normalized(zone.slug)==="zimbabwe"
  );
}

function isWorldStory(story:ArticleSummary){
  return story.geography.some((zone)=>
    normalized(zone.name)==="global" || normalized(zone.slug)==="global"
  );
}

function uniqueStories(stories:ArticleSummary[]){
  const seen=new Set<string>();
  return stories.filter((story)=>{
    const identity=storyIdentity(story);
    if(seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

function overlayCuratedSection(
  sectionKey: CuratedHomepageSectionKey,
  naturalList: ArticleSummary[],
  presentations: PublicHomepagePresentation[],
  excludedIdentities: Set<string>
): ArticleSummary[] {
  if (!presentations.length) return naturalList;

  const curatedByRank = new Map<number, ArticleSummary>();
  for (let rank = 1; rank <= 6; rank++) {
    const editionItem = presentations.find(
      (p) => p.editionPlacement?.section === sectionKey && p.editionPlacement.rank === rank && p.editionPlacement.active
    );
    if (editionItem) {
      curatedByRank.set(rank, editionItem.article);
    } else {
      const globalItem = presentations.find(
        (p) => p.globalPlacement?.section === sectionKey && p.globalPlacement.rank === rank && p.globalPlacement.active
      );
      if (globalItem) {
        curatedByRank.set(rank, globalItem.article);
      }
    }
  }

  if (curatedByRank.size === 0) return naturalList;

  const result: ArticleSummary[] = [];
  const localSeen = new Set<string>();

  const sortedRanks = Array.from(curatedByRank.keys()).sort((a, b) => a - b);
  for (const rank of sortedRanks) {
    const item = curatedByRank.get(rank)!;
    const id = storyIdentity(item);
    if (!excludedIdentities.has(id) && !localSeen.has(id)) {
      result.push(item);
      localSeen.add(id);
    }
  }

  for (const item of naturalList) {
    const id = storyIdentity(item);
    if (!excludedIdentities.has(id) && !localSeen.has(id)) {
      result.push(item);
      localSeen.add(id);
    }
  }

  return result;
}

function EditorialSection({
  title,
  eyebrow,
  stories,
  onExplore,
  presentation="grid"
}:{
  title:string;
  eyebrow?:string;
  stories:ArticleSummary[];
  onExplore?:()=>void;
  presentation?:"grid"|"list";
}){
  if(!stories.length) return null;
  const visible=stories.slice(0,presentation==="list"?4:3);
  return (
    <Section>
      <SectionHeader title={title} eyebrow={eyebrow} action={onExplore?"Explore":undefined} onAction={onExplore} />
      {presentation==="list" ? <StoryList stories={visible} /> : <StoryGrid stories={visible} />}
    </Section>
  );
}

function OpportunityLinks({links}:{links:PublicationLink[]}){
  const { palette }=useAppearance();
  if(!links.length) return null;
  return (
    <View style={styles.opportunityGrid}>
      {links.map((link)=>(
        <Pressable
          key={link.key}
          accessibilityRole="link"
          accessibilityLabel={link.label}
          style={[styles.opportunityCard,{borderColor:palette.border,backgroundColor:palette.paper}]}
          onPress={()=>void Linking.openURL(link.url)}
        >
          <Text style={[styles.opportunityEyebrow,{color:palette.blue}]}>HEALTHTIMES</Text>
          <Text style={[styles.opportunityTitle,{color:palette.ink}]}>{link.label}</Text>
          <Text style={[styles.opportunityAction,{color:palette.inkMuted}]}>Explore opportunity →</Text>
        </Pressable>
      ))}
    </View>
  );
}

function parseFilter(val?: string | string[] | null): HomeFilter | null {
  if (!val) return null;
  const s = Array.isArray(val) ? val[0] : val;
  if (!s || typeof s !== "string") return null;
  const lower = s.toLowerCase().trim();
  if (lower === "for-you" || lower === "foryou") return "for-you";
  if (lower === "latest") return "latest";
  if (lower === "zimbabwe") return "zimbabwe";
  if (lower === "world") return "world";
  if (lower === "premium") return "premium";
  return null;
}

export default function HomeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string; filter?: string }>();
  const { palette } = useAppearance();

  const getInitialFilter = (): HomeFilter => {
    if (Platform.OS === "web" && typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        const cat = url.searchParams.get("category") || url.searchParams.get("filter");
        const parsed = parseFilter(cat);
        if (parsed) return parsed;
      } catch {
        // window url parse fallback
      }
    }
    return parseFilter(params.category || params.filter) ?? "for-you";
  };

  const [activeFilter, setActiveFilter] = useState<HomeFilter>(getInitialFilter);

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const onPopState = () => {
      try {
        const url = new URL(window.location.href);
        const cat = url.searchParams.get("category") || url.searchParams.get("filter");
        const parsed = parseFilter(cat);
        setActiveFilter(parsed ?? "for-you");
      } catch {
        // popstate fallback
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  useEffect(() => {
    const fromParams = parseFilter(params.category || params.filter);
    if (fromParams && fromParams !== activeFilter) {
      setActiveFilter(fromParams);
    } else if (!fromParams && !params.category && !params.filter && activeFilter !== "for-you") {
      setActiveFilter("for-you");
    }
  }, [params.category, params.filter]);

  const handleFilterChange = useCallback((newFilter: HomeFilter) => {
    if (newFilter === activeFilter) return;
    setActiveFilter(newFilter);
    if (Platform.OS === "web" && typeof window !== "undefined" && window.history) {
      try {
        const url = new URL(window.location.href);
        if (newFilter === "for-you") {
          url.searchParams.delete("category");
          url.searchParams.delete("filter");
        } else {
          url.searchParams.set("category", newFilter);
        }
        window.history.pushState({ category: newFilter }, "", url.toString());
      } catch {
        // pushState fallback
      }
    } else {
      try {
        router.setParams({ category: newFilter === "for-you" ? "" : newFilter });
      } catch {
        // router setParams fallback
      }
    }
  }, [activeFilter, router]);
  const home=useAsync(() => services.articles.getHome(), []);
  const live=useAsync(() => services.live.list(), []);
  const video=useAsync(() => services.video.list(), []);
  const publication=useAsync(()=>services.publication.getProfile(),[]);
  const preferences=useAsync(() => services.reader.getPreferences(), []);
  const taxonomy=useAsync(() => services.taxonomy.getSnapshot(), []);

  const preferenceState=preferences.data ?? {primaryEdition:"Global",followedCountries:[],followedTopics:[]};
  const edition=preferenceState.primaryEdition?.trim() || "Global";

  const resolvedEditionSlug = (() => {
    if (!edition || edition.toLowerCase() === "global") return null;
    const zones = taxonomy.data?.geographicZones ?? [];
    const match = zones.find(
      (z) => z.name.toLowerCase() === edition.toLowerCase() || z.slug.toLowerCase() === edition.toLowerCase()
    );
    return match?.slug ?? null;
  })();

  const presentationState = useAsync(async () => {
    try {
      return await services.presentation.getPublicHomepagePresentations(resolvedEditionSlug);
    } catch {
      return [];
    }
  }, [resolvedEditionSlug]);
  const presentations = presentationState.data ?? [];

  const initialHeroMediaUrl = home.data?.[0]?.heroMedia?.publicUrl;
  useEffect(() => {
    if (Platform.OS === "web" && typeof window !== "undefined" && typeof window.Image === "function" && initialHeroMediaUrl) {
      const img = new window.Image();
      img.src = initialHeroMediaUrl;
    }
  }, [initialHeroMediaUrl]);

  if (home.loading) return <Page><HomeSkeleton /></Page>;
  if (home.error) return <Page><Text style={{color:palette.inkMuted}}>{home.error.message}</Text></Page>;
  if (!home.data) return <Page><HomeSkeleton /></Page>;

  const source=sortByPublicationDesc(home.data);
  const generalStories=source.filter((story)=>story.accessPolicy!=="premium");
  const newestPublicTime=generalStories[0]?.publishedAt ? Date.parse(generalStories[0].publishedAt!) : NaN;
  const manifestState=sourceParityPublicManifestState();
  const feedStale=!home.loading && serviceMode!=="fixture" &&
    ((serviceMode==="source-parity" && !manifestState.verifiedWithin15Minutes) ||
      !Number.isFinite(newestPublicTime) || Date.now()-newestPublicTime>7*24*60*60*1000);
  const newestPublicDate=Number.isFinite(newestPublicTime)
    ? new Date(newestPublicTime).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})
    : "unknown";
  const editionStories=edition.toLowerCase()==="global"
    ? generalStories.filter(isWorldStory)
    : generalStories.filter((item)=>item.geography.some((zone)=>zone.name.toLowerCase()===edition.toLowerCase()));
  const zimbabweStories=generalStories.filter(isZimbabweStory);
  const worldStories=generalStories.filter(isWorldStory);
  const premiumStories=source.filter((story)=>story.accessPolicy==="premium");
  const generalPresentations=presentations.filter((item)=>item.article.accessPolicy!=="premium");

  const filteredStories=(()=>{
    if(activeFilter==="latest") return generalStories;
    if(activeFilter==="zimbabwe") return zimbabweStories;
    if(activeFilter==="world") return worldStories;
    if(activeFilter==="premium") return premiumStories;
    const matches=generalStories.filter((item)=>matchesPreferences(item,preferenceState));
    return matches.length ? matches : generalStories;
  })();

  const [naturalHero, ...filteredRemainder] = filteredStories;
  let hero = naturalHero;
  let topStories = filteredRemainder.slice(0, 6);

  if (activeFilter === "for-you") {
    const editionHero = generalPresentations.find(
      (p) => p.editionPlacement?.section === "hero" && p.editionPlacement.active
    );
    const globalHero = generalPresentations.find(
      (p) => p.globalPlacement?.section === "hero" && p.globalPlacement.active
    );
    const curatedHero = editionHero?.article ?? globalHero?.article ?? null;

    if (curatedHero) {
      hero = curatedHero;
    }

    const curatedTopByRank = new Map<number, ArticleSummary>();
    for (let rank = 1; rank <= 6; rank++) {
      const editionItem = generalPresentations.find(
        (p) => p.editionPlacement?.section === "top-stories" && p.editionPlacement.rank === rank && p.editionPlacement.active
      );
      if (editionItem) {
        curatedTopByRank.set(rank, editionItem.article);
      } else {
        const globalItem = generalPresentations.find(
          (p) => p.globalPlacement?.section === "top-stories" && p.globalPlacement.rank === rank && p.globalPlacement.active
        );
        if (globalItem) {
          curatedTopByRank.set(rank, globalItem.article);
        }
      }
    }

    if (curatedHero || curatedTopByRank.size > 0) {
      const placedIds = new Set<string>();
      if (hero) placedIds.add(storyIdentity(hero));

      const effectiveTop: ArticleSummary[] = [];
      let remIdx = 0;
      for (let rank = 1; rank <= 6; rank++) {
        if (curatedTopByRank.has(rank)) {
          const curated = curatedTopByRank.get(rank)!;
          const cid = storyIdentity(curated);
          if (!placedIds.has(cid)) {
            effectiveTop.push(curated);
            placedIds.add(cid);
            continue;
          }
        }
        while (remIdx < filteredStories.length) {
          const candidate = filteredStories[remIdx++];
          if (!candidate) continue;
          const candidateId = storyIdentity(candidate);
          if (!placedIds.has(candidateId)) {
            effectiveTop.push(candidate);
            placedIds.add(candidateId);
            break;
          }
        }
      }
      topStories = effectiveTop;
    }
  }

  const excludedFromSections = new Set<string>();
  if (hero) excludedFromSections.add(storyIdentity(hero));
  for (const s of topStories) excludedFromSections.add(storyIdentity(s));

  // Latest is strictly chronological, even when a new story is also the hero or a Top Story.
  const latest=generalStories.slice(0,6);
  const features=overlayCuratedSection("features",generalStories.filter((story)=>hasSourceTerm(story,"Features")),generalPresentations,excludedFromSections);
  const research=overlayCuratedSection("research",generalStories.filter((story)=>
    story.primarySection?.slug==="research" ||
    hasSourceTerm(story,"Research & Findings","Reseach Findings","Academic & Research")
  ),generalPresentations,excludedFromSections);
  const financing=overlayCuratedSection("health-business",source.filter((story)=>
    story.primarySection?.slug==="health-business" ||
    hasSourceTerm(story,"Health Financing")
  ),generalPresentations,excludedFromSections);
  const hiv=overlayCuratedSection("hiv-aids",source.filter((story)=>hasSourceTerm(story,"HIV/AIDS")),generalPresentations,excludedFromSections);
  const globalHealth=overlayCuratedSection("global-health",source.filter((story)=>
    story.primarySection?.slug==="global-health" ||
    story.geography.some((zone)=>zone.slug==="global")
  ),generalPresentations,excludedFromSections);
  const publicHealth=overlayCuratedSection("public-health",source.filter((story)=>
    story.primarySection?.slug==="public-health" &&
    !hasSourceTerm(story,"Features","Health Financing","HIV/AIDS")
  ),generalPresentations,excludedFromSections);
  const premium=premiumStories;
  const featuredVideos=video.data?.slice(0,4) ?? [];
  const liveItems=live.data?.length ? live.data.filter((item)=>item.status==="live") : [];
  const opportunityLinks=(publication.data?.sourceLinks ?? []).filter((link)=>
    ["jobs","fellowships-grants","training-courses","academic-research","baraza-e-paper"].includes(link.key)
  );
  const usedIds=new Set(uniqueStories([
    ...(hero?[hero]:[]),
    ...topStories,
    ...latest.slice(0,3),
    ...features.slice(0,3),
    ...publicHealth.slice(0,3),
    ...research.slice(0,3),
    ...financing.slice(0,3),
    ...hiv.slice(0,3),
    ...globalHealth.slice(0,3),
    ...premium.slice(0,3)
  ]).map((story)=>story.id));
  const furtherCoverage=generalStories.filter((story)=>!usedIds.has(story.id)).slice(0,6);

  const filters:{key:HomeFilter;label:string}[]=[
    {key:"for-you",label:"For You"},
    {key:"latest",label:"Latest"},
    {key:"zimbabwe",label:"Zimbabwe"},
    {key:"world",label:"World"},
    {key:"premium",label:"Premium"}
  ];

  return (
    <Page>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.editorialFilterRail}
        contentContainerStyle={styles.editorialFilters}
        accessibilityRole="tablist"
        accessibilityLabel="Editorial filters"
      >
        {filters.map((item) => {
          const active = activeFilter === item.key;
          const displayLabel = feedStale && item.key==="latest" ? "Archive" : item.label;
          return (
            <Pressable
              key={item.key}
              accessibilityRole="tab"
              accessibilityLabel={displayLabel + " Home filter"}
              accessibilityState={{ selected: active }}
              aria-selected={active}
              aria-current={active ? "page" : undefined}
              onPress={() => {
                setActiveFilter(item.key);
                handleFilterChange(item.key);
              }}
              style={[
                styles.editorialFilter,
                { borderBottomColor: active ? palette.blue : "transparent" }
              ]}
            >
              <Text style={[styles.editorialFilterText, { color: active ? palette.ink : palette.inkMuted }]}>
                {displayLabel}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {feedStale && (
        <View style={[styles.previewNotice,{borderColor:palette.border,backgroundColor:palette.paperMuted}]} accessibilityRole="alert">
          <Text style={[styles.previewLabel,{color:palette.ink}]}>ARCHIVED REPORTING</Text>
          <Text style={[styles.previewText,{color:palette.inkMuted}]}>
            The current published feed is not verified. The newest available public article is dated {newestPublicDate}. This is archival reporting, not today's latest news.
          </Text>
        </View>
      )}

      {hero ? <HeroStory story={hero} /> : (
        <EmptyState
          headingLevel={1}
          title={activeFilter==="premium" ? "HealthTimes Premium" : "No stories in this Home view"}
          message={
            activeFilter==="premium"
              ? "Source-backed Premium journalism will appear here when member stories are available."
              : activeFilter==="zimbabwe"
                ? "No source-backed Zimbabwe stories are available in this Home feed right now."
                : activeFilter==="world"
                  ? "No source-backed World stories are available in this Home feed right now."
                  : "No source-backed stories are available for this Home view right now."
          }
          action={activeFilter==="premium" ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Explore HealthTimes Premium" onPress={() => router.push("/premium" as never)}>
              <Text style={[styles.premiumLink,{color:palette.blue}]}>Explore Premium →</Text>
            </Pressable>
          ) : undefined}
        />
      )}

      <AdSlot placement="hospaz-header-direct" sensitiveHealthContext />

      {!!liveItems.length && (
        <View style={styles.prioritySection}>
          <SectionHeader title="Live Now" eyebrow="LIVE" action="Open Live" onAction={() => router.push("/live" as never)} />
          <LiveRail items={liveItems} />
        </View>
      )}

      <View style={styles.prioritySection}>
        <SectionHeader title="Top Stories" action="Explore" onAction={() => router.push("/explore" as never)} />
        {topStories.length
          ? <TopStoriesList stories={topStories} />
          : <EmptyState title="More reporting is on the way" message="Choose another front-page filter or explore more HealthTimes coverage." />}
      </View>

      <AdSlot placement="home_after_live" />

      <EditorialSection title={feedStale?"Recent Archive":"Latest"} eyebrow={feedStale?"HISTORICAL COVERAGE":"JUST PUBLISHED"} stories={latest} presentation="list" onExplore={()=>setActiveFilter("latest")} />
      <EditorialSection title="Features" eyebrow="LONGFORM & PEOPLE" stories={features} onExplore={()=>router.push("/explore" as never)} />
      <EditorialSection title="Public Health" stories={publicHealth} presentation="list" onExplore={()=>router.push("/explore" as never)} />
      <EditorialSection title="Research & Findings" stories={research} onExplore={()=>router.push("/explore" as never)} />
      <EditorialSection title="Health Financing & Health Business" stories={financing} presentation="list" onExplore={()=>router.push("/explore" as never)} />
      <EditorialSection title="HIV/AIDS" stories={hiv} onExplore={()=>router.push("/explore" as never)} />
      <EditorialSection title="Global Health" stories={globalHealth} presentation="list" onExplore={()=>router.push("/explore" as never)} />

      <Section>
        <SectionHeader title="Watch" eyebrow="HEALTHTIMES VIDEO" action="Open Watch" onAction={() => router.push("/watch" as never)} />
        {featuredVideos.length ? (
          <View style={styles.watchGrid}>
            {featuredVideos.map((item) => <View key={item.id} style={styles.watchItem}><VideoCard item={item} /></View>)}
          </View>
        ) : (
          <EmptyState title="No videos available" message="New HealthTimes videos will appear here when published." />
        )}
      </Section>

      <Section>
        <SectionHeader title="Premium Intelligence" eyebrow="MEMBER REPORTING" action="View Premium" onAction={() => router.push("/premium" as never)} />
        {premium.length
          ? <StoryGrid stories={premium.slice(0,3)} />
          : (
            <EmptyState
              title="Discover HealthTimes Premium"
              message="Member reporting and analysis will appear here as it becomes available."
              action={
                <Pressable accessibilityRole="button" accessibilityLabel="Explore HealthTimes Premium" onPress={() => router.push("/premium" as never)}>
                  <Text style={[styles.premiumLink,{color:palette.blue}]}>Explore Premium →</Text>
                </Pressable>
              }
            />
          )}
      </Section>

      <AdSlot placement="home_watch" />

      {!!opportunityLinks.length && (
        <Section>
          <SectionHeader title="Opportunities" eyebrow="CAREERS, LEARNING & RESEARCH" action="Explore" onAction={() => router.push("/explore" as never)} />
          <OpportunityLinks links={opportunityLinks} />
        </Section>
      )}

      <Section>
        <SectionHeader title={edition + " Edition"} eyebrow="Primary Edition" action="Change edition" onAction={() => router.push("/edition" as never)} />
        {editionStories.length ? (
          <StoryGrid stories={editionStories.slice(0,3)} />
        ) : (
          <EmptyState title={"More "+edition+" coverage is coming"} message="Explore the latest HealthTimes reporting while this edition grows." />
        )}
      </Section>

      {!!furtherCoverage.length && (
        <Section>
          <SectionHeader title="Further Coverage" eyebrow="MORE FROM HEALTHTIMES" action="Explore all" onAction={() => router.push("/explore" as never)} />
          <StoryGrid stories={furtherCoverage} />
        </Section>
      )}

      <AdSlot placement="home_deep_feed" />
    </Page>
  );
}

const styles=StyleSheet.create({
  editorialFilterRail:{marginHorizontal:-spacing.sm},
  editorialFilters:{paddingVertical:spacing.sm,paddingHorizontal:spacing.sm,flexDirection:"row",gap:spacing.lg,alignItems:"center"},
  editorialFilter:{minHeight:44,justifyContent:"center",paddingHorizontal:2,borderBottomWidth:2},
  editorialFilterText:{fontSize:12,fontWeight:"900",letterSpacing:.15},
  prioritySection:{marginTop:spacing.lg},
  premiumLink:{minHeight:44,textAlignVertical:"center",fontSize:13,fontWeight:"900",paddingVertical:12},
  previewNotice:{borderTopWidth:1,borderBottomWidth:1,paddingVertical:spacing.md,paddingHorizontal:spacing.lg,marginBottom:spacing.xl,flexDirection:"row",flexWrap:"wrap",gap:spacing.sm,alignItems:"center"},
  previewLabel:{fontSize:10,fontWeight:"900",letterSpacing:1.2},
  previewText:{fontSize:12,lineHeight:18,flex:1,minWidth:220},
  watchGrid:{flexDirection:"row",flexWrap:"wrap",gap:spacing.xl},
  watchItem:{minWidth:260,flex:1},
  opportunityGrid:{flexDirection:"row",flexWrap:"wrap",gap:spacing.md},
  opportunityCard:{minWidth:200,flexGrow:1,flexBasis:220,borderWidth:1,borderRadius:radius.sm,padding:spacing.md,gap:spacing.xs},
  opportunityEyebrow:{fontSize:9,fontWeight:"900",letterSpacing:1},
  opportunityTitle:{fontSize:14,lineHeight:19,fontWeight:"800"},
  opportunityAction:{fontSize:11,fontWeight:"800",marginTop:2}
});
