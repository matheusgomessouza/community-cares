import { StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { font, fontSize, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

export function SectionTitle({ Icon, title }: { Icon: LucideIcon; title: string }) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row}>
      <Icon size={20} color={color.action.default} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
  },
  title: {
    fontFamily: font.bold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
});
