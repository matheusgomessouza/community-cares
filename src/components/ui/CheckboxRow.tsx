import { Pressable, StyleSheet, Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import Check from "lucide-react-native/icons/check";

import { font, fontSize, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

interface CheckboxRowProps {
  label: string;
  checked: boolean;
  onToggle: () => void;
  Icon: LucideIcon;
}

export function CheckboxRow({ label, checked, onToggle, Icon }: CheckboxRowProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      style={styles.row}
    >
      <View style={[styles.box, checked ? styles.boxChecked : styles.boxUnchecked]}>
        {checked && <Check size={16} color={color.text.onAction} strokeWidth={3} />}
      </View>
      <Icon size={20} color={color.text.secondary} />
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: space[3],
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  boxChecked: {
    backgroundColor: color.action.default,
    borderColor: color.action.default,
  },
  boxUnchecked: {
    backgroundColor: color.surface.raised,
    borderColor: color.border.strong,
  },
  label: {
    flex: 1,
    fontFamily: font.regular,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
});
