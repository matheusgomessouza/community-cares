import { useContext, useMemo } from "react";
import { useColorScheme, type ColorSchemeName } from "react-native";

import PreferencesContext from "@contexts/preferences";
import type { ThemePreference } from "@services/preferences";
import { color, darkColor, type ColorPalette } from "@theme/tokens";

export type ColorScheme = "light" | "dark";

export interface Theme {
  scheme: ColorScheme;
  color: ColorPalette;
}

const LIGHT: Theme = { scheme: "light", color };
const DARK: Theme = { scheme: "dark", color: darkColor };

// "auto" follows the phone. A phone that reports no scheme gets the light theme,
// the one the app had before dark mode existed.
export function resolveColorScheme(
  preference: ThemePreference,
  system: ColorSchemeName | null | undefined,
): ColorScheme {
  if (preference !== "auto") return preference;
  return system === "dark" ? "dark" : "light";
}

export function useTheme(): Theme {
  const { theme } = useContext(PreferencesContext);
  const system = useColorScheme();
  return resolveColorScheme(theme, system) === "dark" ? DARK : LIGHT;
}

// The factory must live at module level: a new function on each render would
// rebuild the styles every time.
export function useThemedStyles<T>(factory: (palette: ColorPalette, scheme: ColorScheme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme.color, theme.scheme), [factory, theme]);
}
