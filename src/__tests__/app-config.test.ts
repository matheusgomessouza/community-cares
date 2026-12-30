import fs from "fs";
import path from "path";
import zlib from "zlib";

import { brand, color } from "@theme/tokens";

const root = path.resolve(__dirname, "../..");
const appJson = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));

// The PNG header holds the size and the color type: 2 is RGB, 6 is RGB with alpha.
function png(file: string) {
  const bytes = fs.readFileSync(path.join(root, file));
  expect(bytes.subarray(12, 16).toString("ascii")).toBe("IHDR");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colorType: bytes[25] };
}

// Every PNG filter leaves the first pixel of the first row unchanged, so the
// bytes after the filter byte are that pixel.
function topLeftHex(file: string) {
  const bytes = fs.readFileSync(path.join(root, file));
  const data: Buffer[] = [];
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    if (bytes.subarray(at + 4, at + 8).toString("ascii") === "IDAT") {
      data.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
    }
  }
  const pixel = zlib.inflateSync(Buffer.concat(data)).subarray(1, 4);
  return `#${pixel.toString("hex").toUpperCase()}`;
}

const plugins: (string | [string, unknown])[] = appJson.expo.plugins;
const splash = plugins.find(
  (plugin) => Array.isArray(plugin) && plugin[0] === "expo-splash-screen"
)![1] as {
  image: string;
  imageWidth: number;
  resizeMode: string;
  backgroundColor: string;
  dark: { image: string; backgroundColor: string };
};

describe("app icon", () => {
  it("is a 1024 px square with no transparency, as the stores ask", () => {
    expect(png(appJson.expo.icon)).toEqual({ width: 1024, height: 1024, colorType: 2 });
  });

  it("gives Android a transparent foreground on the brand color", () => {
    const { foregroundImage, backgroundColor } = appJson.expo.android.adaptiveIcon;
    expect(png(foregroundImage)).toEqual({ width: 1024, height: 1024, colorType: 6 });
    expect(backgroundColor).toBe(brand[500]);
  });
});

describe("native splash", () => {
  it("draws the 104 dp tile of C14 on the brand color", () => {
    expect(splash).toMatchObject({ imageWidth: 104, resizeMode: "contain", backgroundColor: brand[500] });
  });

  it("uses the dark tile on the inverse surface in dark mode", () => {
    expect(splash.dark.backgroundColor).toBe(color.surface.inverse);
  });

  // The plugin scales the image to 104 dp at each density, up to 4x. Its
  // resize darkens pixels that are part transparent: the 14 % white tile came
  // out grey. The images are opaque, with the splash color in the corners.
  it.each([
    ["light", splash.image, splash.backgroundColor],
    ["dark", splash.dark.image, splash.dark.backgroundColor],
  ])("has an opaque %s image on the splash color, sharp at 4x", (_theme, image, background) => {
    const { width, height, colorType } = png(image);
    expect(width).toBe(height);
    expect(width).toBeGreaterThanOrEqual(104 * 4);
    expect(colorType).toBe(2);
    expect(topLeftHex(image)).toBe(background);
  });
});
