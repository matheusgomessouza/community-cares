// Values come from the variables of community-cares.pen ("01 Foundations").
// DESIGN.md lists the approved contrast pairs; screens use these names only.

export const brand = {
  50: "#FFF7F0",
  100: "#FEEBD9",
  200: "#FDD5B0",
  300: "#FBB97F",
  400: "#F79C4B",
  500: "#EB841A",
  600: "#D26E0F",
  700: "#C2410C",
  800: "#9A3412",
  900: "#7C2D12",
} as const;

export const neutral = {
  0: "#FFFFFF",
  50: "#FAF7F4",
  100: "#F2EDE8",
  200: "#E4DCD4",
  300: "#D0C5BA",
  400: "#AD9F92",
  500: "#8C7F73",
  600: "#756A5E",
  700: "#574B41",
  800: "#2E2620",
  900: "#1A1512",
} as const;

export const color = {
  surface: {
    canvas: neutral[50],
    raised: neutral[0],
    sunken: neutral[100],
    brandTint: brand[50],
    inverse: neutral[900],
    selected: neutral[0],
    pressed: neutral[200],
  },
  border: {
    default: neutral[200],
    subtle: neutral[300],
    strong: neutral[500],
    focus: brand[700],
  },
  text: {
    primary: neutral[900],
    secondary: neutral[600],
    disabled: neutral[400],
    onAction: neutral[0],
    onInverse: neutral[100],
    onBrandTint: neutral[800],
  },
  action: {
    default: brand[700],
    hover: brand[800],
    pressed: brand[900],
    subtle: brand[100],
  },
  status: {
    success: { default: "#15803D", subtle: "#ECFDF3", onSubtle: "#166534" },
    warning: { default: "#B45309", subtle: "#FFFBEB", onSubtle: "#92400E" },
    danger: { default: "#B91C1C", subtle: "#FEF2F2", onSubtle: "#991B1B" },
    info: { default: "#1D4ED8", subtle: "#EFF6FF", onSubtle: "#1E40AF" },
  },
  overlay: {
    dialog: "#1C191799",
    sheet: "#1C191766",
    statusBar: "#FFFFFFCC",
    pinShadow: "#1C191733",
    shadow: "#1C1917",
    launchTile: "#FFFFFF24",
  },
} as const;

type Palette<T> = { [K in keyof T]: T[K] extends string ? string : Palette<T[K]> };
export type ColorPalette = Palette<typeof color>;

// The dark theme keeps every token name, so a screen asks for the token and the
// theme picks the value. Raised surfaces are lighter than the canvas, as a dark
// theme shows depth with light and not with shadow. "selected" is its own token
// because in the dark theme a raised option is darker than the sunken track.
export const darkColor: ColorPalette = {
  surface: {
    canvas: neutral[900],
    raised: "#262019",
    sunken: neutral[800],
    brandTint: "#3A2414",
    inverse: "#4A3F36",
    selected: "#4A3F36",
    pressed: "#3D342C",
  },
  border: {
    default: "#3D342C",
    subtle: neutral[700],
    strong: neutral[500],
    focus: brand[400],
  },
  text: {
    primary: neutral[100],
    secondary: neutral[400],
    disabled: neutral[600],
    onAction: neutral[900],
    onInverse: neutral[100],
    onBrandTint: neutral[300],
  },
  action: {
    default: brand[400],
    hover: brand[300],
    pressed: brand[200],
    subtle: "#3A2414",
  },
  status: {
    success: { default: "#4ADE80", subtle: "#12261A", onSubtle: "#86EFAC" },
    warning: { default: "#FBBF24", subtle: "#2B2110", onSubtle: "#FCD34D" },
    danger: { default: "#F87171", subtle: "#2E1515", onSubtle: "#FCA5A5" },
    info: { default: "#60A5FA", subtle: "#14203A", onSubtle: "#93C5FD" },
  },
  overlay: {
    dialog: "#00000099",
    sheet: "#00000080",
    statusBar: "#1A1512CC",
    pinShadow: "#00000066",
    shadow: "#000000",
    launchTile: "#FFFFFF24",
  },
};

export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const fontSize = {
  display: 26,
  h3: 20,
  h4: 18,
  body: 16,
  small: 14,
  caption: 12,
} as const;

// The loaded font names from @expo-google-fonts. React Native picks the face by
// family name, so each weight is its own family.
export const font = {
  brand: "Shrikhand_400Regular",
  regular: "Montserrat_400Regular",
  medium: "Montserrat_500Medium",
  semibold: "Montserrat_600SemiBold",
  bold: "Montserrat_700Bold",
} as const;

export const motion = {
  fast: 120,
  base: 180,
  slow: 280,
} as const;

export const shadow = (palette: ColorPalette) =>
  ({
    shadowColor: palette.overlay.shadow,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  }) as const;

export const touchTarget = 44;
