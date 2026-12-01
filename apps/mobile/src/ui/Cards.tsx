import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useRouter } from "expo-router";
import type { AdPlacementKey, ArticleSummary, AudioItem, LiveItem, VideoItem } from "../domain/models";
import { breakpoints, colors, radius, spacing, type } from "../theme/tokens";
import { useAppearance } from "../theme/AppearanceProvider";
import { services } from "../services";
import { useAsync } from "../hooks/useAsync";
import { event } from "../growth/events";
import { resolveAdCreativeFrame } from "../growth/ad-layout";
import { headingProps, type SemanticHeadingLevel } from "./a11y";

function formatDate(value: string | null) {
  if (!value) return "";
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function useHydratedCardDimensions() {
  const { width,height }=useWindowDimensions();
  const windowWidth = width || (Platform.OS === "web" && typeof window !== "undefined" ? window.innerWidth : 1200) || 1200;
  const windowHeight = height || (Platform.OS === "web" && typeof window !== "undefined" ? window.innerHeight : 800) || 800;
  return { width: windowWidth, height: windowHeight };
}

function useHydratedCardWidth() {
  return useHydratedCardDimensions().width;
}

export function HeroStory({
  story,
  headingLevel = 1
}: {
  story: ArticleSummary;
  headingLevel?: SemanticHeadingLevel;
}) {
  const router=useRouter();
  const { palette }=useAppearance();
  const { width,height }=useHydratedCardDimensions();
  const phone=width < breakpoints.tablet;
  const tablet=width >= breakpoints.tablet && width < breakpoints.desktop;
  const desktop=width >= breakpoints.desktop;
  const shortTabletLandscape=
    width >= breakpoints.tablet &&
    width <= 1200 &&
    height > 0 &&
    width > height &&
    height <= 820;
  const mediaUrl=story.heroMedia?.publicUrl?.trim() || null;
  const [mediaState,setMediaState]=useState<"loading"|"ready"|"failed">(mediaUrl ? "loading" : "failed");
  useEffect(()=>{ setMediaState(mediaUrl ? "loading" : "failed"); },[mediaUrl]);
  const hasMedia=Boolean(mediaUrl) && mediaState!=="failed";
  const imageHeadline=phone && hasMedia;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={story.title}
      accessibilityHint="Opens the full HealthTimes article"
      {...({ href: `/article/${story.id}` } as any)}
      style={[
        styles.hero,
        {borderBottomColor:palette.border},
        imageHeadline && styles.heroPhoneMedia,
        hasMedia && tablet && styles.heroTablet,
        hasMedia && desktop && styles.heroDesktop,
        !hasMedia && desktop && styles.heroTextOnlyDesktop,
        hasMedia && shortTabletLandscape && styles.heroShortTabletLandscape
      ]}
      onPress={(e: any) => {
        if (e && typeof e.preventDefault === "function") e.preventDefault();
        router.push(("/article/" + story.id) as never);
      }}
    >
      {mediaUrl && mediaState!=="failed" ? (
        <Image
          testID={mediaState==="ready" ? "home-hero-media" : undefined}
          source={{ uri: mediaUrl }}
          resizeMode="cover"
          onLoad={()=>setMediaState("ready")}
          onError={()=>setMediaState("failed")}
          accessible={mediaState==="ready"}
          {...({ fetchPriority: "high", loading: "eager" } as any)}
          style={[
            styles.heroImage,
            {backgroundColor:palette.paperMuted},
            phone && styles.heroImagePhone,
            tablet && styles.heroImageTablet,
            desktop && styles.heroImageDesktop,
            shortTabletLandscape && styles.heroImageShortTabletLandscape
          ]}
          accessibilityLabel={mediaState==="ready" ? (story.heroMedia?.altText ?? story.title) : undefined}
        />
      ) : null}
      <View style={[
        styles.heroBody,
        imageHeadline && styles.heroBodyOverlay,
        hasMedia && tablet && styles.heroBodyTablet,
        hasMedia && desktop && styles.heroBodyDesktop,
        hasMedia && shortTabletLandscape && styles.heroBodyShortTabletLandscape
      ]}>
        <View style={styles.metaRow}>
          <Text style={[styles.kicker,{color:imageHeadline?"#D9F5F3":palette.blue}]}>{story.primarySection?.name ?? "HealthTimes"}</Text>
          {story.accessPolicy === "premium" && <PremiumBadge />}
        </View>
        <Text
          {...headingProps(headingLevel)}
          numberOfLines={imageHeadline ? 4 : undefined}
          style={[
            styles.heroTitle,
            {color:imageHeadline?"#FFFFFF":palette.ink},
            imageHeadline && styles.heroTitleOverlay,
            hasMedia && tablet && styles.heroTitleTablet,
            hasMedia && desktop && styles.heroTitleDesktop,
            hasMedia && shortTabletLandscape && styles.heroTitleShortTabletLandscape
          ]}
        >
          {story.title}
        </Text>
        {!imageHeadline && !!story.standfirst && (
          <Text style={[
            styles.standfirst,
            {color:palette.inkMuted},
            hasMedia && shortTabletLandscape && styles.standfirstShortTabletLandscape
          ]}>
            {story.standfirst}
          </Text>
        )}
        <Text style={[styles.meta,{color:imageHeadline?"#E7EDF3":palette.inkMuted}]}>
          {story.author?.displayName ?? "HealthTimes"} · {formatDate(story.publishedAt)}
        </Text>
      </View>
    </Pressable>
  );
}

export function StoryCard({ story, compact = false }: { story: ArticleSummary; compact?: boolean }) {
  const router=useRouter();
  const { palette }=useAppearance();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={story.title}
      accessibilityHint="Opens the full HealthTimes article"
      {...({ href: `/article/${story.id}` } as any)}
      style={[styles.storyCard,{borderBottomColor:palette.border}, compact && styles.storyCompact]}
      onPress={(e: any) => {
        if (e && typeof e.preventDefault === "function") e.preventDefault();
        router.push(("/article/" + story.id) as never);
      }}
    >
      {story.heroMedia?.publicUrl ? (
        <Image
          source={{ uri: story.heroMedia.publicUrl }}
          style={[styles.storyImage,{backgroundColor:palette.paperMuted}, compact && styles.storyImageCompact]}
          accessibilityLabel={story.heroMedia.altText ?? story.title}
        />
      ) : null}
      <View style={styles.storyBody}>
        <View style={styles.metaRow}>
          <Text style={[styles.kicker,{color:palette.blue}]}>{story.primarySection?.name ?? "HealthTimes"}</Text>
          {story.accessPolicy === "premium" && <PremiumBadge />}
        </View>
        <Text {...headingProps(3)} style={[styles.storyTitle,{color:palette.ink}]}>{story.title}</Text>
        {!compact && !!story.excerpt && <Text style={[styles.excerpt,{color:palette.inkMuted}]}>{story.excerpt}</Text>}
        <Text style={[styles.meta,{color:palette.inkMuted}]}>{story.author?.displayName ? story.author.displayName+" · " : ""}{formatDate(story.publishedAt)}</Text>
      </View>
    </Pressable>
  );
}

export function StoryGrid({ stories }: { stories: ArticleSummary[] }) {
  const width = useHydratedCardWidth();
  const tablet=width >= breakpoints.tablet;
  const desktop=width >= breakpoints.desktop;
  return (
    <View style={[styles.grid, tablet && styles.gridResponsive]}>
      {stories.map((story) => (
        <View
          key={story.id}
          style={desktop ? styles.gridItemDesktop : tablet ? styles.gridItemTablet : styles.gridItemMobile}
        >
          <StoryCard story={story} />
        </View>
      ))}
    </View>
  );
}

export function StoryList({ stories }: { stories: ArticleSummary[] }) {
  const width = useHydratedCardWidth();
  const desktop=width >= breakpoints.desktop;
  return (
    <View style={[styles.storyList,desktop && styles.storyListDesktop]}>
      {stories.map((story)=>(
        <View key={story.id} style={desktop ? styles.storyListItemDesktop : styles.storyListItem}>
          <StoryCard story={story} compact />
        </View>
      ))}
    </View>
  );
}

export function formatLiveUpdateCountLabel(item: LiveItem): string | null {
  if (item.kind !== "live-blog" || typeof item.updateCount !== "number") return null;
  return item.updateCount === 1 ? "1 update" : item.updateCount + " updates";
}

function TopStoryRow({ story }: { story: ArticleSummary }) {
  const router=useRouter();
  const { palette }=useAppearance();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={story.title}
      accessibilityHint="Opens the full HealthTimes article"
      style={[styles.topStoryRow,{borderBottomColor:palette.border}]}
      onPress={() => router.push(("/article/" + story.id) as never)}
    >
      <View style={styles.topStoryCopy}>
        <View style={styles.metaRow}>
          <Text style={[styles.topStoryKicker,{color:palette.blue}]}>{story.primarySection?.name ?? "HealthTimes"}</Text>
          {story.accessPolicy === "premium" && <PremiumBadge />}
        </View>
        <Text {...headingProps(3)} numberOfLines={3} style={[styles.topStoryTitle,{color:palette.ink}]}>{story.title}</Text>
        <Text style={[styles.topStoryMeta,{color:palette.inkMuted}]}>
          {story.author?.displayName ?? "HealthTimes"} · {formatDate(story.publishedAt)}
        </Text>
      </View>
      {story.heroMedia?.publicUrl ? (
        <Image
          source={{uri:story.heroMedia.publicUrl}}
          style={[styles.topStoryImage,{backgroundColor:palette.paperMuted}]}
          accessibilityLabel={story.heroMedia.altText ?? story.title}
        />
      ) : null}
    </Pressable>
  );
}

export function TopStoriesList({ stories }: { stories: ArticleSummary[] }) {
  const width=useHydratedCardWidth();
  const tablet=width >= breakpoints.tablet;
  const desktop=width >= breakpoints.desktop;
  return (
    <View style={[styles.topStoriesList,tablet && styles.topStoriesListWide]}>
      {stories.map((story)=>(
        <View
          key={story.id}
          style={[
            styles.topStoryCell,
            tablet && styles.topStoryCellTablet,
            desktop && styles.topStoryCellDesktop
          ]}
        >
          <TopStoryRow story={story} />
        </View>
      ))}
    </View>
  );
}

export function LiveRail({ items, onSelectItem }: { items: LiveItem[]; onSelectItem?: (item: LiveItem) => void }) {
  const router=useRouter();
  const { palette }=useAppearance();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
      {items.map((item) => {
        const isLiveBlog=item.kind === "live-blog";
        const updateLabel=formatLiveUpdateCountLabel(item);
        const cardBody=(
          <>
            {item.media?.publicUrl ? <Image source={{ uri:item.media.publicUrl }} style={styles.liveImage} accessibilityLabel={item.media.altText ?? item.title} /> : null}
            <View style={styles.liveBody}>
              <Text style={[styles.liveBadge,{backgroundColor:item.status === "live" ? palette.live : palette.inkMuted}]}>{item.status === "live" ? "LIVE" : "UPCOMING"}</Text>
              <Text style={[styles.liveTitle,{color:palette.ink}]}>{item.title}</Text>
              <Text style={[styles.meta,{color:palette.inkMuted}]}>{updateLabel ?? "HealthTimes Live"}</Text>
            </View>
          </>
        );
        if (isLiveBlog) {
          return (
            <Pressable
              key={item.id}
              accessibilityRole="link"
              accessibilityLabel={"Open live blog: " + item.title}
              style={[styles.liveCard,{borderColor:palette.border,backgroundColor:palette.paper}]}
              onPress={() => {
                if (onSelectItem) {
                  onSelectItem(item);
                } else {
                  router.push(("/live?id=" + encodeURIComponent(item.id)) as never);
                }
              }}
            >
              {cardBody}
            </Pressable>
          );
        }
        return (
          <View style={[styles.liveCard,{borderColor:palette.border,backgroundColor:palette.paper}]} key={item.id}>
            {cardBody}
          </View>
        );
      })}
    </ScrollView>
  );
}

function verifiedVideoDestination(item:VideoItem){
  const value=item.sourceUrl?.trim();
  if(!value||!/^https:\/\//i.test(value)||/^https:\/\/(?:www\.)?healthtimes\.co\.zw\/?$/i.test(value)) return null;
  const unresolved=(item.sourceProvenance?.exceptions??[]).some((exception)=>exception.classification==="requires-review"&&exception.field==="sourceUrl");
  return unresolved?null:value;
}
function isYouTubeDestination(value:string|null){
  return Boolean(value && /^https:\/\/(?:www\.)?(?:youtube\.com|youtu\.be)\//i.test(value));
}
function videoActionLabel(destination:string|null){
  if(!destination) return "Video unavailable";
  return isYouTubeDestination(destination) ? "Watch on YouTube ↗" : "Watch video ↗";
}
function videoAccessibilityLabel(item:VideoItem,destination:string|null){
  if(!destination) return item.title+" video unavailable";
  return isYouTubeDestination(destination) ? "Watch "+item.title+" on YouTube" : "Watch "+item.title;
}
function renderableVideoThumbnail(item:VideoItem){
  const value=item.thumbnail?.publicUrl?.trim() ?? "";
  if(!value) return null;
  // The accepted source snapshot records YouTube maxres thumbnail references, but
  // those provider assets are not guaranteed to exist. Do not create a broken
  // resource request or derive an unverified replacement thumbnail URL.
  if(/^https:\/\/img\.youtube\.com\//i.test(value)) return null;
  return value;
}

export function FeaturedVideoCard({item}:{item:VideoItem}){
  const { palette }=useAppearance();
  const width = useHydratedCardWidth();
  const [thumbnailFailed,setThumbnailFailed]=useState(false);
  const desktop=width>=breakpoints.desktop;
  const duration=item.durationSeconds?Math.floor(item.durationSeconds/60)+":"+String(item.durationSeconds%60).padStart(2,"0"):"";
  const destination=verifiedVideoDestination(item);
  const thumbnailUrl=renderableVideoThumbnail(item);
  const showThumbnail=Boolean(thumbnailUrl)&&!thumbnailFailed;
  return (
    <Pressable
      style={[styles.featuredVideo,desktop&&styles.featuredVideoDesktop,{borderColor:palette.border}]}
      disabled={!destination}
      accessibilityRole={destination?"link":undefined}
      accessibilityState={{disabled:!destination}}
      accessibilityLabel={videoAccessibilityLabel(item,destination)}
      accessibilityHint={destination?"Opens the published video destination":undefined}
      onPress={destination?()=>{void Linking.openURL(destination);}:undefined}
    >
      <View style={[styles.featuredVideoMedia,desktop&&styles.featuredVideoMediaDesktop]}>
        {showThumbnail&&thumbnailUrl ? (
          <Image
            source={{uri:thumbnailUrl}}
            style={[styles.featuredVideoImage,{backgroundColor:palette.paperMuted}]}
            accessibilityLabel={item.thumbnail?.altText??item.title}
            onError={()=>setThumbnailFailed(true)}
          />
        ) : (
          <View style={[styles.featuredVideoFallback,{backgroundColor:palette.navy}]}>
            <Text style={styles.videoFallbackBrand}>HealthTimes</Text>
            <Text style={styles.videoFallbackLabel}>VIDEO</Text>
            <Text style={styles.videoFallbackNote}>HealthTimes video</Text>
          </View>
        )}
        {destination&&<View style={styles.featuredPlayBadge}><Text style={styles.featuredPlayText}>▶</Text></View>}
        {!!duration&&<View style={styles.duration}><Text style={styles.durationText}>{duration}</Text></View>}
      </View>
      <View style={[styles.featuredVideoBody,desktop&&styles.featuredVideoBodyDesktop]}>
        <Text style={[styles.kicker,{color:palette.blue}]}>FEATURED VIDEO</Text>
        <Text {...headingProps(3)} style={[styles.featuredVideoTitle,{color:palette.ink}]}>{item.title}</Text>
        {!!item.publishedAt&&<Text style={[styles.meta,{color:palette.inkMuted}]}>{formatDate(item.publishedAt)}</Text>}
        <Text style={[styles.featuredVideoAction,{color:destination?palette.blue:palette.inkMuted}]}>{videoActionLabel(destination)}</Text>
      </View>
    </Pressable>
  );
}

export function VideoCard({item}:{item:VideoItem}){
  const{palette}=useAppearance();
  const [thumbnailFailed,setThumbnailFailed]=useState(false);
  const duration=item.durationSeconds?Math.floor(item.durationSeconds/60)+":"+String(item.durationSeconds%60).padStart(2,"0"):"";
  const destination=verifiedVideoDestination(item);
  const thumbnailUrl=renderableVideoThumbnail(item);
  const showThumbnail=Boolean(thumbnailUrl)&&!thumbnailFailed;
  return (
    <Pressable
      style={styles.videoCard}
      disabled={!destination}
      accessibilityRole={destination?"link":undefined}
      accessibilityState={{disabled:!destination}}
      accessibilityLabel={videoAccessibilityLabel(item,destination)}
      accessibilityHint={destination?"Opens the published video destination":undefined}
      onPress={destination?()=>{void Linking.openURL(destination);}:undefined}
    >
      {showThumbnail&&thumbnailUrl ? (
        <Image
          source={{uri:thumbnailUrl}}
          style={[styles.videoImage,{backgroundColor:palette.paperMuted}]}
          accessibilityLabel={item.thumbnail?.altText??item.title}
          onError={()=>setThumbnailFailed(true)}
        />
      ) : (
        <View style={[styles.videoFallback,{backgroundColor:palette.navy}]}>
          <Text style={styles.videoFallbackBrand}>HealthTimes</Text>
          <Text style={styles.videoFallbackLabel}>VIDEO</Text>
          <Text style={styles.videoFallbackNote}>HealthTimes video</Text>
        </View>
      )}
      {destination&&<View style={styles.playBadge}><Text style={styles.playText}>▶</Text></View>}
      {!!duration&&<View style={styles.duration}><Text style={styles.durationText}>{duration}</Text></View>}
      <Text {...headingProps(3)} style={[styles.videoTitle,{color:palette.ink}]}>{item.title}</Text>
      <View style={styles.videoMetaRow}>
        {!!item.publishedAt&&<Text style={[styles.meta,{color:palette.inkMuted}]}>{formatDate(item.publishedAt)}</Text>}
        <Text style={[styles.videoAction,{color:destination?palette.blue:palette.inkMuted}]}>{videoActionLabel(destination)}</Text>
      </View>
    </Pressable>
  );
}

export function AudioCard({ item }: { item: AudioItem }) {
  const { palette }=useAppearance();
  const minutes=item.durationSeconds ? Math.round(item.durationSeconds/60) : null;
  return (
    <View
      style={[styles.audioCard,{borderBottomColor:palette.border}]}
      accessibilityLabel={item.title+". Audio playback unavailable."}
    >
      <View style={[styles.audioTypeBadge,{borderColor:palette.border,backgroundColor:palette.paperMuted}]}>
        <Text style={[styles.audioTypeText,{color:palette.inkMuted}]}>AUDIO</Text>
      </View>
      <View style={styles.audioCopy}>
        <Text {...headingProps(3)} style={[styles.audioTitle,{color:palette.ink}]}>{item.title}</Text>
        {(minutes||item.publishedAt) ? (
          <Text style={[styles.meta,{color:palette.inkMuted}]}>
            {minutes ? minutes+" min" : ""}
            {minutes&&item.publishedAt ? " · " : ""}
            {item.publishedAt ? formatDate(item.publishedAt) : ""}
          </Text>
        ) : null}
        <Text style={[styles.audioUnavailable,{color:palette.inkMuted}]}>Playback unavailable</Text>
      </View>
    </View>
  );
}

export function AdSlot({
  placement,
  sensitiveHealthContext = true
}: {
  placement: AdPlacementKey;
  sensitiveHealthContext?: boolean;
}) {
  const { palette }=useAppearance();
  const width = useHydratedCardWidth();
  const impressionKey=useRef("");
  const [creativeSize,setCreativeSize]=useState<{width:number;height:number}|null>(null);
  const [creativeAspect,setCreativeAspect]=useState<number|null>(null);
  const decision=useAsync(
    ()=>services.advertising.getDecision(placement,{
      consentForPersonalizedAds:false,
      sensitiveHealthContext
    }),
    [placement,sensitiveHealthContext]
  );

  const adDecision=decision.data;

  useEffect(()=>{
    setCreativeSize(null);
    setCreativeAspect(null);
    const creativeUrl=adDecision?.creativeUrl?.trim();
    if(!creativeUrl) return;
    let active=true;
    Image.getSize(
      creativeUrl,
      (naturalWidth,naturalHeight)=>{
        if(active && naturalWidth>0 && naturalHeight>0) {
          setCreativeAspect(naturalWidth/naturalHeight);
          setCreativeSize({width:naturalWidth,height:naturalHeight});
        }
      },
      ()=>{}
    );
    return ()=>{ active=false; };
  },[adDecision?.creativeUrl]);

  useEffect(()=>{
    if(adDecision?.source!=="direct" || !adDecision.creativeUrl) return;
    const key=placement+"|"+adDecision.creativeUrl;
    if(impressionKey.current===key) return;
    impressionKey.current=key;
    void services.analytics.track(event("ad_impression",{
      surface:"reader",
      placement_key:placement,
      direct_ad_source:"direct"
    }));
  },[placement,adDecision?.source,adDecision?.creativeUrl]);

  const desktop=width>=breakpoints.desktop;
  const tablet=width>=breakpoints.tablet && !desktop;
  const inArticle=placement==="article_after_intro";
  const articleEnd=placement==="article_end";

  if(adDecision === null) {
    return (
      <View
        style={[
          styles.adSlot,
          {backgroundColor:palette.paperMuted,borderColor:palette.border},
          inArticle && styles.adSlotInArticle,
          inArticle && width<breakpoints.tablet && styles.adSlotMobileRectangle,
          tablet && styles.adSlotTablet,
          desktop && styles.adSlotDesktop,
          articleEnd && styles.adSlotArticleEnd
        ]}
        accessibilityLabel="Advertisement loading"
      />
    );
  }

  if(!adDecision || adDecision.source === "none" || !adDecision.creativeUrl) return null;

  const destination=adDecision.destinationUrl?.trim() ?? "";
  const clickable=/^https:\/\//i.test(destination);
  const fallbackAspect=placement==="hospaz-header-direct" ? 3/1 : inArticle && width<breakpoints.tablet ? 6/5 : desktop ? 3/1 : tablet ? 4/1 : 16/5;
  const placementMaxWidth=articleEnd ? 980 : inArticle ? (desktop ? 900 : tablet ? 640 : 360) : desktop ? 900 : tablet ? 640 : 900;
  const creativeFrame=resolveAdCreativeFrame({
    viewportWidth:width,
    naturalWidth:creativeSize?.width ?? null,
    naturalHeight:creativeSize?.height ?? null,
    maxWidth:placementMaxWidth,
    fallbackAspect:creativeAspect ?? fallbackAspect
  });

  const openDestination=()=>{
    if(!clickable) return;
    void services.analytics.track(event("ad_click",{
      surface:"reader",
      placement_key:placement,
      direct_ad_source:"direct"
    }));
    void Linking.openURL(destination);
  };

  const creative=(
    <Image
      source={{uri:adDecision.creativeUrl}}
      style={[
        styles.adCreative,
        {backgroundColor:palette.paper,width:creativeFrame.width,aspectRatio:creativeFrame.aspectRatio}
      ]}
      resizeMode="contain"
      onLoad={(event)=>{
        const source=event.nativeEvent.source;
        const naturalWidth=Number(source?.width ?? 0);
        const naturalHeight=Number(source?.height ?? 0);
        if(naturalWidth>0 && naturalHeight>0) {
          setCreativeAspect(naturalWidth/naturalHeight);
          setCreativeSize({width:naturalWidth,height:naturalHeight});
        }
      }}
      accessibilityLabel={adDecision.disclosureLabel || "Advertisement"}
    />
  );

  return (
    <View
      style={[
        styles.adSlot,
        {backgroundColor:palette.paperMuted,borderColor:palette.border},
        inArticle && styles.adSlotInArticle,
        inArticle && width<breakpoints.tablet && styles.adSlotMobileRectangle,
        tablet && styles.adSlotTablet,
        desktop && styles.adSlotDesktop,
        articleEnd && styles.adSlotArticleEnd
      ]}
      accessibilityLabel={adDecision.disclosureLabel || "Advertisement"}
    >
      <Text style={[styles.adLabel,{color:palette.inkMuted}]}>ADVERTISEMENT</Text>
      {!!adDecision.disclosureLabel && <Text style={[styles.adPlacement,{color:palette.ink}]}>{adDecision.disclosureLabel}</Text>}
      {clickable ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={"Open "+adDecision.disclosureLabel}
          onPress={openDestination}
          style={[styles.adCreativePressable,{width:creativeFrame.width}]}
        >
          {creative}
        </Pressable>
      ) : creative}
      {!clickable && adDecision.source==="direct" && (
        <Text style={[styles.adNoDestination,{color:palette.inkMuted}]}>No verified destination is available for this advertisement.</Text>
      )}
    </View>
  );
}
export function PremiumBadge() {
  const { palette }=useAppearance();
  return <Text style={[styles.premiumBadge,{color:palette.premium,borderColor:palette.premium}]}>PREMIUM</Text>;
}

export function Surface({ children }: PropsWithChildren) {
  const { palette }=useAppearance();
  return <View style={[styles.surface,{borderColor:palette.border,backgroundColor:palette.paper}]}>{children}</View>;
}

const styles=StyleSheet.create({
  hero:{borderBottomWidth:1,paddingBottom:spacing.xl,position:"relative"},
  heroPhoneMedia:{paddingBottom:0,overflow:"hidden"},
  heroTablet:{flexDirection:"row",alignItems:"stretch",gap:spacing.xl,paddingTop:spacing.sm,minHeight:360},
  heroDesktop:{flexDirection:"row",alignItems:"stretch",gap:spacing.xxl,paddingTop:spacing.md,minHeight:430},
  heroTextOnlyDesktop:{paddingTop:spacing.xl,paddingBottom:spacing.xxl,minHeight:280,justifyContent:"center"},
  heroShortTabletLandscape:{minHeight:0,gap:spacing.lg,paddingTop:0,paddingBottom:spacing.lg},
  heroImageProbe:{position:"absolute",width:1,height:1,opacity:0},
  heroImage:{width:"100%",aspectRatio:16/9},
  heroImagePhone:{aspectRatio:4/3},
  heroImageTablet:{width:"58%",aspectRatio:4/3},
  heroImageDesktop:{width:"64%",aspectRatio:16/10},
  heroImageShortTabletLandscape:{width:"55%",aspectRatio:16/9},
  heroBody:{paddingTop:spacing.lg,gap:spacing.sm},
  heroBodyOverlay:{position:"absolute",left:0,right:0,bottom:0,paddingHorizontal:spacing.lg,paddingTop:spacing.xxl,paddingBottom:spacing.lg,backgroundColor:"rgba(7,26,43,0.78)"},
  heroBodyTablet:{flex:1,paddingTop:spacing.lg,justifyContent:"center",paddingRight:spacing.md},
  heroBodyDesktop:{flex:1,paddingTop:spacing.lg,justifyContent:"center",paddingRight:spacing.xl},
  heroBodyShortTabletLandscape:{paddingTop:spacing.sm,paddingRight:spacing.sm,gap:spacing.xs},
  heroTitle:{fontSize:type.hero,fontWeight:"900",lineHeight:38,letterSpacing:-0.7,maxWidth:900},
  heroTitleOverlay:{fontSize:30,lineHeight:34,letterSpacing:-0.7},
  heroTitleTablet:{fontSize:32,lineHeight:37},
  heroTitleDesktop:{fontSize:44,lineHeight:49,letterSpacing:-1.1},
  heroTitleShortTabletLandscape:{fontSize:30,lineHeight:34,letterSpacing:-0.6},
  standfirst:{fontSize:type.standfirst,lineHeight:24,maxWidth:820},
  standfirstShortTabletLandscape:{fontSize:15,lineHeight:20},
  metaRow:{flexDirection:"row",alignItems:"center",gap:spacing.sm,flexWrap:"wrap"},
  kicker:{fontSize:type.label,fontWeight:"900",textTransform:"uppercase",letterSpacing:0.8},
  meta:{fontSize:type.meta},
  storyCard:{borderBottomWidth:1,paddingBottom:spacing.lg,gap:spacing.md},
  storyCompact:{flexDirection:"row",alignItems:"flex-start"},
  storyImage:{width:"100%",aspectRatio:16/9},
  storyImageCompact:{width:112,height:78,aspectRatio:undefined},
  storyBody:{gap:spacing.xs,flex:1},
  storyTitle:{fontSize:type.story,lineHeight:25,fontWeight:"900"},
  excerpt:{fontSize:14,lineHeight:21},
  grid:{gap:spacing.xl},
  gridResponsive:{flexDirection:"row",flexWrap:"wrap"},
  gridItemDesktop:{width:"31.7%"},
  gridItemTablet:{width:"48%"},
  gridItemMobile:{width:"100%"},
  storyList:{gap:spacing.lg},
  storyListDesktop:{flexDirection:"row",flexWrap:"wrap",columnGap:spacing.xl},
  storyListItem:{width:"100%"},
  storyListItemDesktop:{width:"48.8%"},
  topStoriesList:{width:"100%",gap:spacing.md},
  topStoriesListWide:{flexDirection:"row",flexWrap:"wrap",columnGap:spacing.xl,rowGap:spacing.md},
  topStoryCell:{width:"100%"},
  topStoryCellTablet:{width:"48%"},
  topStoryCellDesktop:{width:"48.8%"},
  topStoryRow:{minHeight:96,flexDirection:"row",alignItems:"flex-start",gap:spacing.md,borderBottomWidth:1,paddingBottom:spacing.md},
  topStoryCopy:{flex:1,gap:4,minWidth:0},
  topStoryKicker:{fontSize:9,fontWeight:"900",textTransform:"uppercase",letterSpacing:0.75},
  topStoryTitle:{fontSize:17,lineHeight:22,fontWeight:"900",letterSpacing:-0.15},
  topStoryMeta:{fontSize:10,lineHeight:14},
  topStoryImage:{width:104,height:72},
  rail:{gap:spacing.md,paddingRight:spacing.lg},
  liveCard:{width:300,borderWidth:1,borderRadius:radius.md,overflow:"hidden"},
  liveImage:{width:"100%",height:148},
  liveBody:{padding:spacing.md,gap:spacing.xs},
  liveBadge:{alignSelf:"flex-start",fontSize:11,fontWeight:"900",color:"#FFFFFF",paddingHorizontal:7,paddingVertical:4,borderRadius:4,letterSpacing:0.8},
  liveTitle:{fontSize:18,lineHeight:23,fontWeight:"900"},
  featuredVideo:{borderWidth:1,borderRadius:radius.md,overflow:"hidden"},
  featuredVideoDesktop:{flexDirection:"row",alignItems:"stretch"},
  featuredVideoMedia:{position:"relative",width:"100%"},
  featuredVideoMediaDesktop:{width:"62%"},
  featuredVideoImage:{width:"100%",aspectRatio:16/9},
  featuredVideoFallback:{width:"100%",aspectRatio:16/9,alignItems:"center",justifyContent:"center",padding:spacing.xl,gap:4},
  featuredVideoBody:{padding:spacing.xl,gap:spacing.sm,justifyContent:"center"},
  featuredVideoBodyDesktop:{flex:1},
  featuredVideoTitle:{fontSize:28,lineHeight:34,fontWeight:"900",letterSpacing:-.5},
  featuredVideoAction:{fontSize:12,fontWeight:"900",letterSpacing:.4,marginTop:spacing.sm},
  featuredPlayBadge:{position:"absolute",top:"50%",left:"50%",marginTop:-28,marginLeft:-28,width:56,height:56,borderRadius:28,backgroundColor:"rgba(7,26,43,0.88)",alignItems:"center",justifyContent:"center"},
  featuredPlayText:{color:"#FFFFFF",fontSize:20},
  videoCard:{gap:spacing.sm,position:"relative"},
  videoImage:{width:"100%",aspectRatio:16/9},
  videoFallback:{width:"100%",aspectRatio:16/9,alignItems:"center",justifyContent:"center",padding:spacing.xl,gap:4},
  videoFallbackBrand:{color:"#FFFFFF",fontSize:22,fontWeight:"900",letterSpacing:-.5},
  videoFallbackLabel:{color:"#69D1C5",fontSize:10,fontWeight:"900",letterSpacing:1.8},
  videoFallbackNote:{color:"#C9D5E1",fontSize:10,lineHeight:15,textAlign:"center",maxWidth:260,marginTop:spacing.sm},
  playBadge:{position:"absolute",top:"50%",left:"50%",marginTop:-21,marginLeft:-21,width:42,height:42,borderRadius:21,backgroundColor:"rgba(7,26,43,0.86)",alignItems:"center",justifyContent:"center"},
  playText:{color:"#FFFFFF",fontSize:16},
  duration:{position:"absolute",right:8,bottom:8,backgroundColor:"rgba(7,26,43,0.88)",paddingHorizontal:6,paddingVertical:4,borderRadius:4},
  durationText:{color:"#FFFFFF",fontSize:11,fontWeight:"800"},
  videoTitle:{fontSize:18,fontWeight:"900",lineHeight:23},
  videoMetaRow:{flexDirection:"row",alignItems:"center",gap:spacing.sm,flexWrap:"wrap"},
  videoAction:{fontSize:10,fontWeight:"900",letterSpacing:.5},
  audioCard:{flexDirection:"row",alignItems:"center",gap:spacing.md,borderBottomWidth:1,paddingVertical:spacing.lg},
  audioTypeBadge:{minWidth:52,minHeight:52,borderWidth:1,borderRadius:radius.sm,alignItems:"center",justifyContent:"center",paddingHorizontal:spacing.sm},
  audioTypeText:{fontSize:9,fontWeight:"900",letterSpacing:1},
  audioCopy:{flex:1,gap:3},
  audioTitle:{fontSize:17,fontWeight:"900",lineHeight:22},
  audioUnavailable:{fontSize:10,fontWeight:"800",letterSpacing:.4,textTransform:"uppercase"},
  adSlot:{width:"100%",minHeight:194,borderTopWidth:1,borderBottomWidth:1,alignItems:"center",justifyContent:"center",paddingVertical:spacing.md,paddingHorizontal:spacing.sm,gap:spacing.xs},
  adSlotInArticle:{alignSelf:"center",maxWidth:760},
  adSlotMobileRectangle:{maxWidth:360,paddingVertical:spacing.lg},
  adSlotTablet:{maxWidth:640,minHeight:120},
  adSlotDesktop:{maxWidth:900,minHeight:360},
  adSlotArticleEnd:{maxWidth:980,alignSelf:"center"},
  adLabel:{fontSize:9,fontWeight:"900",letterSpacing:1.4},
  adPlacement:{fontSize:12,fontWeight:"800",textAlign:"center"},
  adCreativePressable:{maxWidth:"100%",alignSelf:"center"},
  adCreative:{maxWidth:"100%",alignSelf:"center"},
  adNoDestination:{fontSize:11,lineHeight:16,textAlign:"center",maxWidth:620,fontStyle:"italic"},
  premiumBadge:{fontSize:10,fontWeight:"900",letterSpacing:0.8,color:colors.premium,borderWidth:1,borderColor:colors.premium,paddingHorizontal:6,paddingVertical:3,borderRadius:4},
  surface:{borderWidth:1,borderRadius:radius.md,padding:spacing.lg}
});
