import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SendHorizontal from "lucide-react-native/icons/send-horizontal";

import { useI18n } from "@i18n/index";
import { font, fontSize, radius, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

interface ComposerProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  maxLength: number;
  // The box is closed (no assistant) and shows `hint` in its place.
  disabled?: boolean;
  // A reply is pending: typing stays open, sending waits.
  busy?: boolean;
  hint?: string;
}

const COUNTER_THRESHOLD = 0.8;
const LINE_HEIGHT = 22;
const MAX_LINES = 5;

export function Composer({
  value,
  onChangeText,
  onSend,
  maxLength,
  disabled = false,
  busy = false,
  hint,
}: ComposerProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const [focused, setFocused] = useState(false);
  const canSend = !disabled && !busy && value.trim().length > 0;
  const showCounter = value.length >= maxLength * COUNTER_THRESHOLD;

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + space[2] }]}>
      {!!hint && (
        <Text testID="composer-hint" style={styles.hint}>
          {hint}
        </Text>
      )}
      <View style={styles.row}>
        <TextInput
          testID="composer-input"
          value={value}
          onChangeText={onChangeText}
          editable={!disabled}
          multiline
          maxLength={maxLength}
          placeholder={t("assistant.placeholder")}
          placeholderTextColor={color.text.secondary}
          accessibilityLabel={t("assistant.inputLabel")}
          accessibilityState={{ disabled }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[
            styles.input,
            focused && styles.inputFocused,
            disabled && styles.inputDisabled,
          ]}
        />
        <Pressable
          onPress={onSend}
          disabled={!canSend}
          accessibilityRole="button"
          accessibilityLabel={t("assistant.send")}
          accessibilityState={{ disabled: !canSend, busy }}
          style={[styles.send, !canSend && styles.sendDisabled]}
        >
          <SendHorizontal size={20} color={canSend ? color.text.onAction : color.text.disabled} />
        </Pressable>
      </View>
      {showCounter && (
        <Text style={styles.counter} accessibilityLiveRegion="polite">
          {t("assistant.counter", { count: value.length, max: maxLength })}
        </Text>
      )}
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  bar: {
    gap: space[2],
    paddingTop: space[2],
    paddingHorizontal: space[3],
    borderTopWidth: 1,
    borderTopColor: color.border.default,
    backgroundColor: color.surface.raised,
  },
  hint: {
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: space[2],
  },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: LINE_HEIGHT * MAX_LINES + space[3] * 2,
    paddingVertical: space[3],
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border.strong,
    backgroundColor: color.surface.raised,
    fontFamily: font.regular,
    fontSize: fontSize.body,
    lineHeight: LINE_HEIGHT,
    color: color.text.primary,
    textAlignVertical: "top",
  },
  inputFocused: {
    borderWidth: 2,
    borderColor: color.border.focus,
  },
  inputDisabled: {
    backgroundColor: color.surface.sunken,
    borderColor: color.border.default,
  },
  send: {
    width: 44,
    height: 44,
    marginBottom: 2,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: color.action.default,
  },
  sendDisabled: {
    backgroundColor: color.surface.sunken,
  },
  counter: {
    alignSelf: "flex-end",
    fontFamily: font.regular,
    fontSize: fontSize.caption,
    color: color.text.secondary,
  },
});
