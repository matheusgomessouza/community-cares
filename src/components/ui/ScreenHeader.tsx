import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import ChevronLeft from "lucide-react-native/icons/chevron-left";

import { useI18n } from "@i18n/index";
import { font, fontSize, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";
import { IconButton, iconSize } from "./IconButton";

interface ScreenHeaderProps {
  title: string;
  onBack: () => void;
  trailing?: ReactNode;
}

export function ScreenHeader({ title, onBack, trailing }: ScreenHeaderProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();

  return (
    <View style={styles.header}>
      <IconButton accessibilityLabel={t("common.back")} onPress={onBack}>
        <ChevronLeft size={iconSize} color={color.text.primary} />
      </IconButton>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      {trailing}
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
    paddingHorizontal: space[2],
  },
  title: {
    flex: 1,
    fontFamily: font.bold,
    fontSize: fontSize.h4,
    color: color.text.primary,
  },
});
