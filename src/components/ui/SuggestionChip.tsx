import { Pressable, StyleSheet, Text } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

interface SuggestionChipProps {
  label: string;
  Icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
}

export function SuggestionChip({ label, Icon, onPress, disabled = false }: SuggestionChipProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.chip,
        pressed && { backgroundColor: color.surface.pressed },
        disabled && styles.disabled,
      ]}
    >
      <Icon size={18} color={disabled ? color.text.disabled : color.text.secondary} />
      <Text style={[styles.label, disabled && { color: color.text.disabled }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  chip: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    maxWidth: "100%",
    gap: space[2],
    paddingVertical: space[2],
    paddingHorizontal: 14,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: color.border.strong,
    backgroundColor: color.surface.raised,
  },
  disabled: {
    borderColor: color.border.subtle,
  },
  label: {
    flexShrink: 1,
    fontFamily: font.medium,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
});
