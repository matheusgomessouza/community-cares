import { StyleSheet, Text, View } from "react-native";

import { brand, font, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";
import { LogoMark } from "./LogoMark";

export function Logo() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel="Community Cares">
      {/* brand.500 is allowed for the logo mark only (DESIGN.md, color tokens). */}
      <LogoMark size={32} radius={9} background={brand[500]} />
      <Text style={styles.wordmark}>Community Cares</Text>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  wordmark: {
    fontFamily: font.brand,
    fontSize: 20,
    color: color.text.primary,
  },
});
