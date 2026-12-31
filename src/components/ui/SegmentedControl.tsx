import type { LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { font, fontSize, radius, shadow, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

const OPTION_SLOP = { top: space[1], bottom: space[1] };

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string; Icon?: LucideIcon }[];
  value: T;
  onChange: (value: T) => void;
  // "tabs" switches the content below it. "choice" picks a setting, so screen
  // readers announce a radio group and read the checked option.
  kind?: "tabs" | "choice";
  accessibilityLabel?: string;
  testID?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  kind = "tabs",
  accessibilityLabel,
  testID,
}: SegmentedControlProps<T>) {
  const styles = useThemedStyles(makeStyles);
  const { color } = useTheme();
  const choice = kind === "choice";
  return (
    <View
      testID={testID}
      style={styles.track}
      accessibilityRole={choice ? "radiogroup" : "tablist"}
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole={choice ? "radio" : "tab"}
            accessibilityLabel={option.label}
            accessibilityState={choice ? { checked: selected } : { selected }}
            // The track padding leaves the option 36 px high; the slop gives
            // the touch target the full 44 px of the track.
            hitSlop={OPTION_SLOP}
            style={[styles.option, selected && styles.selected]}
          >
            {option.Icon && (
              <option.Icon
                size={16}
                color={selected ? color.text.primary : color.text.secondary}
              />
            )}
            <Text style={[styles.label, selected && styles.selectedLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  track: {
    flexDirection: "row",
    minHeight: 44,
    padding: space[1],
    borderRadius: radius.full,
    backgroundColor: color.surface.sunken,
  },
  option: {
    flex: 1,
    flexDirection: "row",
    gap: space[1],
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: space[2],
    borderRadius: radius.full,
  },
  selected: {
    backgroundColor: color.surface.selected,
    ...shadow(color),
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  label: {
    fontFamily: font.semibold,
    fontSize: fontSize.small,
    color: color.text.secondary,
    textAlign: "center",
  },
  selectedLabel: {
    color: color.text.primary,
  },
});
