import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { font, radius, space, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";

interface ChatBubbleProps {
  author: "user" | "assistant";
  authorLabel: string;
  children: ReactNode;
  testID?: string;
}

// Text stays plain: model output never reaches a WebView or an HTML renderer
// (ADR-001).
export function ChatBubble({ author, authorLabel, children, testID }: ChatBubbleProps) {
  const styles = useThemedStyles(makeStyles);
  const isUser = author === "user";

  return (
    <View
      testID={testID}
      style={[styles.row, isUser ? styles.rowUser : styles.rowAssistant]}
      accessible
      accessibilityLabel={typeof children === "string" ? `${authorLabel}: ${children}` : undefined}
      accessibilityLiveRegion={isUser ? "none" : "polite"}
    >
      <View style={[styles.bubble, isUser ? styles.user : styles.assistant]}>
        {typeof children === "string" ? (
          <Text style={styles.text} selectable>
            {children}
          </Text>
        ) : (
          children
        )}
      </View>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  row: {
    flexDirection: "row",
  },
  rowUser: {
    justifyContent: "flex-end",
  },
  rowAssistant: {
    justifyContent: "flex-start",
  },
  bubble: {
    maxWidth: "85%",
    paddingVertical: space[3],
    paddingHorizontal: 14,
    borderRadius: radius.lg,
  },
  user: {
    backgroundColor: color.surface.brandTint,
    borderTopRightRadius: 2,
  },
  assistant: {
    backgroundColor: color.surface.raised,
    borderWidth: 1,
    borderColor: color.border.default,
    borderTopLeftRadius: 2,
  },
  text: {
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 22,
    color: color.text.primary,
  },
});
