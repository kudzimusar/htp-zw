import { useCallback, useEffect, useRef, useState } from "react";
import type { PropsWithChildren, ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";
import { breakpoints, layout, radius, spacing, type } from "../theme/tokens";
import { environmentSummary } from "../platform/config";
import { useAppearance } from "../theme/AppearanceProvider";
import { services } from "../services";
import { useAsync } from "../hooks/useAsync";
import { HealthTimesBrand } from "./Brand";
import { POLICY_DRAFTS, type PolicyDraft } from "../legal/policy-drafts";
import { RouteSeoHead } from "../seo/RouteSeoHead";
import { ClientErrorReporting } from "../monitoring/ClientErrorReporting";
import { headingProps, type SemanticHeadingLevel } from "./a11y";
import { buildSignupRequest, NEWSLETTER_CONSENT_LABEL, newsletterSignupAvailable, signupResultMessage } from "../growth/newsletter-signup";

// The static Expo web export renders without a request-specific viewport.
// Header DOM (phone search vs desktop links) must match on the server and the
// *first* client render; only update to the real viewport after hydration.
function useHydratedWindowWidth() {
  const { width } = useWindowDimensions();
  const [hydrated, setHydrated] = useState(Platform.OS !== "web");
  useEffect(() => {
    if (Platform.OS === "web") setHydrated(true);
  }, []);
  if (!hydrated) return 1200;
  return Platform.OS === "web" && typeof window !== "undefined" ? window.innerWidth : (width || 1200);
}

export function Page({
  children,
  scroll = true,
  title,
  initialScrollProgress = 0,
  onScrollProgress,
  chrome = true
}: PropsWithChildren<{
  scroll?: boolean;
  title?: string;
  initialScrollProgress?: number;
  onScrollProgress?: (progress: number) => void;
  chrome?: boolean;
}>) {
  const { palette } = useAppearance();
  const width = useHydratedWindowWidth();
  const scrollRef = useRef<ScrollView>(null);
  const contentHeightRef = useRef(0);
  const viewportHeightRef = useRef(0);
  const restoredRef = useRef(false);
  const mobileTabsVisible = chrome && width < breakpoints.desktop;

  const restorePosition = useCallback(() => {
    if (restoredRef.current || !scroll || initialScrollProgress <= 0) return;
    const maxScroll = Math.max(0, contentHeightRef.current - viewportHeightRef.current);
    if (maxScroll <= 0) return;
    const progress = Math.max(0, Math.min(1, initialScrollProgress));
    restoredRef.current = true;
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: maxScroll * progress, animated: false }));
  }, [initialScrollProgress, scroll]);

  const body = (
    <View style={[styles.page, { backgroundColor: palette.paper }]}>
      {chrome && <AppHeader />}
      <ContentWidth bottomInset={mobileTabsVisible ? 96 : 64}>
        {!!title && (
          <View style={styles.screenHeading}>
            <Text {...headingProps(1)} style={[styles.screenTitle, { color: palette.ink }]}>{title}</Text>
          </View>
        )}
        {children}
      </ContentWidth>
    </View>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: palette.paper }]} edges={["top", "left", "right"]}>
      <RouteSeoHead />
      <ClientErrorReporting />
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={{ backgroundColor: palette.paper }}
          contentContainerStyle={[styles.scrollContent, { backgroundColor: palette.paper }]}
          scrollEventThrottle={250}
          keyboardShouldPersistTaps="handled"
          onLayout={(event) => {
            viewportHeightRef.current = event.nativeEvent.layout.height;
            restorePosition();
          }}
          onContentSizeChange={(_width, height) => {
            contentHeightRef.current = height;
            restorePosition();
          }}
          onScroll={(event) => {
            if (!onScrollProgress) return;
            const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
            const maxScroll = Math.max(1, contentSize.height - layoutMeasurement.height);
            onScrollProgress(Math.max(0, Math.min(1, contentOffset.y / maxScroll)));
          }}
        >
          {body}
        </ScrollView>
      ) : body}
    </SafeAreaView>
  );
}

export function ContentWidth({
  children,
  bottomInset = 64
}: PropsWithChildren<{bottomInset?:number}>) {
  const width = useHydratedWindowWidth();
  const horizontal =
    width >= breakpoints.desktop ? layout.desktopGutter : width >= breakpoints.tablet ? layout.tabletGutter : layout.mobileGutter;
  return (
    <View style={[styles.content, { maxWidth: layout.contentMax, paddingHorizontal: horizontal, paddingBottom: bottomInset }]}>
      {children}
    </View>
  );
}

export function EnvironmentBanner() {
  const { palette } = useAppearance();
  return (
    <View style={[styles.environment, { backgroundColor: palette.navy }]}>
      <Text style={styles.environmentText}>{environmentSummary()}</Text>
    </View>
  );
}

export function AppHeader() {
  const { palette } = useAppearance();
  const width = useHydratedWindowWidth();
  const router = useRouter();
  const pathname = usePathname();
  const phone = width < breakpoints.tablet;
  const desktop = width >= breakpoints.desktop;
  const horizontal =
    width >= breakpoints.desktop ? layout.desktopGutter : width >= breakpoints.tablet ? layout.tabletGutter : layout.mobileGutter;
  const preferences = useAsync(() => services.reader.getPreferences(), []);
  const edition = preferences.data?.primaryEdition?.trim() || "Global";
  const go = (path: string) => router.push(path as never);

  const nav = [
    ["Home", "/"],
    ["Explore", "/explore"],
    ["Live", "/live"],
    ["Watch", "/watch"],
    ["My HealthTimes", "/my"]
  ] as const;

  const isActive = (path: string) => path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(path + "/");

  const phoneSearchAction = phone ? (
    <Pressable
      onPress={() => go("/search")}
      style={({ pressed }) => [
        styles.searchIconButton,
        { backgroundColor: pressed ? palette.paperMuted : "transparent" }
      ]}
      accessibilityLabel="Search HealthTimes"
      accessibilityRole="button"
      accessibilityHint="Opens HealthTimes search"
    >
      <SymbolView
        name={{ ios: "magnifyingglass", android: "search", web: "search" }}
        tintColor={palette.ink}
        size={22}
      />
    </Pressable>
  ) : null;

  const utilityActions = !phone ? (
    <View style={styles.headerActions}>
      <Pressable
        onPress={() => go("/search")}
        style={[styles.actionButton, { borderColor: palette.border }]}
        accessibilityLabel="Search HealthTimes"
        accessibilityRole="button"
      >
        <Text style={[styles.actionText, { color: palette.ink }]}>Search</Text>
      </Pressable>
      <Pressable
        onPress={() => go("/notifications")}
        style={[styles.actionButton, { borderColor: palette.border }]}
        accessibilityLabel="Notifications"
        accessibilityRole="button"
      >
        <Text style={[styles.actionText, { color: palette.ink }]}>Alerts</Text>
      </Pressable>
      <Pressable
        onPress={() => go("/premium")}
        style={[styles.actionButton, styles.premiumAction, { borderColor: palette.border }]}
        accessibilityLabel="HealthTimes Premium"
        accessibilityRole="button"
      >
        <Text style={[styles.actionText, { color: palette.blue }]}>Premium</Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <View
      role={Platform.OS === "web" ? "banner" : undefined}
      style={[styles.header, { borderBottomColor: palette.border, backgroundColor: palette.paper }]}
    >
      <View style={[styles.headerInner, phone && styles.phoneHeaderInner, { maxWidth: layout.contentMax, paddingHorizontal: horizontal }]}>
        <Pressable onPress={() => go("/")} style={styles.brandButton} accessibilityRole="button" accessibilityLabel="HealthTimes Home">
          <HealthTimesBrand compact={phone} palette={palette} />
        </Pressable>

        {!phone && (
          <Pressable
            onPress={() => go("/edition")}
            style={[styles.editionButton, { borderColor: palette.border }]}
            accessibilityRole="button"
            accessibilityLabel={"Edition " + edition + ". Change edition"}
          >
            <Text style={[styles.editionLabel, { color: palette.inkMuted }]}>EDITION</Text>
            <Text numberOfLines={1} style={[styles.editionValue, { color: palette.blue }]}>{edition}</Text>
          </Pressable>
        )}

        {desktop && (
          <View
            role={Platform.OS === "web" ? "navigation" : undefined}
            accessibilityLabel="Primary navigation"
            style={styles.desktopNav}
          >
            {nav.map(([label, path]) => (
              <Pressable
                key={path}
                onPress={() => go(path)}
                style={[styles.desktopNavItem, isActive(path) && { borderBottomColor: palette.blue }]}
                accessibilityRole="link"
                accessibilityLabel={label}
                accessibilityState={{ selected: isActive(path) }}
              >
                <Text style={[styles.desktopNavText, { color: isActive(path) ? palette.blue : palette.ink }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {phone ? phoneSearchAction : utilityActions}
      </View>
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  onAction,
  eyebrow,
  headingLevel = 2
}: {
  title: string;
  action?: string;
  onAction?: () => void;
  eyebrow?: string;
  headingLevel?: SemanticHeadingLevel;
}) {
  const { palette } = useAppearance();
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeadingCopy}>
        {!!eyebrow && <Text style={[styles.sectionEyebrow, { color: palette.blue }]}>{eyebrow}</Text>}
        <Text {...headingProps(headingLevel)} style={[styles.sectionTitle, { color: palette.ink }]}>{title}</Text>
      </View>
      {!!action && (
        <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} style={styles.sectionAction}>
          <Text style={[styles.sectionActionText, { color: palette.blue }]}>{action}</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Section({ children }: PropsWithChildren) {
  return <View style={styles.section}>{children}</View>;
}

export function Chip({
  children,
  active = false,
  onPress,
  accessibilityLabel,
  accessibilityHint
}: PropsWithChildren<{
  active?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}>) {
  const { palette } = useAppearance();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: active }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onPress={onPress}
      style={[
        styles.chip,
        focused && styles.chipFocused,
        {
          borderColor: focused ? palette.blue : active ? palette.ink : palette.border,
          backgroundColor: active ? palette.ink : palette.paper
        }
      ]}
    >
      <Text style={[styles.chipText, { color: active ? palette.paper : palette.ink }]}>{children}</Text>
    </Pressable>
  );
}

export function EmptyState({
  title,
  message,
  action,
  headingLevel = 2
}: {
  title: string;
  message: string;
  action?: ReactNode;
  headingLevel?: SemanticHeadingLevel;
}) {
  const { palette } = useAppearance();
  return (
    <View style={[styles.empty, { borderColor: palette.border }]}>
      <Text {...headingProps(headingLevel)} style={[styles.emptyTitle, { color: palette.ink }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: palette.inkMuted }]}>{message}</Text>
      {action}
    </View>
  );
}

export function LoadingBlock({ label = "Loading HealthTimes…" }: { label?: string }) {
  const { palette } = useAppearance();
  return (
    <View
      style={styles.loading}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
    >
      <HealthTimesBrand compact palette={palette} />
      <View accessible={false} style={[styles.skeletonWide, { backgroundColor: palette.paperMuted }]} />
      <View accessible={false} style={[styles.skeletonMid, { backgroundColor: palette.paperMuted }]} />
      <Text accessible={false} style={[styles.loadingText, { color: palette.inkMuted }]}>{label}</Text>
    </View>
  );
}

export function HomeSkeleton() {
  const { palette } = useAppearance();
  const width = useHydratedWindowWidth();
  const phone = width < breakpoints.tablet;
  const desktop = width >= breakpoints.desktop;

  return (
    <View
      style={styles.homeSkeleton}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading HealthTimes home..."
      accessibilityLiveRegion="polite"
    >
      <View style={styles.skeletonFilterRow}>
        {[80, 70, 95, 65, 85].map((w, i) => (
          <View
            key={i}
            style={[
              styles.skeletonPill,
              { width: w, backgroundColor: palette.paperMuted, borderColor: palette.border }
            ]}
          />
        ))}
      </View>

      <View
        style={[
          styles.skeletonHero,
          {
            borderBottomColor: palette.border,
            flexDirection: phone ? "column" : "row",
            minHeight: desktop ? 280 : phone ? 270 : 320
          }
        ]}
      >
        <View
          style={[
            styles.skeletonHeroMedia,
            {
              backgroundColor: palette.paperMuted,
              width: phone ? "100%" : desktop ? "64%" : "58%",
              aspectRatio: desktop ? 16 / 10 : 4 / 3
            }
          ]}
        />
        <View
          style={[
            styles.skeletonHeroBody,
            { flex: phone ? undefined : 1, padding: phone ? spacing.md : spacing.lg }
          ]}
        >
          <View style={[styles.skeletonLine, { width: 90, height: 12, backgroundColor: palette.paperMuted, marginBottom: 12 }]} />
          <View style={[styles.skeletonLine, { width: "90%", height: 32, backgroundColor: palette.paperMuted, marginBottom: 8 }]} />
          <View style={[styles.skeletonLine, { width: "75%", height: 32, backgroundColor: palette.paperMuted, marginBottom: 16 }]} />
          <View style={[styles.skeletonLine, { width: "100%", height: 16, backgroundColor: palette.paperMuted, marginBottom: 6 }]} />
          <View style={[styles.skeletonLine, { width: "60%", height: 16, backgroundColor: palette.paperMuted, marginBottom: 16 }]} />
          <View style={[styles.skeletonLine, { width: 140, height: 12, backgroundColor: palette.paperMuted }]} />
        </View>
      </View>

      <View
        style={[
          styles.skeletonAdSlot,
          {
            backgroundColor: palette.paperMuted,
            borderColor: palette.border,
            minHeight: desktop ? 360 : phone ? 194 : 120
          }
        ]}
      />

      <View
        style={[
          styles.skeletonGrid,
          { flexDirection: phone ? "column" : "row" }
        ]}
      >
        {[1, 2, 3].map((item) => (
          <View
            key={item}
            style={[
              styles.skeletonGridCard,
              { flex: phone ? undefined : 1, backgroundColor: palette.paper, borderColor: palette.border }
            ]}
          >
            <View style={[styles.skeletonCardMedia, { backgroundColor: palette.paperMuted }]} />
            <View style={{ padding: spacing.md, gap: 8 }}>
              <View style={[styles.skeletonLine, { width: 70, height: 10, backgroundColor: palette.paperMuted }]} />
              <View style={[styles.skeletonLine, { width: "95%", height: 18, backgroundColor: palette.paperMuted }]} />
              <View style={[styles.skeletonLine, { width: "70%", height: 18, backgroundColor: palette.paperMuted }]} />
              <View style={[styles.skeletonLine, { width: 100, height: 10, backgroundColor: palette.paperMuted, marginTop: 4 }]} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Links to the public policy pages (G5). Lives here so screens covered by
 * strict-import P0 harnesses reach it through the already-declared Layout module. */
export function PolicyLinks({ current }: { current?: PolicyDraft["key"] }) {
  const router = useRouter();
  const { palette } = useAppearance();
  return (
    <View style={policyStyles.links} accessibilityLabel="HealthTimes policies">
      {POLICY_DRAFTS.filter((policy) => policy.key !== current).map((policy) => (
        <Pressable
          key={policy.key}
          accessibilityRole="link"
          accessibilityLabel={policy.title}
          onPress={() => router.push(policy.path as never)}
          style={({ pressed }) => [policyStyles.link, { borderColor: palette.border }, pressed && policyStyles.pressed]}
        >
          <Text style={[policyStyles.linkText, { color: palette.blue }]}>{policy.title}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Public newsletter sign-up (G5). Renders nothing unless the build enables it
 * AND the Privacy Policy is approved; see src/growth/newsletter-signup.ts. */
export function NewsletterSignup() {
  const { palette } = useAppearance();
  const privacy = POLICY_DRAFTS.find((policy) => policy.key === "privacy");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  if (Platform.OS !== "web" || !privacy || !newsletterSignupAvailable({ privacyPolicy: privacy })) return null;
  const submit = async () => {
    const built = buildSignupRequest({ email, consent, policyVersion: privacy.version });
    if (!built.ok) return setStatus(built.message);
    setBusy(true);
    try {
      const response = await fetch(built.request.url, built.request.init);
      setStatus(signupResultMessage(response.status));
    } catch {
      setStatus(signupResultMessage(0));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={policyStyles.newsletter} accessibilityLabel="Newsletter sign-up">
      <TextInput
        value={email}
        onChangeText={setEmail}
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        accessibilityLabel="Email address"
        placeholder="Email address"
        placeholderTextColor={palette.inkMuted}
        style={[policyStyles.input, { borderColor: palette.border, color: palette.ink }]}
      />
      <View style={policyStyles.consentRow}>
        <Switch value={consent} onValueChange={setConsent} accessibilityLabel={NEWSLETTER_CONSENT_LABEL} />
        <Text style={[policyStyles.consentText, { color: palette.ink }]}>{NEWSLETTER_CONSENT_LABEL}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => void submit()}
        style={[policyStyles.link, { borderColor: palette.border }, busy && policyStyles.pressed]}
      >
        <Text style={[policyStyles.linkText, { color: palette.blue }]}>Subscribe</Text>
      </Pressable>
      {!!status && <Text accessibilityLiveRegion="polite" style={{ color: palette.inkMuted }}>{status}</Text>}
    </View>
  );
}

const policyStyles = StyleSheet.create({
  links: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  link: { minHeight: layout.touchMin, justifyContent: "center", paddingHorizontal: 14, borderWidth: 1, borderRadius: radius.sm },
  linkText: { fontWeight: "800" },
  pressed: { opacity: 0.7 },
  newsletter: { gap: spacing.sm, maxWidth: 560 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.lg, fontSize: 16 },
  consentRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  consentText: { flex: 1, fontSize: 15, lineHeight: 22 }
});

const styles=StyleSheet.create({
  safe:{flex:1},
  scrollContent:{flexGrow:1},
  page:{flex:1},
  content:{width:"100%",alignSelf:"center"},
  environment:{paddingVertical:6,paddingHorizontal:12},
  environmentText:{color:"#FFFFFF",fontSize:10,fontWeight:"800",textAlign:"center",letterSpacing:0.7},
  header:{borderBottomWidth:1},
  headerInner:{width:"100%",alignSelf:"center",minHeight:58,flexDirection:"row",alignItems:"center",gap:spacing.sm},
  phoneHeaderInner:{gap:4},
  brandButton:{minHeight:layout.touchMin,justifyContent:"center",flexShrink:0},
  brand:{fontSize:type.brand,fontWeight:"900",letterSpacing:-0.7},
  phoneBrand:{fontSize:21,letterSpacing:-0.6},
  editionButton:{minHeight:layout.touchMin,maxWidth:122,justifyContent:"center",borderLeftWidth:1,paddingLeft:spacing.sm,flexShrink:1},
  editionLabel:{fontSize:8,fontWeight:"900",letterSpacing:.8},
  editionValue:{fontSize:11,fontWeight:"900",marginTop:1},
  desktopNav:{flex:1,flexDirection:"row",justifyContent:"center",alignSelf:"stretch",gap:spacing.xs},
  desktopNavItem:{minHeight:layout.touchMin,justifyContent:"center",paddingHorizontal:spacing.md,borderBottomWidth:2,borderBottomColor:"transparent"},
  desktopNavText:{fontSize:14,fontWeight:"800"},
  headerActions:{marginLeft:"auto",flexDirection:"row",gap:spacing.xs,flexShrink:0},
  actionButton:{minHeight:layout.touchMin,justifyContent:"center",paddingHorizontal:10,borderWidth:1,borderRadius:radius.sm},
  premiumAction:{borderColor:"transparent"},
  actionText:{fontSize:12,fontWeight:"900"},
  searchIconButton:{marginLeft:"auto",width:layout.touchMin,height:layout.touchMin,alignItems:"center",justifyContent:"center",borderRadius:radius.sm},
  screenHeading:{paddingTop:spacing.xl,paddingBottom:spacing.sm},
  screenTitle:{fontSize:type.screen,lineHeight:38,fontWeight:"900",letterSpacing:-0.7},
  section:{marginTop:spacing.section},
  sectionHeader:{flexDirection:"row",alignItems:"flex-end",justifyContent:"space-between",flexWrap:"wrap",marginBottom:spacing.lg,gap:spacing.md},
  sectionHeadingCopy:{gap:2,flex:1},
  sectionEyebrow:{fontSize:10,fontWeight:"900",letterSpacing:1.1,textTransform:"uppercase"},
  sectionTitle:{fontSize:23,fontWeight:"900",letterSpacing:-0.4},
  sectionAction:{minHeight:layout.touchMin,justifyContent:"center"},
  sectionActionText:{fontSize:13,fontWeight:"800"},
  chip:{borderWidth:1,borderRadius:radius.sm,minHeight:layout.touchMin,maxWidth:"100%",paddingHorizontal:12,justifyContent:"center"},
  chipFocused:{borderWidth:2},
  chipText:{fontSize:13,fontWeight:"700",flexShrink:1},
  empty:{borderTopWidth:1,borderBottomWidth:1,paddingVertical:spacing.xxl,gap:spacing.sm},
  emptyTitle:{fontSize:20,fontWeight:"900"},
  emptyMessage:{fontSize:15,lineHeight:22,maxWidth:620},
  loading:{paddingVertical:spacing.xxl,gap:spacing.sm},
  skeletonWide:{height:18,width:"90%",borderRadius:radius.sm},
  skeletonMid:{height:18,width:"60%",borderRadius:radius.sm},
  loadingText:{fontSize:13},
  homeSkeleton:{width:"100%",gap:spacing.lg,paddingTop:spacing.sm},
  skeletonFilterRow:{flexDirection:"row",gap:spacing.lg,alignItems:"center",paddingVertical:spacing.sm},
  skeletonPill:{height:44,borderRadius:radius.sm,borderWidth:1},
  skeletonHero:{borderBottomWidth:1,paddingTop:spacing.md,paddingBottom:spacing.xl,gap:spacing.md},
  skeletonHeroMedia:{borderRadius:radius.sm},
  skeletonHeroBody:{justifyContent:"center"},
  skeletonLine:{borderRadius:4},
  skeletonAdSlot:{width:"100%",minHeight:194,borderTopWidth:1,borderBottomWidth:1,marginVertical:spacing.sm},
  skeletonGrid:{gap:spacing.md,marginTop:spacing.md},
  skeletonGridCard:{borderWidth:1,borderRadius:radius.md,overflow:"hidden"},
  skeletonCardMedia:{width:"100%",aspectRatio:16/9}
});
