import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { services } from "../services";
import { useAppearance } from "../theme/AppearanceProvider";
import { radius, spacing } from "../theme/tokens";

export function discussionSignInPromptState(reason: string | null | undefined): boolean {
  return reason === "authentication_required";
}

/**
 * Signed-out companion callout for ReaderDiscussionPanel.
 * Keeps frozen ReaderDiscussion.tsx byte-identical while giving anonymous readers
 * a clear sign-in prompt instead of leaving them with an unexplained block.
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

const styles = StyleSheet.create({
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
  copy: { fontSize: 14, fontWeight: "700", flexShrink: 1 },
  button: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: radius.sm
  },
  buttonText: { fontSize: 13, fontWeight: "800" }
});
