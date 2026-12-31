import { useRef, type ReactNode } from "react";
import { AccessibilityInfo, Modal, StyleSheet, Text, View } from "react-native";
import CircleAlert from "lucide-react-native/icons/circle-exclamation-point";
import { useReducedMotion } from "react-native-reanimated";

import { font, fontSize, radius, shadow, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";

interface DialogProps {
  visible: boolean;
  title: string;
  body: string;
  onRequestClose: () => void;
  actions: ReactNode;
  // danger for an action that destroys data; warning for one that the
  // person can undo, such as leaving the ranking.
  tone?: "danger" | "warning";
  testID?: string;
}

export function Dialog({
  visible,
  title,
  body,
  onRequestClose,
  actions,
  tone = "danger",
  testID,
}: DialogProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const reduceMotion = useReducedMotion();
  const titleRef = useRef<Text>(null);

  // DESIGN.md: the screen reader starts on the title. Without this event
  // the focus stays on the control behind the overlay.
  function focusTitle() {
    if (titleRef.current) AccessibilityInfo.sendAccessibilityEvent(titleRef.current, "focus");
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? "none" : "fade"}
      statusBarTranslucent
      onRequestClose={onRequestClose}
      onShow={focusTitle}
    >
      <View style={styles.overlay}>
        <View
          testID={testID}
          style={styles.dialog}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          <View style={[styles.iconCircle, { backgroundColor: color.status[tone].subtle }]}>
            <CircleAlert size={24} color={color.status[tone].onSubtle} />
          </View>
          <Text ref={titleRef} accessible style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.body}>{body}</Text>
          <View style={styles.actions}>{actions}</View>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: color.overlay.dialog,
    justifyContent: "center",
    paddingHorizontal: space[6],
  },
  dialog: {
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
    backgroundColor: color.surface.raised,
    borderRadius: radius.lg,
    padding: space[6],
    gap: space[3],
    ...shadow(color),
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    color: color.text.primary,
  },
  body: {
    fontFamily: font.regular,
    fontSize: fontSize.small,
    lineHeight: 20,
    color: color.text.secondary,
  },
  actions: {
    gap: space[2],
    paddingTop: space[2],
  },
});
