import { StyleSheet, Text, View } from "react-native";
import EyeOff from "lucide-react-native/icons/eye-off";
import Lock from "lucide-react-native/icons/lock";

import type { AchievementItem } from "@hooks/useAchievements";
import { useI18n } from "@i18n/index";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

export function AchievementRow({ item }: { item: AchievementItem }) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t, formatDate } = useI18n();
  const { Icon } = item.look;
  const unlocked = !!item.unlockedOn;
  const name = t(item.look.name);
  const criterion = t(item.look.criterion);
  const status = item.unlockedOn
    ? t("achievements.unlockedOn", { date: formatDate(item.unlockedOn) })
    : item.progress
      ? t(
          item.progress.kind === "days"
            ? "achievements.daysProgress"
            : "achievements.suggestionsProgress",
          { count: item.progress.count, min: item.progress.min }
        )
      : t("achievements.locked");
  const reward = item.public
    ? t("achievements.pointsBadge", { points: item.points })
    : t("achievements.private");

  return (
    <View
      testID={`achievement-${item.id}`}
      style={styles.row}
      accessible
      accessibilityLabel={`${name}. ${criterion} ${status}. ${reward}.`}
    >
      <View style={[styles.iconCircle, !unlocked && styles.iconCircleLocked]}>
        <Icon size={24} color={unlocked ? color.action.default : color.text.secondary} />
        {!unlocked && (
          <View style={styles.lockBadge}>
            <Lock size={12} color={color.text.secondary} />
          </View>
        )}
      </View>
      <View style={styles.text}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.criterion}>{criterion}</Text>
        {item.progress && (
          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${(item.progress.count / item.progress.min) * 100}%` }]}
            />
          </View>
        )}
        <View style={styles.meta}>
          <Text style={styles.status}>{status}</Text>
          <View style={[styles.badge, !item.public && styles.badgePrivate]}>
            {!item.public && <EyeOff size={12} color={color.text.secondary} />}
            <Text style={[styles.badgeLabel, !item.public && styles.badgeLabelPrivate]}>
              {reward}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: space[3],
    padding: space[4],
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border.default,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
    justifyContent: "center",
    alignItems: "center",
  },
  iconCircleLocked: {
    backgroundColor: color.surface.sunken,
  },
  lockBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: radius.full,
    backgroundColor: color.surface.raised,
    borderWidth: 1,
    borderColor: color.border.default,
    justifyContent: "center",
    alignItems: "center",
  },
  text: {
    flex: 1,
    gap: space[1],
  },
  name: {
    fontFamily: font.bold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
  criterion: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
  track: {
    marginTop: space[1],
    height: 6,
    borderRadius: radius.full,
    backgroundColor: color.surface.sunken,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: radius.full,
    backgroundColor: color.action.default,
  },
  meta: {
    marginTop: space[1],
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space[2],
  },
  status: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
    paddingVertical: 2,
    paddingHorizontal: space[2],
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
  },
  badgePrivate: {
    backgroundColor: color.surface.sunken,
  },
  badgeLabel: {
    fontFamily: font.semibold,
    fontSize: fontSize.caption,
    color: color.action.default,
  },
  badgeLabelPrivate: {
    color: color.text.secondary,
  },
});
