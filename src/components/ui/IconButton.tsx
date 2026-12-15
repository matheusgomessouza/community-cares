import type { ReactNode } from "react";
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from "react-native";

import { color, neutral, radius, touchTarget } from "@theme/tokens";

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
        pressed && { backgroundColor: neutral[200] },
      ]}
    >
      {children}
    </Pressable>
  );
}

export const iconSize = 22;
export const iconColor = color.text.primary;

const styles = StyleSheet.create({
  base: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
  },
});
