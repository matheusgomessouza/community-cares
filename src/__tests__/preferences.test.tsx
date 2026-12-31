import { Text } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import { PreferencesSection } from "@components/PreferencesSection";
import { PreferencesProvider } from "@contexts/preferences";
import { useI18n } from "@i18n/index";
import { DEFAULT_PREFERENCES, loadPreferences } from "@services/preferences";
import { color, darkColor } from "@theme/tokens";
import { resolveColorScheme, useTheme } from "@theme/useTheme";

const mockStore = new Map<string, string>();
const mockSetItem = jest.fn(async (key: string, value: string) => {
  mockStore.set(key, value);
});
jest.mock("expo-secure-store", () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: (key: string, value: string) => mockSetItem(key, value),
}));

const mockLocales = { current: [{ languageCode: "pt" }] };
const mockScheme: { current: "light" | "dark" | null } = { current: "light" };
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  __esModule: true,
  default: () => mockScheme.current,
}));
jest.mock("expo-localization", () => ({ useLocales: () => mockLocales.current }));

function ThemeProbe() {
  const theme = useTheme();
  const { locale } = useI18n();
  return (
    <>
      <Text testID="scheme">{theme.scheme}</Text>
      <Text testID="canvas">{theme.color.surface.canvas}</Text>
      <Text testID="locale">{locale}</Text>
    </>
  );
}

async function renderPreferences() {
  await render(
    <PreferencesProvider>
      <PreferencesSection />
      <ThemeProbe />
    </PreferencesProvider>,
  );
  await act(async () => {});
}

function expectTheme(scheme: string, canvas: string) {
  expect(screen.getByTestId("scheme")).toHaveTextContent(scheme);
  expect(screen.getByTestId("canvas")).toHaveTextContent(canvas);
}

function stored() {
  return JSON.parse(mockStore.get("preferences") ?? "null");
}

function radio(group: "language" | "theme", name: string) {
  return within(screen.getByTestId(`preferences-${group}`)).getByRole("radio", { name });
}

let errorSpy: jest.SpyInstance;

beforeEach(() => {
  mockStore.clear();
  mockSetItem.mockClear();
  mockLocales.current = [{ languageCode: "pt" }];
  mockScheme.current = "light";
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("loadPreferences", () => {
  it("follows the phone when nothing is stored", async () => {
    await expect(loadPreferences()).resolves.toEqual(DEFAULT_PREFERENCES);
  });

  it("reads the stored choice", async () => {
    mockStore.set("preferences", JSON.stringify({ language: "en", theme: "dark" }));
    await expect(loadPreferences()).resolves.toEqual({ language: "en", theme: "dark" });
  });

  it("drops an unknown value without dropping the other one", async () => {
    mockStore.set("preferences", JSON.stringify({ language: "fr", theme: "dark" }));
    await expect(loadPreferences()).resolves.toEqual({ language: "auto", theme: "dark" });
  });

  it("follows the phone when the stored text is not JSON", async () => {
    mockStore.set("preferences", "{broken");
    await expect(loadPreferences()).resolves.toEqual(DEFAULT_PREFERENCES);
    expect(errorSpy).toHaveBeenCalledWith("Unable to read the preferences", "SyntaxError");
  });
});

describe("resolveColorScheme", () => {
  it.each([
    ["auto", "dark", "dark"],
    ["auto", "light", "light"],
    ["auto", null, "light"],
    ["light", "dark", "light"],
    ["dark", "light", "dark"],
  ] as const)("%s with a %s phone gives %s", (preference, system, expected) => {
    expect(resolveColorScheme(preference, system)).toBe(expected);
  });
});

describe("Preferences section", () => {
  it("starts on Automatic and follows the phone language", async () => {
    await renderPreferences();

    expect(screen.getByText("Preferências")).toBeOnTheScreen();
    expect(radio("language", "Automático")).toBeChecked();
    expectTheme("light", color.surface.canvas);
    expect(screen.getByTestId("locale")).toHaveTextContent("pt-BR");
  });

  it("switches the language at once and stores the choice", async () => {
    await renderPreferences();

    await fireEvent.press(radio("language", "English"));

    expect(screen.getByText("Preferences")).toBeOnTheScreen();
    expect(radio("language", "English")).toBeChecked();
    expect(screen.getByTestId("locale")).toHaveTextContent("en");
    await act(async () => {});
    expect(stored()).toEqual({ language: "en", theme: "auto" });
  });

  it("opens in the stored language, also when the phone uses another one", async () => {
    mockStore.set("preferences", JSON.stringify({ language: "en", theme: "auto" }));

    await renderPreferences();

    expect(screen.getByText("Preferences")).toBeOnTheScreen();
    expect(screen.queryByText("Preferências")).toBeNull();
  });

  it("follows a dark phone on Automatic", async () => {
    mockScheme.current = "dark";

    await renderPreferences();

    expectTheme("dark", darkColor.surface.canvas);
  });

  it("keeps the light theme on a dark phone when the person picks Light", async () => {
    mockScheme.current = "dark";
    await renderPreferences();

    await fireEvent.press(radio("theme", "Claro"));

    expect(radio("theme", "Claro")).toBeChecked();
    expectTheme("light", color.surface.canvas);
    await act(async () => {});
    expect(stored()).toEqual({ language: "auto", theme: "light" });
  });

  it("uses the dark theme on a light phone when the person picks Dark", async () => {
    await renderPreferences();

    await fireEvent.press(radio("theme", "Escuro"));

    expectTheme("dark", darkColor.surface.canvas);
  });

  it("stores the last choice of a fast double tap", async () => {
    await renderPreferences();

    await fireEvent.press(radio("language", "English"));
    await fireEvent.press(radio("language", "Português"));
    await act(async () => {});

    expect(mockSetItem).toHaveBeenCalledTimes(2);
    expect(stored()).toEqual({ language: "pt-BR", theme: "auto" });
  });

  it("keeps the choice on screen when the phone cannot store it", async () => {
    mockSetItem.mockRejectedValueOnce(new Error("keystore"));
    await renderPreferences();

    await fireEvent.press(radio("theme", "Escuro"));
    await act(async () => {});

    expect(radio("theme", "Escuro")).toBeChecked();
    expect(errorSpy).toHaveBeenCalledWith("Unable to save the preferences", "Error");
  });
});
