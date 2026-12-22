import { Pressable, StyleSheet, Text, View } from "react-native";

import { color, font, fontSize, radius, shadow, space } from "@theme/tokens";

const OPTION_SLOP = { top: space[1], bottom: space[1] };

interface SegmentedControlProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
}: SegmentedControlProps<T>) {
  return (
    <View testID={testID} style={styles.track} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            // The track padding leaves the option 36 px high; the slop gives
            // the touch target the full 44 px of the track.
            hitSlop={OPTION_SLOP}
            style={[styles.option, selected && styles.selected]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: "row",
    minHeight: 44,
    padding: space[1],
    borderRadius: radius.full,
    backgroundColor: color.surface.sunken,
  },
  option: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: space[2],
    borderRadius: radius.full,
  },
  selected: {
    backgroundColor: color.surface.raised,
    ...shadow,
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
