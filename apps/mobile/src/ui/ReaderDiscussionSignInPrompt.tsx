import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import { AppState, Pressable, StyleSheet, Text, View } from "react-native";
import { usePathname, useRouter } from "expo-router";
import type { ReaderDiscussionService } from "../domain/contracts";
import type { ReaderCommentEligibility, ReaderStoryComment } from "../domain/models";
import { hasStagingConfig } from "../platform/config";
import { getStagingSupabaseClient } from "../platform/supabase";
import { services } from "../services";
import { useAppearance } from "../theme/AppearanceProvider";
import { layout, radius, spacing } from "../theme/tokens";
import { ReaderDiscussionPanel } from "./ReaderDiscussion";

export type DiscussionPanelComponent = ComponentType<{ canonicalStoryId: string | null }>;

export type DiscussionEligibilityGroup = "authentication_required" | "authenticated";

export type ReaderAuthChangeEvent = {
  event: string;
  authenticated: boolean;
};

export type ReaderAuthSubscriber = (
  listener: (change: ReaderAuthChangeEvent) => void
) => () => void;

export type ReaderFocusSubscriber = (listener: () => void) => () => void;

export function discussionSignInPromptState(reason: string | null | undefined): boolean {
  return reason === "authentication_required";
}

export function classifyDiscussionEligibility(
  eligibility: Pick<ReaderCommentEligibility, "status" | "reason"> | null | undefined
): DiscussionEligibilityGroup {
  if (discussionSignInPromptState(eligibility?.reason)) {
    return "authentication_required";
  }
  return "authenticated";
}

export function subscribeReaderAuthChanges(
  listener: (change: ReaderAuthChangeEvent) => void
): () => void {
  if (!hasStagingConfig) return () => {};
  try {
    const client = getStagingSupabaseClient();
    const auth = client?.auth as
      | {
          onAuthStateChange?: (
            cb: (event: string, session: unknown) => void
          ) => { data?: { subscription?: { unsubscribe?: () => void } } };
        }
      | undefined;
    if (typeof auth?.onAuthStateChange !== "function") return () => {};
    const { data } = auth.onAuthStateChange((event, session) => {
      listener({ event, authenticated: Boolean(session) });
    });
    let unsubscribed = false;
    return () => {
      if (unsubscribed) return;
      unsubscribed = true;
      try {
        data?.subscription?.unsubscribe?.();
      } catch {
        // Ignore teardown failures on stale subscriptions.
      }
    };
  } catch {
    return () => {};
  }
}

export function subscribeReaderFocus(listener: () => void): () => void {
  const cleanups: Array<() => void> = [];
  const hasWebListeners =
    typeof window !== "undefined" && typeof window.addEventListener === "function";

  if (hasWebListeners) {
    const onFocus = () => listener();
    window.addEventListener("focus", onFocus);
    cleanups.push(() => window.removeEventListener("focus", onFocus));
  }

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    const onVisibility = () => {
      if (document.visibilityState === "visible") listener();
    };
    document.addEventListener("visibilitychange", onVisibility);
    cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
  }

  if (!hasWebListeners && typeof document === "undefined") {
    try {
      const addListener = (
        AppState as {
          addEventListener?: (
            type: string,
            cb: (next: string) => void
          ) => { remove?: () => void };
        }
      )?.addEventListener;
      if (typeof addListener === "function") {
        const subscription = addListener("change", (nextState) => {
          if (nextState === "active") listener();
        });
        if (subscription && typeof subscription.remove === "function") {
          cleanups.push(() => subscription.remove?.());
        }
      }
    } catch {
      // Ignore unavailable native AppState listener.
    }
  }

  let cleaned = false;
  return () => {
    if (cleaned) return;
    cleaned = true;
    for (const cleanup of cleanups) {
      try {
        cleanup();
      } catch {
        // Ignore teardown failures.
      }
    }
  };
}

/**
 * Signed-out companion callout preserved for backwards compatibility.
 * Renders only when an unauthenticated reader must sign in.
 */
export function ReaderDiscussionSignInPrompt({
  canonicalStoryId
}: {
  canonicalStoryId: string | null;
}) {
  const router = useRouter();
  const { palette } = useAppearance();
  const [authRequired, setAuthRequired] = useState(false);

  useEffect(() => {
    let active = true;
    setAuthRequired(false);
    if (!canonicalStoryId) return () => { active = false; };
    void services.readerDiscussion
      .getEligibility(canonicalStoryId)
      .then((eligibility) => {
        if (!active) return;
        setAuthRequired(discussionSignInPromptState(eligibility.reason));
      })
      .catch(() => {
        if (active) setAuthRequired(false);
      });
    return () => {
      active = false;
    };
  }, [canonicalStoryId]);

  if (!canonicalStoryId || !authRequired) return null;

  return (
    <View
      testID="reader-discussion-signin-prompt"
      style={[
        styles.banner,
        { borderColor: palette.border, backgroundColor: palette.paperMuted }
      ]}
    >
      <Text style={[styles.copy, { color: palette.ink }]}>
        Sign in to join the discussion.
      </Text>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push("/account-access" as never)}
        style={[styles.button, { borderColor: palette.blue }]}
      >
        <Text style={[styles.buttonText, { color: palette.blue }]}>Sign in</Text>
      </Pressable>
    </View>
  );
}

type SectionPhase = "checking" | "authentication_required" | "authenticated" | "error";

type SectionAuthState = {
  storyId: string | null;
  phase: SectionPhase;
};

/**
 * Coordinates reader discussion presentation around frozen ReaderDiscussionPanel:
 * - Evaluates initial eligibility, Supabase auth state changes (sign-in,
 *   sign-out, token refresh), focus/visibility returns, and route returns
 *   while mounted with monotonic request sequencing so stale responses never
 *   overwrite newer auth state.
 * - Immediately unmounts authenticated comment composer controls if auth
 *   becomes invalid or uncertain — including while revalidation is pending —
 *   without flashing anonymous sign-in CTAs during rechecks, preserving public
 *   comment reading and a single sign-in prompt/CTA when unauthenticated.
 */
export function ReaderDiscussionSection({
  canonicalStoryId,
  discussionService = services.readerDiscussion,
  Panel = ReaderDiscussionPanel,
  subscribeAuth = subscribeReaderAuthChanges,
  subscribeFocus = subscribeReaderFocus,
  onSignIn
}: {
  canonicalStoryId: string | null;
  discussionService?: Pick<ReaderDiscussionService, "getEligibility" | "listPublic">;
  Panel?: DiscussionPanelComponent;
  subscribeAuth?: ReaderAuthSubscriber;
  subscribeFocus?: ReaderFocusSubscriber;
  onSignIn?: () => void;
}) {
  const router = useRouter();
  const pathname = typeof usePathname === "function" ? usePathname() : "/";
  const { palette } = useAppearance();
  const [sectionState, setSectionState] = useState<SectionAuthState>({
    storyId: canonicalStoryId,
    phase: "checking"
  });
  const [comments, setComments] = useState<ReaderStoryComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsUnavailable, setCommentsUnavailable] = useState(false);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const inFlightRef = useRef(false);
  const inFlightStoryRef = useRef<string | null>(null);
  const phaseRef = useRef<SectionPhase>("checking");
  const phaseStoryRef = useRef<string | null>(canonicalStoryId);
  const lastPathnameRef = useRef<string>(pathname);

  const phase: SectionPhase = !canonicalStoryId
    ? "checking"
    : sectionState.storyId === canonicalStoryId
      ? sectionState.phase
      : "checking";

  const commitPhase = useCallback((next: SectionPhase, storyId: string | null) => {
    phaseRef.current = next;
    phaseStoryRef.current = storyId;
    setSectionState({ storyId, phase: next });
  }, []);

  const loadAnonymousComments = useCallback(
    async (storyId: string, seq: number) => {
      setCommentsLoading(true);
      setCommentsUnavailable(false);
      try {
        const publicRows = await discussionService.listPublic(storyId);
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setComments(Array.isArray(publicRows) ? publicRows : []);
      } catch {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setComments([]);
        setCommentsUnavailable(true);
      } finally {
        if (mountedRef.current && requestSeqRef.current === seq) {
          setCommentsLoading(false);
        }
      }
    },
    [discussionService]
  );

  const evaluate = useCallback(
    async (
      storyId: string | null,
      { background = false, force = false }: { background?: boolean; force?: boolean } = {}
    ) => {
      if (!storyId) {
        requestSeqRef.current += 1;
        inFlightRef.current = false;
        inFlightStoryRef.current = null;
        if (mountedRef.current) {
          setComments([]);
          setCommentsLoading(false);
          setCommentsUnavailable(false);
          commitPhase("checking", null);
        }
        return;
      }

      const authenticatedForStory =
        phaseRef.current === "authenticated" && phaseStoryRef.current === storyId;

      if (
        background &&
        !force &&
        inFlightRef.current &&
        inFlightStoryRef.current === storyId &&
        !authenticatedForStory
      ) {
        return;
      }

      const seq = ++requestSeqRef.current;
      inFlightRef.current = true;
      inFlightStoryRef.current = storyId;

      if (mountedRef.current) {
        if (!background) {
          commitPhase("checking", storyId);
          setComments([]);
          setCommentsLoading(false);
          setCommentsUnavailable(false);
        } else if (authenticatedForStory) {
          // Fail closed synchronously while revalidating authenticated eligibility
          // so write controls are unmounted whenever authorization is uncertain.
          commitPhase("checking", storyId);
        }
      }

      try {
        const eligibility = await discussionService.getEligibility(storyId);
        if (!mountedRef.current || requestSeqRef.current !== seq) return;

        const group = classifyDiscussionEligibility(eligibility);
        if (group === "authenticated") {
          setCommentsLoading(false);
          setCommentsUnavailable(false);
          commitPhase("authenticated", storyId);
          return;
        }

        commitPhase("authentication_required", storyId);
        await loadAnonymousComments(storyId, seq);
      } catch {
        if (!mountedRef.current || requestSeqRef.current !== seq) return;
        setComments([]);
        setCommentsLoading(false);
        setCommentsUnavailable(false);
        commitPhase("error", storyId);
      } finally {
        if (requestSeqRef.current === seq) {
          inFlightRef.current = false;
        }
      }
    },
    [commitPhase, discussionService, loadAnonymousComments]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
      inFlightRef.current = false;
      inFlightStoryRef.current = null;
    };
  }, []);

  useEffect(() => {
    void evaluate(canonicalStoryId, { background: false, force: true });
    return () => {
      requestSeqRef.current += 1;
      inFlightRef.current = false;
      inFlightStoryRef.current = null;
    };
  }, [canonicalStoryId, evaluate]);

  useEffect(() => {
    if (!canonicalStoryId) return;
    const unsubscribe = subscribeAuth(({ event, authenticated }) => {
      if (!mountedRef.current) return;
      if (event === "INITIAL_SESSION") return;

      const invalidated =
        event === "SIGNED_OUT" ||
        (!authenticated &&
          (event === "TOKEN_REFRESHED" ||
            event === "USER_UPDATED" ||
            event === "SESSION_INVALIDATED"));

      if (invalidated) {
        // Hide authenticated write controls synchronously before any async refresh settles.
        const seq = ++requestSeqRef.current;
        inFlightRef.current = false;
        inFlightStoryRef.current = null;
        commitPhase("authentication_required", canonicalStoryId);
        void loadAnonymousComments(canonicalStoryId, seq);
        return;
      }

      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "USER_UPDATED" ||
        event === "PASSWORD_RECOVERY" ||
        event === "MFA_CHALLENGE_VERIFIED"
      ) {
        void evaluate(canonicalStoryId, {
          background:
            phaseStoryRef.current === canonicalStoryId &&
            (phaseRef.current === "authenticated" ||
              phaseRef.current === "authentication_required"),
          force: true
        });
      }
    });
    return () => {
      unsubscribe();
    };
  }, [canonicalStoryId, commitPhase, evaluate, loadAnonymousComments, subscribeAuth]);

  useEffect(() => {
    if (!canonicalStoryId) return;
    const unsubscribe = subscribeFocus(() => {
      if (!mountedRef.current) return;
      void evaluate(canonicalStoryId, { background: true });
    });
    return () => {
      unsubscribe();
    };
  }, [canonicalStoryId, evaluate, subscribeFocus]);

  useEffect(() => {
    const prev = lastPathnameRef.current;
    lastPathnameRef.current = pathname;
    if (!canonicalStoryId || prev === pathname) return;
    if (pathname !== "/account-access") {
      void evaluate(canonicalStoryId, { background: true });
    }
  }, [canonicalStoryId, evaluate, pathname]);

  const roots = useMemo(() => comments.filter((comment) => !comment.parentCommentId), [comments]);

  if (!canonicalStoryId) {
    return <Panel canonicalStoryId={null} />;
  }

  if (phase === "authenticated") {
    return <Panel canonicalStoryId={canonicalStoryId} />;
  }

  if (phase === "checking") {
    return (
      <View
        testID="reader-discussion-loading"
        style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.paper }]}
      >
        <Text style={[styles.title, { color: palette.ink }]}>Discussion</Text>
        <Text style={[styles.muted, { color: palette.inkMuted }]}>Loading discussion…</Text>
      </View>
    );
  }

  if (phase === "error") {
    return (
      <View
        testID="reader-discussion-error"
        style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.paper }]}
      >
        <Text style={[styles.title, { color: palette.ink }]}>Discussion</Text>
        <Text style={[styles.muted, { color: palette.inkMuted }]}>
          Discussion is temporarily unavailable.
        </Text>
      </View>
    );
  }

  const navigateToSignIn = () => {
    if (onSignIn) {
      onSignIn();
      return;
    }
    router.push("/account-access" as never);
  };

  const renderPublicComment = (comment: ReaderStoryComment) => {
    const replies = comments.filter((row) => row.parentCommentId === comment.id);
    return (
      <View key={comment.id} style={[styles.comment, { borderTopColor: palette.border }]}>
        <View style={styles.commentHeader}>
          <Text style={[styles.author, { color: palette.ink }]}>{comment.displayName}</Text>
          {comment.edited && <Text style={[styles.meta, { color: palette.inkMuted }]}>Edited</Text>}
        </View>
        <Text style={[styles.commentBody, { color: palette.ink }]}>{comment.body}</Text>
        {replies.length > 0 && (
          <View style={[styles.replies, { borderLeftColor: palette.border }]}>
            {replies.map(renderPublicComment)}
          </View>
        )}
      </View>
    );
  };

  return (
    <View
      testID="reader-discussion-anonymous-panel"
      style={[styles.panel, { borderColor: palette.border, backgroundColor: palette.paper }]}
    >
      <Text style={[styles.title, { color: palette.ink }]}>Discussion</Text>
      <Text style={[styles.muted, { color: palette.inkMuted }]}>
        Verified HealthTimes accounts only. Comments may be held for moderation.
      </Text>

      {commentsLoading && (
        <Text style={[styles.muted, { color: palette.inkMuted }]}>Loading discussion…</Text>
      )}
      {commentsUnavailable && (
        <Text style={[styles.muted, { color: palette.inkMuted }]}>
          Published comments could not be loaded right now.
        </Text>
      )}
      {!commentsLoading && !commentsUnavailable && (
        roots.length > 0 ? (
          <View style={styles.list}>{roots.map(renderPublicComment)}</View>
        ) : (
          <Text style={[styles.muted, { color: palette.inkMuted }]}>No published comments yet.</Text>
        )
      )}

      <View
        testID="reader-discussion-signin-prompt"
        style={[
          styles.banner,
          styles.panelBanner,
          { borderColor: palette.border, backgroundColor: palette.paperMuted }
        ]}
      >
        <Text style={[styles.copy, { color: palette.ink }]}>
          Sign in to join the discussion.
        </Text>
        <Pressable
          accessibilityRole="link"
          onPress={navigateToSignIn}
          style={[styles.button, { borderColor: palette.blue }]}
        >
          <Text style={[styles.buttonText, { color: palette.blue }]}>Sign in</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: spacing.xl,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.md
  },
  title: { fontSize: 22, fontWeight: "900" },
  muted: { fontSize: 12, lineHeight: 18 },
  list: { gap: spacing.md },
  comment: { borderTopWidth: 1, paddingTop: spacing.md, gap: spacing.xs },
  commentHeader: { flexDirection: "row", justifyContent: "space-between", gap: spacing.sm },
  author: { fontSize: 13, fontWeight: "900" },
  meta: { fontSize: 10 },
  commentBody: { fontSize: 14, lineHeight: 21 },
  replies: {
    marginLeft: spacing.lg,
    borderLeftWidth: 2,
    paddingLeft: spacing.md,
    gap: spacing.md
  },
  banner: {
    marginTop: spacing.lg,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.sm
  },
  panelBanner: {
    marginTop: spacing.xs
  },
  copy: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
  button: {
    minHeight: layout.touchMin,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: radius.sm
  },
  buttonText: { fontSize: 13, fontWeight: "800" }
});
