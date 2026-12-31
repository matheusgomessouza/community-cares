import { brand, color, darkColor, type ColorPalette } from "@theme/tokens";

function luminance(hex: string) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

// Every text pair the screens use must pass WCAG 2.2 AA for normal text, in
// both themes.
const textPairs = (color: ColorPalette): Array<[string, string, string]> => [
  ["primary on canvas", color.text.primary, color.surface.canvas],
  ["secondary on canvas", color.text.secondary, color.surface.canvas],
  ["secondary on raised", color.text.secondary, color.surface.raised],
  ["action on raised", color.action.default, color.surface.raised],
  ["action on brand tint", color.action.default, color.surface.brandTint],
  ["placeholder on disabled box", color.text.secondary, color.surface.sunken],
  ["user bubble", color.text.primary, color.surface.brandTint],
  ["hero body on brand tint", color.text.onBrandTint, color.surface.brandTint],
  ["danger text on danger", color.status.danger.onSubtle, color.status.danger.subtle],
  ["on-action on action", color.text.onAction, color.action.default],
  ["on-action on pressed", color.text.onAction, color.action.pressed],
  ["warning text on warning", color.status.warning.onSubtle, color.status.warning.subtle],
  ["danger icon on danger", color.status.danger.onSubtle, color.status.danger.subtle],
  ["on-action on danger button", color.text.onAction, color.status.danger.default],
  ["on-action on pressed danger button", color.text.onAction, color.status.danger.onSubtle],
  ["toast title on inverse", brand[300], color.surface.inverse],
  ["toast text on inverse", color.text.onInverse, color.surface.inverse],
  ["selected option on selected", color.text.primary, color.surface.selected],
  ["option on track", color.text.secondary, color.surface.sunken],
];

const THEMES: Array<[string, ColorPalette]> = [
  ["light", color],
  ["dark", darkColor],
];

describe.each(THEMES)("%s color tokens", (_theme, color) => {
  it.each(textPairs(color))("%s reaches 4.5:1", (_name, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the input border at 3:1 for non-text contrast", () => {
    expect(contrast(color.border.strong, color.surface.raised)).toBeGreaterThanOrEqual(3);
  });

  it("keeps the progress fill at 3:1 against its track", () => {
    expect(contrast(color.action.default, color.surface.sunken)).toBeGreaterThanOrEqual(3);
  });

  it("keeps the locked achievement icon at 3:1 on its circle", () => {
    expect(contrast(color.text.secondary, color.surface.sunken)).toBeGreaterThanOrEqual(3);
  });
});
