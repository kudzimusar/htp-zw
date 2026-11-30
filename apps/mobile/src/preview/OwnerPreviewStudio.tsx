import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { HealthTimesBrand } from "../ui/Brand";
import { headingProps } from "../ui/a11y";

import {
  deriveHomepageCurationState,
  deriveEditionHomepageCurationState,
  mergeHomepageDistribution,
  mergeHomepageEditionDistribution,
  parseHomepagePlacement,
  type CuratedHomepageSectionKey,
  type NewsroomAssignment,
  type NewsroomMediaAsset,
  type NewsroomMediaMetadataPatch,
  type NewsroomStory,
  type StoryMediaUsageType,
  type NewsroomVideo,
  type NewsroomVideoCreateInput,
  type NewsroomVideoPatch,
  type NewsroomLiveCoverage,
  type NewsroomLiveCoverageCreateInput,
  type NewsroomLiveCoveragePatch,
  type NewsroomLiveCoverageKind,
  type NewsroomLiveCoverageStatus,
  type NewsroomLiveUpdate,
  type NewsroomLiveUpdateCreateInput,
  type NewsroomSocialAccount,
  type NewsroomSocialDraftCreateInput,
  type NewsroomSocialPost,
  type NewsroomSocialPublicationAttempt,
  type NewsroomCampaign,
  type NewsroomCampaignCreateInput,
  type NewsroomCampaignPrepareSendResult,
  type NewsroomCampaignPurpose,
  type NewsroomCampaignStatus,
  type NewsroomContactSegment,
  type NewsroomPushAlert,
  type NewsroomPushAlertCategory,
  type NewsroomPushAlertCreateInput,
  type NewsroomPushAlertPatch,
  type NewsroomPushAlertPrepareResult,
  type NewsroomPushAlertStatus,
  type NewsroomPushDispatch,
  type NewsroomWhatsAppBroadcast,
  type NewsroomWhatsAppBroadcastCreateInput,
  type NewsroomWhatsAppBroadcastStatus,
  type NewsroomWhatsAppBroadcastType,
  type NewsroomAuthorItem,
  type NewsroomSectionItem
} from "../domain/models";

import { breakpoints, colors, radius, spacing } from "../theme/tokens";
import { resolveWorkflowStatus, StudioStoriesView } from "../ui/StudioStories";
import {
  isReviewWorkflowStatus,
  StudioReviewQueueView
} from "../ui/StudioReviewQueue";
import {
  ASSIGNMENT_STATUS_SEQUENCE,
  getNextAssignmentStatus,
  StudioPlanningBoardView
} from "../ui/StudioPlanningBoard";
import { StudioAssignmentsView } from "../ui/StudioCommunications";
import {
  computeCalendarSummaryMetrics,
  deriveEditorialCalendarItems,
  getCalendarEventKindLabel,
  StudioEditorialCalendarView
} from "../ui/StudioEditorialCalendar";
import { StudioHomepageView } from "../ui/StudioHomepage";
import { StudioMediaLibraryView } from "../ui/StudioMediaLibrary";
import { StudioVideoDeskView } from "../ui/StudioVideoDesk";
import { StudioLiveDeskView } from "../ui/StudioLiveDesk";
import {
  StudioSocialDeskView,
  formatPublishPrepareFeedback
} from "../ui/StudioSocialDesk";
import { StudioNewsletterDeskView } from "../ui/StudioNewsletterDesk";
import { StudioPushAlertDeskView } from "../ui/StudioPushAlertDesk";
import { StudioWhatsAppDeskView } from "../ui/StudioWhatsAppDesk";
import { StudioAnalyticsDeskView } from "../ui/StudioAnalyticsDesk";
import { StudioAudienceDeskView } from "../ui/StudioAudienceDesk";
import { StudioSearchGrowthDeskView } from "../ui/StudioSearchGrowthDesk";
import { StudioStaffRolesDeskView, type StaffDeskTab } from "../ui/StudioStaffRolesDesk";
import { StudioAdvertisingDeskView, type AdvertisingDeskTab } from "../ui/StudioAdvertisingDesk";
import { StudioSubscribersDeskView } from "../ui/StudioSubscribersDesk";
import { StudioPremiumDeskView } from "../ui/StudioPremiumDesk";
import { StudioAiDeskPresentation } from "../ui/StudioAiDesk";
import { StudioAuthorsDeskView } from "../ui/StudioAuthorsDesk";
import { StudioSettingsDeskView } from "../ui/StudioSettingsDesk";
import { StudioFinanceDeskView, type FinanceTab } from "../ui/StudioFinanceDesk";
import {
  OWNER_PREVIEW_DOMAINS as OWNER_PREVIEW_DOMAIN_DATA,
  getOwnerPreviewDomainForModuleKey,
  getOwnerPreviewDomainForPath,
  isOwnerPreviewDomainAllowed,
  OWNER_PREVIEW_NOTICE_SUBTITLE,
  OWNER_PREVIEW_UNAVAILABLE_MESSAGE,
  OWNER_PREVIEW_WATERMARK,
  OWNER_PREVIEW_PERSONAS,
  type OwnerPreviewPersona,
  PREVIEW_PUBLIC_AUTHORS,
  PREVIEW_STAFF_DIRECTORY,
  buildPreviewAssignments,
  buildPreviewMediaAssets,
  buildPreviewStories,
  buildPreviewVideos,
  buildPreviewLiveCoverage,
  buildPreviewLiveUpdates,
  buildPreviewSocialAccounts,
  buildPreviewSocialPosts,
  buildPreviewSocialAttempts,
  buildPreviewContactSegments,
  buildPreviewCampaigns,
  buildPreviewCampaignPrepareSendResult,
  buildPreviewPushAlerts,
  buildPreviewPushAlertPrepareResult,
  buildPreviewPushDispatches,
  buildPreviewPushDispatchResult,
  buildPreviewWhatsAppBroadcasts,
  buildPreviewWhatsAppDispatchResult,
  buildPreviewEditorialIntelligence,
  buildPreviewGrowthIntelligence,
  buildPreviewAudienceIntelligence,
  buildPreviewStaffOperationsDirectory,
  buildPreviewAdvertisingOverview,
  buildPreviewSubscribersDirectory,
  buildPreviewPremiumOperationsOverview,
  buildPreviewAiAssistOverview,
  buildPreviewCitationsDirectory,
  buildPreviewAuthorsDirectory,
  buildPreviewTaxonomyDirectory,
  buildPreviewPlatformSettingsOverview,
  buildPreviewFinanceOverview,
  buildPreviewFinanceStatements,
  buildPreviewReceivablesAging,
  buildPreviewInvoices,
  buildPreviewPayments,
  buildPreviewExpenses,
  buildPreviewCommercialOrders,
  buildPreviewCustomers,
  buildPreviewTrialBalance,
  buildPreviewProfitAndLoss,
  buildPreviewBalanceSheet,
  buildPreviewJournals,
  OWNER_PREVIEW_REFERENCE_MS,
  isOwnerPreviewEnabled,
  type OwnerPreviewModuleKey
} from "./newsroomPreviewData";
import { OwnerPreviewStoryWorkspace } from "./OwnerPreviewStoryWorkspace";
import { STORY_WORKSPACE_TABS } from "../ui/StudioStoryWorkspace";
import { readPersonaFromSearch, resolveOwnerPreviewPersonaId } from "./personaQuery";

export { readPersonaFromSearch, resolveOwnerPreviewPersonaId };

export const OWNER_PREVIEW_DOMAINS = OWNER_PREVIEW_DOMAIN_DATA;

type OwnerPreviewNavigationTarget =
  | string
  | {
      pathname: string;
      params?: Record<string, string>;
    };

interface OwnerPreviewNavigationContextValue {
  activePersona: OwnerPreviewPersona;
  previewNavigate: (target: OwnerPreviewNavigationTarget) => boolean;
  selectPersona: (personaId: string) => void;
}

const OwnerPreviewNavigationContext =
  createContext<OwnerPreviewNavigationContextValue | null>(null);

function useOwnerPreviewNavigation() {
  const context = useContext(OwnerPreviewNavigationContext);
  if (!context) {
    throw new Error("Owner Preview navigation must render inside OwnerPreviewShell.");
  }
  return context;
}

let hasOwnerPreviewClientHydrated = false;

export function OwnerPreviewShell({
  activeKey,
  title,
  subtitle,
  children
}: {
  activeKey: OwnerPreviewModuleKey;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const { persona: personaParam } = useLocalSearchParams<{ persona?: string }>();
  const { width } = useWindowDimensions();
  const [hasHydrated, setHasHydrated] = useState(
    () => Platform.OS !== "web" || hasOwnerPreviewClientHydrated
  );
  const isDesktop = hasHydrated && width >= breakpoints.desktop;
  const enabled = isOwnerPreviewEnabled();
  const initialPersonaId =
    Platform.OS !== "web" || hasOwnerPreviewClientHydrated
      ? resolveOwnerPreviewPersonaId(personaParam)
      : "owner";

  const [selectedPersonaId, setSelectedPersonaId] =
    useState<string>(initialPersonaId);
  const [roleAlert, setRoleAlert] = useState<string | null>(null);

  useEffect(() => {
    hasOwnerPreviewClientHydrated = true;
    setHasHydrated(true);
    if (Platform.OS === "web" && typeof window !== "undefined") {
      const fromUrl = readPersonaFromSearch(window.location.search);
      const nextPersona = resolveOwnerPreviewPersonaId(fromUrl ?? personaParam);
      setSelectedPersonaId((prev) => (prev === nextPersona ? prev : nextPersona));
      const onPopState = () => {
        const popPersona = resolveOwnerPreviewPersonaId(
          readPersonaFromSearch(window.location.search)
        );
        setSelectedPersonaId(popPersona);
        setRoleAlert(null);
      };
      window.addEventListener("popstate", onPopState);
      return () => window.removeEventListener("popstate", onPopState);
    }
    return undefined;
  }, []);

  useEffect(() => {
    if (!hasHydrated) return;
    const fromUrl =
      Platform.OS === "web" && typeof window !== "undefined"
        ? readPersonaFromSearch(window.location.search)
        : null;
    const nextPersona = resolveOwnerPreviewPersonaId(fromUrl ?? personaParam);
    setSelectedPersonaId((prev) => (prev === nextPersona ? prev : nextPersona));
  }, [hasHydrated, personaParam]);

  const activePersona: OwnerPreviewPersona = useMemo(() => {
    return (
      OWNER_PREVIEW_PERSONAS.find((persona) => persona.id === selectedPersonaId) ??
      OWNER_PREVIEW_PERSONAS[0]!
    );
  }, [selectedPersonaId]);

  const activeDomain = useMemo(
    () => getOwnerPreviewDomainForModuleKey(activeKey),
    [activeKey]
  );
  const currentRouteAllowed =
    !activeDomain || isOwnerPreviewDomainAllowed(activePersona, activeDomain.key);

  const selectPersona = useCallback(
    (personaId: string) => {
      const nextPersona = OWNER_PREVIEW_PERSONAS.find(
        (persona) => persona.id === personaId
      );
      if (!nextPersona) return;
      setSelectedPersonaId(nextPersona.id);
      setRoleAlert(null);
      if (Platform.OS === "web" && typeof window !== "undefined" && window.history) {
        try {
          const url = new URL(window.location.href);
          url.searchParams.set("persona", nextPersona.id);
          if (url.toString() !== window.location.href) {
            window.history.pushState(
              { persona: nextPersona.id },
              "",
              url.toString()
            );
          }
          return;
        } catch {
          // fall through to router.setParams
        }
      }
      router.setParams({ persona: nextPersona.id });
    },
    [router]
  );

  const previewNavigate = useCallback(
    (target: OwnerPreviewNavigationTarget) => {
      const pathname = typeof target === "string" ? target : target.pathname;
      const targetDomain = getOwnerPreviewDomainForPath(pathname);

      if (
        targetDomain &&
        !isOwnerPreviewDomainAllowed(activePersona, targetDomain.key)
      ) {
        setRoleAlert(
          `Role Boundary: '${activePersona.role}' does not have authority for ${targetDomain.shortTitle}. Choose an allowed workspace or switch persona.`
        );
        return false;
      }

      setRoleAlert(null);
      const targetParams = typeof target === "string" ? {} : target.params ?? {};
      router.push({
        pathname,
        params: { ...targetParams, persona: selectedPersonaId }
      } as never);
      return true;
    },
    [activePersona, router, selectedPersonaId]
  );

  const navigationValue = useMemo(
    () => ({ activePersona, previewNavigate, selectPersona }),
    [activePersona, previewNavigate, selectPersona]
  );

  if (!enabled) {
    return (
      <View
        style={styles.unavailableScreen}
        testID="owner-preview-unavailable-screen"
      >
        <View style={styles.unavailableCard}>
          <Text style={styles.unavailableKicker}>ACCESS RESTRICTED</Text>
          <Text style={styles.unavailableTitle}>
            {OWNER_PREVIEW_UNAVAILABLE_MESSAGE}
          </Text>
          <Text style={styles.unavailableBody}>
            This route requires explicit non-production preview authorization (
            EXPO_PUBLIC_HEALTHTIMES_OWNER_PREVIEW=1 in a non-production build).
          </Text>
        </View>
      </View>
    );
  }

  return (
    <OwnerPreviewNavigationContext.Provider value={navigationValue}>
      <View style={styles.pageRoot} testID={`owner-preview-shell-${activeKey}`}>
      {/* Persistent Watermark Banner (Sections 3 & 26) */}
      <View style={styles.watermarkBanner} testID="owner-preview-watermark-banner">
        <View style={styles.watermarkTopRow}>
          <Text style={styles.watermarkPrimaryText}>
            {OWNER_PREVIEW_WATERMARK}
          </Text>
          <View style={styles.watermarkPillsRow}>
            <View style={styles.watermarkPill}>
              <Text style={styles.watermarkPillText}>OWNER VISUAL PREVIEW</Text>
            </View>
            <View style={styles.watermarkPill}>
              <Text style={styles.watermarkPillText}>
                SAMPLE PRESENTATION DATA
              </Text>
            </View>
            <View style={styles.watermarkPill}>
              <Text style={styles.watermarkPillText}>WRITES DISABLED</Text>
            </View>
          </View>
        </View>
        <Text style={styles.watermarkSubtitle}>
          {OWNER_PREVIEW_NOTICE_SUBTITLE}
        </Text>
      </View>

      {/* Role Persona Switcher Bar */}
      <View style={styles.personaBar}>
        <View style={styles.personaBarHeader}>
          <Text style={styles.personaBarLabel}>ROLE PERSONA SWITCHER</Text>
          <Text style={styles.personaBarSub}>
            Inspect Newsroom OS through the eyes of different staff roles and verify permission boundaries
          </Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.personaPillsRow}
        >
          {OWNER_PREVIEW_PERSONAS.map((p) => {
            const isSelected = p.id === selectedPersonaId;
            return (
              <Pressable
                key={p.id}
                style={[styles.personaPill, isSelected && styles.personaPillActive]}
                onPress={() => selectPersona(p.id)}
                accessibilityRole="button"
                accessibilityLabel={`Switch preview persona to ${p.role}`}
                accessibilityState={{ selected: isSelected }}
                aria-pressed={isSelected}
              >
                <View
                  style={[
                    styles.personaPillAvatar,
                    isSelected && styles.personaPillAvatarActive
                  ]}
                >
                  <Text
                    style={[
                      styles.personaPillAvatarText,
                      isSelected && styles.personaPillAvatarTextActive
                    ]}
                  >
                    {p.initials}
                  </Text>
                </View>
                <View>
                  <Text
                    style={[
                      styles.personaPillName,
                      isSelected && styles.personaPillNameActive
                    ]}
                  >
                    {p.name}
                  </Text>
                  <Text
                    style={[
                      styles.personaPillRole,
                      isSelected && styles.personaPillRoleActive
                    ]}
                  >
                    {p.role}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Active Persona Banner & Boundary Alert */}
      {roleAlert && (
        <View style={styles.roleAlertBox}>
          <Text style={styles.roleAlertTitle}>ROLE BOUNDARY ENFORCED</Text>
          <Text style={styles.roleAlertText}>{roleAlert}</Text>
        </View>
      )}

      {/* Top Brand Masthead */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.brandKicker}>
            HEALTHTIMES NEWSROOM OS · 7 OPERATING DOMAINS
          </Text>
          <HealthTimesBrand inverse studio />
        </View>
        <View style={styles.headerRightRow}>
          <Pressable
            style={styles.headerActionBtn}
            onPress={() => previewNavigate("/owner-preview/studio/create-edit")}
            accessibilityRole="button"
            accessibilityLabel="Open story workspace"
          >
            <Text style={styles.headerActionBtnText}>+ Open Story Workspace</Text>
          </Pressable>
        </View>
      </View>

      {/* Mobile / Tablet 7-Domain Horizontal Navigation */}
      {!isDesktop ? (
        <View style={styles.mobileNavWrapper}>
          <ScrollView
            horizontal
            style={styles.mobileNavScroll}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.mobileNavRow}
          >
            {OWNER_PREVIEW_DOMAINS.map((domain) => {
              const isDomainAllowed = isOwnerPreviewDomainAllowed(activePersona, domain.key);
              return (
                <View key={domain.key} style={styles.mobileDomainSection}>
                  <Text style={styles.mobileDomainLabel}>
                    {domain.shortTitle} {!isDomainAllowed && "🔒"}
                  </Text>
                  <View style={styles.mobileDomainPills}>
                    {domain.items.map((item) => {
                      const active = item.key === activeKey;
                      return (
                        <Pressable
                          key={item.key}
                          style={[
                            styles.mobileNavPill,
                            active && styles.mobileNavPillActive,
                            !isDomainAllowed && styles.mobileNavPillLocked
                          ]}
                          onPress={() => previewNavigate(item.path)}
                          accessibilityRole="button"
                          accessibilityLabel={`Open ${item.label}`}
                          accessibilityState={{ selected: active }}
                          testID={`owner-preview-nav-mobile-${item.key}`}
                        >
                          <Text
                            style={[
                              styles.mobileNavPillText,
                              active && styles.mobileNavPillTextActive,
                              !isDomainAllowed && styles.mobileNavPillTextLocked
                            ]}
                          >
                            {item.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Main Content Layout */}
      <View style={styles.bodyLayout}>
        {isDesktop ? (
          <View style={styles.sidebar} testID="owner-preview-sidebar">
            {/* Staff Identity Card with Persona Avatar */}
            <View style={styles.identityCard}>
              <View style={styles.identityRow}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{activePersona.initials}</Text>
                </View>
                <View style={styles.identityInfo}>
                  <Text style={styles.identityName} numberOfLines={1}>
                    {activePersona.name}
                  </Text>
                  <Text style={styles.identityHandle} numberOfLines={1}>
                    @{activePersona.handle} • {activePersona.desk}
                  </Text>
                </View>
              </View>

              <View style={styles.badgeRow}>
                <View style={styles.roleBadge}>
                  <Text style={styles.roleBadgeText}>{activePersona.role.toUpperCase()}</Text>
                </View>
              </View>

              <Text style={styles.personaScopeText}>{activePersona.description}</Text>
            </View>

            {/* 7-Domain Grouped Sidebar Navigation */}
            <ScrollView style={styles.sidebarScroll} showsVerticalScrollIndicator={false}>
              {OWNER_PREVIEW_DOMAINS.map((domain) => {
                const isDomainAllowed = isOwnerPreviewDomainAllowed(activePersona, domain.key);
                return (
                  <View key={domain.key} style={styles.domainSection}>
                    <View style={styles.domainHeader}>
                      <Text
                        style={[
                          styles.domainTitle,
                          !isDomainAllowed && styles.domainTitleLocked
                        ]}
                      >
                        {domain.title}
                      </Text>
                      {!isDomainAllowed && (
                        <Text style={styles.domainLockedBadge}>RESTRICTED</Text>
                      )}
                    </View>

                    <View style={styles.domainItems}>
                      {domain.items.map((item) => {
                        const active = item.key === activeKey;
                        return (
                          <Pressable
                            key={item.key}
                            style={[
                              styles.sidebarNavItem,
                              active && styles.sidebarNavItemActive,
                              !isDomainAllowed && styles.sidebarNavItemLocked
                            ]}
                            onPress={() => previewNavigate(item.path)}
                            accessibilityRole="button"
                            accessibilityLabel={`Open ${item.label}`}
                            accessibilityState={{ selected: active }}
                            testID={`owner-preview-nav-${item.key}`}
                          >
                            <Text
                              style={[
                                styles.sidebarNavText,
                                active && styles.sidebarNavTextActive,
                                !isDomainAllowed && styles.sidebarNavTextLocked
                              ]}
                            >
                              {item.label}
                            </Text>
                            {!isDomainAllowed && (
                              <Text style={styles.itemLockIcon}>🔒</Text>
                            )}
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.sidebarSafetyCard}>
              <Text style={styles.sidebarSafetyTitle}>
                PREVIEW ISOLATION GUARD
              </Text>
              <Text style={styles.sidebarSafetyBody}>
                All stories, invoices, staff, assignments, and schedules shown here are
                non-persistent sample records.
              </Text>
            </View>
          </View>
        ) : null}

        <ScrollView
          style={styles.mainScroll}
          contentContainerStyle={styles.mainContainer}
        >
          <View style={styles.moduleHeaderCard}>
            <Text style={styles.moduleKicker}>
              OWNER VISUAL PREVIEW · SAMPLE PRESENTATION DATA · WRITES DISABLED
            </Text>
            <Text {...headingProps(1)} style={styles.moduleTitle}>{title}</Text>
            <Text style={styles.moduleSubtitle}>{subtitle}</Text>
          </View>

          {currentRouteAllowed ? (
            children
          ) : (
            <View
              style={styles.roleAlertBox}
              testID="owner-preview-current-module-restricted"
            >
              <Text {...headingProps(2)} style={styles.roleAlertTitle}>WORKSPACE RESTRICTED</Text>
              <Text style={styles.roleAlertText}>
                {activePersona.role} does not have Preview access to{" "}
                {activeDomain?.shortTitle ?? "this workspace"}. Choose an
                allowed workspace or switch persona.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
      </View>
    </OwnerPreviewNavigationContext.Provider>
  );
}

/**
 * 1. TODAY DASHBOARD (`/owner-preview/studio`)
 * Genuine operational Newsroom Today view with zero programme archaeology (Sections 11, 12, 13).
 */
export function OwnerPreviewTodayDashboard() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const stories = useMemo(() => buildPreviewStories(), []);
  const assignments = useMemo(() => buildPreviewAssignments(), []);
  const calendarItems = useMemo(
    () => deriveEditorialCalendarItems(stories, assignments),
    [stories, assignments]
  );
  const calendarMetrics = useMemo(
    () => computeCalendarSummaryMetrics(calendarItems),
    [calendarItems]
  );

  const reviewStories = useMemo(
    () =>
      stories.filter((s) => isReviewWorkflowStatus(resolveWorkflowStatus(s))),
    [stories]
  );

  const urgentAssignments = useMemo(
    () =>
      assignments.filter(
        (a) => a.status !== "Complete" && a.priority === "Urgent"
      ),
    [assignments]
  );

  const assignmentStageCounts = useMemo(() => {
    return ASSIGNMENT_STATUS_SEQUENCE.map((status) => ({
      status,
      count: assignments.filter((a) => a.status === status).length
    }));
  }, [assignments]);

  const todayAndOverdueItems = useMemo(
    () =>
      calendarItems
        .filter(
          (item) =>
            item.isOverdue ||
            item.horizonBucket === "today" ||
            item.horizonBucket === "tomorrow"
        )
        .slice(0, 6),
    [calendarItems]
  );

  return (
    <View style={styles.sectionStack} testID="owner-preview-today-dashboard">
      {/* Section 1: Attention Strip */}
      <View style={styles.card}>
        <Text {...headingProps(2)} style={styles.cardSectionKicker}>
          1. ATTENTION · IMMEDIATE DESK PRIORITIES
        </Text>
        <View style={styles.metricsGrid}>
          <Pressable
            style={[styles.metricBox, styles.metricBoxAlert]}
            onPress={() => previewNavigate("/owner-preview/studio/calendar")}
          >
            <Text style={styles.metricValueAlert}>
              {calendarMetrics.overdueDeadlinesCount}
            </Text>
            <Text style={styles.metricLabel}>Overdue Deadlines</Text>
            <Text style={styles.metricHint}>Stories & assignments past due</Text>
          </Pressable>

          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/review-queue")}
          >
            <Text style={styles.metricValue}>{reviewStories.length}</Text>
            <Text style={styles.metricLabel}>Stories in Review Queue</Text>
            <Text style={styles.metricHint}>
              Submitted, Fact check, Clinical, Copy & Editor gates
            </Text>
          </Pressable>

          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/planning")}
          >
            <Text style={styles.metricValue}>{urgentAssignments.length}</Text>
            <Text style={styles.metricLabel}>Urgent Assignments</Text>
            <Text style={styles.metricHint}>Active high-priority desk briefs</Text>
          </Pressable>

          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/calendar")}
          >
            <Text style={styles.metricValue}>
              {calendarMetrics.scheduledPublicationsCount}
            </Text>
            <Text style={styles.metricLabel}>Scheduled Publications</Text>
            <Text style={styles.metricHint}>Locked for upcoming release</Text>
          </Pressable>
        </View>
      </View>

      {/* Section 2: Quick Actions */}
      <View style={styles.card}>
        <Text {...headingProps(2)} style={styles.cardSectionKicker}>
          2. QUICK ACTIONS · DAILY NEWSROOM OPERATIONS
        </Text>
        <View style={styles.quickActionRow}>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/create-edit")}
          >
            <Text style={styles.primaryBtnText}>Open Story Workspace</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/review-queue")}
          >
            <Text style={styles.secondaryBtnText}>Triage Review Queue</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/planning")}
          >
            <Text style={styles.secondaryBtnText}>Open News Budget & Planning</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/assignments")}
          >
            <Text style={styles.secondaryBtnText}>My Assignments</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/calendar")}
          >
            <Text style={styles.secondaryBtnText}>Editorial Calendar</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/stories")}
          >
            <Text style={styles.secondaryBtnText}>All Stories Index</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => previewNavigate("/owner-preview/studio/homepage")}
          >
            <Text style={styles.secondaryBtnText}>Homepage Curation</Text>
          </Pressable>
        </View>
      </View>

      {/* Section 3: Today's Schedule & Deadlines */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text {...headingProps(2)} style={styles.cardSectionKicker}>
            3. TODAY’S SCHEDULE · DEADLINES & SCHEDULED PUBLICATIONS
          </Text>
          <Pressable
            onPress={() => previewNavigate("/owner-preview/studio/calendar")}
          >
            <Text style={styles.linkText}>Open Full Calendar →</Text>
          </Pressable>
        </View>
        <View style={styles.listStack}>
          {todayAndOverdueItems.map((item) => (
            <View key={item.id} style={styles.rowCard}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={styles.badgeRow}>
                  <View
                    style={[
                      styles.badge,
                      item.isOverdue ? styles.badgeDanger : styles.badgeInfo
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        item.isOverdue
                          ? styles.badgeTextDanger
                          : styles.badgeTextInfo
                      ]}
                    >
                      {item.isOverdue
                        ? "OVERDUE"
                        : item.horizonBucket.toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.badgeNeutral}>
                    <Text style={styles.badgeTextNeutral}>
                      {getCalendarEventKindLabel(item.eventKind)}
                    </Text>
                  </View>
                  {item.desk ? (
                    <View style={styles.badgeNeutral}>
                      <Text style={styles.badgeTextNeutral}>{item.desk}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.rowTitle}>{item.title}</Text>
                <Text style={styles.rowMeta}>
                  {item.eventKind === "scheduled_publication"
                    ? `Scheduled: ${item.timestamp.slice(0, 16).replace("T", " ")} UTC`
                    : `Deadline: ${item.timestamp.slice(0, 16).replace("T", " ")} UTC`}
                </Text>
              </View>

              <Pressable
                style={styles.secondaryBtn}
                onPress={() =>
                  previewNavigate(
                    item.storyId
                      ? {
                          pathname: "/owner-preview/studio/create-edit",
                          params: { storyId: item.storyId }
                        }
                      : "/owner-preview/studio/assignments"
                  )
                }
              >
                <Text style={styles.secondaryBtnText}>
                  {item.storyId ? "View Story →" : "View Assignment →"}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
      </View>

      {/* Section 4: Planning & Assignment Summary */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text {...headingProps(2)} style={styles.cardSectionKicker}>
            4. PLANNING SUMMARY · NEWS BUDGET ASSIGNMENTS BY STAGE
          </Text>
          <Pressable
            onPress={() => previewNavigate("/owner-preview/studio/planning")}
          >
            <Text style={styles.linkText}>Open Planning Board →</Text>
          </Pressable>
        </View>
        <View style={styles.stageGrid}>
          {assignmentStageCounts.map((item) => (
            <Pressable
              key={item.status}
              style={styles.stageChipCard}
              onPress={() => previewNavigate("/owner-preview/studio/planning")}
            >
              <Text style={styles.stageChipCount}>{item.count}</Text>
              <Text style={styles.stageChipLabel}>{item.status}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Section 5: Executive Performance & Commercial Snapshot */}
      <View style={styles.card} testID="owner-preview-executive-snapshot">
        <View style={styles.cardHeaderRow}>
          <Text {...headingProps(2)} style={styles.cardSectionKicker}>
            5. EXECUTIVE PERFORMANCE & COMMERCIAL SNAPSHOT · SAMPLE OVERVIEW
          </Text>
          <Pressable
            onPress={() => previewNavigate("/owner-preview/studio/analytics")}
          >
            <Text style={styles.linkText}>Open Analytics & Intelligence →</Text>
          </Pressable>
        </View>
        <View style={styles.metricsGrid}>
          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/analytics")}
          >
            <Text style={styles.metricValue}>5,789</Text>
            <Text style={styles.metricLabel}>What Is Performing</Text>
            <Text style={styles.metricHint}>Published stories · 17 multi-channel dispatches</Text>
          </Pressable>

          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/advertising")}
          >
            <Text style={styles.metricValue}>3 Active</Text>
            <Text style={styles.metricLabel}>Commercial Campaigns</Text>
            <Text style={styles.metricHint}>1 campaign pending approval · 4 placements</Text>
          </Pressable>

          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/subscribers")}
          >
            <Text style={styles.metricValue}>395</Text>
            <Text style={styles.metricLabel}>Active Subscribers</Text>
            <Text style={styles.metricHint}>184 Premium entitled · 1,420 newsletter opt-ins</Text>
          </Pressable>

          <Pressable
            style={styles.metricBox}
            onPress={() => previewNavigate("/owner-preview/studio/finance")}
          >
            <Text style={styles.metricValue}>USD 2,080</Text>
            <Text style={styles.metricLabel}>Operating Cash Net (Sample)</Text>
            <Text style={styles.metricHint}>USD 3,410 billed · USD 1,285 open receivables</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

/**
 * 2. STORIES INDEX (`/owner-preview/studio/stories`)
 * Thin preview adapter rendering shared `StudioStoriesView` with sample stories.
 */
export function OwnerPreviewStoriesView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());

  return (
    <View style={styles.sectionStack} testID="owner-preview-stories-view">
      <View style={styles.previewNoticeBanner}>
        <Text style={styles.previewNoticeText}>
          Preview state only — not saved. Editorial story hub rendered with sample stories.
        </Text>
      </View>
      <StudioStoriesView
        stories={stories}
        authors={PREVIEW_PUBLIC_AUTHORS}
        loading={false}
        error={null}
        canCreate={true}
        onRefresh={() => {}}
        onOpenReviewQueue={() =>
          previewNavigate("/owner-preview/studio/review-queue" as never)
        }
        onOpenStory={(storyId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
        onCreateStory={() =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId: "new" }
          } as never)
        }
      />
    </View>
  );
}

/**
 * 3. REVIEW QUEUE (`/owner-preview/studio/review-queue`)
 * Thin preview adapter rendering shared `StudioReviewQueueView` with sample stories.
 */
export function OwnerPreviewReviewQueueView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());

  return (
    <View style={styles.sectionStack} testID="owner-preview-review-queue-view">
      <View style={styles.previewNoticeBanner}>
        <Text style={styles.previewNoticeText}>
          Preview state only — not saved. Editorial review queue rendered with sample stories.
        </Text>
      </View>
      <StudioReviewQueueView
        stories={stories}
        loading={false}
        error={null}
        authors={PREVIEW_PUBLIC_AUTHORS}
        onRefresh={() => {}}
        onOpenWorkspace={(storyId: string) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
        onSwitchToStories={() =>
          previewNavigate("/owner-preview/studio/stories" as never)
        }
      />
    </View>
  );
}

/**
 * 4. PLANNING / NEWS BUDGET (`/owner-preview/studio/planning`)
 * Thin preview adapter rendering shared `StudioPlanningBoardView` with sample assignments.
 */
export function OwnerPreviewPlanningView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());
  const [assignments, setAssignments] = useState<NewsroomAssignment[]>(() =>
    buildPreviewAssignments()
  );
  const [notice, setNotice] = useState<string | null>(
    "Preview state only — not saved. Newsroom planning board rendered with sample assignment data (writes disabled)."
  );

  return (
    <View style={styles.sectionStack} testID="owner-preview-planning-view">
      {notice ? (
        <View style={styles.previewNoticeBanner} testID="preview-planning-notice">
          <Text style={styles.previewNoticeText}>{notice}</Text>
        </View>
      ) : null}
      <StudioPlanningBoardView
        nowMs={OWNER_PREVIEW_REFERENCE_MS}
        authorityMode="manager"
        canCreate={true}
        assignmentsData={assignments}
        assignmentsLoading={false}
        assignmentsError={null}
        staffData={PREVIEW_STAFF_DIRECTORY}
        staffLoading={false}
        staffError={null}
        storiesData={stories}
        canProgressAssignmentItem={() => true}
        onRefresh={() => {}}
        onCreateAssignment={async (payload) => {
          const created: NewsroomAssignment = {
            id: `preview-assignment-${Date.now()}`,
            storyId: payload.storyId ?? null,
            title: payload.title,
            reporterStaffId: payload.reporterStaffId,
            assignedEditorStaffId: payload.assignedEditorStaffId ?? null,
            desk: payload.desk ?? null,
            deadlineAt: payload.deadlineAt ?? null,
            priority: payload.priority ?? "Normal",
            notes: payload.notes ?? null,
            status: "Assigned",
            assignedBy: "00000000-0000-4000-8000-000000000201",
            updatedAt: new Date().toISOString()
          };
          setAssignments((prev) => [created, ...prev]);
          setNotice(`Preview state only: Simulated creating assignment "${created.title}".`);
        }}
        onProgressAssignment={async (assignment) => {
          const next = getNextAssignmentStatus(assignment.status);
          if (!next) return;
          setAssignments((prev) =>
            prev.map((a) =>
              a.id === assignment.id
                ? { ...a, status: next, updatedAt: new Date().toISOString() }
                : a
            )
          );
          setNotice(`Preview state only: Simulated progressing "${assignment.title}" to ${next}.`);
        }}
        onOpenStoryWorkspace={(storyId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
        onOpenDiscussion={(assignmentId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/assignments",
            params: { assignmentId }
          } as never)
        }
        onOpenMyAssignments={() =>
          previewNavigate("/owner-preview/studio/assignments" as never)
        }
      />
    </View>
  );
}

/**
 * 5. MY ASSIGNMENTS (`/owner-preview/studio/assignments`)
 * Thin preview adapter rendering shared `StudioAssignmentsView` with sample assignments.
 */
export function OwnerPreviewAssignmentsView({
  targetAssignmentId
}: {
  targetAssignmentId?: string | null;
} = {}) {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const searchParams = useLocalSearchParams<{ assignmentId?: string }>();
  const initialTarget =
    Platform.OS !== "web" || hasOwnerPreviewClientHydrated
      ? targetAssignmentId ?? searchParams?.assignmentId ?? null
      : null;
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(initialTarget);
  const [assignments, setAssignments] = useState<NewsroomAssignment[]>(() =>
    buildPreviewAssignments()
  );
  const [notice, setNotice] = useState<string>(
    initialTarget
      ? `Focused targeted assignment: ${initialTarget} (discussion context active).`
      : "Preview state only — not saved. Newsroom assignments rendered with sample data (writes disabled)."
  );

  useEffect(() => {
    const nextTarget = targetAssignmentId ?? searchParams?.assignmentId ?? null;
    if (nextTarget && nextTarget !== selectedAssignmentId) {
      setSelectedAssignmentId(nextTarget);
      setNotice(`Focused targeted assignment: ${nextTarget} (discussion context active).`);
    }
  }, [targetAssignmentId, searchParams?.assignmentId, selectedAssignmentId]);

  return (
    <View style={styles.sectionStack} testID="owner-preview-assignments-view">
      <View style={styles.previewNoticeBanner} testID="preview-assignments-notice">
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioAssignmentsView
        assignments={assignments}
        selectedAssignmentId={selectedAssignmentId}
        onSelectAssignment={setSelectedAssignmentId}
        loading={false}
        error={null}
        canAdvanceAssignment={() => true}
        onAdvanceAssignment={async (item) => {
          const next = getNextAssignmentStatus(item.status);
          if (!next) return;
          setAssignments((prev) =>
            prev.map((a) =>
              a.id === item.id
                ? { ...a, status: next, updatedAt: new Date().toISOString() }
                : a
            )
          );
          setNotice(`Preview state only: Simulated advancing "${item.title}" to ${next}.`);
        }}
        onOpenDiscussion={(assignmentId) => {
          setSelectedAssignmentId(assignmentId);
          setNotice(`Targeted discussion context focused for assignment ${assignmentId} in preview memory.`);
        }}
        onOpenStory={(storyId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
      />
    </View>
  );
}

/**
 * 6. EDITORIAL CALENDAR / AGENDA (`/owner-preview/studio/calendar`)
 * Thin preview adapter rendering shared `StudioEditorialCalendarView` with sample events.
 */
export function OwnerPreviewCalendarView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());
  const [assignments] = useState<NewsroomAssignment[]>(() =>
    buildPreviewAssignments()
  );

  return (
    <View style={styles.sectionStack} testID="owner-preview-calendar-view">
      <View style={styles.previewNoticeBanner}>
        <Text style={styles.previewNoticeText}>
          Preview state only — not saved. Editorial calendar rendered with sample schedule data (writes disabled).
        </Text>
      </View>
      <StudioEditorialCalendarView
        storiesData={stories}
        storiesError={null}
        assignmentsData={assignments}
        assignmentsError={null}
        isWorkloadLoading={false}
        canOpenPlanning={true}
        onRefresh={() => {}}
        onOpenStory={(storyId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
        onOpenAssignment={(assignmentId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/assignments",
            params: { assignmentId }
          } as never)
        }
        onOpenPlanning={() => previewNavigate("/owner-preview/studio/planning" as never)}
        onOpenMyAssignments={() =>
          previewNavigate("/owner-preview/studio/assignments" as never)
        }
        onOpenStories={() => previewNavigate("/owner-preview/studio/stories" as never)}
        isOwnerPreview={true}
      />
    </View>
  );
}

export function OwnerPreviewHomepageView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [stories, setStories] = useState<NewsroomStory[]>(() => buildPreviewStories());
  const [presentationScope, setPresentationScope] = useState<"global" | "edition">("global");
  const [selectedEditionSlug, setSelectedEditionSlug] = useState<string>("zimbabwe");
  const [notice, setNotice] = useState<string>(
    "Preview state only — not saved. Shared presentation view StudioHomepageView rendered with sample data (writes disabled)."
  );

  const curationState = useMemo(() => {
    if (presentationScope === "edition") {
      return deriveEditionHomepageCurationState(stories, selectedEditionSlug);
    }
    return deriveHomepageCurationState(stories);
  }, [stories, presentationScope, selectedEditionSlug]);

  const handleSetHero = (storyId: string) => {
    if (presentationScope === "edition") {
      setStories((prev) =>
        prev.map((s) => {
          if (s.id === storyId) {
            const nextDist = mergeHomepageEditionDistribution(
              s.distribution as Record<string, unknown> | null,
              selectedEditionSlug,
              { section: "hero", rank: 1, active: true }
            );
            return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
          }
          const edDist = (s.distribution as { editions?: Record<string, { homepage?: unknown }> } | null)
            ?.editions?.[selectedEditionSlug]?.homepage;
          const currentP = parseHomepagePlacement(edDist);
          if (currentP?.section === "hero") {
            const nextDist = mergeHomepageEditionDistribution(
              s.distribution as Record<string, unknown> | null,
              selectedEditionSlug,
              null
            );
            return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
          }
          return s;
        })
      );
      setNotice(`Preview state only: Simulated setting story as Hero override for ${selectedEditionSlug} edition.`);
      return;
    }

    setStories((prev) =>
      prev.map((s) => {
        if (s.id === storyId) {
          const nextDist = mergeHomepageDistribution(
            s.distribution as Record<string, unknown> | null,
            { section: "hero", rank: 1, active: true }
          );
          return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
        }
        const currentP = parseHomepagePlacement(s.distribution?.homepage);
        if (currentP?.section === "hero") {
          const nextDist = mergeHomepageDistribution(
            s.distribution as Record<string, unknown> | null,
            null
          );
          return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
        }
        return s;
      })
    );
    setNotice("Preview state only: Simulated setting story as active Hero.");
  };

  const handleRemoveHero = () => {
    if (presentationScope === "edition") {
      setStories((prev) =>
        prev.map((s) => {
          const edDist = (s.distribution as { editions?: Record<string, { homepage?: unknown }> } | null)
            ?.editions?.[selectedEditionSlug]?.homepage;
          const currentP = parseHomepagePlacement(edDist);
          if (currentP?.section === "hero") {
            const nextDist = mergeHomepageEditionDistribution(
              s.distribution as Record<string, unknown> | null,
              selectedEditionSlug,
              null
            );
            return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
          }
          return s;
        })
      );
      setNotice(`Preview state only: Simulated removing Hero override for ${selectedEditionSlug} edition.`);
      return;
    }

    setStories((prev) =>
      prev.map((s) => {
        const currentP = parseHomepagePlacement(s.distribution?.homepage);
        if (currentP?.section === "hero") {
          const nextDist = mergeHomepageDistribution(
            s.distribution as Record<string, unknown> | null,
            null
          );
          return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
        }
        return s;
      })
    );
    setNotice("Preview state only: Simulated removing active Hero.");
  };

  const handleAssignPlacement = (
    section: CuratedHomepageSectionKey,
    rank: number,
    storyId: string
  ) => {
    if (presentationScope === "edition") {
      setStories((prev) =>
        prev.map((s) => {
          if (s.id === storyId) {
            const nextDist = mergeHomepageEditionDistribution(
              s.distribution as Record<string, unknown> | null,
              selectedEditionSlug,
              { section, rank, active: true }
            );
            return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
          }
          const edDist = (s.distribution as { editions?: Record<string, { homepage?: unknown }> } | null)
            ?.editions?.[selectedEditionSlug]?.homepage;
          const currentP = parseHomepagePlacement(edDist);
          if (currentP?.section === section && currentP?.rank === rank) {
            const nextDist = mergeHomepageEditionDistribution(
              s.distribution as Record<string, unknown> | null,
              selectedEditionSlug,
              null
            );
            return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
          }
          return s;
        })
      );
      setNotice(`Preview state only: Simulated placing story in ${section} (rank ${rank}) for ${selectedEditionSlug} edition.`);
      return;
    }

    setStories((prev) =>
      prev.map((s) => {
        if (s.id === storyId) {
          const nextDist = mergeHomepageDistribution(
            s.distribution as Record<string, unknown> | null,
            { section, rank, active: true }
          );
          return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
        }
        const currentP = parseHomepagePlacement(s.distribution?.homepage);
        if (currentP?.section === section && currentP?.rank === rank) {
          const nextDist = mergeHomepageDistribution(
            s.distribution as Record<string, unknown> | null,
            null
          );
          return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
        }
        return s;
      })
    );
    setNotice(`Preview state only: Simulated placing story in ${section} (rank ${rank}).`);
  };

  const handleRemovePlacement = (storyId: string) => {
    if (presentationScope === "edition") {
      setStories((prev) =>
        prev.map((s) => {
          if (s.id === storyId) {
            const nextDist = mergeHomepageEditionDistribution(
              s.distribution as Record<string, unknown> | null,
              selectedEditionSlug,
              null
            );
            return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
          }
          return s;
        })
      );
      setNotice(`Preview state only: Simulated removing story from ${selectedEditionSlug} edition placement.`);
      return;
    }

    setStories((prev) =>
      prev.map((s) => {
        if (s.id === storyId) {
          const nextDist = mergeHomepageDistribution(
            s.distribution as Record<string, unknown> | null,
            null
          );
          return { ...s, distribution: nextDist, updatedAt: new Date().toISOString() };
        }
        return s;
      })
    );
    setNotice("Preview state only: Simulated removing story from homepage placement.");
  };

  return (
    <View style={styles.sectionStack} testID="owner-preview-homepage-view">
      <View style={styles.previewNoticeBanner} testID="preview-homepage-notice">
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioHomepageView
        stories={stories}
        curationState={curationState}
        loading={false}
        error={null}
        savingId={null}
        actionMessage={null}
        conflictError={null}
        onRefresh={() => {}}
        onSetHero={handleSetHero}
        onRemoveHero={handleRemoveHero}
        onAssignPlacement={handleAssignPlacement}
        onRemovePlacement={handleRemovePlacement}
        presentationScope={presentationScope}
        onScopeChange={setPresentationScope}
        selectedEditionSlug={selectedEditionSlug}
        onEditionSlugChange={setSelectedEditionSlug}
        deliveryConnected={true}
        isOwnerPreview={true}
        onOpenStoryWorkspace={(storyId: string) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
      />
    </View>
  );
}

function OwnerPreviewMediaLibraryView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [assets, setAssets] = useState<NewsroomMediaAsset[]>(() => buildPreviewMediaAssets());
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>(
    "Preview state: Sample media inventory loaded. Local edits only."
  );
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const stories = useMemo(() => buildPreviewStories(), []);

  const handleAttachToStory = async (
    assetId: string,
    storyId: string,
    usageType: StoryMediaUsageType,
    caption?: string,
    credit?: string
  ) => {
    setAssets((prev) =>
      prev.map((item) => {
        if (item.id === assetId) {
          const newUsage = [
            {
              storyId,
              usageType,
              sourceContext: {
                preview_placement_slot: usageType,
                caption: caption ?? item.caption,
                credit: credit ?? item.credit
              }
            },
            ...item.usage
          ];
          return {
            ...item,
            usage: newUsage
          };
        }
        return item;
      })
    );
    setNotice(`Preview state only: Simulated story attachment (${usageType}) saved in local preview memory.`);
  };

  const handleSaveMetadata = async (
    assetId: string,
    patch: NewsroomMediaMetadataPatch
  ) => {
    setSavingId(assetId);
    setSaveSuccess(false);

    setAssets((prev) =>
      prev.map((item) => {
        if (item.id === assetId) {
          return {
            ...item,
            altText: patch.altText !== undefined ? patch.altText : item.altText,
            caption: patch.caption !== undefined ? patch.caption : item.caption,
            credit: patch.credit !== undefined ? patch.credit : item.credit,
            sourceProvenance:
              patch.sourceProvenance !== undefined
                ? patch.sourceProvenance
                : (item as any).sourceProvenance,
            updatedAt: new Date().toISOString()
          };
        }
        return item;
      })
    );

    setSavingId(null);
    setSaveSuccess(true);
    setNotice("Preview state only: Simulated metadata update saved in local preview memory.");
  };

  return (
    <View style={styles.sectionStack} testID="owner-preview-media-view">
      <View style={styles.previewNoticeBanner} testID="preview-media-notice">
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioMediaLibraryView
        assets={assets}
        loading={false}
        error={null}
        selectedAssetId={selectedAssetId}
        onSelectAsset={(asset) => setSelectedAssetId(asset ? asset.id : null)}
        onSaveMetadata={handleSaveMetadata}
        onAttachToStory={handleAttachToStory}
        storyOptions={stories.map((s) => ({
          id: s.id,
          title: s.title,
          workflowStatus: s.workflowStatus
        }))}
        savingId={savingId}
        saveError={null}
        saveSuccess={saveSuccess}
        isOwnerPreview={true}
        watermarkBanner="OWNER VISUAL PREVIEW · SAMPLE MEDIA ASSETS · WRITES DISABLED"
      />
    </View>
  );
}

function OwnerPreviewVideoDeskView() {
  const [videos, setVideos] = useState<NewsroomVideo[]>(() => buildPreviewVideos());
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>(
    "Preview state: Sample video catalogue loaded. Local preview edits only — writes disabled."
  );
  const [statusFilter, setStatusFilter] = useState<"all" | "draft" | "ready">("all");
  const stories = useMemo(() => buildPreviewStories(), []);

  const handleSaveVideo = async (
    videoId: string,
    expectedVersion: number,
    patch: NewsroomVideoPatch
  ): Promise<number> => {
    let newVersion = expectedVersion + 1;
    let found = false;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          found = true;
          if (v.lockVersion !== expectedVersion) {
            throw new Error(
              `Optimistic concurrency conflict: Expected version ${expectedVersion}, but video is at version ${v.lockVersion}. Please reload.`
            );
          }
          if (v.publishedAt) {
            throw new Error("Published video cannot be edited. Unpublish first.");
          }
          newVersion = v.lockVersion + 1;
          return {
            ...v,
            title: patch.title !== undefined ? patch.title : v.title,
            sourceUrl: patch.sourceUrl !== undefined ? patch.sourceUrl : v.sourceUrl,
            thumbnailUrl:
              patch.thumbnailUrl !== undefined ? patch.thumbnailUrl : v.thumbnailUrl,
            durationSeconds:
              patch.durationSeconds !== undefined
                ? patch.durationSeconds
                : v.durationSeconds,
            relatedStoryId:
              patch.relatedStoryId !== undefined
                ? patch.relatedStoryId
                : v.relatedStoryId,
            sourceProvenance:
              patch.sourceProvenance !== undefined
                ? patch.sourceProvenance
                : v.sourceProvenance,
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        return v;
      })
    );
    if (!found) throw new Error("Video not found");
    setNotice("Preview state only: Simulated video metadata update saved in local preview memory.");
    return newVersion;
  };

  const handleToggleReady = async (
    videoId: string,
    expectedVersion: number,
    ready: boolean
  ): Promise<number> => {
    let targetVideo: NewsroomVideo | undefined;
    for (const v of videos) {
      if (v.id === videoId) {
        targetVideo = v;
        break;
      }
    }
    if (!targetVideo) throw new Error("Video not found");
    if (targetVideo.lockVersion !== expectedVersion) {
      throw new Error(
        `Optimistic concurrency conflict: Expected version ${expectedVersion}, but video is at version ${targetVideo.lockVersion}. Please reload.`
      );
    }
    if (!ready && targetVideo.publishedAt) {
      throw new Error("Published video cannot be transitioned to draft. Unpublish first.");
    }
    if (ready) {
      if (
        !targetVideo.title?.trim() ||
        !targetVideo.sourceUrl?.trim() ||
        !targetVideo.sourceProvenance?.trim()
      ) {
        throw new Error(
          "Cannot set video to Ready: Missing required metadata (title, HTTPS source URL, and provenance)."
        );
      }
    }
    const newVersion = targetVideo.lockVersion + 1;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          return {
            ...v,
            status: ready ? "ready" : "draft",
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        return v;
      })
    );
    setNotice(`Preview state only: Simulated video marked as ${ready ? "ready" : "draft"}.`);
    return newVersion;
  };

  const handleCreateVideo = async (
    input: NewsroomVideoCreateInput
  ): Promise<string> => {
    const newId = `preview-video-${Date.now()}`;
    const newVideo: NewsroomVideo = {
      id: newId,
      title: input.title,
      sourceUrl: input.sourceUrl,
      thumbnailUrl: input.thumbnailUrl ?? null,
      durationSeconds: input.durationSeconds ?? null,
      relatedStoryId: input.relatedStoryId ?? null,
      sourceProvenance: input.sourceProvenance,
      status: "draft",
      publishedAt: null,
      watchFeatured: false,
      publishedByStaffId: null,
      lockVersion: 1,
      createdByStaffId: "preview-editor",
      updatedByStaffId: "preview-editor",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setVideos((prev) => [newVideo, ...prev]);
    setSelectedVideoId(newId);
    setNotice("Preview state only: Simulated video registered in local preview memory.");
    return newId;
  };

  const handlePublishVideo = async (
    videoId: string,
    expectedVersion: number,
    featured: boolean = false
  ): Promise<number> => {
    let targetVideo = videos.find((v) => v.id === videoId);
    if (!targetVideo) throw new Error("Video not found");
    if (targetVideo.lockVersion !== expectedVersion) {
      throw new Error("Optimistic concurrency conflict");
    }
    if (targetVideo.status !== "ready") {
      throw new Error("Video must be in ready status to publish");
    }
    const newVersion = targetVideo.lockVersion + 1;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          return {
            ...v,
            publishedAt: new Date().toISOString(),
            watchFeatured: Boolean(featured),
            publishedByStaffId: "preview-editor",
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        if (featured && v.watchFeatured) {
          return { ...v, watchFeatured: false };
        }
        return v;
      })
    );
    setNotice(
      featured
        ? "Preview state only: Video marked featured on Watch (readiness recorded; live reader publication requires production release)."
        : "Preview state only: Video marked ready for Watch (readiness recorded; live reader publication requires production release)."
    );
    return newVersion;
  };

  const handleUnpublishVideo = async (
    videoId: string,
    expectedVersion: number
  ): Promise<number> => {
    let targetVideo = videos.find((v) => v.id === videoId);
    if (!targetVideo) throw new Error("Video not found");
    if (targetVideo.lockVersion !== expectedVersion) {
      throw new Error("Optimistic concurrency conflict");
    }
    const newVersion = targetVideo.lockVersion + 1;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          return {
            ...v,
            publishedAt: null,
            watchFeatured: false,
            publishedByStaffId: null,
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        return v;
      })
    );
    setNotice("Preview state only: Simulated video unpublished from Watch.");
    return newVersion;
  };

  const handleSetFeatured = async (
    videoId: string,
    expectedVersion: number,
    featured: boolean
  ): Promise<number> => {
    let targetVideo = videos.find((v) => v.id === videoId);
    if (!targetVideo) throw new Error("Video not found");
    if (targetVideo.lockVersion !== expectedVersion) {
      throw new Error("Optimistic concurrency conflict");
    }
    const newVersion = targetVideo.lockVersion + 1;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          return {
            ...v,
            watchFeatured: featured,
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        if (featured && v.watchFeatured) {
          return { ...v, watchFeatured: false };
        }
        return v;
      })
    );
    setNotice(`Preview state only: Simulated video featured status updated to ${featured}.`);
    return newVersion;
  };

  return (
    <View style={styles.sectionStack} testID="owner-preview-video-desk-view">
      <View style={styles.previewNoticeBanner} testID="preview-video-desk-notice">
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioVideoDeskView
        videos={videos}
        stories={stories.map((s) => ({
          id: s.id,
          title: s.title
        }))}
        loading={false}
        error={null}
        selectedVideoId={selectedVideoId}
        onSelectVideo={(video) => setSelectedVideoId(video ? video.id : null)}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        canPublish={true}
        onSaveVideo={handleSaveVideo}
        onToggleReady={handleToggleReady}
        onCreateVideo={handleCreateVideo}
        onPublishVideo={handlePublishVideo}
        onUnpublishVideo={handleUnpublishVideo}
        onSetFeatured={handleSetFeatured}
        isOwnerPreview={true}
      />
    </View>
  );
}

function OwnerPreviewLiveDeskView() {
  const [coverage, setCoverage] = useState<NewsroomLiveCoverage[]>(() =>
    buildPreviewLiveCoverage()
  );
  const [updates, setUpdates] = useState<NewsroomLiveUpdate[]>(() =>
    buildPreviewLiveUpdates()
  );
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());
  const [mediaAssets] = useState<NewsroomMediaAsset[]>(() => buildPreviewMediaAssets());
  const [selectedCoverageId, setSelectedCoverageId] = useState<string | null>(
    () => buildPreviewLiveCoverage()[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | NewsroomLiveCoverageStatus
  >("all");
  const [kindFilter, setKindFilter] = useState<
    "all" | NewsroomLiveCoverageKind
  >("all");
  const [notice, setNotice] = useState<string>(
    "Owner Visual Preview: Live coverage registry, status transitions, and live blog update stream run in simulated memory."
  );

  const handleSaveCoverage = async (
    id: string,
    expectedVersion: number,
    patch: NewsroomLiveCoveragePatch
  ): Promise<number> => {
    let target = coverage.find((c) => c.id === id);
    if (!target) throw new Error("Live coverage not found");
    if (target.lockVersion !== expectedVersion) {
      throw new Error("Optimistic concurrency conflict");
    }
    if (target.status === "ended") {
      throw new Error("Cannot modify ended live coverage");
    }
    const newVersion = target.lockVersion + 1;
    setCoverage((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return {
            ...c,
            ...patch,
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        return c;
      })
    );
    setNotice("Preview state only: Simulated live coverage metadata saved.");
    return newVersion;
  };

  const handleStartCoverage = async (
    id: string,
    expectedVersion: number
  ): Promise<number> => {
    let target = coverage.find((c) => c.id === id);
    if (!target) throw new Error("Live coverage not found");
    if (target.lockVersion !== expectedVersion) {
      throw new Error("Optimistic concurrency conflict");
    }
    if (target.status !== "upcoming") {
      throw new Error("Live coverage must be upcoming to start");
    }
    const newVersion = target.lockVersion + 1;
    setCoverage((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return {
            ...c,
            status: "live",
            startedAt: new Date().toISOString(),
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        return c;
      })
    );
    setNotice("Preview state only: Simulated live coverage started (now Live).");
    return newVersion;
  };

  const handleEndCoverage = async (
    id: string,
    expectedVersion: number
  ): Promise<number> => {
    let target = coverage.find((c) => c.id === id);
    if (!target) throw new Error("Live coverage not found");
    if (target.lockVersion !== expectedVersion) {
      throw new Error("Optimistic concurrency conflict");
    }
    if (target.status !== "live") {
      throw new Error("Live coverage must be live to end");
    }
    const newVersion = target.lockVersion + 1;
    setCoverage((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          return {
            ...c,
            status: "ended",
            endedAt: new Date().toISOString(),
            lockVersion: newVersion,
            updatedAt: new Date().toISOString()
          };
        }
        return c;
      })
    );
    setNotice("Preview state only: Simulated live coverage ended (concluded & locked).");
    return newVersion;
  };

  const handleCreateCoverage = async (
    input: NewsroomLiveCoverageCreateInput
  ): Promise<string> => {
    const newId = `preview-live-${Date.now()}`;
    const newCoverage: NewsroomLiveCoverage = {
      id: newId,
      title: input.title,
      kind: input.kind,
      status: "upcoming",
      scheduledAt: input.scheduledAt ?? null,
      startedAt: null,
      endedAt: null,
      relatedStoryId: input.relatedStoryId ?? null,
      mediaId: input.mediaId ?? null,
      sourceProvenance: input.sourceProvenance,
      lockVersion: 1,
      createdByStaffId: "preview-editor",
      updatedByStaffId: "preview-editor",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setCoverage((prev) => [newCoverage, ...prev]);
    setSelectedCoverageId(newId);
    setNotice("Preview state only: Simulated live coverage registered in local preview memory.");
    return newId;
  };

  const handlePostUpdate = async (
    coverageId: string,
    input: NewsroomLiveUpdateCreateInput
  ): Promise<string> => {
    const target = coverage.find((c) => c.id === coverageId);
    if (!target) throw new Error("Live coverage not found");
    if (target.kind !== "live-blog") {
      throw new Error("Live updates can only be posted to live-blog coverage");
    }
    if (target.status !== "live") {
      throw new Error("Live updates can only be posted when coverage is live");
    }
    const nowIso = new Date().toISOString();
    const newUpdateId = `e1000000-0000-4000-b000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const newUpdate: NewsroomLiveUpdate = {
      id: newUpdateId,
      coverageId,
      headline: input.headline?.trim() || null,
      body: input.body.trim(),
      mediaId: input.mediaId ?? null,
      publishedAt: nowIso,
      createdByStaffId: "00000000-0000-4000-8000-000000000010",
      createdAt: nowIso
    };
    setUpdates((prev) => [newUpdate, ...prev]);
    setCoverage((prev) =>
      prev.map((c) => (c.id === coverageId ? { ...c, updatedAt: nowIso } : c))
    );
    setNotice("Preview state only: Simulated live blog update published in local preview memory.");
    return newUpdateId;
  };

  return (
    <View style={styles.sectionStack} testID="owner-preview-live-desk-view">
      <View style={styles.previewNoticeBanner} testID="preview-live-desk-notice">
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioLiveDeskView
        coverage={coverage}
        updates={updates}
        stories={stories.map((s) => ({
          id: s.id,
          title: s.title
        }))}
        mediaAssets={mediaAssets.map((m) => ({
          id: m.id,
          filename: m.filename,
          publicUrl: m.publicUrl
        }))}
        loading={false}
        error={null}
        selectedCoverageId={selectedCoverageId}
        onSelectCoverage={(id) => setSelectedCoverageId(id)}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        kindFilter={kindFilter}
        onKindFilterChange={setKindFilter}
        onSaveCoverage={handleSaveCoverage}
        onStartCoverage={handleStartCoverage}
        onEndCoverage={handleEndCoverage}
        onCreateCoverage={handleCreateCoverage}
        onPostUpdate={handlePostUpdate}
        isOwnerPreview={true}
      />
    </View>
  );
}

function OwnerPreviewSocialDeskView() {
  const [accounts] = useState<NewsroomSocialAccount[]>(() => buildPreviewSocialAccounts());
  const [posts, setPosts] = useState<NewsroomSocialPost[]>(() => buildPreviewSocialPosts());
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());
  const [attemptsByPostId, setAttemptsByPostId] = useState<
    Record<string, NewsroomSocialPublicationAttempt[]>
  >(() => buildPreviewSocialAttempts());
  const [selectedPostId, setSelectedPostId] = useState<string | null>(
    () => buildPreviewSocialPosts()[0]?.id ?? null
  );
  const [notice, setNotice] = useState<string>(
    "Preview state: Sample Social Desk registry loaded. Local simulation only — writes disabled."
  );
  const [actionFeedback, setActionFeedback] = useState<{
    tone: "info" | "warning" | "error";
    message: string;
  } | null>(null);

  const handleCreateDraft = async (input: NewsroomSocialDraftCreateInput) => {
    const nowIso = new Date().toISOString();
    const newId = `f2000000-0000-4000-a000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const newPost: NewsroomSocialPost = {
      id: newId,
      storyId: input.storyId,
      socialAccountId: input.socialAccountId ?? accounts[0]?.id ?? null,
      provider: input.provider.trim().toLowerCase(),
      body: input.body.trim(),
      status: "draft",
      createdBy: "00000000-0000-4000-8000-000000000101",
      createdByName: "Nyasha Sibanda (Audience Lead)",
      approvedBy: null,
      approvedByName: null,
      scheduledAt: input.scheduledAt ?? null,
      approvedAt: null,
      publishedAt: null,
      providerPostId: null,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    setPosts((prev) => [newPost, ...prev]);
    setSelectedPostId(newId);
    setActionFeedback({
      tone: "info",
      message: "Social draft created and queued for editorial approval."
    });
    setNotice("Preview state only: Simulated creating story-linked social draft in local preview memory.");
  };

  const handleApprovePost = async (postId: string) => {
    const nowIso = new Date().toISOString();
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              status: "approved",
              approvedBy: "00000000-0000-4000-8000-000000000201",
              approvedByName: "Dr. Tawanda Chideme (Editor-in-Chief)",
              approvedAt: nowIso,
              updatedAt: nowIso
            }
          : p
      )
    );
    setActionFeedback({
      tone: "info",
      message: "Social draft approved. Ready for publication handoff preparation."
    });
    setNotice("Preview state only: Simulated editorial approval (draft → approved).");
  };

  const handlePreparePublish = async (postId: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;
    const acc = post.socialAccountId
      ? accounts.find((a) => a.id === post.socialAccountId)
      : accounts.find((a) => a.provider === post.provider);
    const providerReady = acc?.status === "ready";
    const nowIso = new Date().toISOString();
    const attemptId = `f3000000-0000-4000-a000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const newAttempt: NewsroomSocialPublicationAttempt = {
      id: attemptId,
      socialPostId: postId,
      attemptedBy: "00000000-0000-4000-8000-000000000201",
      provider: post.provider,
      status: providerReady ? "pending" : "unconfigured",
      providerPostId: null,
      attemptedAt: nowIso,
      completedAt: providerReady ? null : nowIso,
      safeReason: providerReady ? null : "Provider account is not ready"
    };
    setAttemptsByPostId((prev) => ({
      ...prev,
      [postId]: [newAttempt, ...(prev[postId] ?? [])]
    }));
    const msg = formatPublishPrepareFeedback({
      attemptId,
      provider: post.provider,
      body: post.body,
      providerReady
    });
    setActionFeedback({
      tone: providerReady ? "info" : "warning",
      message: msg
    });
    setNotice(`Preview state only: Simulated publication handoff preparation (${newAttempt.status}).`);
  };

  return (
    <View style={styles.sectionStack} testID="owner-preview-social-desk-view">
      <View style={styles.previewNoticeBanner} testID="preview-social-desk-notice">
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioSocialDeskView
        accounts={accounts}
        posts={posts}
        stories={stories}
        attemptsByPostId={attemptsByPostId}
        capabilities={{
          canAccess: true,
          canCompose: true,
          canApprove: true,
          canPublish: true,
          canManageAccounts: true
        }}
        actionFeedback={actionFeedback}
        onCreateDraft={handleCreateDraft}
        onApprovePost={handleApprovePost}
        onPreparePublish={handlePreparePublish}
        onSelectPost={(id) => setSelectedPostId(id)}
        selectedPostId={selectedPostId}
        isPreview={true}
      />
    </View>
  );
}

function OwnerPreviewNewsletterDeskView() {
  const [segments] = useState<NewsroomContactSegment[]>(() =>
    buildPreviewContactSegments()
  );
  const [campaigns, setCampaigns] = useState<NewsroomCampaign[]>(() =>
    buildPreviewCampaigns()
  );
  const [selectedCampaignId, setSelectedCampaignId] = useState<string | null>(
    () => buildPreviewCampaigns()[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<
    NewsroomCampaignStatus | "all"
  >("all");
  const [purposeFilter, setPurposeFilter] = useState<
    NewsroomCampaignPurpose | "all"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [preparedHandoff, setPreparedHandoff] =
    useState<NewsroomCampaignPrepareSendResult | null>(() =>
      buildPreviewCampaignPrepareSendResult()
    );
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(
    "Send handoff prepared."
  );
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(
    null
  );
  const [notice, setNotice] = useState<string>(
    "Preview state only — not saved to server. Displaying fictional sample campaigns, segment sync readiness, and aggregate eligibility counts."
  );

  const handleCreateCampaign = (input: NewsroomCampaignCreateInput) => {
    const nowIso = new Date().toISOString();
    const newId = `a1000000-0000-4000-a000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const newCampaign: NewsroomCampaign = {
      id: newId,
      name: input.name.trim(),
      purpose: input.purpose,
      channel: "email",
      segmentId: input.segmentId.trim(),
      provider: "brevo",
      providerCampaignId: null,
      status: "draft",
      subject: input.subject.trim(),
      htmlContent: input.htmlContent ?? null,
      textContent: input.textContent ?? null,
      createdBy: "00000000-0000-4000-8000-000000000101",
      createdByName: "Nyasha Sibanda (Audience Lead)",
      approvedBy: null,
      approvedByName: null,
      approvedAt: null,
      scheduledAt: input.scheduledAt ?? null,
      sentAt: null,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    setCampaigns((prev) => [newCampaign, ...prev]);
    setSelectedCampaignId(newId);
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Campaign draft created in local preview."
    );
    setNotice(
      "Preview state only — not saved: Simulated local draft campaign creation."
    );
  };

  const handleApproveCampaign = (campaignId: string) => {
    const nowIso = new Date().toISOString();
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === campaignId && c.status === "draft"
          ? {
              ...c,
              status: "approved",
              approvedBy: "00000000-0000-4000-8000-000000000201",
              approvedByName: "Dr. Tawanda Chideme (Editor-in-Chief)",
              approvedAt: nowIso,
              updatedAt: nowIso
            }
          : c
      )
    );
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Campaign approved for send preparation."
    );
    setNotice(
      "Preview state only — not saved: Simulated human campaign approval."
    );
  };

  const handlePrepareSend = (campaignId: string) => {
    const camp = campaigns.find((c) => c.id === campaignId);
    if (!camp) return;
    const seg = segments.find((s) => s.id === camp.segmentId);
    if (!seg || seg.syncState !== "synced" || !seg.providerSegmentId) {
      setPreparedHandoff(null);
      setFeedbackMessage(null);
      setActionErrorMessage("Brevo segment synchronization is not ready");
      setNotice(
        "Preview state only — not saved: Simulated server rejection for unsynced segment."
      );
      return;
    }

    const simulatedResult: NewsroomCampaignPrepareSendResult = {
      campaignId: camp.id,
      name: camp.name,
      purpose: camp.purpose,
      subject: camp.subject,
      htmlContent: camp.htmlContent,
      textContent: camp.textContent,
      brevoListId: seg.providerSegmentId,
      eligibleCount: 1420,
      noConsentCount: 94,
      suppressedCount: 18
    };
    setPreparedHandoff(simulatedResult);
    setActionErrorMessage(null);
    setFeedbackMessage("Send handoff prepared.");
    setNotice(
      "Preview state only — not saved: Simulated consented send handoff preparation."
    );
  };

  return (
    <View
      style={styles.sectionStack}
      testID="owner-preview-newsletter-desk-view"
    >
      <View
        style={styles.previewNoticeBanner}
        testID="preview-newsletter-desk-notice"
      >
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioNewsletterDeskView
        campaigns={campaigns}
        segments={segments}
        selectedCampaignId={selectedCampaignId}
        onSelectCampaign={(id) => {
          setSelectedCampaignId(id);
          setActionErrorMessage(null);
        }}
        statusFilter={statusFilter}
        onChangeStatusFilter={setStatusFilter}
        purposeFilter={purposeFilter}
        onChangePurposeFilter={setPurposeFilter}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        capabilities={{
          canCreate: true,
          canApprove: true,
          canSend: true,
          canViewAnalytics: true
        }}
        previewMode={true}
        feedbackMessage={feedbackMessage}
        actionErrorMessage={actionErrorMessage}
        preparedHandoff={preparedHandoff}
        onCreateCampaign={handleCreateCampaign}
        onApproveCampaign={handleApproveCampaign}
        onPrepareSend={handlePrepareSend}
      />
    </View>
  );
}

function OwnerPreviewPushAlertDeskView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const stories = useMemo(() => buildPreviewStories(), []);
  const [alerts, setAlerts] = useState<NewsroomPushAlert[]>(() =>
    buildPreviewPushAlerts()
  );
  const [selectedAlertId, setSelectedAlertId] = useState<string | null>(
    () => buildPreviewPushAlerts()[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<
    NewsroomPushAlertStatus | "all"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<
    NewsroomPushAlertCategory | "all"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [preparedHandoff, setPreparedHandoff] =
    useState<NewsroomPushAlertPrepareResult | null>(null);
  const [dispatches, setDispatches] = useState<
    Record<string, NewsroomPushDispatch>
  >(() => buildPreviewPushDispatches());
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(
    "Push Alert Desk operational."
  );
  const [actionErrorMessage, setActionErrorMessage] = useState<string | null>(
    null
  );
  const [notice, setNotice] = useState<string>(
    "Preview state only — not saved to server. Displaying fictional sample push alerts, category segmentation, and aggregate device eligibility counts."
  );
  const filteredAlerts = useMemo(() => {
    return alerts.filter((a) => {
      if (statusFilter !== "all" && a.status !== statusFilter) return false;
      if (categoryFilter !== "all" && a.category !== categoryFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = a.title.toLowerCase().includes(q);
        const matchBody = a.body.toLowerCase().includes(q);
        if (!matchTitle && !matchBody) return false;
      }
      return true;
    });
  }, [alerts, statusFilter, categoryFilter, searchQuery]);

  const selectedAlert =
    filteredAlerts.find((a) => a.id === selectedAlertId) ??
    filteredAlerts[0] ??
    null;

  const handleSelectAlert = (alertId: string) => {
    setSelectedAlertId(alertId);
    setActionErrorMessage(null);
    if (preparedHandoff && preparedHandoff.alert_id !== alertId) {
      setPreparedHandoff(null);
    }
  };

  const handleCreateAlert = (input: NewsroomPushAlertCreateInput) => {
    const nowIso = new Date().toISOString();
    const newId = `d1000000-0000-4000-a000-${String(Date.now()).slice(-12).padStart(12, "0")}`;
    const newAlert: NewsroomPushAlert = {
      id: newId,
      title: input.title.trim(),
      body: input.body.trim(),
      category: input.category,
      status: "draft",
      destination: input.destination ? input.destination.trim() : null,
      relatedStoryId: input.related_story_id ? input.related_story_id.trim() : null,
      targetSegment: input.targetSegment ?? "All Registered Devices",
      audienceEligibility:
        input.audienceEligibility ??
        "All active registered push-enabled devices (Aggregate)",
      priority: input.priority ?? "normal",
      scheduledAt: input.scheduledAt ?? null,
      createdBy: "e0000000-0000-4000-a000-000000000001",
      createdByName: "Nyasha Sibanda (Audience Lead)",
      updatedBy: "e0000000-0000-4000-a000-000000000001",
      approvedBy: null,
      approvedByName: null,
      preparedBy: null,
      approvedAt: null,
      preparedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso
    };
    setAlerts((prev) => [newAlert, ...prev]);
    setSelectedAlertId(newId);
    setPreparedHandoff(null);
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Push alert draft created in local preview."
    );
    setNotice(
      "Preview state only — not saved: Simulated local draft push alert creation."
    );
  };

  const handlePatchAlert = (alertId: string, patch: NewsroomPushAlertPatch) => {
    const nowIso = new Date().toISOString();
    setAlerts((prev) =>
      prev.map((a) => {
        if (a.id !== alertId) return a;
        return {
          ...a,
          ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
          ...(patch.body !== undefined ? { body: patch.body.trim() } : {}),
          ...(patch.category !== undefined ? { category: patch.category } : {}),
          ...(patch.destination !== undefined
            ? { destination: patch.destination ? patch.destination.trim() : null }
            : {}),
          ...(patch.related_story_id !== undefined
            ? { relatedStoryId: patch.related_story_id ? patch.related_story_id.trim() : null }
            : {}),
          ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
          ...(patch.targetSegment !== undefined ? { targetSegment: patch.targetSegment } : {}),
          ...(patch.audienceEligibility !== undefined
            ? { audienceEligibility: patch.audienceEligibility }
            : {}),
          ...(patch.scheduledAt !== undefined ? { scheduledAt: patch.scheduledAt } : {}),
          updatedAt: nowIso
        };
      })
    );
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Push alert updated in local preview."
    );
  };

  const handleApproveAlert = (alertId: string) => {
    const nowIso = new Date().toISOString();
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId && a.status === "draft"
          ? {
              ...a,
              status: "approved",
              approvedBy: "e0000000-0000-4000-a000-000000000002",
              approvedByName: "Dr. Tawanda Chideme (Editor-in-Chief)",
              approvedAt: nowIso,
              updatedAt: nowIso
            }
          : a
      )
    );
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Push alert approved for dispatch preparation."
    );
    setNotice(
      "Preview state only — not saved: Simulated human push alert approval."
    );
  };

  const handlePrepareAlert = (alertId: string) => {
    const target = alerts.find((a) => a.id === alertId);
    if (!target) return;
    if (target.status !== "approved" && target.status !== "prepared") {
      setActionErrorMessage("Push alert must be approved before preparation");
      return;
    }
    const nowIso = new Date().toISOString();
    setAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? {
              ...a,
              status: "prepared",
              preparedAt: nowIso,
              updatedAt: nowIso
            }
          : a
      )
    );
    const result: NewsroomPushAlertPrepareResult = {
      alert_id: target.id,
      title: target.title,
      body: target.body,
      category: target.category,
      destination: target.destination,
      eligible_device_count: 3840
    };
    setPreparedHandoff(result);
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Dispatch handoff prepared for delivery service."
    );
    setNotice(
      "Preview state only — not saved: Simulated push alert dispatch preparation handoff."
    );
  };

  const handleDispatchAlert = (alertId: string) => {
    const target = alerts.find((a) => a.id === alertId);
    if (!target) return;
    const result = buildPreviewPushDispatchResult(alertId);
    const updatedDispatch: NewsroomPushDispatch = {
      id: result.dispatch_id,
      alertId: result.alert_id,
      idempotencyKey: `preview-key-${Date.now()}`,
      status: result.status,
      eligibleDeviceCount: result.eligible_device_count,
      providerAcceptedCount: result.provider_accepted_count,
      providerRejectedCount: result.provider_rejected_count,
      confirmedDeliveryCount: result.confirmed_delivery_count,
      failureReason: result.failure_reason,
      createdAt: result.dispatched_at,
      updatedAt: result.dispatched_at
    };
    setDispatches((prev) => ({ ...prev, [alertId]: updatedDispatch }));
    setActionErrorMessage(null);
    setFeedbackMessage(
      "Preview state only — not saved: Provider push dispatch executed in local preview."
    );
    setNotice(
      "Preview state only — not saved: Simulated provider push dispatch and delivery ledger record."
    );
  };

  return (
    <View
      style={styles.sectionStack}
      testID="owner-preview-push-alert-desk-view"
    >
      <View
        style={styles.previewNoticeBanner}
        testID="preview-push-alert-desk-notice"
      >
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioPushAlertDeskView
        alerts={filteredAlerts}
        selectedAlert={selectedAlert}
        onSelectAlert={(alert) => handleSelectAlert(alert?.id ?? "")}
        statusFilter={statusFilter}
        onChangeStatusFilter={(s: string) => setStatusFilter(s as any)}
        categoryFilter={categoryFilter}
        onChangeCategoryFilter={(c: string) => setCategoryFilter(c as any)}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        preparedHandoff={preparedHandoff}
        dispatchRecord={
          selectedAlert ? dispatches[selectedAlert.id] ?? null : null
        }
        canCreate={true}
        canApprove={true}
        canDispatch={true}
        onCreateAlert={async (input) => handleCreateAlert(input)}
        onSaveAlert={async (id, patch) => handlePatchAlert(id, patch)}
        onApproveAlert={async (id) => handleApproveAlert(id)}
        onPrepareAlert={async (id) => handlePrepareAlert(id)}
        onDispatchAlert={async (id) => handleDispatchAlert(id)}
        onOpenStory={(storyId) => {
          const matchedStory = stories.find((st) => st.id === storyId);
          setNotice(
            `Preview state only: Targeted story workspace handoff for "${matchedStory?.title ?? storyId}".`
          );
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never);
        }}
        stories={stories}
        isOwnerPreview={true}
      />
    </View>
  );
}

function OwnerPreviewWhatsAppDeskView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [stories] = useState<NewsroomStory[]>(() => buildPreviewStories());
  const [broadcasts, setBroadcasts] = useState<NewsroomWhatsAppBroadcast[]>(() =>
    buildPreviewWhatsAppBroadcasts()
  );
  const [selectedBroadcastId, setSelectedBroadcastId] = useState<string | null>(
    () => buildPreviewWhatsAppBroadcasts()[0]?.id ?? null
  );
  const [statusFilter, setStatusFilter] = useState<
    NewsroomWhatsAppBroadcastStatus | "all"
  >("all");
  const [typeFilter, setTypeFilter] = useState<
    NewsroomWhatsAppBroadcastType | "all"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(
    "Preview state only — simulated in local preview memory: WhatsApp broadcast governance & delivery ledger (no live WhatsApp messages sent)."
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleCreateBroadcast = async (input: NewsroomWhatsAppBroadcastCreateInput) => {
    setIsSubmitting(true);
    const newId = `w1000000-0000-4000-a000-00000000000${broadcasts.length + 1}`;
    const newBroadcast: NewsroomWhatsAppBroadcast = {
      id: newId,
      title: input.title,
      body: input.body,
      broadcastType: input.broadcast_type,
      channelIdentity: input.channel_identity || "healthtimes-whatsapp-channel",
      relatedStoryId: input.related_story_id || null,
      messageMode: input.message_mode ?? "approved_template",
      templateName: input.template_name ?? null,
      scheduledAt: input.scheduled_at ?? null,
      timezone: input.timezone ?? "Africa/Harare",
      status: "draft",
      createdBy: "e0000000-0000-4000-a000-000000000001",
      createdByName: "Audience Lead (Nyasha Sibanda)",
      approvedBy: null,
      rejectedBy: null,
      approvedAt: null,
      rejectedAt: null,
      sentAt: null,
      rejectionReason: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      dispatch: null
    };
    setBroadcasts((prev) => [newBroadcast, ...prev]);
    setSelectedBroadcastId(newId);
    setIsCreating(false);
    setIsSubmitting(false);
    setNotice("Preview state only: Broadcast draft created in local preview memory.");
  };

  const handleApproveBroadcast = async (id: string) => {
    setIsSubmitting(true);
    setBroadcasts((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              status: "approved",
              approvedBy: "e0000000-0000-4000-a000-000000000001",
              approvedByName: "Editor-in-Chief (Dr. Tawanda Chideme)",
              approvedAt: new Date().toISOString()
            }
          : b
      )
    );
    setIsSubmitting(false);
    setNotice("Preview state only: Broadcast approved for distribution in local preview memory.");
  };

  const handleRejectBroadcast = async (id: string, reason?: string) => {
    setIsSubmitting(true);
    setBroadcasts((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              status: "rejected",
              rejectedBy: "e0000000-0000-4000-a000-000000000001",
              rejectedAt: new Date().toISOString(),
              rejectionReason: reason || "Editorial rejection"
            }
          : b
      )
    );
    setIsSubmitting(false);
    setNotice("Preview state only: Broadcast rejected in local preview memory.");
  };

  const handleDispatchBroadcast = async (id: string) => {
    setIsSubmitting(true);
    const result = buildPreviewWhatsAppDispatchResult(id);
    setBroadcasts((prev) =>
      prev.map((b) =>
        b.id === id
          ? {
              ...b,
              status: "sent",
              sentAt: new Date().toISOString(),
              dispatch: {
                id: result.dispatch_id,
                broadcastId: id,
                transportStatus: result.transport_status,
                provider: "whatsapp_cloud_api",
                providerBroadcastId: "wamid.PREVIEW_12345",
                recipientCount: result.recipient_count,
                acceptedCount: result.accepted_count,
                rejectedCount: result.rejected_count,
                deliveredCount: result.delivered_count,
                readCount: result.read_count,
                failureReason: null,
                dispatchedAt: result.dispatched_at
              }
            }
          : b
      )
    );
    setIsSubmitting(false);
    setNotice("Preview state only: Simulated WhatsApp broadcast dispatch in local preview memory (no external WhatsApp Cloud API call executed).");
  };

  return (
    <View style={styles.sectionStack}>
      <View
        style={styles.previewNoticeBanner}
        testID="preview-whatsapp-desk-notice"
      >
        <Text style={styles.previewNoticeText}>{notice}</Text>
      </View>
      <StudioWhatsAppDeskView
        broadcasts={broadcasts}
        selectedBroadcastId={selectedBroadcastId}
        onSelectBroadcast={setSelectedBroadcastId}
        statusFilter={statusFilter}
        onChangeStatusFilter={setStatusFilter}
        typeFilter={typeFilter}
        onChangeTypeFilter={setTypeFilter}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        isCreating={isCreating}
        onStartCreate={() => setIsCreating(true)}
        onCancelCreate={() => setIsCreating(false)}
        onCreateBroadcast={handleCreateBroadcast}
        onApproveBroadcast={handleApproveBroadcast}
        onRejectBroadcast={handleRejectBroadcast}
        onDispatchBroadcast={handleDispatchBroadcast}
        capabilities={{
          hasDeskAccess: true,
          canCreate: true,
          canApprove: true,
          canReject: true,
          canDispatch: true
        }}
        isSubmitting={isSubmitting}
        actionMessage={notice}
        actionErrorMessage={errorMessage}
        onDismissMessage={() => {
          setNotice(null);
          setErrorMessage(null);
        }}
        stories={stories.map((s) => ({ id: s.id, title: s.title }))}
        onOpenStory={(storyId) =>
          previewNavigate({
            pathname: "/owner-preview/studio/create-edit",
            params: { storyId }
          } as never)
        }
        isOwnerPreview={true}
      />
    </View>
  );
}

export function OwnerPreviewAnalyticsView() {
  const editorialData = useMemo(() => buildPreviewEditorialIntelligence(), []);
  const growthData = useMemo(() => buildPreviewGrowthIntelligence(), []);
  return (
    <StudioAnalyticsDeskView
      editorialData={editorialData}
      growthData={growthData}
      loading={false}
      error={null}
      previewMode={true}
    />
  );
}

export function OwnerPreviewAudienceView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const audienceData = useMemo(() => buildPreviewAudienceIntelligence(), []);
  return (
    <StudioAudienceDeskView
      audienceData={audienceData}
      loading={false}
      error={null}
      previewMode={true}
      onOpenDesk={(modKey) => previewNavigate(`/owner-preview/studio/${modKey}` as never)}
    />
  );
}

export function OwnerPreviewSearchGrowthView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const growthData = useMemo(() => buildPreviewGrowthIntelligence(), []);
  return (
    <StudioSearchGrowthDeskView
      growthData={growthData}
      loading={false}
      error={null}
      previewMode={true}
      onOpenDesk={(modKey) => previewNavigate(`/owner-preview/studio/${modKey}` as never)}
    />
  );
}

export function OwnerPreviewStaffRolesView() {
  const [directory, setDirectory] = useState(() => buildPreviewStaffOperationsDirectory());
  const [activeTab, setActiveTab] = useState<StaffDeskTab>("directory");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionMessage, setActionMessage] = useState<string | null>(
    "Preview state only — simulated in local preview memory: Staff directory, RBAC roles, and session governance."
  );

  const handleChangeRole = async (staffId: string, roleName: string) => {
    setDirectory((prev) => ({
      ...prev,
      staff: prev.staff.map((m) => (m.id === staffId ? { ...m, roleName } : m))
    }));
    setActionMessage(
      `Preview state only: Assigned role "${roleName}" in local preview memory (real /studio RBAC unchanged).`
    );
  };

  const handleUpdateStatus = async (
    staffId: string,
    status: "active" | "suspended" | "revoked" | "deactivated"
  ) => {
    setDirectory((prev) => ({
      ...prev,
      staff: prev.staff.map((m) =>
        m.id === staffId
          ? {
              ...m,
              status,
              activeSessionsCount: status === "active" ? m.activeSessionsCount : 0
            }
          : m
      )
    }));
    setActionMessage(
      `Preview state only: Staff status updated to ${status.toUpperCase()} in local preview memory.`
    );
  };

  const handleRevokeSessions = async (staffId: string) => {
    setDirectory((prev) => ({
      ...prev,
      staff: prev.staff.map((m) =>
        m.id === staffId ? { ...m, activeSessionsCount: 0 } : m
      )
    }));
    setActionMessage(
      "Preview state only: Active sessions revoked in local preview memory."
    );
  };

  const handleInviteStaff = async (input: {
    email: string;
    displayName: string;
    roleName: string;
    desk?: string | null;
    country?: string | null;
  }) => {
    const now = new Date();
    const exp = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const newInvite = {
      id: `prev-inv-${Date.now()}`,
      invitedEmail: input.email,
      displayName: input.displayName,
      roleName: input.roleName,
      desk: input.desk ?? "General Desk",
      country: input.country ?? "Zimbabwe",
      status: "pending" as const,
      createdAt: now.toISOString(),
      expiresAt: exp.toISOString()
    };
    setDirectory((prev) => ({
      ...prev,
      invitations: [newInvite, ...prev.invitations]
    }));
    setActionMessage(
      `Preview state only: Staff invitation for ${input.displayName} (${input.roleName}) recorded in local preview memory (no external email sent).`
    );
  };

  const handleCancelInvite = async (invitationId: string) => {
    setDirectory((prev) => ({
      ...prev,
      invitations: prev.invitations.filter((i) => i.id !== invitationId)
    }));
    setActionMessage("Preview state only: Invitation cancelled in local preview memory.");
  };

  return (
    <StudioStaffRolesDeskView
      directory={directory}
      isLoading={false}
      error={null}
      onRefresh={async () => {}}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      searchQuery={searchQuery}
      onChangeSearchQuery={setSearchQuery}
      statusFilter={statusFilter}
      onChangeStatusFilter={setStatusFilter}
      onChangeRole={handleChangeRole}
      onUpdateStatus={handleUpdateStatus}
      onRevokeSessions={handleRevokeSessions}
      onInviteStaff={handleInviteStaff}
      onCancelInvite={handleCancelInvite}
      canManage={true}
      actionMessage={actionMessage}
      isMutating={false}
      isOwnerPreview={true}
    />
  );
}

export function OwnerPreviewAdvertisingView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [overview, setOverview] = useState(() => buildPreviewAdvertisingOverview());
  const [activeTab, setActiveTab] = useState<AdvertisingDeskTab>("campaigns");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const handleCreateAdvertiser = async (name: string, notes?: string) => {
    const newAdv = {
      id: `prev-adv-${Date.now()}`,
      name: name.trim(),
      status: "active" as const,
      contactNotes: notes?.trim() || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      activeCampaignsCount: 0
    };
    setOverview((prev) => ({
      ...prev,
      advertisers: [newAdv, ...prev.advertisers],
      metrics: {
        ...prev.metrics,
        totalAdvertisers: prev.metrics.totalAdvertisers + 1
      }
    }));
    setActionMessage(`Preview state only: Advertiser "${name.trim()}" registered in local preview memory.`);
  };

  const handleCreateCampaign = async (input: { name: string; advertiserId: string }) => {
    const adv = overview.advertisers.find((a) => a.id === input.advertiserId);
    const newCamp = {
      id: `prev-camp-${Date.now()}`,
      advertiserId: input.advertiserId,
      advertiserName: adv?.name ?? "Commercial Sponsor",
      name: input.name.trim(),
      status: "draft" as const,
      reviewStatus: "pending" as const,
      startAt: new Date().toISOString(),
      endAt: null,
      budgetCents: null,
      currency: "USD",
      notes: null,
      createdBy: "preview-persona",
      approvedBy: null,
      approvedAt: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      creativesCount: 0
    };
    setOverview((prev) => ({
      ...prev,
      campaigns: [newCamp, ...prev.campaigns],
      metrics: {
        ...prev.metrics,
        totalCampaigns: prev.metrics.totalCampaigns + 1,
        pendingReviewCampaigns: prev.metrics.pendingReviewCampaigns + 1
      }
    }));
    setActionMessage(`Preview state only: Campaign "${input.name.trim()}" created in local preview memory.`);
  };

  const handleCreateCreative = async (input: {
    campaignId: string;
    placement: string;
    destinationUrl?: string | null;
  }) => {
    const camp = overview.campaigns.find((c) => c.id === input.campaignId);
    const newCr = {
      id: `prev-cr-${Date.now()}`,
      campaignId: input.campaignId,
      campaignName: camp?.name ?? "Direct Campaign",
      placement: input.placement.trim(),
      status: "active" as const,
      destinationUrl: input.destinationUrl ?? null,
      disclosureLabel: "Sponsored",
      assetMediaId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setOverview((prev) => ({
      ...prev,
      creatives: [newCr, ...prev.creatives],
      metrics: {
        ...prev.metrics,
        totalCreatives: prev.metrics.totalCreatives + 1
      }
    }));
    setActionMessage(`Preview state only: Creative assigned to "${input.placement.trim()}" in local preview memory.`);
  };

  const handleApproveCampaign = async (campaignId: string, approved: boolean) => {
    setOverview((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) =>
        c.id === campaignId
          ? {
              ...c,
              reviewStatus: (approved ? "approved" : "rejected") as any,
              status: (approved ? "approved" : "rejected") as any
            }
          : c
      )
    }));
    setActionMessage(
      `Preview state only: Campaign ${approved ? "approved" : "rejected"} in local preview memory.`
    );
  };

  const handleUpdateCampaignStatus = async (campaignId: string, status: string) => {
    setOverview((prev) => ({
      ...prev,
      campaigns: prev.campaigns.map((c) =>
        c.id === campaignId ? { ...c, status: status as any } : c
      )
    }));
    setActionMessage(`Preview state only: Campaign status updated to ${status.toUpperCase()} in local preview memory.`);
  };

  return (
    <StudioAdvertisingDeskView
      overview={overview}
      isLoading={false}
      error={null}
      onRefresh={async () => {}}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      searchQuery={searchQuery}
      onChangeSearchQuery={setSearchQuery}
      statusFilter={statusFilter}
      onChangeStatusFilter={setStatusFilter}
      onCreateAdvertiser={handleCreateAdvertiser}
      onCreateCampaign={handleCreateCampaign}
      onCreateCreative={handleCreateCreative}
      onApproveCampaign={handleApproveCampaign}
      onUpdateCampaignStatus={handleUpdateCampaignStatus}
      canCreate={true}
      canApprove={true}
      actionMessage={actionMessage}
      isMutating={false}
      isOwnerPreview={true}
      onOpenOrders={() => previewNavigate("/owner-preview/studio/orders" as never)}
    />
  );
}

export function OwnerPreviewSubscribersView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [directory, setDirectory] = useState(() => buildPreviewSubscribersDirectory());
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const handleUpdateStatus = async (subscriberId: string, status: string) => {
    setDirectory((prev) => ({
      ...prev,
      subscribers: prev.subscribers.map((s) =>
        s.id === subscriberId ? { ...s, status: status as any } : s
      )
    }));
    setActionMessage(`Preview state only: Subscriber account status set to ${status.toUpperCase()} in local preview memory.`);
  };

  const handleGrantEntitlement = async (
    subscriberId: string,
    policyKey: string,
    durationDays: number
  ) => {
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + durationDays * 24 * 60 * 60 * 1000);
    setDirectory((prev) => ({
      ...prev,
      subscribers: prev.subscribers.map((s) =>
        s.id === subscriberId
          ? {
              ...s,
              hasActivePremium: true,
              entitlements: [
                {
                  id: `prev-ent-${Date.now()}`,
                  policyKey,
                  startsAt: startsAt.toISOString(),
                  endsAt: endsAt.toISOString(),
                  provider: "staff_grant",
                  providerReference: `preview_grant_${durationDays}d`,
                  isActive: true
                },
                ...s.entitlements
              ]
            }
          : s
      )
    }));
    setActionMessage(
      `Preview state only: Granted ${durationDays}-day ${policyKey.toUpperCase()} entitlement pass in local preview memory.`
    );
  };

  return (
    <StudioSubscribersDeskView
      directory={directory}
      isLoading={false}
      error={null}
      onRefresh={async () => {}}
      searchQuery={searchQuery}
      onChangeSearchQuery={setSearchQuery}
      statusFilter={statusFilter}
      onChangeStatusFilter={setStatusFilter}
      onUpdateStatus={handleUpdateStatus}
      onGrantEntitlement={handleGrantEntitlement}
      canManage={true}
      actionMessage={actionMessage}
      isMutating={false}
      isOwnerPreview={true}
      onOpenPremium={() => previewNavigate("/owner-preview/studio/premium" as never)}
    />
  );
}

export function OwnerPreviewPremiumView() {
  const { previewNavigate } = useOwnerPreviewNavigation();
  const [overview, setOverview] = useState(() => buildPreviewPremiumOperationsOverview());
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const handleSetStoryAccess = async (storyId: string, policy: "public" | "premium") => {
    setOverview((prev) => ({
      ...prev,
      recentPremiumStories: prev.recentPremiumStories.map((st) =>
        st.id === storyId ? { ...st, accessPolicy: policy } : st
      )
    }));
    setActionMessage(
      `Preview state only: Story access policy updated to ${policy.toUpperCase()} in local preview memory.`
    );
  };

  return (
    <StudioPremiumDeskView
      overview={overview}
      isLoading={false}
      error={null}
      onRefresh={async () => {}}
      onSetStoryAccess={handleSetStoryAccess}
      canManage={true}
      canAssign={true}
      actionMessage={actionMessage}
      isMutating={false}
      isOwnerPreview={true}
      onOpenSubscribers={() => previewNavigate("/owner-preview/studio/subscribers" as never)}
      onOpenStory={(storyId) =>
        previewNavigate({
          pathname: "/owner-preview/studio/create-edit",
          params: { storyId }
        } as never)
      }
    />
  );
}

export function OwnerPreviewAiDeskView() {
  const [overview] = useState(() => buildPreviewAiAssistOverview());
  const [citationsDir, setCitationsDir] = useState(() => buildPreviewCitationsDirectory());
  const [selectedTask, setSelectedTask] = useState<any>("headline_alternatives");
  const [promptText, setPromptText] = useState("Harare municipal water supply and regional typhoid containment");
  const [contextText, setContextText] = useState("Testing local water treatment chemical shortages.");
  const [runningAssist, setRunningAssist] = useState(false);
  const [currentResult, setCurrentResult] = useState<any>(() => overview.recentSessions[0] ?? null);
  const [activeTab, setActiveTab] = useState<"assistant" | "sessions" | "citations">("assistant");
  const [citationFilter, setCitationFilter] = useState("all");
  const [citationSearch, setCitationSearch] = useState("");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const filteredCitations = useMemo(() => {
    let list = citationsDir.citations;
    if (citationFilter !== "all") {
      list = list.filter((c) => c.status === citationFilter);
    }
    if (citationSearch.trim()) {
      const q = citationSearch.toLowerCase();
      list = list.filter((c) => c.title.toLowerCase().includes(q) || c.sourceName.toLowerCase().includes(q));
    }
    return {
      ...citationsDir,
      citations: list
    };
  }, [citationsDir, citationFilter, citationSearch]);

  const handleSelectTask = (task: any) => {
    setSelectedTask(task);
    const match = overview.recentSessions.find((s) => s.taskType === task);
    if (match) {
      setCurrentResult(match);
    }
  };

  const handleRunAssist = () => {
    setRunningAssist(true);
    setTimeout(() => {
      setRunningAssist(false);
      const match = overview.recentSessions.find((s) => s.taskType === selectedTask) ?? {
        id: `prev-ai-sess-${Date.now()}`,
        storyId: "prev-story-001",
        storyTitle: "Harare Water Treatment Chemical Stockpiles Fall Below Reserve Thresholds",
        taskType: selectedTask,
        inputPrompt: promptText,
        inputContext: contextText,
        suggestions: selectedTask === "evidence_gap" ? [
          {
            type: "gap_identification",
            text: "Unverified Claim: 'Mortality rates projected to climb 30% without chemical restocking.'",
            rationale: "No epidemiological modeling or MOHCC surveillance citation provided. Recommend attributing to named clinical source."
          },
          {
            type: "source_balance",
            text: "Data Gap: 12-day stockpile figure lacks baseline comparison against statutory 90-day municipal buffer.",
            rationale: "Include Harare Water statutory minimum buffer regulations to establish public health context."
          }
        ] : [
          {
            type: "ai_suggestion",
            text: `Simulated recommendation for ${String(selectedTask).replace(/_/g, " ")}`,
            rationale: "Generated based on provided newsroom draft context."
          }
        ],
        provider: "gemini-1.5-pro (Simulated)",
        providerStatus: "active",
        status: "completed",
        safetyFlags: {
          canPublish: false,
          canApprove: false,
          canBypassReview: false,
          humanReviewRequired: true
        },
        createdBy: "prev-staff-001",
        createdAt: new Date().toISOString()
      };
      setCurrentResult(match);
      setActionMessage({ text: `Simulated ${String(selectedTask).replace(/_/g, " ")} assist complete (Owner Visual Preview — non-persistent)`, type: "success" });
    }, 400);
  };

  const handleCopy = (_text: string, index: number) => {
    setCopiedIndex(index);
    setActionMessage({ text: "Copied to clipboard (sample suggestion)", type: "success" });
    setTimeout(() => setCopiedIndex(null), 2500);
  };

  const handleStatusUpdate = (citId: string, status: string) => {
    setCitationsDir((prev) => ({
      ...prev,
      citations: prev.citations.map((c) => (c.id === citId ? { ...c, status: status as any } : c))
    }));
    setActionMessage({ text: `Simulated citation status updated to ${status} (Owner Preview only)`, type: "success" });
  };

  return (
    <StudioAiDeskPresentation
      overview={overview}
      citationsDir={filteredCitations}
      selectedTask={selectedTask}
      onSelectTask={handleSelectTask}
      promptText={promptText}
      onChangePromptText={setPromptText}
      contextText={contextText}
      onChangeContextText={setContextText}
      onRunAssist={handleRunAssist}
      runningAssist={runningAssist}
      currentResult={currentResult}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      citationFilter={citationFilter}
      onChangeCitationFilter={setCitationFilter}
      citationSearch={citationSearch}
      onChangeCitationSearch={setCitationSearch}
      onOpenRecordModal={() => setActionMessage({ text: "Record citation modal is simulated in preview mode", type: "success" })}
      onUpdateCitationStatus={handleStatusUpdate}
      copiedIndex={copiedIndex}
      onCopySuggestion={handleCopy}
      canExecuteAssist={true}
      canVerifyCitation={true}
      actionMessage={actionMessage}
      isOwnerPreview={true}
    />
  );
}

export function OwnerPreviewAuthorsView() {
  const [directory, setDirectory] = useState(() => buildPreviewAuthorsDirectory());
  const [taxonomy, setTaxonomy] = useState(() => buildPreviewTaxonomyDirectory());
  const [activeTab, setActiveTab] = useState<"authors" | "taxonomy">("authors");
  const [searchQuery, setSearchQuery] = useState("");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const filteredDirectory = useMemo(() => {
    if (!searchQuery.trim()) return directory;
    const q = searchQuery.toLowerCase();
    return {
      ...directory,
      authors: directory.authors.filter(
        (a) =>
          a.displayName.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q) ||
          (a.bio && a.bio.toLowerCase().includes(q))
      )
    };
  }, [directory, searchQuery]);

  const filteredTaxonomy = useMemo(() => {
    if (!searchQuery.trim()) return taxonomy;
    const q = searchQuery.toLowerCase();
    return {
      ...taxonomy,
      sections: taxonomy.sections.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.slug.toLowerCase().includes(q)
      )
    };
  }, [taxonomy, searchQuery]);

  const handleCreateAuthor = async (displayName: string, slug?: string, bio?: string) => {
    const newAuthor: NewsroomAuthorItem = {
      id: `auth-${Date.now()}`,
      displayName,
      slug: slug || displayName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      bio: bio ?? null,
      wordpressSourceId: null,
      createdAt: new Date().toISOString(),
      storyCount: 0,
      boundStaffId: null,
      boundStaffName: null,
      boundStaffEmail: null
    };
    setDirectory((prev) => ({
      ...prev,
      metrics: {
        ...prev.metrics,
        totalAuthors: prev.metrics.totalAuthors + 1,
        unboundAuthorsCount: prev.metrics.unboundAuthorsCount + 1
      },
      authors: [newAuthor, ...prev.authors]
    }));
    setActionMessage("Author created (Owner Visual Preview — sample data)");
    setTimeout(() => setActionMessage(null), 3000);
  };

  const handleUpdateAuthor = async (authorId: string, displayName: string, bio?: string) => {
    setDirectory((prev) => ({
      ...prev,
      authors: prev.authors.map((a) =>
        a.id === authorId ? { ...a, displayName, bio: bio ?? null } : a
      )
    }));
    setActionMessage("Author updated (Owner Visual Preview — sample data)");
    setTimeout(() => setActionMessage(null), 3000);
  };

  const handleBindStaffAuthor = async (staffId: string, authorId: string | null) => {
    const matchedStaff = PREVIEW_STAFF_DIRECTORY.find((s) => s.id === staffId);
    setDirectory((prev) => ({
      ...prev,
      authors: prev.authors.map((a) =>
        a.id === authorId
          ? {
              ...a,
              boundStaffId: staffId,
              boundStaffName: matchedStaff?.displayName ?? "Linked Staff",
              boundStaffEmail: matchedStaff?.email ?? "staff@preview.healthtimes.co.zw"
            }
          : a.boundStaffId === staffId
          ? { ...a, boundStaffId: null, boundStaffName: null, boundStaffEmail: null }
          : a
      )
    }));
    setActionMessage("Staff author binding updated (Owner Visual Preview — sample data)");
    setTimeout(() => setActionMessage(null), 3000);
  };

  const handleCreateSection = async (name: string, slug?: string, parentId?: string | null) => {
    const parent = taxonomy.sections.find((s) => s.id === parentId);
    const newSection: NewsroomSectionItem = {
      id: `sec-${Date.now()}`,
      name,
      slug: slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      parentId: parentId ?? null,
      parentName: parent?.name ?? null,
      wordpressSourceId: null,
      createdAt: new Date().toISOString(),
      storyCount: 0
    };
    setTaxonomy((prev) => ({
      ...prev,
      metrics: {
        ...prev.metrics,
        totalSections: prev.metrics.totalSections + 1,
        rootSectionsCount: parentId ? prev.metrics.rootSectionsCount : prev.metrics.rootSectionsCount + 1
      },
      sections: [...prev.sections, newSection]
    }));
    setActionMessage("Section created (Owner Visual Preview — sample data)");
    setTimeout(() => setActionMessage(null), 3000);
  };

  return (
    <StudioAuthorsDeskView
      directory={filteredDirectory}
      taxonomy={filteredTaxonomy}
      isLoading={false}
      error={null}
      onRefresh={async () => {}}
      searchQuery={searchQuery}
      onChangeSearchQuery={setSearchQuery}
      activeTab={activeTab}
      onChangeTab={setActiveTab}
      onCreateAuthor={handleCreateAuthor}
      onUpdateAuthor={handleUpdateAuthor}
      onBindStaffAuthor={handleBindStaffAuthor}
      onCreateSection={handleCreateSection}
      canManage={true}
      actionMessage={actionMessage}
      isMutating={false}
      staffOptions={PREVIEW_STAFF_DIRECTORY.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        email: s.email,
        desk: s.desk
      }))}
      isOwnerPreview={true}
    />
  );
}

export function OwnerPreviewSettingsView() {
  const [overview, setOverview] = useState(() => buildPreviewPlatformSettingsOverview());
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const handleUpdateSetting = async (key: string, value: Record<string, unknown>) => {
    setOverview((prev) => ({
      ...prev,
      settings: prev.settings.map((s) =>
        s.key === key ? { ...s, value, updatedAt: new Date().toISOString() } : s
      )
    }));
    setActionMessage(`Preview state only: Setting '${key}' updated in local preview memory (staging/production unchanged).`);
    setTimeout(() => setActionMessage(null), 3000);
  };

  return (
    <StudioSettingsDeskView
      overview={overview}
      isLoading={false}
      error={null}
      onRefresh={async () => {}}
      onUpdateSetting={handleUpdateSetting}
      canManage={true}
      actionMessage={actionMessage}
      isMutating={false}
      isOwnerPreview={true}
    />
  );
}

export function OwnerPreviewFinanceView({
  initialTab = "overview",
  defaultExpenseScope = "all"
}: {
  initialTab?: FinanceTab;
  defaultExpenseScope?: "all" | "my";
}) {
  const { activePersona } = useOwnerPreviewNavigation();
  const overview = useMemo(() => buildPreviewFinanceOverview(), []);
  const statements = useMemo(() => buildPreviewFinanceStatements(), []);
  const aging = useMemo(() => buildPreviewReceivablesAging(), []);
  const invoices = useMemo(() => buildPreviewInvoices(), []);
  const payments = useMemo(() => buildPreviewPayments(), []);
  const expenses = useMemo(() => buildPreviewExpenses(), []);
  const orders = useMemo(() => buildPreviewCommercialOrders(), []);
  const customers = useMemo(() => buildPreviewCustomers(), []);
  const trialBalance = useMemo(() => buildPreviewTrialBalance(), []);
  const pnl = useMemo(() => buildPreviewProfitAndLoss(), []);
  const balanceSheet = useMemo(() => buildPreviewBalanceSheet(), []);
  const journals = useMemo(() => buildPreviewJournals(), []);

  return (
    <StudioFinanceDeskView
      initialTab={initialTab}
      isOwnerPreview={true}
      defaultExpenseScope={defaultExpenseScope}
      currentStaffName={activePersona.name}
      previewOverview={overview}
      previewStatements={statements}
      previewAging={aging}
      previewInvoices={invoices}
      previewPayments={payments}
      previewExpenses={expenses}
      previewOrders={orders}
      previewCustomers={customers}
      previewTrialBalance={trialBalance}
      previewProfitAndLoss={pnl}
      previewBalanceSheet={balanceSheet}
      previewJournals={journals}
    />
  );
}

export function OwnerPreviewModuleScreen({
  moduleSlug,
  storyId,
  assignmentId
}: {
  moduleSlug: string;
  storyId?: string | undefined;
  assignmentId?: string | undefined;
}) {
  switch (moduleSlug) {
    case "finance":
      return (
        <OwnerPreviewShell
          activeKey="finance"
          title="Financial Overview & Operations (Owner Visual Preview)"
          subtitle="Multi-currency invoicing, accounts receivable aging, immutable cash receipts ledger, and operational statements."
        >
          <OwnerPreviewFinanceView initialTab="overview" />
        </OwnerPreviewShell>
      );
    case "finance-invoices":
      return (
        <OwnerPreviewShell
          activeKey="finance-invoices"
          title="Invoices & Commercial Billing (Owner Visual Preview)"
          subtitle="Direct advertising invoicing, lifecycle status progression, approvals, and immutable payment terms."
        >
          <OwnerPreviewFinanceView initialTab="invoices" />
        </OwnerPreviewShell>
      );
    case "finance-aging":
      return (
        <OwnerPreviewShell
          activeKey="finance-aging"
          title="Accounts Receivable Aging Breakdown (Owner Visual Preview)"
          subtitle="Standard financial aging analysis across 1–30, 31–60, 61–90, and 90+ days past due buckets."
        >
          <OwnerPreviewFinanceView initialTab="aging" />
        </OwnerPreviewShell>
      );
    case "finance-payments":
      return (
        <OwnerPreviewShell
          activeKey="finance-payments"
          title="Cash Receipts & Payments Ledger (Owner Visual Preview)"
          subtitle="Auditable payments ledger with duplicate-payment protection and controls that prevent overpayment."
        >
          <OwnerPreviewFinanceView initialTab="payments" />
        </OwnerPreviewShell>
      );
    case "finance-expenses":
      return (
        <OwnerPreviewShell
          activeKey="finance-expenses"
          title="Newsroom Expense Claims & Approvals (Owner Visual Preview)"
          subtitle="Field reporting, travel, freelance photojournalism, and office supplies reimbursement ledger."
        >
          <OwnerPreviewFinanceView initialTab="expenses" />
        </OwnerPreviewShell>
      );
    case "finance-trial-balance":
      return (
        <OwnerPreviewShell
          activeKey="finance-trial-balance"
          title="General Ledger Trial Balance (Owner Visual Preview)"
          subtitle="Double-entry debit and credit verification across chart of accounts with automated equality validation."
        >
          <OwnerPreviewFinanceView initialTab="trial-balance" />
        </OwnerPreviewShell>
      );
    case "finance-pnl":
      return (
        <OwnerPreviewShell
          activeKey="finance-pnl"
          title="Operating Profit & Loss Statement (Owner Visual Preview)"
          subtitle="GAAP income statement extracted from posted journals showing billed advertising revenues, operational expenses, and net surplus."
        >
          <OwnerPreviewFinanceView initialTab="pnl" />
        </OwnerPreviewShell>
      );
    case "finance-balance-sheet":
      return (
        <OwnerPreviewShell
          activeKey="finance-balance-sheet"
          title="Statement of Financial Position / Balance Sheet (Owner Visual Preview)"
          subtitle="Assets, liabilities, reserves, and retained operational surplus verifying the fundamental accounting equation."
        >
          <OwnerPreviewFinanceView initialTab="balance-sheet" />
        </OwnerPreviewShell>
      );
    case "finance-journals":
      return (
        <OwnerPreviewShell
          activeKey="finance-journals"
          title="General Ledger Journal Entries (Owner Visual Preview)"
          subtitle="Immutable chronological audit ledger of double-entry operational and manual journals with reversal controls."
        >
          <OwnerPreviewFinanceView initialTab="journals" />
        </OwnerPreviewShell>
      );
    case "my-expenses":
      return (
        <OwnerPreviewShell
          activeKey="my-expenses"
          title="My Expense Claims (Owner Visual Preview)"
          subtitle="Individual journalist and staff member expense claims and payout status."
        >
          <OwnerPreviewFinanceView initialTab="expenses" defaultExpenseScope="my" />
        </OwnerPreviewShell>
      );
    case "finance-statements":
      return (
        <OwnerPreviewShell
          activeKey="finance-statements"
          title="Operating Financial Statements (Owner Visual Preview)"
          subtitle="Operational income statement, revenue by placement breakdown, cash receipts, and expense summaries."
        >
          <OwnerPreviewFinanceView initialTab="statements" />
        </OwnerPreviewShell>
      );
    case "finance-customers":
      return (
        <OwnerPreviewShell
          activeKey="finance-customers"
          title="Billing Customers & Accounts (Owner Visual Preview)"
          subtitle="Corporate advertiser accounts, billing profiles, payment terms, and tax registration records."
        >
          <OwnerPreviewFinanceView initialTab="customers" />
        </OwnerPreviewShell>
      );
    case "orders":
      return (
        <OwnerPreviewShell
          activeKey="orders"
          title="Commercial Orders & Campaign Bookings (Owner Visual Preview)"
          subtitle="Direct advertising insertion orders, booking lifecycle, and commercial billing status tracking."
        >
          <OwnerPreviewFinanceView initialTab="customers" />
        </OwnerPreviewShell>
      );
    case "stories":
      return (
        <OwnerPreviewShell
          activeKey="stories"
          title="Stories Index (Owner Visual Preview)"
          subtitle="All canonical workflow states, Public & Premium access policies, and newsroom desks populated with non-persistent sample stories."
        >
          <OwnerPreviewStoriesView />
        </OwnerPreviewShell>
      );
    case "create-edit":
      return (
        <OwnerPreviewShell
          activeKey="create-edit"
          title="Story Workspace (Owner Visual Preview)"
          subtitle={`Full ${STORY_WORKSPACE_TABS.length}-tab editorial workspace (${STORY_WORKSPACE_TABS.map((t) => t[1]).join(", ")}) with interactive save-state and review dialog simulators.`}
        >
          <OwnerPreviewStoryWorkspace initialStoryId={storyId} />
        </OwnerPreviewShell>
      );
    case "review-queue":
      return (
        <OwnerPreviewShell
          activeKey="review-queue"
          title="Review Queue & Editorial Triage (Owner Visual Preview)"
          subtitle="Daily editorial triage across Submitted, Fact check, Health / Science review, Copy edit, Editor review, and Ready gates."
        >
          <OwnerPreviewReviewQueueView />
        </OwnerPreviewShell>
      );
    case "planning":
      return (
        <OwnerPreviewShell
          activeKey="planning"
          title="Planning & News Budget (Owner Visual Preview)"
          subtitle="Editorial assignment commissioning, desk workload tracking, and local-only progression simulation."
        >
          <OwnerPreviewPlanningView />
        </OwnerPreviewShell>
      );
    case "assignments":
      return (
        <OwnerPreviewShell
          activeKey="assignments"
          title="My Assignments (Owner Visual Preview)"
          subtitle="Reporter-facing operational view across all six assignment stages (Assigned → Complete) with local self-progression."
        >
          <OwnerPreviewAssignmentsView targetAssignmentId={assignmentId} />
        </OwnerPreviewShell>
      );
    case "calendar":
      return (
        <OwnerPreviewShell
          activeKey="calendar"
          title="Editorial Calendar & Agenda (Owner Visual Preview)"
          subtitle="Unified chronological Agenda and 7-Day Week view derived from story deadlines, scheduled publications, and assignment deadlines."
        >
          <OwnerPreviewCalendarView />
        </OwnerPreviewShell>
      );
    case "homepage":
      return (
        <OwnerPreviewShell
          activeKey="homepage"
          title="Homepage Presentation & Curation (Owner Visual Preview)"
          subtitle="Editorial homepage curation for the HealthTimes reader home, including Hero (max 1), Top Stories (ranks 1-6), and thematic sections."
        >
          <OwnerPreviewHomepageView />
        </OwnerPreviewShell>
      );
    case "media":
      return (
        <OwnerPreviewShell
          activeKey="media"
          title="Media Library (Owner Visual Preview)"
          subtitle="Visual inspection of newsroom media assets, editorial metadata, safe preview sandboxing, and story usage handoffs."
        >
          <OwnerPreviewMediaLibraryView />
        </OwnerPreviewShell>
      );
    case "video-desk":
      return (
        <OwnerPreviewShell
          activeKey="video-desk"
          title="Video Desk (Owner Visual Preview)"
          subtitle="Editorial video library, source provenance, duration, related story linking, and publication-ready lifecycle."
        >
          <OwnerPreviewVideoDeskView />
        </OwnerPreviewShell>
      );
    case "live-desk":
      return (
        <OwnerPreviewShell
          activeKey="live-desk"
          title="Live Desk Registry & Operations (Owner Visual Preview)"
          subtitle="Editorial live coverage lifecycle (Upcoming → Live → Ended), live blog / scheduled kinds, related story linking, and public projection."
        >
          <OwnerPreviewLiveDeskView />
        </OwnerPreviewShell>
      );
    case "social":
      return (
        <OwnerPreviewShell
          activeKey="social"
          title="Social Desk & Distribution (Owner Visual Preview)"
          subtitle="Create story-linked social posts, review and approve them, then prepare approved posts for publication on connected social channels."
        >
          <OwnerPreviewSocialDeskView />
        </OwnerPreviewShell>
      );
    case "newsletters":
      return (
        <OwnerPreviewShell
          activeKey="newsletters"
          title="Newsletter Desk & Campaigns (Owner Visual Preview)"
          subtitle="Create newsletters, choose consented audiences, review and approve campaigns, then prepare them for sending through the configured email service."
        >
          <OwnerPreviewNewsletterDeskView />
        </OwnerPreviewShell>
      );
    case "push-alerts":
      return (
        <OwnerPreviewShell
          activeKey="push-alerts"
          title="Push Alert Desk (Owner Visual Preview)"
          subtitle="Create reader alerts, review and approve them, choose the audience, and prepare approved alerts for delivery."
        >
          <OwnerPreviewPushAlertDeskView />
        </OwnerPreviewShell>
      );
    case "whatsapp":
      return (
        <OwnerPreviewShell
          activeKey="whatsapp"
          title="WhatsApp Desk & Broadcasts (Owner Visual Preview)"
          subtitle="Create WhatsApp broadcasts, review and approve them, select the audience, and track preparation for delivery through the connected WhatsApp service."
        >
          <OwnerPreviewWhatsAppDeskView />
        </OwnerPreviewShell>
      );
    case "analytics":
      return (
        <OwnerPreviewShell
          activeKey="analytics"
          title="Analytics & Intelligence (Owner Visual Preview)"
          subtitle="Truthful first-party editorial inventory, publishing velocity, and external growth integrations."
        >
          <OwnerPreviewAnalyticsView />
        </OwnerPreviewShell>
      );
    case "audience":
      return (
        <OwnerPreviewShell
          activeKey="audience"
          title="Audience Intelligence (Owner Visual Preview)"
          subtitle="Verified first-party reader audience, consented contacts, and multi-channel reach."
        >
          <OwnerPreviewAudienceView />
        </OwnerPreviewShell>
      );
    case "search-growth":
      return (
        <OwnerPreviewShell
          activeKey="search-growth"
          title="Search & Growth (Owner Visual Preview)"
          subtitle="Google Search Console authority, organic SEO audit, and academic research citations."
        >
          <OwnerPreviewSearchGrowthView />
        </OwnerPreviewShell>
      );
    case "staff-roles":
      return (
        <OwnerPreviewShell
          activeKey="staff-roles"
          title="Staff & Roles Administration (Owner Visual Preview)"
          subtitle="Newsroom staff directory, role catalog, fine-grained capabilities, status management, and immutable audit logs."
        >
          <OwnerPreviewStaffRolesView />
        </OwnerPreviewShell>
      );
    case "advertising":
      return (
        <OwnerPreviewShell
          activeKey="advertising"
          title="Advertising Manager (Owner Visual Preview)"
          subtitle="Direct advertising campaigns, creative asset review, advertiser accounts, and layout placement governance."
        >
          <OwnerPreviewAdvertisingView />
        </OwnerPreviewShell>
      );
    case "subscribers":
      return (
        <OwnerPreviewShell
          activeKey="subscribers"
          title="Subscribers & Entitlements (Owner Visual Preview)"
          subtitle="Verified subscriber accounts, access pass grant management, status lifecycle, and entitlement duration tracking."
        >
          <OwnerPreviewSubscribersView />
        </OwnerPreviewShell>
      );
    case "premium":
      return (
        <OwnerPreviewShell
          activeKey="premium"
          title="Premium Policies & Monetization (Owner Visual Preview)"
          subtitle="Editorial access policies, meter paywall governance, public teaser policy, and subscriber entitlement channel breakdown."
        >
          <OwnerPreviewPremiumView />
        </OwnerPreviewShell>
      );
    case "ai-desk":
      return (
        <OwnerPreviewShell
          activeKey="ai-desk"
          title="AI Editorial Assistant & Citations Desk (Owner Visual Preview)"
          subtitle="Bounded editorial research, headline drafting, fact-checking, and verified citation intelligence."
        >
          <OwnerPreviewAiDeskView />
        </OwnerPreviewShell>
      );
    case "authors":
      return (
        <OwnerPreviewShell
          activeKey="authors"
          title="Authors & Taxonomy Registry (Owner Visual Preview)"
          subtitle="Public byline directory, staff author assignments, and hierarchical editorial taxonomy sections."
        >
          <OwnerPreviewAuthorsView />
        </OwnerPreviewShell>
      );
    case "settings":
      return (
        <OwnerPreviewShell
          activeKey="settings"
          title="Platform Settings & Integrations (Owner Visual Preview)"
          subtitle="Manage newsroom configuration, review connected-service health, protect sensitive settings, and track administrative changes."
        >
          <OwnerPreviewSettingsView />
        </OwnerPreviewShell>
      );
    default:
      return (
        <OwnerPreviewShell
          activeKey="today"
          title="Newsroom Today (Owner Visual Preview)"
          subtitle="Daily editorial operations overview."
        >
          <OwnerPreviewTodayDashboard />
        </OwnerPreviewShell>
      );
  }
}

const styles = StyleSheet.create({
  pageRoot: {
    flex: 1,
    width: "100%",
    maxWidth: "100%",
    minWidth: 0,
    overflow: "hidden",
    backgroundColor: colors.paperMuted
  },
  unavailableScreen: {
    flex: 1,
    backgroundColor: colors.paperMuted,
    justifyContent: "center",
    alignItems: "center",
    padding: 24
  },
  unavailableCard: {
    maxWidth: 520,
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 24,
    gap: 8
  },
  unavailableKicker: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: colors.live
  },
  unavailableTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: colors.ink
  },
  unavailableBody: {
    fontSize: 13,
    color: colors.inkMuted
  },
  watermarkBanner: {
    backgroundColor: "#7C2D12",
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: "#F59E0B",
    gap: 4
  },
  watermarkTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  watermarkPrimaryText: {
    color: "#FEF3C7",
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.9
  },
  watermarkPillsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6
  },
  watermarkPill: {
    backgroundColor: "#9A3412",
    borderWidth: 1,
    borderColor: "#FBBF24",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4
  },
  watermarkPillText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6
  },
  watermarkSubtitle: {
    color: "#FDE68A",
    fontSize: 11,
    fontWeight: "600"
  },
  topHeader: {
    backgroundColor: colors.navy,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12
  },
  brandKicker: {
    color: "#93C5FD",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8
  },
  brandTitle: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800"
  },
  headerRightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8
  },
  headerActionBtn: {
    backgroundColor: colors.live,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.sm
  },
  headerActionBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700"
  },
  mobileNavWrapper: {
    width: "100%",
    maxWidth: "100%",
    overflow: "hidden",
    backgroundColor: colors.paper,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: 8,
    paddingHorizontal: spacing.md
  },
  mobileNavScroll: {
    width: "100%",
    maxWidth: "100%",
    overflow: "scroll"
  },
  mobileNavRow: {
    gap: 8
  },
  mobileNavPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.paperMuted,
    borderWidth: 1,
    borderColor: colors.border
  },
  mobileNavPillActive: {
    backgroundColor: colors.navy,
    borderColor: colors.navy
  },
  mobileNavPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.ink
  },
  mobileNavPillTextActive: {
    color: "#FFFFFF"
  },
  bodyLayout: {
    flex: 1,
    flexDirection: "row",
    width: "100%",
    maxWidth: "100%",
    minWidth: 0
  },
  sidebar: {
    width: 240,
    backgroundColor: colors.paper,
    borderRightWidth: 1,
    borderRightColor: colors.border,
    padding: spacing.md,
    gap: 6
  },
  sidebarSectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: colors.inkMuted,
    marginBottom: 6
  },
  sidebarNavItem: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.sm
  },
  sidebarNavItemActive: {
    backgroundColor: colors.navy
  },
  sidebarNavText: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.ink
  },
  sidebarNavTextActive: {
    color: "#FFFFFF"
  },
  sidebarSafetyCard: {
    marginTop: 18,
    padding: 12,
    borderRadius: radius.sm,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#F59E0B",
    gap: 4
  },
  sidebarSafetyTitle: {
    fontSize: 10,
    fontWeight: "800",
    color: "#92400E"
  },
  sidebarSafetyBody: {
    fontSize: 11,
    lineHeight: 16,
    color: "#B45309"
  },
  personaBar: {
    backgroundColor: "#1E293B",
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#334155",
    gap: 8
  },
  personaBarHeader: {
    gap: 2
  },
  personaBarLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1,
    color: "#38BDF8"
  },
  personaBarSub: {
    fontSize: 11,
    color: "#94A3B8"
  },
  personaPillsRow: {
    flexDirection: "row",
    gap: 8,
    paddingVertical: 2
  },
  personaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: "#0F172A",
    borderWidth: 1,
    borderColor: "#334155"
  },
  personaPillActive: {
    backgroundColor: "#0369A1",
    borderColor: "#38BDF8"
  },
  personaPillAvatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#334155",
    alignItems: "center",
    justifyContent: "center"
  },
  personaPillAvatarActive: {
    backgroundColor: "#FFFFFF"
  },
  personaPillAvatarText: {
    fontSize: 10,
    fontWeight: "900",
    color: "#F8FAFC"
  },
  personaPillAvatarTextActive: {
    color: "#0369A1"
  },
  personaPillName: {
    fontSize: 11,
    fontWeight: "800",
    color: "#E2E8F0"
  },
  personaPillNameActive: {
    color: "#FFFFFF"
  },
  personaPillRole: {
    fontSize: 9,
    color: "#94A3B8"
  },
  personaPillRoleActive: {
    color: "#BAE6FD"
  },
  roleAlertBox: {
    backgroundColor: "#FEF2F2",
    borderBottomWidth: 1,
    borderBottomColor: "#EF4444",
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    gap: 2
  },
  roleAlertTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: "#B91C1C",
    letterSpacing: 0.8
  },
  roleAlertText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#7F1D1D"
  },
  identityCard: {
    backgroundColor: "#F8FAFC",
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
    marginBottom: spacing.md,
    gap: 6
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center"
  },
  avatarText: {
    fontSize: 12,
    fontWeight: "900",
    color: "#FFFFFF"
  },
  identityInfo: {
    flex: 1
  },
  identityName: {
    fontSize: 12,
    fontWeight: "800",
    color: colors.ink
  },
  identityHandle: {
    fontSize: 10,
    color: colors.inkMuted
  },
  roleBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    backgroundColor: colors.navy
  },
  roleBadgeText: {
    fontSize: 9,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 0.5
  },
  personaScopeText: {
    fontSize: 10,
    color: colors.inkMuted,
    lineHeight: 14
  },
  sidebarScroll: {
    flex: 1
  },
  domainSection: {
    marginBottom: spacing.md,
    gap: 2
  },
  domainHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 4,
    marginBottom: 4
  },
  domainTitle: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.blue,
    letterSpacing: 0.8
  },
  domainTitleLocked: {
    color: colors.inkMuted
  },
  domainLockedBadge: {
    fontSize: 8,
    fontWeight: "900",
    color: "#B91C1C",
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4
  },
  domainItems: {
    gap: 1
  },
  sidebarNavItemLocked: {
    opacity: 0.4
  },
  sidebarNavTextLocked: {
    color: colors.inkMuted
  },
  itemLockIcon: {
    fontSize: 9
  },
  mobileDomainSection: {
    gap: 4,
    marginRight: spacing.md
  },
  mobileDomainLabel: {
    fontSize: 10,
    fontWeight: "900",
    color: colors.inkMuted,
    letterSpacing: 0.6
  },
  mobileDomainPills: {
    flexDirection: "row",
    gap: 6
  },
  mobileNavPillLocked: {
    opacity: 0.45
  },
  mobileNavPillTextLocked: {
    color: colors.inkMuted
  },
  mainScroll: {
    flex: 1,
    minWidth: 0,
    maxWidth: "100%"
  },
  mainContainer: {
    padding: spacing.lg,
    gap: 16,
    width: "100%",
    maxWidth: 1180,
    minWidth: 0,
    alignSelf: "center"
  },
  moduleHeaderCard: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 16,
    gap: 4
  },
  moduleKicker: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: colors.live
  },
  moduleTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.ink
  },
  moduleSubtitle: {
    fontSize: 13,
    color: colors.inkMuted
  },
  previewNoticeBanner: {
    backgroundColor: "#FEF3C7",
    borderWidth: 1,
    borderColor: "#F59E0B",
    borderRadius: radius.md,
    padding: 12
  },
  previewNoticeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#92400E"
  },
  sectionStack: {
    gap: 14
  },
  card: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: 16,
    gap: 12
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  cardSectionKicker: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: colors.navy
  },
  linkText: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.blue
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  metricBox: {
    flex: 1,
    minWidth: 180,
    backgroundColor: colors.paperMuted,
    borderRadius: radius.sm,
    padding: 14,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border
  },
  metricBoxAlert: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA"
  },
  metricValue: {
    fontSize: 28,
    fontWeight: "900",
    color: colors.ink
  },
  metricValueAlert: {
    fontSize: 28,
    fontWeight: "900",
    color: colors.live
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.ink
  },
  metricHint: {
    fontSize: 11,
    color: colors.inkMuted
  },
  quickActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  primaryBtn: {
    backgroundColor: colors.blue,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: radius.sm
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700"
  },
  secondaryBtn: {
    backgroundColor: colors.paper,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm
  },
  secondaryBtnText: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: "600"
  },
  listStack: {
    gap: 8
  },
  rowCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: colors.paperMuted,
    borderRadius: radius.sm,
    padding: 12,
    gap: 12,
    flexWrap: "wrap"
  },
  badgeRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
    flexWrap: "wrap"
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800"
  },
  badgeInfo: {
    backgroundColor: "#EFF6FF",
    borderWidth: 1,
    borderColor: "#BFDBFE",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4
  },
  badgeTextInfo: {
    color: "#1D4ED8",
    fontSize: 10,
    fontWeight: "800"
  },
  badgeDanger: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA"
  },
  badgeTextDanger: {
    color: colors.live,
    fontSize: 10,
    fontWeight: "800"
  },
  badgeNeutral: {
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#CBD5E1",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4
  },
  badgeTextNeutral: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "700"
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.ink
  },
  rowMeta: {
    fontSize: 11,
    color: colors.inkMuted
  },
  stageGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  stageChipCard: {
    minWidth: 110,
    flex: 1,
    backgroundColor: colors.paperMuted,
    borderRadius: radius.sm,
    padding: 10,
    alignItems: "center",
    gap: 2,
    borderWidth: 1,
    borderColor: colors.border
  },
  stageChipCount: {
    fontSize: 18,
    fontWeight: "900",
    color: colors.ink
  },
  stageChipLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: colors.inkMuted,
    textAlign: "center"
  }
});
