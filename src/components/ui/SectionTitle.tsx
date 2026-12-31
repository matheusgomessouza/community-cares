import { StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { color, font, fontSize, space } from "@theme/tokens";

export function SectionTitle({ Icon, title }: { Icon: LucideIcon; title: string }) {
  return (
    <View style={styles.row}>
      <Icon size={20} color={color.action.default} />
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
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
