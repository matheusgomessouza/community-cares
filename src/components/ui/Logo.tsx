import { StyleSheet, Text, View } from "react-native";
import { HeartHandshake } from "lucide-react-native";

import { brand, color, font, neutral } from "@theme/tokens";

export function Logo() {
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="Community Cares">
      <View style={styles.mark}>
        <HeartHandshake size={18} color={color.text.onAction} />
      </View>
      <Text style={styles.wordmark}>Community Cares</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  // brand.500 is allowed for the logo mark only (DESIGN.md, color tokens).
  mark: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: brand[500],
    justifyContent: "center",
    alignItems: "center",
  },
  wordmark: {
    fontFamily: font.brand,
    fontSize: 20,
    color: neutral[900],
  },
});
