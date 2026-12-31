import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";

import { font, radius, type ColorPalette } from "@theme/tokens";
import { useThemedStyles } from "@theme/useTheme";

interface AvatarProps {
  name?: string;
  login?: string;
  imageUrl?: string;
  size: 44 | 72;
}

export function initialsOf(name?: string, login?: string): string {
  const source = (name || login || "").trim();
  if (!source) return "";
  const words = source.split(/\s+/);
  const letters =
    words.length > 1 ? words[0][0] + words[words.length - 1][0] : source.slice(0, 2);
  return letters.toUpperCase();
}

export function Avatar({ name, login, imageUrl, size }: AvatarProps) {
  const styles = useThemedStyles(makeStyles);
  const dimension = { width: size, height: size, borderRadius: radius.full };

  if (imageUrl) {
    return (
      <Image
        source={imageUrl}
        style={dimension}
        accessibilityIgnoresInvertColors
        accessible={false}
      />
    );
  }

  return (
    <View style={[styles.fallback, dimension]} accessible={false}>
      <Text style={[styles.initials, { fontSize: size === 72 ? 24 : 14 }]}>
        {initialsOf(name, login)}
      </Text>
    </View>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  fallback: {
    backgroundColor: color.surface.brandTint,
    justifyContent: "center",
    alignItems: "center",
  },
  initials: {
    fontFamily: font.bold,
    color: color.action.default,
  },
});
