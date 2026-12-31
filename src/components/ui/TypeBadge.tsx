import { StyleSheet, Text, View } from "react-native";

import {
  LOCATION_TYPE_ICON,
  locationTypeLabelKey,
  type LocationType,
} from "@constants/locationTypes";
import { useI18n } from "@i18n/index";
import { font, fontSize, radius, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

export function TypeBadge({ type }: { type: LocationType }) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const Icon = LOCATION_TYPE_ICON[type];

  return (
    <View style={styles.badge}>
      <Icon size={13} color={color.action.default} />
      <Text style={styles.label}>{t(locationTypeLabelKey(type))}</Text>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    minHeight: 26,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: radius.full,
    backgroundColor: color.surface.brandTint,
  },
  label: {
    fontFamily: font.semibold,
    fontSize: fontSize.caption,
    color: color.action.default,
  },
});
