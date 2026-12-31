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

// Decodes an 8-bit, non-interlaced RGB or RGBA PNG, the only kind in assets/.
function pixels(file: string) {
  const bytes = fs.readFileSync(path.join(root, file));
  const { width, height, colorType } = png(file);
  expect([bytes[24], bytes[28]]).toEqual([8, 0]);
  const channels = colorType === 6 ? 4 : 3;
  const data: Buffer[] = [];
  for (let at = 8; at < bytes.length; at += 12 + bytes.readUInt32BE(at)) {
    if (bytes.subarray(at + 4, at + 8).toString("ascii") === "IDAT") {
      data.push(bytes.subarray(at + 8, at + 8 + bytes.readUInt32BE(at)));
    }
  }
  const raw = zlib.inflateSync(Buffer.concat(data));
  const stride = width * channels;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= channels ? out[y * stride + x - channels] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0;
      const p = a + b - c;
      const paeth =
        Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c)
          ? a
          : Math.abs(p - b) <= Math.abs(p - c)
            ? b
            : c;
      const predictor = [0, a, b, (a + b) >> 1, paeth][filter];
      out[y * stride + x] = (v + predictor) & 0xff;
    }
  }
  const at = (x: number, y: number) =>
    out.subarray((y * width + x) * channels, (y * width + x + 1) * channels);
  return { width, height, at };
}

function topLeftHex(file: string) {
  return `#${Buffer.from(pixels(file).at(0, 0).subarray(0, 3)).toString("hex").toUpperCase()}`;
}

function artBox(file: string, isArt: (pixel: Buffer) => boolean) {
  const image = pixels(file);
  const box = { left: image.width, top: image.height, right: -1, bottom: -1 };
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      if (!isArt(image.at(x, y))) continue;
      box.left = Math.min(box.left, x);
      box.right = Math.max(box.right, x);
      box.top = Math.min(box.top, y);
      box.bottom = Math.max(box.bottom, y);
    }
  }
  return { ...box, width: box.right - box.left + 1, size: image.width };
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

  // At the C13 scale the art filled 38 % of the icon and read small in the
  // launcher. The owner chose 60 % on 2026-12-30.
  it("fills 60 % of the store icon with the white art", () => {
    const art = artBox(appJson.expo.icon, ([r, g, b]) => r > 240 && g > 240 && b > 240);
    expect(art.width / art.size).toBeGreaterThan(0.57);
    expect(art.width / art.size).toBeLessThan(0.63);
  });

  // Android shows 72 dp of the 108 dp layer and keeps only the 66 dp circle
  // in the center safe on every mask shape.
  it("fills 60 % of the visible Android icon and stays in the safe zone", () => {
    const art = artBox(appJson.expo.android.adaptiveIcon.foregroundImage, (pixel) => pixel[3] > 0);
    const dp = art.size / 108;
    expect(art.width / (72 * dp)).toBeGreaterThan(0.57);
    expect(art.width / (72 * dp)).toBeLessThan(0.63);
    const center = art.size / 2;
    const corners = [art.left, art.right + 1].flatMap((x) =>
      [art.top, art.bottom + 1].map((y) => Math.hypot(x - center, y - center))
    );
    expect(Math.max(...corners)).toBeLessThanOrEqual(33 * dp);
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

function plugin(name: string) {
  const entry = appJson.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === name);
  return entry[1];
}

// iOS shows these texts in the permission dialog, and the App Store review
// refuses a generic text. expo-location also writes the "Always" keys,
// because its binary has the background request: a key left out fails the
// upload, so every key gets the same text.
describe("location permission text", () => {
  const english = [
    plugin("expo-maps").locationPermission,
    plugin("expo-location").locationWhenInUsePermission,
    plugin("expo-location").locationAlwaysAndWhenInUsePermission,
    plugin("expo-location").locationAlwaysPermission,
  ];
  const portuguese = JSON.parse(fs.readFileSync(path.join(root, appJson.expo.locales.pt), "utf8")).ios;

  it("gives every iOS location key the same text about the map and the route", () => {
    expect(new Set(english).size).toBe(1);
    expect(english[0]).toMatch(/map/);
    expect(english[0]).toMatch(/route/);
    expect(english[0]).toMatch(/Google/);
  });

  it("translates the 3 keys for a phone in Portuguese", () => {
    expect(appJson.expo.ios.infoPlist.CFBundleAllowMixedLocalizations).toBe(true);
    expect(Object.keys(portuguese).sort()).toEqual([
      "NSLocationAlwaysAndWhenInUseUsageDescription",
      "NSLocationAlwaysUsageDescription",
      "NSLocationWhenInUseUsageDescription",
    ]);
    const text = new Set(Object.values(portuguese));
    expect(text.size).toBe(1);
    expect([...text][0]).toMatch(/mapa.*rota.*Google/);
  });
});

// The Expo template adds the overlay and the storage permissions. The app uses
// neither, and the store page lists each permission of the bundle.
describe("Android permissions", () => {
  it("asks only for the location and removes the template permissions", () => {
    expect(appJson.expo.android.permissions).toEqual([
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.ACCESS_FINE_LOCATION",
    ]);
    expect(appJson.expo.android.blockedPermissions).toEqual([
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ]);
  });
});

// Without the field, EAS picks the environment from the distribution. A
// profile that changes its distribution would then build without the
// EXPO_PUBLIC_ values, and src/env.ts stops the app at launch.
describe("EAS build profiles", () => {
  const eas = JSON.parse(fs.readFileSync(path.join(root, "eas.json"), "utf8"));

  it.each(["development", "preview", "production"])("reads the %s variables", (profile) => {
    expect(eas.build[profile].environment).toBe(profile);
  });
});
