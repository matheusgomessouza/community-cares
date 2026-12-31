import { Pressable, StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { font, fontSize, radius, space } from "@theme/tokens";
import { useTheme } from "@theme/useTheme";

interface InlineAlertProps {
  tone: "info" | "warning" | "danger";
  Icon: LucideIcon;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  testID?: string;
}

export function InlineAlert({ tone, Icon, title, body, action, testID }: InlineAlertProps) {
  const { color } = useTheme();
  const palette = color.status[tone];

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.alert, { borderColor: palette.default, backgroundColor: palette.subtle }]}
    >
      <Icon size={18} color={palette.onSubtle} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: palette.onSubtle }]}>{title}</Text>
        <Text style={[styles.body, { color: palette.onSubtle }]}>{body}</Text>
        {action && (
          <Pressable onPress={action.onPress} accessibilityRole="button" style={styles.actionTarget}>
            <Text style={[styles.action, { color: palette.onSubtle }]}>{action.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: space[3],
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
  },
  body: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
  },
  // The link text is small; the pressable keeps the 44 px touch target.
  actionTarget: {
    alignSelf: "flex-start",
    minHeight: 44,
    justifyContent: "center",
  },
  action: {
    fontFamily: font.bold,
    fontSize: fontSize.caption,
    textDecorationLine: "underline",
  },
});
