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

// The real animations need native frames. The fakes record each animation and
// let a test finish the fade when it wants.
function fakeAnimations() {
  const fades: { config: Animated.TimingAnimationConfig; finish: () => void }[] = [];
  const spin = { start: jest.fn(), stop: jest.fn(), reset: jest.fn() };
  const loop = jest.spyOn(Animated, "loop").mockReturnValue(spin);
  const timing = jest.spyOn(Animated, "timing").mockImplementation((_value, config) => {
    let done: Done = () => undefined;
    if (config.toValue === 0) fades.push({ config, finish: () => done({ finished: true }) });
    return {
      start: (callback?: Done) => {
        if (callback) done = callback;
      },
      stop: jest.fn(),
      reset: jest.fn(),
    };
  });
  return { fades, loop, timing, spin };
}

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

  it("stays the minimum time when the route is ready at once, then fades out", async () => {
    const { fades } = fakeAnimations();
    const { onHidden } = await renderSplash(true);

    await wait(LAUNCH_MIN_MS - 1);
    expect(fades).toHaveLength(0);

    await wait(1);
    expect(fades).toHaveLength(1);
    expect(fades[0].config).toMatchObject({ toValue: 0, duration: motion.base });
    expect(onHidden).not.toHaveBeenCalled();

    await act(async () => fades[0].finish());
    expect(onHidden).toHaveBeenCalledTimes(1);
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
    const { fades, loop } = fakeAnimations();
    const { onHidden } = await renderSplash(true);

    await wait(LAUNCH_MIN_MS);
    expect(loop).not.toHaveBeenCalled();
    expect(fades).toHaveLength(0);
    expect(onHidden).toHaveBeenCalledTimes(1);
  });

  it("spins the loader until the screen starts to leave", async () => {
    const { loop, spin } = fakeAnimations();
    await renderSplash(true);

    expect(loop).toHaveBeenCalledTimes(1);
    expect(spin.start).toHaveBeenCalledTimes(1);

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
