import { useState } from "react";
import { StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";

import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

interface TextFieldProps
  extends Pick<
    TextInputProps,
    "value" | "onChangeText" | "onSubmitEditing" | "autoFocus" | "maxLength" | "autoCapitalize"
  > {
  label: string;
  helper: string;
  error?: string | null;
  disabled?: boolean;
  testID?: string;
}

export function TextField({
  label,
  helper,
  error,
  disabled = false,
  testID,
  ...input
}: TextFieldProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...input}
        testID={testID}
        editable={!disabled}
        accessibilityLabel={label}
        accessibilityHint={error ?? helper}
        accessibilityState={{ disabled }}
        autoCorrect={false}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholderTextColor={color.text.disabled}
        style={[
          styles.input,
          focused && styles.focused,
          !!error && styles.invalid,
          disabled && styles.disabled,
        ]}
      />
      {error ? (
        // The live region reads the error when the server refuses the text.
        <View style={styles.message} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <CircleAlert size={14} color={color.status.danger.onSubtle} />
          <Text style={[styles.helper, styles.errorText]}>{error}</Text>
        </View>
      ) : (
        <Text style={styles.helper}>{helper}</Text>
      )}
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  field: {
    gap: space[1],
  },
  label: {
    fontFamily: font.semibold,
    fontSize: fontSize.small,
    color: color.text.primary,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.strong,
    backgroundColor: color.surface.raised,
    fontFamily: font.regular,
    fontSize: fontSize.body,
    color: color.text.primary,
  },
  focused: {
    borderWidth: 2,
    borderColor: color.border.focus,
  },
  invalid: {
    borderWidth: 2,
    borderColor: color.status.danger.default,
  },
  disabled: {
    backgroundColor: color.surface.sunken,
    color: color.text.secondary,
  },
  message: {
    flexDirection: "row",
    alignItems: "center",
    gap: space[1],
  },
  helper: {
    flexShrink: 1,
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  errorText: {
    color: color.status.danger.onSubtle,
  },
});
