import type { ReactNode } from "react";
import { Animated } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { LAUNCH_MIN_MS } from "@components/LaunchSplash";

const mockFonts = { current: [true, null] as [boolean, Error | null] };
const mockSplash = { preventAutoHideAsync: jest.fn(), hide: jest.fn(), setOptions: jest.fn() };

const mockStoredPreferences = { current: null as string | null };
jest.mock("expo-secure-store", () => ({
  getItemAsync: () => Promise.resolve(mockStoredPreferences.current),
  setItemAsync: () => Promise.resolve(),
}));
jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: () => mockSplash.preventAutoHideAsync(),
  hide: () => mockSplash.hide(),
  setOptions: (options: unknown) => mockSplash.setOptions(options),
}));
jest.mock("@expo-google-fonts/shrikhand", () => ({
  Shrikhand_400Regular: 1,
  useFonts: () => mockFonts.current,
}));
jest.mock("@expo-google-fonts/montserrat", () => ({
  Montserrat_400Regular: 1,
  Montserrat_500Medium: 1,
  Montserrat_600SemiBold: 1,
  Montserrat_700Bold: 1,
}));
// The route of the stack stands in for index.tsx: it says when it is ready.
jest.mock("expo-router", () => {
  const { useContext } = jest.requireActual("react");
  const { Pressable, Text } = jest.requireActual("react-native");
  const LaunchContext = jest.requireActual("@contexts/launch").default;
  function Route() {
    const { markReady } = useContext(LaunchContext);
    return (
      <Pressable accessibilityRole="button" onPress={markReady}>
        <Text>Route ready</Text>
      </Pressable>
    );
  }
  function Screen() {
    return null;
  }
  const Stack = () => <Route />;
  Stack.Screen = Screen;
  return { Stack };
});
jest.mock("@contexts/authentication", () => ({
  AuthenticationProvider: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("@contexts/usability", () => ({
  UsabilityProvider: ({ children }: { children: ReactNode }) => children,
}));
jest.mock("@components/AchievementToastHost", () => ({ AchievementToastHost: () => null }));
jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => true }));
jest.mock("expo-localization", () => ({ useLocales: () => [{ languageCode: "pt" }] }));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
}));
jest.mock("expo-status-bar", () => {
  const { createElement } = jest.requireActual("react");
  const { View } = jest.requireActual("react-native");
  return {
    StatusBar: ({ style }: { style?: string }) => createElement(View, { testID: `status-bar-${style ?? "auto"}` }),
  };
});

// _layout calls preventAutoHideAsync when it loads. A static import is hoisted
// above mockSplash and would call it before the mock exists.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const App = require("../app/_layout").default;
const preventedAtImport = mockSplash.preventAutoHideAsync.mock.calls.length;
const optionsAtImport = [...mockSplash.setOptions.mock.calls];

const layout = { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 780 } } };

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Animated, "loop").mockReturnValue({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  mockSplash.hide.mockReset();
  mockFonts.current = [true, null];
  mockStoredPreferences.current = null;
});

it("keeps the native splash from the first import", () => {
  expect(preventedAtImport).toBe(1);
});

it("removes the native splash with no fade, so the launch texts get the full minimum", () => {
  expect(optionsAtImport).toEqual([[{ duration: 0, fade: false }]]);
});

it("draws nothing and keeps the native splash while the fonts load", async () => {
  mockFonts.current = [false, null];
  await render(<App />);

  expect(screen.queryByTestId("launch-splash")).toBeNull();
  expect(mockSplash.hide).not.toHaveBeenCalled();
});

it("hides the native splash only after the launch screen has drawn", async () => {
  await render(<App />);

  const splash = screen.getByTestId("launch-splash");
  expect(mockSplash.hide).not.toHaveBeenCalled();

  await fireEvent(splash, "layout", layout);
  expect(mockSplash.hide).toHaveBeenCalledTimes(1);
});

it("shows the launch screen even when a font fails to load", async () => {
  mockFonts.current = [false, new Error("font")];
  await render(<App />);

  expect(screen.getByTestId("launch-splash")).toBeTruthy();
});

it("draws dark status bar icons on the light app after the launch screen", async () => {
  await render(<App />);
  expect(screen.getByTestId("status-bar-light")).toBeTruthy();
  await fireEvent.press(screen.getByText("Route ready", { includeHiddenElements: true }));

  await act(async () => {
    jest.advanceTimersByTime(LAUNCH_MIN_MS);
  });
  expect(screen.queryByTestId("status-bar-light")).toBeNull();
  expect(screen.getByTestId("status-bar-dark")).toBeTruthy();
});

it("draws light status bar icons when the person chose the dark theme", async () => {
  mockStoredPreferences.current = JSON.stringify({ language: "auto", theme: "dark" });
  await render(<App />);
  await fireEvent.press(screen.getByText("Route ready", { includeHiddenElements: true }));

  await act(async () => {
    jest.advanceTimersByTime(LAUNCH_MIN_MS);
  });
  expect(screen.queryByTestId("status-bar-dark")).toBeNull();
  expect(screen.getByTestId("status-bar-light")).toBeTruthy();
});

it("hides the route from screen readers until the launch screen leaves", async () => {
  await render(<App />);
  expect(screen.queryByRole("button", { name: "Route ready" })).toBeNull();
  await fireEvent.press(screen.getByText("Route ready", { includeHiddenElements: true }));

  await act(async () => {
    jest.advanceTimersByTime(LAUNCH_MIN_MS - 1);
  });
  expect(screen.getByTestId("launch-splash")).toBeTruthy();

  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(screen.queryByTestId("launch-splash")).toBeNull();
  expect(screen.getByRole("button", { name: "Route ready" })).toBeTruthy();
});
