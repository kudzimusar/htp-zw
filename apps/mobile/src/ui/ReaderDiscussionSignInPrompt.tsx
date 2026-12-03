import { useEffect, useMemo, useState, type ComponentType } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { ReaderDiscussionService } from "../domain/contracts";
import type { ReaderCommentEligibility, ReaderStoryComment } from "../domain/models";
import { services } from "../services";
import { useAppearance } from "../theme/AppearanceProvider";
import { layout, radius, spacing } from "../theme/tokens";
import { ReaderDiscussionPanel } from "./ReaderDiscussion";

export type DiscussionPanelComponent = ComponentType<{ canonicalStoryId: string | null }>;

export type DiscussionEligibilityGroup = "authentication_required" | "authenticated";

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

/**
 * Coordinates reader discussion presentation around frozen ReaderDiscussionPanel:
 * - Unauthenticated or expired/revoked sessions get public comment reading plus
 *   one clear sign-in explanation/CTA without mounting ReaderDiscussionPanel's
 *   generic blocked notice or querying eligibility twice.
 * - Authenticated sessions (eligible or account/story-blocked) delegate to the
 *   frozen CA-01 ReaderDiscussionPanel.
 */
export function ReaderDiscussionSection({
  canonicalStoryId,
  discussionService = services.readerDiscussion,
  Panel = ReaderDiscussionPanel,
  onSignIn
}: {
  canonicalStoryId: string | null;
  discussionService?: Pick<ReaderDiscussionService, "getEligibility" | "listPublic">;
  Panel?: DiscussionPanelComponent;
  onSignIn?: () => void;
}) {
  const router = useRouter();
  const { palette } = useAppearance();
  const [phase, setPhase] = useState<SectionPhase>("checking");
  const [comments, setComments] = useState<ReaderStoryComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsUnavailable, setCommentsUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    setPhase("checking");
    setComments([]);
    setCommentsLoading(false);
    setCommentsUnavailable(false);

    if (!canonicalStoryId) return () => { active = false; };

    void (async () => {
      try {
        const eligibility = await discussionService.getEligibility(canonicalStoryId);
        if (!active) return;
        const group = classifyDiscussionEligibility(eligibility);
        if (group === "authenticated") {
          setPhase("authenticated");
          return;
        }
        setPhase("authentication_required");
        setCommentsLoading(true);
        try {
          const publicRows = await discussionService.listPublic(canonicalStoryId);
          if (!active) return;
          setComments(Array.isArray(publicRows) ? publicRows : []);
        } catch {
          if (!active) return;
          setComments([]);
          setCommentsUnavailable(true);
        } finally {
          if (active) setCommentsLoading(false);
        }
      } catch {
        if (active) setPhase("error");
      }
    })();

    return () => {
      active = false;
    };
  }, [canonicalStoryId, discussionService]);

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
