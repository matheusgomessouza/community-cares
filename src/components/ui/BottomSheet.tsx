import type { ReactNode } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutChangeEvent,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import X from "lucide-react-native/icons/x";

import { useI18n } from "@i18n/index";
import { font, fontSize, radius, shadow, space, type ColorPalette } from "@theme/tokens";
import { useTheme, useThemedStyles } from "@theme/useTheme";
import { IconButton, iconSize } from "./IconButton";

interface BottomSheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  // A modal sheet dims the map and takes the screen-reader focus. A plain
  // sheet leaves the map usable behind it, as the selected-location design.
  modal?: boolean;
  visible?: boolean;
  onLayout?: (event: LayoutChangeEvent) => void;
  testID?: string;
}

export function BottomSheet({
  title,
  onClose,
  children,
  footer,
  modal = false,
  visible = true,
  onLayout,
  testID,
}: BottomSheetProps) {
  const { color } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduceMotion = useReducedMotion();

  const sheet = (
    <View
      testID={testID}
      onLayout={onLayout}
      style={[
        styles.sheet,
        { maxHeight: height * 0.9, paddingBottom: insets.bottom + space[4] },
      ]}
    >
      <View style={styles.handleRow}>
        <View style={styles.handle} />
      </View>
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <IconButton accessibilityLabel={t("common.close")} onPress={onClose}>
          <X size={iconSize} color={color.text.primary} />
        </IconButton>
      </View>
      <ScrollView bounces={false} contentContainerStyle={styles.body}>
        {children}
      </ScrollView>
      {footer}
    </View>
  );

  if (!modal) {
    return visible ? <View style={styles.dock}>{sheet}</View> : null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? "none" : "slide"}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel={t("common.close")}
          importantForAccessibility="no"
        />
        {sheet}
      </View>
    </Modal>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: color.overlay.sheet,
  },
  sheet: {
    backgroundColor: color.surface.raised,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: space[2],
    paddingHorizontal: space[5],
    gap: space[3],
    ...shadow(color),
  },
  handleRow: {
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: color.border.subtle,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space[2],
  },
  title: {
    flex: 1,
    fontFamily: font.bold,
    fontSize: fontSize.h3,
    color: color.text.primary,
  },
  body: {
    gap: space[3],
  },
});
