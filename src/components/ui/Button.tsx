import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { font, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  leading?: ReactNode;
  size?: "default" | "provider";
  testID?: string;
}

const makePalette = (color: ColorPalette) => ({
  primary: {
    fill: color.action.default,
    pressedFill: color.action.pressed,
    label: color.text.onAction,
    pressedLabel: color.text.onAction,
    border: undefined,
  },
  secondary: {
    fill: color.surface.raised,
    pressedFill: color.surface.pressed,
    label: color.text.primary,
    pressedLabel: color.text.primary,
    border: color.border.strong,
  },
  ghost: {
    fill: "transparent",
    pressedFill: color.action.subtle,
    label: color.action.default,
    pressedLabel: color.action.pressed,
    border: undefined,
  },
  // Only for an action that destroys data the person cannot get back.
  danger: {
    fill: color.status.danger.default,
    pressedFill: color.status.danger.onSubtle,
    label: color.text.onAction,
    pressedLabel: color.text.onAction,
    border: undefined,
  },
});

export function Button({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  leading,
  size = "default",
  testID,
}: ButtonProps) {
  const { color } = useTheme();
  const colors = useThemedStyles(makePalette)[variant];
  const inactive = disabled || loading;
  const disabledLook = disabled && !loading;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === "provider" && styles.provider,
        {
          backgroundColor: disabledLook
            ? variant === "ghost"
              ? "transparent"
              : variant === "secondary"
                ? color.surface.raised
                : color.surface.sunken
            : pressed
              ? colors.pressedFill
              : colors.fill,
        },
        colors.border && {
          borderWidth: 1,
          borderColor: disabledLook ? color.border.subtle : colors.border,
        },
      ]}
    >
      {({ pressed }) => (
        <View style={styles.content}>
          {loading ? (
            <ActivityIndicator
              size="small"
              color={variant === "primary" ? color.text.onAction : colors.label}
            />
          ) : (
            leading
          )}
          <Text
            style={[
              styles.label,
              size === "provider" && styles.providerLabel,
              {
                color: disabledLook
                  ? color.text.disabled
                  : pressed
                    ? colors.pressedLabel
                    : colors.label,
              },
            ]}
          >
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 44,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  provider: {
    minHeight: 48,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space[2],
  },
  label: {
    fontFamily: font.semibold,
    fontSize: 14,
    textAlign: "center",
  },
  providerLabel: {
    fontSize: 15,
  },
});
