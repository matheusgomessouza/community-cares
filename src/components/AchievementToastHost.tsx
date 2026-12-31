import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import Trophy from "lucide-react-native/icons/trophy";

import { ACHIEVEMENT_LOOK, isAchievementId } from "@constants/achievements";
import type { UnlockedAchievement } from "@services/community-cares";
import { appEvents } from "@services/events";
import { useToastOffset } from "@services/toast-offset";
import { useI18n } from "@i18n/index";
import { brand, font, fontSize, motion, radius, shadow, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

// 02 Components, C10 Feedback: a toast leaves by itself after 6 s.
export const TOAST_DURATION_MS = 6_000;

export function AchievementToastHost() {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const sheetHeight = useToastOffset();
  const reduceMotion = useReducedMotion();
  const [queue, setQueue] = useState<UnlockedAchievement[]>([]);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const stopUnlock = appEvents.onUnlock((unlocked) =>
      setQueue((current) => [
        ...current,
        ...unlocked.filter((achievement) => isAchievementId(achievement.id)),
      ])
    );
    const stopReset = appEvents.onReset(() => setQueue([]));
    return () => {
      stopUnlock();
      stopReset();
    };
  }, []);

  const shown = queue[0];
  const look = shown && isAchievementId(shown.id) ? ACHIEVEMENT_LOOK[shown.id] : undefined;
  // The screen of a phone can be seen by other people, and the screen reader
  // speaks the toast aloud. A private aid achievement tells which help the
  // user looked for, so its toast names neither the achievement nor the
  // action. The profile and the Achievements screen show the details.
  const body =
    !shown || !look
      ? ""
      : shown.public
        ? t("toast.body", { name: t(look.name), done: t(look.done) })
        : t("toast.privateBody");
  const detail = shown?.public ? t("toast.points", { points: shown.points }) : "";
  const label = [t("toast.title"), body, detail].filter(Boolean).join(". ");

  useEffect(() => {
    if (!shown) return;
    opacity.setValue(reduceMotion ? 1 : 0);
    if (!reduceMotion) {
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.base,
        useNativeDriver: true,
      }).start();
    }
    AccessibilityInfo.announceForAccessibility(label);
    const timer = setTimeout(dismiss, TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  function dismiss() {
    setQueue((current) => current.slice(1));
  }

  if (!shown || !look) return null;

  return (
    <View
      testID="achievement-toast-layer"
      pointerEvents="box-none"
      style={[styles.layer, { bottom: (sheetHeight > 0 ? sheetHeight : insets.bottom) + space[4] }]}
    >
      <Animated.View style={{ opacity }}>
        <Pressable
          testID="achievement-toast"
          onPress={dismiss}
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={t("toast.dismissHint")}
          style={styles.toast}
        >
          <View style={styles.iconCircle}>
            <Trophy size={20} color={color.text.onAction} />
          </View>
          <View style={styles.text}>
            <Text style={styles.title}>{t("toast.title")}</Text>
            <Text style={styles.body}>{body}</Text>
            {detail !== "" && <Text style={styles.detail}>{detail}</Text>}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  layer: {
    position: "absolute",
    left: space[4],
    right: space[4],
    alignItems: "center",
  },
  // The owner asked for a small toast at the bottom, so it covers less of the
  // map than a full-width bar under the status bar.
  toast: {
    maxWidth: "70%",
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    padding: space[3],
    borderRadius: radius.lg,
    backgroundColor: color.surface.inverse,
    ...shadow(color),
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: color.action.default,
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    flexShrink: 1,
    gap: 2,
  },
  title: {
    fontFamily: font.bold,
    fontSize: fontSize.caption,
    color: brand[300],
  },
  body: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    color: color.text.onInverse,
  },
  detail: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.onInverse,
  },
});
