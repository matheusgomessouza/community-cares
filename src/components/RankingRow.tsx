import { StyleSheet, Text, View } from "react-native";

import { useI18n } from "@i18n/index";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";

interface RankingRowProps {
  position: number;
  nickname: string;
  points: number;
  mine?: boolean;
  last?: boolean;
  testID?: string;
}

export function RankingRow({
  position,
  nickname,
  points,
  mine = false,
  last = false,
  testID,
}: RankingRowProps) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const podium = position <= 3;
  const params = { position, nickname, points };
  return (
    <View
      testID={testID}
      style={[styles.row, !last && styles.divider, mine && styles.mine]}
      accessible
      accessibilityLabel={t(mine ? "ranking.rowLabelYou" : "ranking.rowLabel", params)}
    >
      <View
        testID={testID && `${testID}-position`}
        style={[styles.position, podium && (mine ? styles.podiumMine : styles.podium)]}
      >
        <Text style={[styles.positionText, podium && styles.podiumText]}>{position}</Text>
      </View>
      <View style={styles.name}>
        <Text style={styles.nickname} numberOfLines={1}>
          {nickname}
        </Text>
        {mine && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{t("ranking.you")}</Text>
          </View>
        )}
      </View>
      <Text style={styles.points}>{t("ranking.points", { points })}</Text>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
    minHeight: 56,
    paddingHorizontal: space[4],
  },
  divider: {
    borderBottomWidth: 1,
    borderBottomColor: color.border.default,
  },
  mine: {
    backgroundColor: color.surface.brandTint,
  },
  position: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: color.surface.sunken,
    justifyContent: "center",
    alignItems: "center",
  },
  podium: {
    backgroundColor: color.surface.brandTint,
  },
  // The row of the person already has the brand tint, so its circle needs
  // another fill to stay visible.
  podiumMine: {
    backgroundColor: color.surface.raised,
  },
  positionText: {
    fontFamily: font.bold,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
  podiumText: {
    color: color.action.default,
  },
  name: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space[2],
  },
  nickname: {
    flexShrink: 1,
    fontFamily: font.semibold,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
  badge: {
    paddingHorizontal: space[2],
    paddingVertical: 2,
    borderRadius: radius.full,
    backgroundColor: color.action.subtle,
  },
  badgeText: {
    fontFamily: font.semibold,
    fontSize: fontSize.caption,
    color: color.action.pressed,
  },
  points: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    color: color.text.secondary,
  },
});
