import { useEffect, useRef, type ReactNode } from "react";
import {
  Animated,
  Easing,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import { radius as radii } from "@theme/tokens";
import { useTheme } from "@theme/useTheme";

// A skeleton pulse is a slow, steady breath. The motion tokens are for
// short UI transitions, and a 180 ms loop would flash.
const PULSE_MS = 900;
const PULSE_LOW = 0.5;

interface SkeletonProps {
  label: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * The placeholder of a section that loads. Screen readers read 1 busy
 * element with the label; the boxes inside are not read.
 */
export function Skeleton({ label, children, style, testID }: SkeletonProps) {
  const reduceMotion = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    opacity.setValue(1);
    if (reduceMotion) return;
    const step = (toValue: number) =>
      Animated.timing(opacity, {
        toValue,
        duration: PULSE_MS,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    const pulse = Animated.loop(Animated.sequence([step(PULSE_LOW), step(1)]));
    pulse.start();
    return () => pulse.stop();
  }, [reduceMotion, opacity]);

  return (
    <Animated.View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[style, { opacity }]}
    >
      {children}
    </Animated.View>
  );
}

interface SkeletonBoxProps {
  width: DimensionValue;
  height: number;
  radius?: number;
}

export function SkeletonBox({ width, height, radius = radii.sm }: SkeletonBoxProps) {
  const { color } = useTheme();
  return (
    <View
      style={{ width, height, borderRadius: radius, backgroundColor: color.border.default }}
    />
  );
}
