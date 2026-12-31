import { StyleSheet, View } from "react-native";

import { MapPin } from "@components/ui/MapPin";
import type { LocationType } from "@constants/locationTypes";
import { radius, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";

// Positions copy the "Hero Map" frame of the .pen sign-in screen (312 × 300).
// The canvas keeps its size and stays centered; the frame color fills the rest.
const BLOCKS = [
  [-24, 14, 88, 92],
  [88, 14, 96, 78],
  [200, 14, 72, 100],
  [-6, 134, 96, 100],
  [106, 134, 72, 92],
  [218, 134, 88, 78],
  [-24, 254, 72, 78],
  [88, 254, 88, 100],
  [200, 254, 96, 92],
] as const;

const PINS: Array<{ type: LocationType; x: number; y: number }> = [
  { type: "community-kitchen", x: 64, y: 70 },
  { type: "shelter", x: 196, y: 40 },
  { type: "solidarity-kitchen", x: 150, y: 170 },
  { type: "hospital", x: 250, y: 200 },
];

export function HeroMap() {
  const styles = useThemedStyles(makeStyles);
  return (
    <View
      style={styles.frame}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.canvas}>
        {BLOCKS.map(([left, top, width, height]) => (
          <View
            key={`${left}-${top}`}
            style={[styles.block, { left, top, width, height }]}
          />
        ))}
        <View style={styles.park} />
        <View style={styles.river} />
        <View style={styles.avenue} />
        <View style={styles.avenueVertical} />
        {PINS.map(({ type, x, y }) => (
          <View key={type} style={{ position: "absolute", left: x, top: y }}>
            <MapPin type={type} />
          </View>
        ))}
      </View>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  frame: {
    flex: 1,
    minHeight: 160,
    borderRadius: radius.xl,
    overflow: "hidden",
    backgroundColor: color.surface.sunken,
    alignItems: "center",
    justifyContent: "center",
  },
  canvas: {
    width: 312,
    height: 300,
  },
  block: {
    position: "absolute",
    borderRadius: 6,
    backgroundColor: color.surface.raised,
  },
  park: {
    position: "absolute",
    left: 25,
    top: 165,
    width: 120,
    height: 84,
    borderRadius: 10,
    backgroundColor: color.status.success.subtle,
  },
  river: {
    position: "absolute",
    left: 193,
    top: -80,
    width: 92,
    height: 560,
    borderRadius: 46,
    backgroundColor: color.status.info.subtle,
  },
  avenue: {
    position: "absolute",
    left: -400,
    top: 126,
    width: 1200,
    height: 12,
    backgroundColor: color.border.default,
  },
  avenueVertical: {
    position: "absolute",
    left: 94,
    top: -400,
    width: 12,
    height: 1200,
    backgroundColor: color.border.default,
  },
});
