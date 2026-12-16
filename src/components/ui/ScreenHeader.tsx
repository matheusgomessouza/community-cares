import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";

import { useI18n } from "@i18n/index";
import { color, font, fontSize, space } from "@theme/tokens";
import { IconButton, iconColor, iconSize } from "./IconButton";

interface ScreenHeaderProps {
  title: string;
  onBack: () => void;
  trailing?: ReactNode;
}

export function ScreenHeader({ title, onBack, trailing }: ScreenHeaderProps) {
  const { t } = useI18n();

  return (
    <View style={styles.header}>
      <IconButton accessibilityLabel={t("common.back")} onPress={onBack}>
        <ChevronLeft size={iconSize} color={iconColor} />
      </IconButton>
      <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
        {title}
      </Text>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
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
