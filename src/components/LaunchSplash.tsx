import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  useColorScheme,
  type LayoutChangeEvent,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import Loader from "lucide-react-native/icons/loader";
import { useReducedMotion } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LogoMark } from "@components/ui/LogoMark";
import { useI18n } from "@i18n/index";
import { brand, color, font, fontSize, motion, neutral, space } from "@theme/tokens";

// C14 limits the screen to 2 s. The minimum keeps the texts on screen on a
// fast phone; the first route mounts under it and loads in that time.
export const LAUNCH_MIN_MS = 600;
export const LAUNCH_MAX_MS = 2000;
const SPIN_MS = 1200;
// The native splash draws the same tile at the center of the window, so the
// mark does not move when this screen replaces it.
const TILE = 104;

interface LaunchSplashProps {
  ready: boolean;
  onHidden: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}

export function LaunchSplash({ ready, onHidden, onLayout }: LaunchSplashProps) {
  const { t } = useI18n();
  const dark = useColorScheme() === "dark";
  const reduceMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [textsShown, setTextsShown] = useState(false);
  const [minPassed, setMinPassed] = useState(false);
  const [maxPassed, setMaxPassed] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const textOpacity = useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const leaving = (ready && minPassed) || maxPassed;

  useEffect(() => {
    const max = setTimeout(() => setMaxPassed(true), LAUNCH_MAX_MS);
    return () => clearTimeout(max);
  }, []);

  // The fade runs on the UI thread, so it ends only after the screen has
  // really drawn, even when the first route (the map) keeps that thread busy.
  useEffect(() => {
    if (reduceMotion) {
      setTextsShown(true);
      return;
    }
    const fadeIn = Animated.timing(textOpacity, {
      toValue: 1,
      duration: motion.base,
      easing: Easing.bezier(0.2, 0, 0, 1),
      useNativeDriver: true,
    });
    fadeIn.start(() => setTextsShown(true));
    return () => fadeIn.stop();
  }, [reduceMotion, textOpacity]);

  useEffect(() => {
    if (!textsShown) return;
    const min = setTimeout(() => setMinPassed(true), LAUNCH_MIN_MS);
    return () => clearTimeout(min);
  }, [textsShown]);

  useEffect(() => {
    if (reduceMotion || leaving) return;
    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: SPIN_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, leaving, spin]);

  useEffect(() => {
    if (!leaving) return;
    if (reduceMotion) {
      onHidden();
      return;
    }
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: motion.base,
      easing: Easing.bezier(0.2, 0, 0, 1),
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) onHidden();
    });
    return () => fade.stop();
  }, [leaving, reduceMotion, opacity, onHidden]);

  const ink = dark ? color.text.onInverse : neutral[0];
  const soft = dark ? neutral[300] : brand[50];
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] });

  return (
    <Animated.View
      testID="launch-splash"
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t("launch.label")}
      accessibilityState={{ busy: true }}
      onLayout={onLayout}
      style={[
        styles.root,
        { backgroundColor: dark ? color.surface.inverse : brand[500], opacity },
      ]}
    >
      <StatusBar style="light" />
      <View style={styles.tile}>
        <LogoMark
          size={TILE}
          radius={30}
          background={dark ? brand[500] : color.overlay.launchTile}
        />
      </View>
      <Animated.View testID="launch-texts" style={[styles.texts, { opacity: textOpacity }]}>
        <Text style={[styles.wordmark, { color: ink }]}>Community Cares</Text>
        <Text style={[styles.tagline, { color: soft }]}>{t("launch.tagline")}</Text>
      </Animated.View>
      <Animated.View
        testID="launch-status"
        style={[styles.bottom, { bottom: insets.bottom + space[10], opacity: textOpacity }]}
      >
        <Animated.View style={{ transform: [{ rotate }] }}>
          <Loader size={22} color={soft} />
        </Animated.View>
        <Text style={[styles.loading, { color: soft }]}>{t("launch.loading")}</Text>
        <Text style={[styles.footer, { color: soft }]}>{t("launch.footer")}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // React Native 0.88 removed absoluteFillObject. Its spread gave {}, so the
  // screen lost its absolute position and fell to 0 px below the app.
  root: {
    ...StyleSheet.absoluteFill,
  },
  tile: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -TILE / 2,
    marginLeft: -TILE / 2,
  },
  texts: {
    position: "absolute",
    top: "50%",
    left: space[6],
    right: space[6],
    marginTop: TILE / 2 + space[6],
    alignItems: "center",
    gap: space[6],
  },
  wordmark: {
    fontFamily: font.brand,
    fontSize: 30,
    lineHeight: 40,
    textAlign: "center",
  },
  tagline: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 20,
    textAlign: "center",
  },
  bottom: {
    position: "absolute",
    left: space[6],
    right: space[6],
    alignItems: "center",
    gap: space[3],
  },
  loading: {
    fontFamily: font.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  footer: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    lineHeight: 16,
  },
});
