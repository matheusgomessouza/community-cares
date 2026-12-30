import { Animated, StyleSheet } from "react-native";
import { act, render, screen } from "@testing-library/react-native";

import { LAUNCH_MAX_MS, LAUNCH_MIN_MS, LaunchSplash } from "@components/LaunchSplash";
import { Logo } from "@components/ui/Logo";
import { LOGO_MARK_PATHS } from "@components/ui/logo-mark-paths";
import { brand, color, motion } from "@theme/tokens";

const mockReduceMotion = { current: false };
const mockScheme = { current: "light" as "light" | "dark" };
const mockLocales = { current: [{ languageCode: "pt" }] };

jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => mockReduceMotion.current }));
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: () => mockScheme.current,
}));
jest.mock("expo-localization", () => ({ useLocales: () => mockLocales.current }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
}));

type Done = (result: { finished: boolean }) => void;

type Fake = { config: Animated.TimingAnimationConfig; finish: () => void };

// The real animations need native frames. The fakes record each fade and let
// a test finish it when it wants. The spin has its own duration.
function fakeAnimations() {
  const fades: Fake[] = [];
  const fadeIns: Fake[] = [];
  const spin = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
  const loop = jest.spyOn(Animated, "loop").mockReturnValue(spin);
  const timing = jest.spyOn(Animated, "timing").mockImplementation((_value, config) => {
    let done: Done = () => undefined;
    const fake = { config, finish: () => done({ finished: true }) };
    if (config.toValue === 0) fades.push(fake);
    if (config.toValue === 1 && config.duration === motion.base) fadeIns.push(fake);
    return {
      start: (callback?: Done) => {
        if (callback) done = callback;
      },
      stop: jest.fn(),
      reset: jest.fn(),
    };
  });
  return { fades, fadeIns, loop, timing, spin };
}

const opacityOf = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style).opacity;

async function renderSplash(ready: boolean) {
  const onHidden = jest.fn();
  const view = await render(<LaunchSplash ready={ready} onHidden={onHidden} />);
  const rerender = (next: boolean) =>
    view.rerender(<LaunchSplash ready={next} onHidden={onHidden} />);
  return { onHidden, rerender };
}

const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockReduceMotion.current = false;
  mockScheme.current = "light";
  mockLocales.current = [{ languageCode: "pt" }];
});

describe("LaunchSplash", () => {
  it("reads as 1 busy progress bar named for the app", async () => {
    fakeAnimations();
    await renderSplash(false);

    const splash = screen.getByRole("progressbar", { name: "Carregando Community Cares" });
    expect(splash.props.accessibilityState).toEqual({ busy: true });
  });

  it("shows the C14 texts in Portuguese", async () => {
    fakeAnimations();
    await renderSplash(false);

    expect(screen.getByText("Community Cares")).toBeTruthy();
    expect(screen.getByText("Construindo comunidades que acolhem.")).toBeTruthy();
    expect(screen.getByText("Carregando…")).toBeTruthy();
    expect(screen.getByText("Blumenau, Santa Catarina")).toBeTruthy();
  });

  it("shows the English texts on an English phone", async () => {
    mockLocales.current = [{ languageCode: "en" }];
    fakeAnimations();
    await renderSplash(false);

    expect(screen.getByRole("progressbar", { name: "Loading Community Cares" })).toBeTruthy();
    expect(screen.getByText("Building communities that care.")).toBeTruthy();
    expect(screen.getByText("Loading…")).toBeTruthy();
  });

  it("covers the whole screen above the app", async () => {
    fakeAnimations();
    await renderSplash(false);

    expect(StyleSheet.flatten(screen.getByTestId("launch-splash").props.style)).toMatchObject({
      position: "absolute",
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
    });
  });

  it("uses the orange screen and the light tile in light mode", async () => {
    fakeAnimations();
    await renderSplash(false);

    expect(StyleSheet.flatten(screen.getByTestId("launch-splash").props.style).backgroundColor).toBe(brand[500]);
    expect(StyleSheet.flatten(screen.getByTestId("logo-mark").props.style).backgroundColor).toBe(
      color.overlay.launchTile
    );
  });

  it("uses the dark screen and the orange tile in dark mode", async () => {
    mockScheme.current = "dark";
    fakeAnimations();
    await renderSplash(false);

    expect(StyleSheet.flatten(screen.getByTestId("launch-splash").props.style).backgroundColor).toBe(
      color.surface.inverse
    );
    expect(StyleSheet.flatten(screen.getByTestId("logo-mark").props.style).backgroundColor).toBe(brand[500]);
  });

  it("fades the texts in over the tile, which shows at once", async () => {
    const { fadeIns } = fakeAnimations();
    await renderSplash(false);

    expect(fadeIns).toHaveLength(1);
    expect(fadeIns[0].config).toMatchObject({ toValue: 1, duration: motion.base });
    expect(opacityOf("launch-texts")).toBe(0);
    expect(opacityOf("launch-status")).toBe(0);
    expect(opacityOf("launch-splash")).toBe(1);
    expect(opacityOf("logo-mark")).toBeUndefined();
  });

  it("starts the minimum time only when the texts are on screen", async () => {
    const { fades, fadeIns } = fakeAnimations();
    const { onHidden } = await renderSplash(true);

    await wait(LAUNCH_MIN_MS + 300);
    expect(fades).toHaveLength(0);

    await act(async () => fadeIns[0].finish());
    await wait(LAUNCH_MIN_MS - 1);
    expect(fades).toHaveLength(0);

    await wait(1);
    expect(fades).toHaveLength(1);
    expect(fades[0].config).toMatchObject({ toValue: 0, duration: motion.base });
    expect(onHidden).not.toHaveBeenCalled();

    await act(async () => fades[0].finish());
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it("leaves at the 2 s limit even when the texts never finish the fade", async () => {
    const { fades } = fakeAnimations();
    await renderSplash(true);

    await wait(LAUNCH_MAX_MS - 1);
    expect(fades).toHaveLength(0);

    await wait(1);
    expect(fades).toHaveLength(1);
  });

  it("waits for the route after the minimum time", async () => {
    mockReduceMotion.current = true;
    fakeAnimations();
    const { onHidden, rerender } = await renderSplash(false);

    await wait(LAUNCH_MIN_MS + 300);
    expect(onHidden).not.toHaveBeenCalled();

    await act(async () => rerender(true));
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it("leaves at the 2 s limit when the route never gets ready", async () => {
    mockReduceMotion.current = true;
    fakeAnimations();
    const { onHidden } = await renderSplash(false);

    await wait(LAUNCH_MAX_MS - 1);
    expect(onHidden).not.toHaveBeenCalled();

    await wait(1);
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it("does not spin or fade when the phone asks for reduced motion", async () => {
    mockReduceMotion.current = true;
    const { fades, fadeIns, loop } = fakeAnimations();
    const { onHidden } = await renderSplash(true);

    expect(opacityOf("launch-texts")).toBe(1);
    await wait(LAUNCH_MIN_MS - 1);
    expect(onHidden).not.toHaveBeenCalled();

    await wait(1);
    expect(loop).not.toHaveBeenCalled();
    expect(fadeIns).toHaveLength(0);
    expect(fades).toHaveLength(0);
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it("spins the loader until the screen starts to leave", async () => {
    const { fadeIns, loop, spin } = fakeAnimations();
    await renderSplash(true);

    expect(loop).toHaveBeenCalledTimes(1);
    expect(spin.start).toHaveBeenCalledTimes(1);

    await act(async () => fadeIns[0].finish());
    await wait(LAUNCH_MIN_MS);
    expect(spin.stop).toHaveBeenCalled();
  });
});

describe("Logo", () => {
  it("draws the C13 mark on the orange tile and reads as the app name", async () => {
    await render(<Logo />);

    expect(screen.getByRole("image", { name: "Community Cares" })).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId("logo-mark").props.style)).toMatchObject({
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: brand[500],
    });
  });

  it("keeps the 13 paths of the mark, 4 of them in the detail color", () => {
    expect(LOGO_MARK_PATHS).toHaveLength(13);
    expect(LOGO_MARK_PATHS.filter((path) => path.tone === "detail")).toHaveLength(4);
  });
});
