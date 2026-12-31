import type { ReactNode } from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import { radius, touchTarget, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";

interface IconButtonProps {
  accessibilityLabel: string;
  onPress: () => void;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  accessibilityLabel,
  onPress,
  children,
  style,
  testID,
}: IconButtonProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      style={({ pressed }) => [
        styles.base,
        style,
        pressed && styles.pressed,
      ]}
    >
      {children}
    </Pressable>
  );
}

export const iconSize = 22;

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  base: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
  },
  pressed: {
    backgroundColor: color.surface.pressed,
  },
});
