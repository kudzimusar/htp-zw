import { Platform, type AccessibilityRole, type Role } from "react-native";

export type SemanticHeadingLevel = 1 | 2 | 3 | 4;

export interface SemanticHeadingProps {
  accessibilityRole: AccessibilityRole;
  role: Role;
  "aria-level"?: SemanticHeadingLevel;
}

/**
 * Exposes semantic heading semantics cleanly across Web and Native:
 * - Web (react-native-web): compiles <Text> into <h1>-<h4> with role="heading" and aria-level.
 * - Native (iOS/Android): preserves VoiceOver / TalkBack header semantics without web-only props.
 */
export function headingProps(level: SemanticHeadingLevel = 2): SemanticHeadingProps {
  if (Platform.OS === "web") {
    return {
      accessibilityRole: "header",
      role: "heading",
      "aria-level": level
    };
  }
  return {
    accessibilityRole: "header",
    role: "heading"
  };
}
