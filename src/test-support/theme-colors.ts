import { color, darkColor } from "@theme/tokens";

const HEX = /^#[0-9a-f]{3,8}$/i;

function leaves(palette: object): string[] {
  return Object.values(palette).flatMap((value) =>
    typeof value === "string" ? [value.toUpperCase()] : leaves(value),
  );
}

const DARK = new Set(leaves(darkColor));

// A light token that the dark palette never uses. A dark screen that draws one
// still reads the static palette.
export const LIGHT_ONLY = new Set(leaves(color).filter((value) => !DARK.has(value)));

// The shape of screen.toJSON() in Testing Library 14.
interface HostNode {
  props: Record<string, unknown>;
  children: Array<HostNode | string> | null;
}

type Tree = HostNode | HostNode[] | string | null;

// Collects every hex color in the props of the host tree: styles, icon strokes
// and fills, and color props such as the spinner tint. A node whose testID is
// in `skip` is left out with its children: it keeps fixed colors on purpose.
export function colorsDrawn(tree: Tree, skip: readonly string[] = []): Set<string> {
  const found = new Set<string>();
  const visit = (value: unknown): void => {
    if (typeof value === "string") {
      if (HEX.test(value)) found.add(value.toUpperCase());
    } else if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (value && typeof value === "object") {
      Object.values(value).forEach(visit);
    }
  };
  const walk = (node: Tree): void => {
    if (!node || typeof node === "string") return;
    if (Array.isArray(node)) {
      node.forEach(walk);
      return;
    }
    if (typeof node.props.testID === "string" && skip.includes(node.props.testID)) return;
    visit(node.props);
    node.children?.forEach(walk);
  };
  walk(tree);
  return found;
}

// The map pin keeps the light palette in both themes (see MapPin).
const FIXED = ["map-pin"];

export function lightColorsDrawn(tree: Tree): string[] {
  return [...colorsDrawn(tree, FIXED)].filter((value) => LIGHT_ONLY.has(value)).sort();
}
