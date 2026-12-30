import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { brand, neutral } from "@theme/tokens";
import { LOGO_MARK_PATHS } from "./logo-mark-paths";

interface LogoMarkProps {
  size: number;
  radius: number;
  background: string;
}

// The details of the art (the grains and the leaf) are brand.500, as in the
// C13 app icon: on the orange tile they read as holes in the white art.
export function LogoMark({ size, radius, background }: LogoMarkProps) {
  return (
    <View
      testID="logo-mark"
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: background }}
    >
      <Svg width={size} height={size} viewBox="0 0 240 240">
        {LOGO_MARK_PATHS.map(({ tone, d }) => (
          <Path key={d} d={d} fill={tone === "art" ? neutral[0] : brand[500]} />
        ))}
      </Svg>
    </View>
  );
}
