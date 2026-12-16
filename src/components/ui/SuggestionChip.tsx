import { Pressable, StyleSheet, Text } from "react-native";
import type { LucideIcon } from "lucide-react-native";

import { color, font, fontSize, neutral, radius, space } from "@theme/tokens";

interface SuggestionChipProps {
  label: string;
  Icon: LucideIcon;
  onPress: () => void;
  disabled?: boolean;
}

export function SuggestionChip({ label, Icon, onPress, disabled = false }: SuggestionChipProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.chip,
        pressed && { backgroundColor: neutral[200] },
        disabled && styles.disabled,
      ]}
    >
      <Icon size={18} color={disabled ? color.text.disabled : color.text.secondary} />
      <Text style={[styles.label, disabled && { color: color.text.disabled }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
    borderColor: neutral[300],
  },
  label: {
    flexShrink: 1,
    fontFamily: font.medium,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
});
