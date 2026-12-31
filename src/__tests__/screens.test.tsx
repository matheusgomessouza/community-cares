import type { ReactNode } from "react";
import { AccessibilityInfo, Alert, AppState, Linking, PixelRatio, Platform, StyleSheet } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

// A press inside act(async () => { ... }) has no await. In RNTL 14, an awaited
// fireEvent waits for an async handler, and these tests hold that promise open
// to check the screen while the handler runs.

import AuthenticationContext from "@contexts/authentication";
import UsabilityContext from "@contexts/usability";
import PreferencesContext from "@contexts/preferences";
import type { ThemePreference } from "@services/preferences";
import type * as interfaces from "@interfaces/index";

const mockLocales = { current: [{ languageCode: "en" }] };
const mockAuthResponse: { current: unknown } = { current: null };
jest.mock("expo-localization", () => ({
  useLocales: () => mockLocales.current,
}));

// jest.mock factories run before the module body, so the router reads the
// mock functions at call time and not at factory time.
const mockRouter = {
  navigate: jest.fn(),
  replace: jest.fn(),
  back: jest.fn(),
  dismissTo: jest.fn(),
  dismissAll: jest.fn(),
  canDismiss: jest.fn(() => true),
};
const mockRedirect = jest.fn();
// The effect runs as on a focused screen; mockFocus.blur() runs the cleanup
// that React Navigation runs when the screen loses focus.
const mockFocus = { blur: () => undefined as void };
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  const router = {
    navigate: (...args: unknown[]) => mockRouter.navigate(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
    back: () => mockRouter.back(),
    dismissTo: (...args: unknown[]) => mockRouter.dismissTo(...args),
    dismissAll: () => mockRouter.dismissAll(),
    canDismiss: () => mockRouter.canDismiss(),
  };
  function Redirect({ href }: { href: string }) {
    mockRedirect(href);
    return null;
  }
  function useFocusEffect(effect: () => void | (() => void)) {
    useEffect(() => {
      const cleanup = effect();
      mockFocus.blur = () => cleanup?.();
      return cleanup;
    }, [effect]);
  }
  return { router, useRouter: () => router, useFocusEffect, Redirect };
});

jest.mock("@expo/vector-icons/FontAwesome", () => {
  const { Text } = jest.requireActual("react-native");
  return function FontAwesome({ name }: { name: string }) {
    return <Text>{`icon:${name}`}</Text>;
  };
});

jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual("react-native");
  return {
    SafeAreaView: ({ children, style, edges }: { children: ReactNode; style: unknown; edges?: string[] }) => (
      <View style={style} testID={edges && `safe-area:${edges.join(",")}`}>
        {children}
      </View>
    ),
    useSafeAreaInsets: () => ({ top: 24, bottom: 16, left: 0, right: 0 }),
  };
});

jest.mock("react-native-reanimated", () => ({ useReducedMotion: () => false }));

jest.mock("expo-image", () => {
  const { View } = jest.requireActual("react-native");
  return {
    Image: (props: object) => <View testID="avatar-image" {...props} />,
    useImage: (source: unknown) => ({ source }),
  };
});

const mockSignIn = jest.fn();
jest.mock("expo-auth-session", () => ({
  makeRedirectUri: () => "community-cares://redirect",
  useAuthRequest: () => [{ codeVerifier: "verifier" }, mockAuthResponse.current, mockSignIn],
}));
const mockOpenBrowser = jest.fn();
jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  openBrowserAsync: (...args: unknown[]) => mockOpenBrowser(...args),
}));
// The real env module would fail on the missing variables.
jest.mock("../env", () => ({
  env: { EXPO_PUBLIC_CLIENT_ID: "client", EXPO_PUBLIC_API: "https://api.example.test" },
}));

jest.mock("@services/github-auth", () => ({
  GITHUB_SCOPES: ["read:user"],
}));

const mockClearSession = jest.fn();
const mockGetRefreshToken = jest.fn();
const mockEpoch = { current: 0 };
jest.mock("@services/session", () => {
  class SessionExpiredError extends Error {}
  return {
    SessionExpiredError,
    clearSession: () => mockClearSession(),
    getRefreshToken: () => mockGetRefreshToken(),
    sessionEpoch: () => mockEpoch.current,
  };
});

const mockGetLocations = jest.fn();
const mockGetUserData = jest.fn();
const mockDeleteAccount = jest.fn();
const mockPostLogout = jest.fn();
const mockGetAchievements = jest.fn();
const mockGetRanking = jest.fn();
const mockPutNickname = jest.fn();
const mockPutRankingConsent = jest.fn();
jest.mock("@services/index", () => ({
  CommunityCaresService: {
    getLocations: () => mockGetLocations(),
    deleteAccount: () => mockDeleteAccount(),
    postLogout: (token: string) => mockPostLogout(token),
    getAchievements: () => mockGetAchievements(),
    getRanking: () => mockGetRanking(),
    putNickname: (nickname: string) => mockPutNickname(nickname),
    putRankingConsent: (optIn: boolean) => mockPutRankingConsent(optIn),
  },
  GitHubService: { getUserData: () => mockGetUserData() },
}));

const mockTrack = jest.fn();
const mockClearEvents = jest.fn();
const mockUnlockListeners = new Set<(unlocked: unknown[]) => void>();
const mockResetListeners = new Set<() => void>();
jest.mock("@services/events", () => ({
  appEvents: {
    track: (event: unknown) => mockTrack(event),
    clear: () => mockClearEvents(),
    onUnlock: (listener: (unlocked: unknown[]) => void) => {
      mockUnlockListeners.add(listener);
      return () => mockUnlockListeners.delete(listener);
    },
    onReset: (listener: () => void) => {
      mockResetListeners.add(listener);
      return () => mockResetListeners.delete(listener);
    },
  },
}));

const mockPermission = { current: { status: "granted", canAskAgain: true } };
const mockRequestPermission = jest.fn(async () => mockPermission.current);
const mockRemoveWatcher = jest.fn();
const mockStartWatcher = jest.fn();
const mockPositionListener: { current: ((position: unknown) => void) | null } = { current: null };
jest.mock("expo-location", () => ({
  LocationAccuracy: { High: 4 },
  requestForegroundPermissionsAsync: () => mockRequestPermission(),
  watchPositionAsync: async (_options: unknown, listener: (position: unknown) => void) => {
    mockPositionListener.current = listener;
    mockStartWatcher();
    return { remove: mockRemoveWatcher };
  },
}));

interface MapProps {
  markers: Array<{ id: string }>;
  properties: Record<string, unknown>;
  colorScheme?: string;
  polylines?: Array<{ id?: string; coordinates: unknown[]; color?: string; width?: number }>;
  onMarkerClick: (marker: { id?: string }) => void;
  onMapLoaded?: () => void;
}
const mockMapProps = { current: {} as MapProps };
const mockSetCameraPosition = jest.fn();
jest.mock("expo-maps", () => {
  const { View } = jest.requireActual("react-native");
  const { useImperativeHandle } = jest.requireActual("react");
  // React 19 passes `ref` as a plain prop, so no forwardRef is needed.
  function MapView(props: MapProps & { ref?: unknown }) {
    mockMapProps.current = props;
    useImperativeHandle(props.ref, () => ({ setCameraPosition: mockSetCameraPosition }));
    return <View testID="map" />;
  }
  const MapColorScheme = { LIGHT: "LIGHT", DARK: "DARK" };
  return {
    GoogleMaps: { View: MapView, MapColorScheme },
    AppleMaps: { View: MapView, MapColorScheme },
  };
});

const mockRequestRoute = jest.fn();
jest.mock("@services/routes", () => ({
  ...jest.requireActual("@services/routes"),
  requestRoute: (...args: unknown[]) => mockRequestRoute(...args),
}));

import ProfileScreen from "../app/profile";
import AchievementsScreen from "../app/achievements";
import { AchievementToastHost, TOAST_DURATION_MS } from "@components/AchievementToastHost";
import SignInScreen from "../app/signin";
import MapScreen from "../app/map";
import { setToastOffset, toastOffset } from "@services/toast-offset";
import LaunchScreen from "../app/index";
import LaunchContext from "@contexts/launch";
import RankingScreen from "../app/ranking";
import { color, darkColor } from "@theme/tokens";
import { colorsDrawn, lightColorsDrawn } from "../test-support/theme-colors";
import { SessionExpiredError } from "@services/session";
import {
  RankingRefusedError,
  type RankingMonth,
  type RankingProfile,
  type RankingResponse,
} from "@services/community-cares";

const profile: interfaces.UserDataProps = {
  name: "Ana Souza",
  avatar_url: "",
  bio: "Volunteer",
  login: "ana",
  location: "Blumenau",
};

const ACHIEVEMENTS_RESPONSE = {
  catalogVersion: 1,
  points: 20,
  achievements: [
    { id: "welcome", points: 10, public: true, unlockedOn: "2026-12-20" },
    { id: "guide", points: 10, public: true, unlockedOn: "2026-12-21" },
    { id: "regular", points: 10, public: true, unlockedOn: null },
    { id: "committed", points: 25, public: true, unlockedOn: null },
    { id: "partner", points: 50, public: true, unlockedOn: null },
    { id: "street_angel", points: 25, public: true, unlockedOn: null },
    { id: "mapper", points: 50, public: true, unlockedOn: null },
    { id: "meal_donor", points: 0, public: false, unlockedOn: "2026-12-19" },
    { id: "shelter_builder", points: 0, public: false, unlockedOn: null },
    { id: "first_aid", points: 0, public: false, unlockedOn: null },
  ],
  progress: { usageDays: 2, approvedSuggestions: 0 },
};

const DECEMBER_TOP = [
  { position: 1, nickname: "bia.costa", points: 120 },
  { position: 2, nickname: "caio_r", points: 95 },
  { position: 3, nickname: "duda.m", points: 80 },
  { position: 4, nickname: "ana.lima", points: 45 },
  { position: 4, nickname: "enzo", points: 45 },
  { position: 6, nickname: "fabi", points: 40 },
  { position: 7, nickname: "gabi.n", points: 35 },
  { position: 8, nickname: "heitor", points: 30 },
  { position: 9, nickname: "iris", points: 25 },
  { position: 10, nickname: "joao.p", points: 20 },
];

function rankingResponse(
  profile: Partial<RankingProfile> = {},
  current: Partial<RankingMonth> = {},
  previous: Partial<RankingMonth> = {}
): RankingResponse {
  return {
    minimumUsers: 5,
    profile: {
      optIn: true,
      nickname: "ana.lima",
      nicknameChangeOn: null,
      eligibleOn: "2026-01-01",
      textVersion: "2026-12-22",
      ...profile,
    },
    months: [
      {
        month: "2026-12",
        available: true,
        top: DECEMBER_TOP,
        me: { position: 4, points: 45 },
        ...current,
      },
      {
        month: "2026-11",
        available: true,
        top: [
          { position: 1, nickname: "caio_r", points: 150 },
          { position: 2, nickname: "ana.lima", points: 60 },
          { position: 3, nickname: "bia.costa", points: 50 },
          { position: 4, nickname: "enzo", points: 35 },
          { position: 5, nickname: "fabi", points: 10 },
        ],
        me: { position: 2, points: 60 },
        ...previous,
      },
    ],
  };
}

const OUT_OF_RANKING = rankingResponse(
  { optIn: false, nickname: null, textVersion: null },
  { me: null, top: DECEMBER_TOP.filter((entry) => entry.nickname !== "ana.lima") },
  { me: null }
);

const renderTheme = { current: "auto" as ThemePreference };

async function renderWithContexts(
  ui: ReactNode,
  auth: Partial<interfaces.AuthenticationContextProps> = {},
  usability: Partial<interfaces.UsabilityContextProps> = {}
) {
  const authValue = {
    isUserAuthenticated: false,
    setIsUserAuthenticated: jest.fn(),
    showSignInError: false,
    setShowSignInError: jest.fn(),
    codeExchange: jest.fn(),
    profileData: profile,
    setProfileInfo: jest.fn(),
    isAuthenticating: false,
    setIsAuthenticating: jest.fn(),
    ...auth,
  } as interfaces.AuthenticationContextProps;
  const usabilityValue = {
    showFilter: false,
    setShowFilter: jest.fn(),
    selectedFilters: [],
    setSelectedFilters: jest.fn(),
    ...usability,
  } as interfaces.UsabilityContextProps;

  const tree = (
    <AuthenticationContext.Provider value={authValue}>
      <UsabilityContext.Provider value={usabilityValue}>{ui}</UsabilityContext.Provider>
    </AuthenticationContext.Provider>
  );
  const preferences = {
    language: "auto" as const,
    theme: renderTheme.current,
    setLanguage: jest.fn(),
    setTheme: jest.fn(),
  };

  return {
    authValue,
    usabilityValue,
    ...await render(
      renderTheme.current === "auto" ? (
        tree
      ) : (
        <PreferencesContext.Provider value={preferences}>{tree}</PreferencesContext.Provider>
      )
    ),
  };
}

async function renderProfile(auth: Partial<interfaces.AuthenticationContextProps> = {}) {
  const result = await renderWithContexts(<ProfileScreen />, auth);
  await act(async () => {});
  return result;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEpoch.current = 0;
  mockGetUserData.mockReset();
  mockGetUserData.mockResolvedValue(undefined);
  mockUnlockListeners.clear();
  mockResetListeners.clear();
  mockGetAchievements.mockReset();
  mockGetAchievements.mockResolvedValue(ACHIEVEMENTS_RESPONSE);
  mockGetRanking.mockReset();
  mockGetRanking.mockResolvedValue(OUT_OF_RANKING);
  mockPutNickname.mockReset();
  mockPutNickname.mockResolvedValue({ nickname: "ana.lima", nicknameChangeOn: null });
  mockPutRankingConsent.mockReset();
  mockPutRankingConsent.mockResolvedValue(undefined);
  mockOpenBrowser.mockReset();
  mockOpenBrowser.mockResolvedValue({ type: "opened" });
  mockLocales.current = [{ languageCode: "en" }];
  mockPermission.current = { status: "granted", canAskAgain: true };
  mockMapProps.current = {} as MapProps;
  mockPositionListener.current = null;
  // clearAllMocks keeps queued one-time implementations; a leftover deferred
  // permission request would hang the next map test.
  mockRequestPermission.mockReset();
  mockRequestPermission.mockImplementation(async () => mockPermission.current);
  mockSetCameraPosition.mockReset();
  mockRequestRoute.mockReset();
  mockPostLogout.mockReset();
  mockAuthResponse.current = null;
  mockGetRefreshToken.mockResolvedValue("rt-1");
  mockClearSession.mockResolvedValue(true);
});

describe("Text scaling", () => {
  it("never turns off font scaling and never fixes a text height", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    await renderProfile();

    for (const node of screen.container.queryAll((node) => node.type === "Text")) {
      expect(node.props.allowFontScaling).not.toBe(false);
      expect(node.props.maxFontSizeMultiplier).toBeUndefined();
      expect(StyleSheet.flatten(node.props.style)?.height).toBeUndefined();
    }
  });
});

describe("Profile screen", () => {
  it("shows initials when the profile has no photo", async () => {
    await renderProfile();

    expect(screen.getByText("AS")).toBeTruthy();
    expect(screen.getByText("Ana Souza")).toBeTruthy();
  });

  it("shows the language and theme choices, both on Automatic", async () => {
    await renderProfile();

    expect(screen.getByRole("header", { name: "Preferences" })).toBeOnTheScreen();
    for (const group of ["preferences-language", "preferences-theme"]) {
      expect(within(screen.getByTestId(group)).getByRole("radio", { name: "Automatic" })).toBeChecked();
    }
  });

  it("shows no sample activity or impact numbers (ADR-002)", async () => {
    await renderProfile();

    expect(screen.queryByText("Recent activity")).toBeNull();
    expect(screen.queryByText("My impact")).toBeNull();
    expect(screen.queryByText("85")).toBeNull();
  });

  it("revokes the server session, signs out and opens the sign-in screen", async () => {
    let revoked: () => void = () => undefined;
    mockPostLogout.mockReturnValueOnce(new Promise<void>((resolve) => (revoked = resolve)));
    const { authValue } = await renderProfile();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(mockPostLogout).toHaveBeenCalledWith("rt-1");
    expect(mockClearSession).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "Sign out" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Signing out…" }).props.accessibilityState
    ).toMatchObject({ busy: true, disabled: true });
    expect(
      screen.getByRole("button", { name: "Delete account" }).props.accessibilityState
    ).toMatchObject({ disabled: true });

    await act(async () => revoked());

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });

  it("keeps the session and warns when the token stays on the device", async () => {
    mockClearSession.mockResolvedValue(false);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockLocales.current = [{ languageCode: "pt" }];
    const { authValue } = await renderProfile();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sair" }));
    });

    expect(authValue.setIsUserAuthenticated).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(
      "Não foi possível sair",
      "Sua sessão continua ativa. Tente de novo."
    );
    expect(screen.getByRole("button", { name: "Sair" }).props.accessibilityState).toMatchObject({
      busy: false,
      disabled: false,
    });
  });

  it("signs out on the device when the refresh token cannot be read", async () => {
    mockGetRefreshToken.mockRejectedValue(new Error("keystore"));
    const { authValue } = await renderProfile();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(mockPostLogout).not.toHaveBeenCalled();
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });

  it("deletes the account only after the confirmation", async () => {
    mockDeleteAccount.mockResolvedValue(undefined);
    const { authValue } = await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
    expect(screen.getByText("Delete your account?")).toBeTruthy();
    expect(mockDeleteAccount).not.toHaveBeenCalled();

    const buttons = screen.getAllByRole("button", { name: "Delete account" });
    await act(async () => {
      fireEvent.press(buttons[buttons.length - 1]);
    });

    expect(mockDeleteAccount).toHaveBeenCalledTimes(1);
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });

  it("asks to try again when the device keeps its tokens after the deletion", async () => {
    mockDeleteAccount.mockResolvedValue(undefined);
    mockClearSession.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { authValue } = await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
    const buttons = screen.getAllByRole("button", { name: "Delete account" });
    await act(async () => {
      fireEvent.press(buttons[buttons.length - 1]);
    });

    expect(alert).toHaveBeenCalledWith(
      "Account deleted",
      "Your account is deleted, but this device still has its sign-in data. Try again to remove it.",
      expect.any(Array)
    );
    expect(authValue.setIsUserAuthenticated).not.toHaveBeenCalled();

    const actions = alert.mock.calls[0][2] as { text: string; onPress: () => Promise<void> }[];
    await act(async () => {
      await actions.find((action) => action.text === "Try again")?.onPress();
    });

    expect(mockClearSession).toHaveBeenCalledTimes(2);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });

  it("cancels the deletion from the dialog", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDeleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete your account?")).toBeNull();
  });

  it("keeps the session and warns when the deletion fails", async () => {
    mockDeleteAccount.mockRejectedValue(new Error("Network Error"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockLocales.current = [{ languageCode: "pt" }];
    const { authValue } = await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Excluir conta" }));
    const buttons = screen.getAllByRole("button", { name: "Excluir conta" });
    await act(async () => {
      fireEvent.press(buttons[buttons.length - 1]);
    });

    expect(alert).toHaveBeenCalledWith(
      "Não foi possível excluir a conta",
      "Confira sua conexão e tente de novo."
    );
    expect(mockClearSession).not.toHaveBeenCalled();
    expect(authValue.setIsUserAuthenticated).not.toHaveBeenCalled();
  });

  it("asks for a new sign-in when the session ended before the deletion", async () => {
    mockDeleteAccount.mockRejectedValue(new SessionExpiredError());
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
    const buttons = screen.getAllByRole("button", { name: "Delete account" });
    await act(async () => {
      fireEvent.press(buttons[buttons.length - 1]);
    });

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(alert).toHaveBeenCalledWith(
      "Sign in again",
      "Your session ended. Sign in again to delete your account.",
      expect.any(Array)
    );
  });

  it("opens questions and answers from the help button", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Questions and answers" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("assistant");
  });

  it("cuts a long bio to 1 line with an ellipsis", async () => {
    await renderProfile();

    expect(screen.getByText("Volunteer").props.numberOfLines).toBe(1);
  });

  it("puts See all on the right and the account actions at the bottom", async () => {
    await renderProfile();

    const seeAll = screen.getByRole("button", { name: "See all" });
    expect(StyleSheet.flatten(seeAll.props.style).alignSelf).toBe("flex-end");
    const scroll = screen.getByTestId("profile-scroll");
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle).flexGrow).toBe(1);
    const actions = screen.getByTestId("account-actions");
    expect(StyleSheet.flatten(actions.props.style).marginTop).toBe("auto");
    expect(within(actions).getByRole("button", { name: "Sign out" })).toBeTruthy();
    expect(within(actions).getByRole("button", { name: "Delete account" })).toBeTruthy();
    expect(screen.getByTestId("safe-area:top,left,right,bottom")).toBeTruthy();
  });

  it("goes back to the map under it instead of adding a new map", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/map");
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });
});

describe("Sign-in screen", () => {
  it("starts the GitHub sign-in only after the 18+ confirmation", async () => {
    await renderWithContexts(<SignInScreen />);

    const button = screen.getByRole("button", { name: "Continue with GitHub" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(button);
    expect(mockSignIn).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("checkbox", { name: "I confirm that I am 18 or older" }));
    await fireEvent.press(screen.getByRole("button", { name: "Continue with GitHub" }));
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });

  it("sends the code with the 18+ text version after the confirmation", async () => {
    const { authValue, usabilityValue, rerender } = await renderWithContexts(<SignInScreen />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "I confirm that I am 18 or older" }));

    mockAuthResponse.current = { type: "success", params: { code: "code-1" } };
    // The same tree keeps the screen mounted, so the checkbox state stays.
    await rerender(
      <AuthenticationContext.Provider value={authValue}>
        <UsabilityContext.Provider value={usabilityValue}>
          <SignInScreen />
        </UsabilityContext.Provider>
      </AuthenticationContext.Provider>
    );

    expect(authValue.codeExchange).toHaveBeenCalledWith("code-1", "verifier", "2026-12-19");
  });

  it("does not exchange a code without the 18+ confirmation", async () => {
    mockAuthResponse.current = { type: "success", params: { code: "code-1" } };
    const { authValue } = await renderWithContexts(<SignInScreen />);

    expect(authValue.codeExchange).not.toHaveBeenCalled();
  });

  it("shows a busy button while the code exchange runs", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    await renderWithContexts(<SignInScreen />, { isAuthenticating: true });

    const button = screen.getByRole("button", { name: "Entrando com GitHub…" });
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });

  it("retries from the error dialog", async () => {
    const { authValue } = await renderWithContexts(<SignInScreen />, { showSignInError: true });
    await fireEvent.press(screen.getByRole("checkbox", { name: "I confirm that I am 18 or older" }));

    expect(screen.getByText("Could not sign in")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(authValue.setShowSignInError).toHaveBeenCalledWith(false);
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });

  describe("GitHub error answer", () => {
    let log: jest.SpyInstance;
    beforeEach(() => {
      log = jest.spyOn(console, "error").mockImplementation(() => undefined);
    });
    afterEach(() => {
      log.mockRestore();
    });

    function githubError(code: string) {
      return { type: "error", error: { code }, params: { error: code, state: "state-1" } };
    }

    async function showDialog(
      rerender: (ui: ReactNode) => void,
      authValue: interfaces.AuthenticationContextProps,
      usabilityValue: interfaces.UsabilityContextProps
    ) {
      await rerender(
        <AuthenticationContext.Provider value={{ ...authValue, showSignInError: true }}>
          <UsabilityContext.Provider value={usabilityValue}>
            <SignInScreen />
          </UsabilityContext.Provider>
        </AuthenticationContext.Provider>
      );
    }

    it("shows the GitHub error dialog and logs the error code only", async () => {
      mockAuthResponse.current = githubError("redirect_uri_mismatch");
      const { authValue, usabilityValue, rerender } = await renderWithContexts(<SignInScreen />);

      expect(authValue.setShowSignInError).toHaveBeenCalledWith(true);
      expect(log).toHaveBeenCalledWith("The GitHub sign-in returned an error", "redirect_uri_mismatch");
      expect(JSON.stringify(log.mock.calls)).not.toContain("state-1");
      expect(authValue.codeExchange).not.toHaveBeenCalled();

      await showDialog(rerender, authValue, usabilityValue);
      expect(screen.getByText("Could not sign in")).toBeTruthy();
      expect(screen.getByText("GitHub did not finish the sign-in. Try again.")).toBeTruthy();
    });

    it("shows nothing when the person cancels on the GitHub page", async () => {
      mockAuthResponse.current = githubError("access_denied");
      const { authValue } = await renderWithContexts(<SignInScreen />);

      expect(authValue.setShowSignInError).not.toHaveBeenCalled();
      expect(log).not.toHaveBeenCalled();
    });

    it("shows the connection text again after the GitHub error dialog closes", async () => {
      mockAuthResponse.current = githubError("application_suspended");
      const { authValue, usabilityValue, rerender } = await renderWithContexts(<SignInScreen />);
      await showDialog(rerender, authValue, usabilityValue);

      await fireEvent.press(screen.getByRole("button", { name: "Close" }));
      expect(authValue.setShowSignInError).toHaveBeenCalledWith(false);

      await showDialog(rerender, authValue, usabilityValue);
      expect(screen.getByText("Check your connection and try again.")).toBeTruthy();
    });
  });

  it("replaces the sign-in with the map after the sign-in", async () => {
    await renderWithContexts(<SignInScreen />, { isUserAuthenticated: true });

    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/map");
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it("does not show the Google button that has no sign-in flow", async () => {
    await renderWithContexts(<SignInScreen />);
    expect(screen.queryByText(/Google/)).toBeNull();
  });
});

describe("Launch screen", () => {
  it("sends an install without a server session to the sign-in and removes every token", async () => {
    mockGetRefreshToken.mockResolvedValue(null);
    await renderWithContexts(<LaunchScreen />);

    await act(async () => {});
    expect(mockRedirect).toHaveBeenCalledWith("/signin");
    expect(mockRedirect).not.toHaveBeenCalledWith("/map");
    expect(mockClearSession).toHaveBeenCalledTimes(1);
  });

  it("waits until the tokens are gone before it opens the sign-in", async () => {
    mockGetRefreshToken.mockResolvedValue(null);
    let cleared: (value: boolean) => void = () => undefined;
    mockClearSession.mockReturnValue(new Promise<boolean>((r) => (cleared = r)));
    await renderWithContexts(<LaunchScreen />);

    await act(async () => {});
    expect(mockRedirect).not.toHaveBeenCalled();

    await act(async () => cleared(true));
    expect(mockRedirect).toHaveBeenCalledWith("/signin");
  });

  it("tells the launch screen that the route is ready once the token check ends", async () => {
    const markReady = jest.fn();
    mockGetRefreshToken.mockResolvedValue(null);
    let cleared: (value: boolean) => void = () => undefined;
    mockClearSession.mockReturnValue(new Promise<boolean>((r) => (cleared = r)));
    await renderWithContexts(
      <LaunchContext.Provider value={{ markReady }}>
        <LaunchScreen />
      </LaunchContext.Provider>
    );

    await act(async () => {});
    expect(markReady).not.toHaveBeenCalled();

    await act(async () => cleared(true));
    expect(markReady).toHaveBeenCalledTimes(1);
  });

  it("keeps a signed-in install on the map", async () => {
    await renderWithContexts(<LaunchScreen />);

    await act(async () => {});
    expect(mockRedirect).toHaveBeenCalledWith("/map");
    expect(mockRedirect).not.toHaveBeenCalledWith("/signin");
    expect(mockClearSession).not.toHaveBeenCalled();
  });
});

const LOCATIONS: interfaces.LocationsProps[] = [
  {
    id: 1,
    name: "Cozinha Central",
    type: "community-kitchen",
    address: "Rua XV, 100",
    contact: "(47) 3333-0000",
    coords: { latitude: "-26.91", longitude: "-49.06" },
  },
  {
    id: 2,
    name: "Abrigo Norte",
    type: "shelter",
    address: "Rua 7, 20",
    contact: "",
    coords: { latitude: "-26.90", longitude: "-49.07" },
  },
  {
    id: 4,
    name: "Broken coordinates",
    type: "hospital",
    address: "",
    contact: "",
    coords: { latitude: "", longitude: "abc" },
  },
  {
    id: 3,
    name: "Unknown type",
    type: "warehouse",
    address: "",
    contact: "",
    coords: { latitude: "0", longitude: "0" },
  },
];

async function renderMap(
  usability: Partial<interfaces.UsabilityContextProps> = {}
) {
  mockGetLocations.mockResolvedValue({ data: { payload: LOCATIONS } });
  const result = await renderWithContexts(<MapScreen />, {}, usability);
  await act(async () => {});
  return result;
}

describe("Map screen", () => {
  const github = { name: "Ana", avatar_url: "a.png", bio: "", login: "ana", location: "" };

  it("writes the GitHub profile of the current account", async () => {
    mockGetUserData.mockResolvedValue(github);
    const { authValue } = await renderMap();

    expect(authValue.setProfileInfo).toHaveBeenCalledWith(github);
  });

  it("drops a GitHub profile that answers after the session changed", async () => {
    let answer: (value: typeof github) => void = () => undefined;
    mockGetUserData.mockReturnValue(new Promise((r) => (answer = r)));
    const { authValue } = await renderMap();

    mockEpoch.current = 1;
    await act(async () => answer(github));

    expect(authValue.setProfileInfo).not.toHaveBeenCalled();
  });

  it("places one marker per known location type", async () => {
    await renderMap();

    expect(mockMapProps.current.markers.map((m) => m.id)).toEqual(["1", "2"]);
  });

  it("applies the selected filters", async () => {
    await renderMap({ selectedFilters: ["shelter"] });

    expect(mockMapProps.current.markers.map((m) => m.id)).toEqual(["2"]);
  });

  it("opens the location sheet when a marker is pressed", async () => {
    await renderMap();

    await act(async () => mockMapProps.current.onMarkerClick({ id: "1" }));

    expect(screen.getByRole("header", { name: "Cozinha Central" })).toBeTruthy();
    expect(screen.getByText("Community kitchen")).toBeTruthy();
    expect(screen.getByText("Rua XV, 100")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Rua XV, 100")).toBeNull();
  });

  it("applies the filter choice only on Show on map", async () => {
    const { usabilityValue } = await renderMap({ showFilter: true });

    await fireEvent.press(screen.getByRole("checkbox", { name: "Hospital" }));
    expect(usabilityValue.setSelectedFilters).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
    expect(usabilityValue.setSelectedFilters).toHaveBeenCalledWith(["hospital"]);
    expect(usabilityValue.setShowFilter).toHaveBeenCalledWith(false);
  });

  it("warns when location access is denied", async () => {
    mockPermission.current = { status: "denied", canAskAgain: true };
    mockLocales.current = [{ languageCode: "pt" }];
    await renderMap();

    expect(screen.getByText("Sem acesso à sua localização")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Permitir localização" })).toBeTruthy();
    expect(mockMapProps.current.properties).toEqual({ isMyLocationEnabled: false });
  });

  it("opens the system settings when Android will not ask again", async () => {
    mockPermission.current = { status: "denied", canAskAgain: false };
    const openSettings = jest.spyOn(Linking, "openSettings").mockResolvedValue();
    await renderMap();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Allow location" }));
    });
    expect(openSettings).toHaveBeenCalledTimes(1);
  });

  it("removes a location watcher that starts after the screen closes", async () => {
    let grant: (value: { status: string; canAskAgain: boolean }) => void = () => undefined;
    mockRequestPermission.mockImplementationOnce(
      () => new Promise((resolve) => (grant = resolve))
    );
    const { unmount } = await renderMap();

    await unmount();
    await act(async () => grant({ status: "granted", canAskAgain: true }));

    expect(mockRemoveWatcher).toHaveBeenCalledTimes(mockStartWatcher.mock.calls.length);
  });

  it("keeps one watcher when the locate button runs during the first request", async () => {
    let grant: (value: { status: string; canAskAgain: boolean }) => void = () => undefined;
    mockRequestPermission.mockImplementationOnce(
      () => new Promise((resolve) => (grant = resolve))
    );
    const { unmount } = await renderMap();

    await fireEvent.press(screen.getByRole("button", { name: "Center on my location" }));
    await act(async () => grant({ status: "granted", canAskAgain: true }));
    await fireEvent.press(screen.getByRole("button", { name: "Center on my location" }));
    await act(async () => {});

    expect(mockStartWatcher).toHaveBeenCalledTimes(1);
    await unmount();
    expect(mockRemoveWatcher).toHaveBeenCalledTimes(1);
  });

  it("ignores a camera animation that a newer move cancels", async () => {
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);
    mockSetCameraPosition.mockImplementation(() => Promise.reject(new Error("Animation cancelled")));
    await renderMap();

    expect(mockPositionListener.current).not.toBeNull();
    await act(async () =>
      mockPositionListener.current?.({ coords: { latitude: -26.9, longitude: -49.07 } })
    );
    await new Promise((resolve) => setImmediate(resolve));
    process.off("unhandledRejection", unhandled);

    expect(mockSetCameraPosition).toHaveBeenCalledTimes(1);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it("holds the first camera move on Android until the Google map loads", async () => {
    const os = jest.replaceProperty(Platform, "OS", "android");
    try {
      await renderMap();

      await act(async () =>
        mockPositionListener.current?.({ coords: { latitude: -26.9, longitude: -49.07 } })
      );
      expect(mockSetCameraPosition).not.toHaveBeenCalled();

      await act(() => mockMapProps.current.onMapLoaded?.());
      expect(mockSetCameraPosition).toHaveBeenCalledTimes(1);
      expect(mockSetCameraPosition).toHaveBeenCalledWith(
        expect.objectContaining({ coordinates: { latitude: -26.9, longitude: -49.07 }, zoom: 13 })
      );

      await fireEvent.press(screen.getByRole("button", { name: "Center on my location" }));
      expect(mockSetCameraPosition).toHaveBeenCalledTimes(2);
      await act(() => mockMapProps.current.onMapLoaded?.());
      expect(mockSetCameraPosition).toHaveBeenCalledTimes(2);
    } finally {
      os.restore();
    }
  });

  it("opens the profile from the top bar", async () => {
    await renderMap();

    await fireEvent.press(screen.getByRole("button", { name: "Open profile" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("profile");
  });
});

function unlock(achievements: unknown[]) {
  for (const listener of mockUnlockListeners) listener(achievements);
}

describe("Profile achievements", () => {
  it("shows a skeleton in place of the cards while the achievements load", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockGetAchievements.mockReturnValue(new Promise((done) => (resolve = done)));
    await renderProfile();

    const skeleton = screen.getByRole("progressbar", { name: "Loading achievements…" });
    expect(skeleton.props.testID).toBe("profile-achievements-skeleton");
    expect(skeleton.props.accessibilityState).toEqual({ busy: true });
    expect(screen.queryAllByTestId(/^profile-achievement-/)).toHaveLength(0);
    expect(screen.queryByRole("button", { name: "See all" })).toBeNull();

    await act(async () => resolve(ACHIEVEMENTS_RESPONSE));

    expect(screen.queryByTestId("profile-achievements-skeleton")).toBeNull();
    expect(screen.getAllByTestId(/^profile-achievement-/)).toHaveLength(3);
  });

  it("shows the unlocked achievements from the server, newest first", async () => {
    await renderProfile();

    expect(screen.getByText("3 of 10")).toBeTruthy();
    const cards = screen.getAllByTestId(/^profile-achievement-/).map((card) => card.props.testID);
    expect(cards).toEqual([
      "profile-achievement-guide",
      "profile-achievement-welcome",
      "profile-achievement-meal_donor",
    ]);
  });

  it("labels a private achievement as visible only to the user", async () => {
    await renderProfile();

    const card = screen.getByTestId("profile-achievement-meal_donor");
    expect(within(card).getByText("Only you see this")).toBeTruthy();
    expect(within(screen.getByTestId("profile-achievement-guide")).queryByText("Only you see this")).toBeNull();
  });

  it("opens the achievements screen from See all", async () => {
    await renderProfile();

    await fireEvent.press(screen.getByRole("button", { name: "See all" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("achievements");
  });

  it("invites the first unlock when the user has none", async () => {
    mockGetAchievements.mockResolvedValue({
      ...ACHIEVEMENTS_RESPONSE,
      points: 0,
      achievements: ACHIEVEMENTS_RESPONSE.achievements.map((item) => ({ ...item, unlockedOn: null })),
    });
    mockLocales.current = [{ languageCode: "pt" }];
    await renderProfile();

    expect(screen.getByText("0 de 10")).toBeTruthy();
    expect(screen.getByText("Nenhuma conquista ainda. Use o mapa para desbloquear a primeira.")).toBeTruthy();
    expect(screen.queryAllByTestId(/^profile-achievement-/)).toHaveLength(0);
  });

  it("offers a retry when the achievements do not load", async () => {
    mockGetAchievements.mockRejectedValueOnce(new Error("Network Error"));
    await renderProfile();

    expect(screen.getByText("Could not load achievements")).toBeTruthy();
    const retry = screen.getByRole("button", { name: "Try again" });
    expect(StyleSheet.flatten(retry.props.style).alignSelf).toBe("flex-start");
    await act(async () => {
      fireEvent.press(retry);
    });

    expect(mockGetAchievements).toHaveBeenCalledTimes(2);
    expect(screen.getByText("3 of 10")).toBeTruthy();
  });

  it("reads the achievements again after an unlock", async () => {
    await renderProfile();

    await act(async () => unlock([{ id: "regular", points: 10, public: true }]));
    expect(mockGetAchievements).toHaveBeenCalledTimes(2);
  });

  it("empties the event queue on sign-out", async () => {
    await renderProfile();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(mockClearEvents).toHaveBeenCalledTimes(1);
    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });
});

async function renderAchievements() {
  const result = await renderWithContexts(<AchievementsScreen />);
  await act(async () => {});
  return result;
}

describe("Achievements screen", () => {
  it("shows a skeleton in place of the summary and the rows while it loads", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockGetAchievements.mockReturnValue(new Promise((done) => (resolve = done)));
    await renderAchievements();

    const skeleton = screen.getByRole("progressbar", { name: "Loading achievements…" });
    expect(skeleton.props.testID).toBe("achievements-skeleton");
    expect(skeleton.props.accessibilityState).toEqual({ busy: true });
    expect(screen.queryByText("20 of 180 points")).toBeNull();
    expect(screen.queryAllByTestId(/^achievement-/)).toHaveLength(0);

    await act(async () => resolve(ACHIEVEMENTS_RESPONSE));

    expect(screen.queryByTestId("achievements-skeleton")).toBeNull();
    expect(screen.getByText("20 of 180 points")).toBeTruthy();
  });

  it("shows the public points, the count and both sections", async () => {
    await renderAchievements();

    expect(screen.getByText("20 of 180 points")).toBeTruthy();
    expect(screen.getByText("3 of 10 unlocked")).toBeTruthy();
    expect(screen.getByRole("header", { name: "Unlocked" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Locked" })).toBeTruthy();
    const rows = screen.getAllByTestId(/^achievement-/).map((row) => row.props.testID);
    expect(rows.slice(0, 3)).toEqual([
      "achievement-guide",
      "achievement-welcome",
      "achievement-meal_donor",
    ]);
    expect(rows).toHaveLength(10);
  });

  it("shows the progress of the locked achievements that count", async () => {
    await renderAchievements();

    const regular = screen.getByTestId("achievement-regular");
    expect(within(regular).getByText("2 of 3 days")).toBeTruthy();
    expect(within(regular).getByText("10 points")).toBeTruthy();
    expect(within(screen.getByTestId("achievement-mapper")).getByText("0 of 3 approved")).toBeTruthy();
    expect(within(screen.getByTestId("achievement-guide")).getByText(/^Unlocked on /)).toBeTruthy();
  });

  it("shows a private achievement with no points", async () => {
    await renderAchievements();

    const shelter = screen.getByTestId("achievement-shelter_builder");
    expect(within(shelter).getByText("Locked")).toBeTruthy();
    expect(within(shelter).getByText("Only you see this")).toBeTruthy();
    expect(within(shelter).queryByText(/points/)).toBeNull();
    expect(shelter.props.accessibilityLabel).toBe(
      "Shelter builder. Open the details of a shelter. Locked. Only you see this."
    );
  });

  it("uses the Portuguese copy of ADR-002", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    await renderAchievements();

    expect(screen.getByText("20 de 180 pontos")).toBeTruthy();
    expect(within(screen.getByTestId("achievement-guide")).getByText("Use o filtro do mapa.")).toBeTruthy();
    expect(within(screen.getByTestId("achievement-regular")).getByText("2 de 3 dias")).toBeTruthy();
  });

  it("leaves out an id that this app version does not know", async () => {
    mockGetAchievements.mockResolvedValue({
      ...ACHIEVEMENTS_RESPONSE,
      achievements: [
        ...ACHIEVEMENTS_RESPONSE.achievements,
        { id: "night_owl", points: 10, public: true, unlockedOn: "2026-12-21" },
      ],
    });
    await renderAchievements();

    expect(screen.queryByText("night_owl")).toBeNull();
    expect(screen.getByText("3 of 10 unlocked")).toBeTruthy();
  });

  it("hides the progress of a newer catalog version", async () => {
    mockGetAchievements.mockResolvedValue({ ...ACHIEVEMENTS_RESPONSE, catalogVersion: 2 });
    await renderAchievements();

    expect(within(screen.getByTestId("achievement-regular")).getByText("Locked")).toBeTruthy();
    expect(screen.queryByText("2 of 3 days")).toBeNull();
  });

  it("offers a retry when the read fails", async () => {
    mockGetAchievements.mockRejectedValueOnce(new Error("Network Error"));
    await renderAchievements();

    expect(screen.getByText("Could not load achievements")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Try again" }));
    });
    expect(screen.getByText("20 of 180 points")).toBeTruthy();
  });

  it("asks for a new sign-in when the session ended", async () => {
    mockGetAchievements.mockRejectedValue(new SessionExpiredError());
    const { authValue } = await renderAchievements();

    expect(screen.getByText("Your session ended. Sign in again to see your achievements.")).toBeTruthy();
    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    });

    expect(mockClearEvents).toHaveBeenCalledTimes(1);
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });

  it("stays and offers a retry when the tokens stay on the device", async () => {
    mockGetAchievements.mockRejectedValue(new SessionExpiredError());
    mockClearSession.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { authValue } = await renderAchievements();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    });

    expect(alert).toHaveBeenCalledWith(
      "Could not sign out",
      "This device still has the sign-in data. Try again.",
      expect.any(Array)
    );
    expect(authValue.setIsUserAuthenticated).not.toHaveBeenCalled();
    expect(mockRouter.replace).not.toHaveBeenCalled();

    const actions = alert.mock.calls[0][2] as { text: string; onPress?: () => Promise<void> }[];
    await act(async () => {
      await actions.find((action) => action.text === "Try again")?.onPress?.();
    });
    expect(mockClearSession).toHaveBeenCalledTimes(2);
    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/signin");
  });

  it("goes back from the header", async () => {
    await renderAchievements();

    await fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });
});

describe("Map events", () => {
  it("reports the app opening on mount and on a return to the app", async () => {
    // jest-expo already mocks AppState; a spy would return that mock, and its
    // restore would remove the subscription that the next tests need.
    const addListener = AppState.addEventListener as jest.Mock;
    await renderMap();
    const onChange = addListener.mock.calls.find(([type]) => type === "change")?.[1] as (
      state: string
    ) => void;

    expect(mockTrack).toHaveBeenCalledWith({ type: "app_opened" });
    expect(mockTrack).toHaveBeenCalledTimes(1);
    await act(() => onChange("background"));
    expect(mockTrack).toHaveBeenCalledTimes(1);
    await act(() => onChange("active"));
    expect(mockTrack).toHaveBeenCalledTimes(2);
  });

  it("reports the opened place with its numeric id", async () => {
    await renderMap();

    await act(async () => mockMapProps.current.onMarkerClick({ id: "2" }));
    expect(mockTrack).toHaveBeenCalledWith({ type: "place_opened", placeId: 2 });
  });

  it("lifts the toast above the open place sheet and lowers it again", async () => {
    await renderMap();

    await act(async () => mockMapProps.current.onMarkerClick({ id: "2" }));
    await fireEvent(screen.getByTestId("location-sheet"), "layout", {
      nativeEvent: { layout: { height: 240 } },
    });
    expect(toastOffset()).toBe(240);

    await fireEvent.press(within(screen.getByTestId("location-sheet")).getByRole("button", { name: "Close" }));
    expect(toastOffset()).toBe(0);

    await act(async () => mockMapProps.current.onMarkerClick({ id: "2" }));
    expect(toastOffset()).toBe(240);
    await act(() => mockFocus.blur());
    expect(toastOffset()).toBe(0);
  });

  it("reports a filter use only when a type is selected", async () => {
    await renderMap({ showFilter: true });

    await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
    expect(mockTrack).not.toHaveBeenCalledWith({ type: "filter_used" });

    await fireEvent.press(screen.getByRole("checkbox", { name: "Shelter" }));
    await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
    expect(mockTrack).toHaveBeenCalledWith({ type: "filter_used" });
  });
});

describe("Achievement toast", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the ADR-002 copy and the points, then leaves after 6 s", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await render(<AchievementToastHost />);

    await act(() => unlock([{ id: "guide", points: 10, public: true }]));

    expect(screen.getByText("Conquista desbloqueada")).toBeTruthy();
    expect(screen.getByText("Guia: você usou o filtro do mapa")).toBeTruthy();
    expect(screen.getByText("+10 pontos")).toBeTruthy();
    expect(announce).toHaveBeenCalledWith(
      "Conquista desbloqueada. Guia: você usou o filtro do mapa. +10 pontos"
    );

    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 1));
    expect(screen.getByTestId("achievement-toast")).toBeTruthy();
    await act(() => jest.advanceTimersByTime(1));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });

  it("sits 16 above the place sheet while the map shows it", async () => {
    await render(<AchievementToastHost />);
    await act(() => unlock([{ id: "guide", points: 10, public: true }]));
    const bottom = () =>
      StyleSheet.flatten(screen.getByTestId("achievement-toast-layer").props.style).bottom;

    expect(bottom()).toBe(16 + 16);
    await act(() => setToastOffset(240));
    expect(bottom()).toBe(240 + 16);
    await act(() => setToastOffset(0));
    expect(bottom()).toBe(16 + 16);
  });

  it("sits at the bottom and takes at most 70% of the screen width", async () => {
    await render(<AchievementToastHost />);

    await act(() => unlock([{ id: "guide", points: 10, public: true }]));

    const layer = StyleSheet.flatten(screen.getByTestId("achievement-toast-layer").props.style);
    expect(layer.top).toBeUndefined();
    expect(typeof layer.bottom).toBe("number");
    const toast = StyleSheet.flatten(screen.getByTestId("achievement-toast").props.style);
    expect(toast.maxWidth).toBe("70%");
    expect(toast.width).toBeUndefined();
  });

  it("shows and speaks a private unlock with no name, no action and no points", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    await render(<AchievementToastHost />);

    await act(() => unlock([{ id: "first_aid", points: 0, public: false }]));

    const toast = screen.getByTestId("achievement-toast");
    expect(within(toast).getByText("Conquista desbloqueada")).toBeTruthy();
    expect(within(toast).getByText("Nova conquista privada. Veja no seu perfil.")).toBeTruthy();
    const spoken = "Conquista desbloqueada. Nova conquista privada. Veja no seu perfil.";
    expect(announce).toHaveBeenCalledWith(spoken);
    expect(toast.props.accessibilityLabel).toBe(spoken);
    expect(screen.queryByText(/Primeiro socorro|hospital|pontos/)).toBeNull();
  });

  it("shows 2 unlocks one after the other", async () => {
    await render(<AchievementToastHost />);

    await act(() =>
      unlock([
        { id: "welcome", points: 10, public: true },
        { id: "regular", points: 10, public: true },
      ])
    );

    expect(screen.getByText("Welcome: you signed in and opened the map")).toBeTruthy();
    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.getByText("Regular: 3 days of app use")).toBeTruthy();
    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });

  it("closes on a tap and shows the next unlock for its full time", async () => {
    await render(<AchievementToastHost />);

    await act(() =>
      unlock([
        { id: "welcome", points: 10, public: true },
        { id: "guide", points: 10, public: true },
      ])
    );
    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 1000));
    await fireEvent.press(screen.getByTestId("achievement-toast"));

    expect(screen.getByText("Guide: you used the map filter")).toBeTruthy();
    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 1));
    expect(screen.getByText("Guide: you used the map filter")).toBeTruthy();
  });

  it("removes a private toast when the session ends", async () => {
    await render(<AchievementToastHost />);

    await act(() =>
      unlock([
        { id: "first_aid", points: 0, public: false },
        { id: "shelter_builder", points: 0, public: false },
      ])
    );
    expect(screen.getByTestId("achievement-toast")).toBeTruthy();

    await act(() => mockResetListeners.forEach((listener) => listener()));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
    await act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });

  it("ignores an id that this app version does not know", async () => {
    await render(<AchievementToastHost />);

    await act(() => unlock([{ id: "night_owl", points: 10, public: true }]));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });
});

async function renderRanking() {
  const result = await renderWithContexts(<RankingScreen />);
  await act(async () => {});
  return result;
}

async function press(element: Parameters<typeof fireEvent.press>[0]) {
  await act(async () => {
    fireEvent.press(element);
  });
}

describe("Ranking screen", () => {
  beforeEach(() => mockGetRanking.mockResolvedValue(rankingResponse()));

  it("shows a skeleton in place of the card, the months and the list while it loads", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockGetRanking.mockReturnValue(new Promise((done) => (resolve = done)));
    await renderRanking();

    const skeleton = screen.getByRole("progressbar", { name: "Loading the ranking…" });
    expect(skeleton.props.testID).toBe("ranking-skeleton");
    expect(skeleton.props.accessibilityState).toEqual({ busy: true });
    expect(screen.queryByRole("tab", { name: "This month" })).toBeNull();
    expect(screen.queryAllByTestId(/^ranking-row-/)).toHaveLength(0);

    await act(async () => resolve(rankingResponse()));

    expect(screen.queryByTestId("ranking-skeleton")).toBeNull();
    expect(screen.getByRole("tab", { name: "This month" })).toBeTruthy();
  });

  it("lists the top 10 of the month and marks the row of the person", async () => {
    await renderRanking();

    expect(screen.getByText("You are in the ranking as ana.lima")).toBeTruthy();
    expect(screen.getByText("December 2026")).toBeTruthy();
    const list = screen.getByTestId("ranking-list");
    expect(within(list).getAllByLabelText(/^Position \d+, /)).toHaveLength(10);
    expect(screen.getByLabelText("Position 4, you, ana.lima, 45 points")).toBeTruthy();
    expect(screen.getByLabelText("Position 4, enzo, 45 points")).toBeTruthy();
    expect(screen.getAllByText("You")).toHaveLength(1);
    expect(screen.queryByTestId("ranking-row-mine")).toBeNull();
    expect(screen.getByText("Only public achievements count. Points restart each month.")).toBeTruthy();
  });

  it("switches to last month", async () => {
    await renderRanking();

    await press(screen.getByRole("tab", { name: "Last month" }));

    expect(screen.getByRole("tab", { name: "Last month" }).props.accessibilityState).toMatchObject({
      selected: true,
    });
    expect(screen.getByText("November 2026")).toBeTruthy();
    expect(screen.getByLabelText("Position 2, you, ana.lima, 60 points")).toBeTruthy();
    expect(screen.queryByText("December 2026")).toBeNull();
  });

  it("gives each month option a touch target of 44 px", async () => {
    await renderRanking();

    const track = StyleSheet.flatten(screen.getByTestId("ranking-month").props.style);
    for (const name of ["This month", "Last month"]) {
      const { hitSlop } = screen.getByRole("tab", { name }).props;
      const optionHeight = track.minHeight - 2 * track.padding;
      expect(optionHeight + hitSlop.top + hitSlop.bottom).toBeGreaterThanOrEqual(44);
    }
  });

  it.each([
    ["outside the top 10", 12],
    ["tied with the last row but left out of the top 10", 10],
  ])("shows the row of a person %s under the list", async (_case, position) => {
    mockGetRanking.mockResolvedValue(
      rankingResponse(
        {},
        {
          top: DECEMBER_TOP.filter((entry) => entry.nickname !== "ana.lima"),
          me: { position, points: 10 },
        }
      )
    );
    await renderRanking();

    expect(within(screen.getByTestId("ranking-list")).queryByText("You")).toBeNull();
    expect(screen.getByTestId("ranking-row-mine").props.accessibilityLabel).toBe(
      `Position ${position}, you, ana.lima, 10 points`
    );
  });

  it("fills the row of the person and the podium circles, with a divider under each row but the last", async () => {
    mockGetRanking.mockResolvedValue(
      rankingResponse(
        {},
        {
          top: [
            { position: 1, nickname: "bia.costa", points: 120 },
            { position: 2, nickname: "ana.lima", points: 95 },
            { position: 3, nickname: "duda.m", points: 80 },
            { position: 4, nickname: "enzo", points: 45 },
            { position: 5, nickname: "fabi", points: 40 },
          ],
          me: { position: 2, points: 95 },
        }
      )
    );
    await renderRanking();

    const fill = (testID: string) =>
      StyleSheet.flatten(screen.getByTestId(testID).props.style).backgroundColor;
    expect(fill("ranking-row-ana.lima")).toBe(color.surface.brandTint);
    expect(fill("ranking-row-bia.costa")).toBeUndefined();
    expect(fill("ranking-row-bia.costa-position")).toBe(color.surface.brandTint);
    expect(fill("ranking-row-duda.m-position")).toBe(color.surface.brandTint);
    expect(fill("ranking-row-enzo-position")).toBe(color.surface.sunken);
    // The own row already has the brand tint, so its podium circle is white.
    expect(fill("ranking-row-ana.lima-position")).toBe(color.surface.raised);

    const divider = (testID: string) =>
      StyleSheet.flatten(screen.getByTestId(testID).props.style).borderBottomWidth;
    expect(divider("ranking-row-bia.costa")).toBe(1);
    expect(divider("ranking-row-enzo")).toBe(1);
    expect(divider("ranking-row-fabi")).toBeUndefined();
  });

  it("tells a person in the ranking with no points that the month has none yet", async () => {
    mockGetRanking.mockResolvedValue(
      rankingResponse({}, { me: null, top: DECEMBER_TOP.filter((entry) => entry.nickname !== "ana.lima") })
    );
    await renderRanking();

    expect(screen.getByText("You have no points this month yet.")).toBeTruthy();
    expect(screen.queryByTestId("ranking-row-mine")).toBeNull();
  });

  it("shows an info alert while the month has fewer than 5 people", async () => {
    mockGetRanking.mockResolvedValue(
      rankingResponse({}, { available: false, top: [], me: { position: null, points: 45 } })
    );
    await renderRanking();

    expect(screen.getByText("The ranking does not show yet")).toBeTruthy();
    expect(screen.getByText("The ranking shows when 5 people with points join in the month.")).toBeTruthy();
    expect(screen.queryByTestId("ranking-list")).toBeNull();
    expect(screen.queryByTestId("ranking-row-mine")).toBeNull();
  });

  it("joins with a new nickname and the consent text of 2026-12-22, word for word", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    mockGetRanking.mockResolvedValue(OUT_OF_RANKING);
    await renderRanking();

    expect(screen.getByText("Participe do ranking mensal")).toBeTruthy();
    await press(screen.getByRole("button", { name: "Participar" }));
    const nicknameSheet = screen.getByTestId("ranking-nickname");
    expect(within(nicknameSheet).getByText("Escolha um apelido")).toBeTruthy();
    expect(within(nicknameSheet).getByText("O apelido aparece no ranking no lugar do seu nome.")).toBeTruthy();

    await fireEvent.changeText(screen.getByTestId("nickname-input"), "  ana.lima ");
    await press(screen.getByRole("button", { name: "Salvar" }));

    expect(mockPutNickname).toHaveBeenCalledWith("ana.lima");
    expect(mockPutRankingConsent).not.toHaveBeenCalled();
    const consent = screen.getByTestId("ranking-consent");
    for (const text of [
      "Participar do ranking mensal",
      "Ao ligar o ranking, o seu apelido, os seus pontos e a sua posição ficam visíveis para todas as pessoas com login no aplicativo Community Cares.",
      "As conquistas de locais de ajuda continuam privadas e não contam pontos.",
      "Você pode desligar o ranking quando quiser, no perfil. Ao desligar, você sai na hora dos rankings do mês atual e dos meses anteriores.",
      "Guardamos a data, a hora e a versão deste texto como registro do seu consentimento.",
      "Saiba mais na Política de Privacidade.",
    ]) {
      expect(within(consent).getByText(text)).toBeTruthy();
    }

    await press(within(consent).getByRole("button", { name: "Ligar o ranking" }));

    expect(mockPutRankingConsent).toHaveBeenCalledWith(true);
    expect(screen.queryByTestId("ranking-consent")).toBeNull();
    expect(mockGetRanking.mock.calls.length).toBeGreaterThanOrEqual(3);
  });

  it("goes to the consent at once when the person has a nickname, and Not now sends nothing", async () => {
    mockGetRanking.mockResolvedValue({
      ...OUT_OF_RANKING,
      profile: { ...OUT_OF_RANKING.profile, nickname: "ana.lima" },
    });
    await renderRanking();

    await press(screen.getByRole("button", { name: "Join" }));

    expect(screen.queryByTestId("ranking-nickname")).toBeNull();
    await press(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByTestId("ranking-consent")).toBeNull();
    expect(mockPutRankingConsent).not.toHaveBeenCalled();
    expect(mockPutNickname).not.toHaveBeenCalled();
  });

  it("opens the privacy policy from the consent text", async () => {
    mockGetRanking.mockResolvedValue({
      ...OUT_OF_RANKING,
      profile: { ...OUT_OF_RANKING.profile, nickname: "ana.lima" },
    });
    await renderRanking();
    await press(screen.getByRole("button", { name: "Join" }));

    await press(within(screen.getByTestId("ranking-consent")).getByText("Privacy Policy"));

    expect(mockOpenBrowser).toHaveBeenCalledWith(
      "https://community-cares-web.vercel.app/en/privacy",
      expect.any(Object)
    );
  });

  it.each([
    ["nickname_taken", "Choose another nickname."],
    ["nickname_not_allowed", "Choose another nickname."],
    ["nickname_invalid", "Use 3 to 20 letters or digits, with at most 4 digits."],
  ])("shows %s in the field and keeps the sheet", async (code, message) => {
    mockGetRanking.mockResolvedValue(OUT_OF_RANKING);
    mockPutNickname.mockRejectedValue(new RankingRefusedError(code, null));
    await renderRanking();
    await press(screen.getByRole("button", { name: "Join" }));

    await fireEvent.changeText(screen.getByTestId("nickname-input"), "ana.lima");
    await press(screen.getByRole("button", { name: "Save" }));

    expect(within(screen.getByTestId("ranking-nickname")).getByText(message)).toBeTruthy();
    expect(screen.queryByTestId("ranking-consent")).toBeNull();
    expect(mockPutRankingConsent).not.toHaveBeenCalled();
  });

  it("opens the change sheet with the field off until the change date", async () => {
    mockGetRanking.mockResolvedValue(rankingResponse({ nicknameChangeOn: "2099-01-14" }));
    await renderRanking();

    await press(screen.getByRole("button", { name: "Change nickname" }));

    const sheet = screen.getByTestId("ranking-nickname");
    expect(within(sheet).getByText("You can change it again on 1/14/2099.")).toBeTruthy();
    expect(screen.getByTestId("nickname-input").props.editable).toBe(false);
    expect(screen.getByRole("button", { name: "Save" }).props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });

  it("changes the nickname without a new consent", async () => {
    await renderRanking();
    await press(screen.getByRole("button", { name: "Change nickname" }));

    expect(screen.getByTestId("nickname-input").props.value).toBe("ana.lima");
    await fireEvent.changeText(screen.getByTestId("nickname-input"), "ana.l");
    await press(screen.getByRole("button", { name: "Save" }));

    expect(mockPutNickname).toHaveBeenCalledWith("ana.l");
    expect(mockPutRankingConsent).not.toHaveBeenCalled();
    expect(screen.queryByTestId("ranking-nickname")).toBeNull();
    expect(screen.queryByTestId("ranking-consent")).toBeNull();
  });

  it.each([
    ["2099-01-14", "The ranking needs a GitHub account that is 30 days old. You can join from 1/14/2099."],
    [null, "The ranking needs a GitHub account that is 30 days old."],
  ])("keeps Join off for an account that can join on %s", async (eligibleOn, text) => {
    mockGetRanking.mockResolvedValue({
      ...OUT_OF_RANKING,
      profile: { ...OUT_OF_RANKING.profile, eligibleOn },
    });
    await renderRanking();

    expect(screen.getByText(text)).toBeTruthy();
    const join = screen.getByRole("button", { name: "Join" });
    expect(join.props.accessibilityState).toMatchObject({ disabled: true });
    await press(join);
    expect(screen.queryByTestId("ranking-nickname")).toBeNull();
  });

  it("explains a refused opt-in of a new account and reads the ranking again", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockGetRanking.mockResolvedValue({
      ...OUT_OF_RANKING,
      profile: { ...OUT_OF_RANKING.profile, nickname: "ana.lima" },
    });
    mockPutRankingConsent.mockRejectedValue(
      new RankingRefusedError("ranking_account_too_new", "2099-01-14")
    );
    await renderRanking();
    await press(screen.getByRole("button", { name: "Join" }));

    await press(screen.getByRole("button", { name: "Turn on the ranking" }));

    expect(alert).toHaveBeenCalledWith(
      "Could not turn on the ranking",
      "The ranking needs a GitHub account that is 30 days old. You can join from 1/14/2099."
    );
    expect(screen.queryByTestId("ranking-consent")).toBeNull();
    expect(mockGetRanking).toHaveBeenCalledTimes(2);
    alert.mockRestore();
  });

  it("keeps the consent and warns when the opt-in fails", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockGetRanking.mockResolvedValue({
      ...OUT_OF_RANKING,
      profile: { ...OUT_OF_RANKING.profile, nickname: "ana.lima" },
    });
    mockPutRankingConsent.mockRejectedValue(new Error("Network Error"));
    await renderRanking();
    await press(screen.getByRole("button", { name: "Join" }));

    await press(screen.getByRole("button", { name: "Turn on the ranking" }));

    expect(alert).toHaveBeenCalledWith(
      "Could not turn on the ranking",
      "Check your connection and try again."
    );
    expect(screen.getByTestId("ranking-consent")).toBeTruthy();
    alert.mockRestore();
  });

  it("leaves the ranking after the confirmation", async () => {
    await renderRanking();

    await press(screen.getByRole("button", { name: "Leave the ranking" }));
    const dialog = screen.getByTestId("leave-ranking");
    expect(within(dialog).getByText("Leave the ranking?")).toBeTruthy();
    expect(mockPutRankingConsent).not.toHaveBeenCalled();
    await press(within(dialog).getByRole("button", { name: "Leave the ranking" }));

    expect(mockPutRankingConsent).toHaveBeenCalledWith(false);
    expect(screen.queryByTestId("leave-ranking")).toBeNull();
    expect(mockGetRanking).toHaveBeenCalledTimes(2);
  });

  it("keeps the dialog and warns when the leave fails", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockPutRankingConsent.mockRejectedValue(new Error("Network Error"));
    await renderRanking();

    await press(screen.getByRole("button", { name: "Leave the ranking" }));
    await press(within(screen.getByTestId("leave-ranking")).getByRole("button", { name: "Leave the ranking" }));

    expect(alert).toHaveBeenCalledWith("Could not leave the ranking", "Check your connection and try again.");
    expect(screen.getByTestId("leave-ranking")).toBeTruthy();
    alert.mockRestore();
  });

  it("closes the dialog without an alert when the session ended during the leave", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockPutRankingConsent.mockRejectedValue(new SessionExpiredError());
    await renderRanking();
    mockGetRanking.mockRejectedValue(new SessionExpiredError());

    await press(screen.getByRole("button", { name: "Leave the ranking" }));
    await press(within(screen.getByTestId("leave-ranking")).getByRole("button", { name: "Leave the ranking" }));

    expect(screen.queryByTestId("leave-ranking")).toBeNull();
    expect(alert).not.toHaveBeenCalled();
    expect(screen.getByText("Your session ended. Sign in again to see the ranking.")).toBeTruthy();
    alert.mockRestore();
  });

  it("offers a retry when the ranking does not load", async () => {
    mockGetRanking.mockRejectedValueOnce(new Error("Network Error"));
    await renderRanking();

    expect(screen.getByText("Could not load the ranking")).toBeTruthy();
    await press(screen.getByRole("button", { name: "Try again" }));

    expect(screen.getByText("December 2026")).toBeTruthy();
  });

  it("asks for a new sign-in when the session ended", async () => {
    mockGetRanking.mockRejectedValue(new SessionExpiredError());
    const { authValue } = await renderRanking();

    expect(screen.getByText("Your session ended. Sign in again to see the ranking.")).toBeTruthy();
    await press(screen.getByRole("button", { name: "Sign in" }));

    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
  });

  it("never turns off font scaling", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    await renderRanking();

    for (const node of screen.container.queryAll((node) => node.type === "Text")) {
      expect(node.props.allowFontScaling).not.toBe(false);
      expect(node.props.maxFontSizeMultiplier).toBeUndefined();
    }
  });
});

describe("Profile ranking", () => {
  it("shows a skeleton in place of the status while the ranking loads", async () => {
    let resolve: (value: unknown) => void = () => undefined;
    mockGetRanking.mockReturnValue(new Promise((done) => (resolve = done)));
    await renderProfile();

    const skeleton = screen.getByRole("progressbar", { name: "Loading the ranking…" });
    expect(skeleton.props.testID).toBe("profile-ranking-skeleton");
    expect(skeleton.props.accessibilityState).toEqual({ busy: true });
    expect(screen.queryByRole("button", { name: "See ranking" })).toBeNull();

    await act(async () => resolve(OUT_OF_RANKING));

    expect(screen.queryByTestId("profile-ranking-skeleton")).toBeNull();
    expect(screen.getByText("You are not in the ranking")).toBeTruthy();
  });

  it("shows that the person is out of the ranking and opens the ranking screen", async () => {
    await renderProfile();

    expect(screen.getByText("You are not in the ranking")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Leave the ranking" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "See ranking" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("ranking");
  });

  it("shows the nickname and the points of the month, and leaves from the profile", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    mockGetRanking.mockResolvedValue(rankingResponse());
    await renderProfile();

    expect(screen.getByText("Você participa como ana.lima · 45 pontos em dezembro")).toBeTruthy();
    await press(screen.getByRole("button", { name: "Sair do ranking" }));
    const dialog = screen.getByTestId("leave-ranking");
    expect(within(dialog).getByText("Sair do ranking?")).toBeTruthy();
    await press(within(dialog).getByRole("button", { name: "Sair do ranking" }));

    expect(mockPutRankingConsent).toHaveBeenCalledWith(false);
    expect(mockGetRanking).toHaveBeenCalledTimes(2);
  });

  it("counts 0 points when the person has none in the month", async () => {
    mockGetRanking.mockResolvedValue(rankingResponse({}, { me: null }));
    await renderProfile();

    expect(screen.getByText("You are in the ranking as ana.lima · 0 points in December")).toBeTruthy();
  });

  it("offers a retry when the ranking does not load", async () => {
    mockGetRanking.mockRejectedValueOnce(new Error("Network Error"));
    await renderProfile();

    const section = screen.getByTestId("profile-ranking");
    expect(within(section).getByText("Could not load the ranking")).toBeTruthy();
    await press(within(section).getByRole("button", { name: "Try again" }));

    expect(within(section).getByText("You are not in the ranking")).toBeTruthy();
  });
});

describe("Legal links", () => {
  it.each([
    ["en", "Privacy Policy", "https://community-cares-web.vercel.app/en/privacy"],
    ["en", "Terms of Use", "https://community-cares-web.vercel.app/en/terms"],
    ["pt", "Política de Privacidade", "https://community-cares-web.vercel.app/privacy"],
    ["pt", "Termos de Uso", "https://community-cares-web.vercel.app/terms"],
  ])("opens the %s page %s from the profile", async (languageCode, name, url) => {
    mockLocales.current = [{ languageCode }];
    await renderProfile();

    await press(within(screen.getByTestId("legal-links")).getByRole("link", { name }));

    expect(mockOpenBrowser).toHaveBeenCalledWith(url, expect.any(Object));
  });

  it("puts the legal links above the account actions", async () => {
    await renderProfile();

    const texts = screen
      .container.queryAll((node) => node.type === "Text")
      .map((node) => node.props.children)
      .filter((text) => text === "Terms of Use" || text === "Sign out");
    expect(texts).toEqual(["Terms of Use", "Sign out"]);
  });

  it("opens the system browser when the in-app browser fails", async () => {
    const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    mockOpenBrowser.mockRejectedValue(new Error("No browser"));
    await renderProfile();

    await press(within(screen.getByTestId("legal-links")).getByRole("link", { name: "Terms of Use" }));

    expect(openURL).toHaveBeenCalledWith("https://community-cares-web.vercel.app/en/terms");
    openURL.mockRestore();
  });

  it("links the terms and the privacy policy under the GitHub button", async () => {
    await renderWithContexts(<SignInScreen />);

    const line = screen.getByTestId("sign-in-legal");
    expect(screen.getByText("By signing in, you accept the Terms of Use and the Privacy Policy.")).toBe(line);
    await press(within(line).getByText("Terms of Use"));
    await press(within(line).getByText("Privacy Policy"));

    expect(mockOpenBrowser.mock.calls.map(([url]) => url)).toEqual([
      "https://community-cares-web.vercel.app/en/terms",
      "https://community-cares-web.vercel.app/en/privacy",
    ]);
  });
});

describe("Dark theme", () => {
  beforeEach(() => {
    renderTheme.current = "dark";
    mockGetRanking.mockResolvedValue(rankingResponse());
  });
  afterEach(() => {
    renderTheme.current = "auto";
  });

  it.each([
    ["profile", renderProfile, darkColor.surface.canvas],
    ["sign-in", () => renderWithContexts(<SignInScreen />), darkColor.surface.brandTint],
    ["achievements", renderAchievements, darkColor.surface.canvas],
    ["ranking", renderRanking, darkColor.surface.canvas],
  ])("draws the %s screen with no light-only color", async (_name, renderScreen, background) => {
    await renderScreen();

    const tree = screen.toJSON();
    expect(lightColorsDrawn(tree)).toEqual([]);
    expect(colorsDrawn(tree)).toContain(background.toUpperCase());
  });

  it("draws the route line, its summary and its steps in the dark theme", async () => {
    mockRequestRoute.mockResolvedValue({ ok: true, route: TRANSIT_ROUTE });
    await openPlaceWithFix();

    await fireEvent.press(screen.getByRole("radio", { name: "Transit" }));

    expect(mockMapProps.current.polylines?.[0]?.color).toBe(darkColor.action.default);
    expect(screen.getByTestId("route-steps")).toBeTruthy();
    expect(lightColorsDrawn(screen.toJSON())).toEqual([]);
  });

  it("draws the map, its controls and the place sheet in the dark theme", async () => {
    await renderMap();
    await act(async () => mockMapProps.current.onMarkerClick({ id: "1" }));

    expect(mockMapProps.current.colorScheme).toBe("DARK");
    expect(lightColorsDrawn(screen.toJSON())).toEqual([]);
  });

  it("keeps the light map in the light theme", async () => {
    renderTheme.current = "light";
    await renderMap();

    expect(mockMapProps.current.colorScheme).toBe("LIGHT");
  });

  it("draws the achievement toast with no light-only color", async () => {
    await render(
      <PreferencesContext.Provider
        value={{ language: "auto", theme: "dark", setLanguage: jest.fn(), setTheme: jest.fn() }}
      >
        <AchievementToastHost />
      </PreferencesContext.Provider>
    );
    await act(() => unlock([{ id: "guide", points: 10, public: true }]));

    expect(screen.getByTestId("achievement-toast")).toBeTruthy();
    expect(lightColorsDrawn(screen.toJSON())).toEqual([]);
  });

  it("tints the browser controls with the dark action color", async () => {
    await renderProfile();
    await press(within(screen.getByTestId("legal-links")).getByRole("link", { name: "Privacy Policy" }));

    expect(mockOpenBrowser).toHaveBeenCalledWith(expect.any(String), {
      controlsColor: darkColor.action.default,
    });
  });
});

const ROUTE_PATH = [
  { latitude: -26.918, longitude: -49.066 },
  { latitude: -26.91, longitude: -49.06 },
];
const WALK_ROUTE = {
  mode: "walk",
  durationSeconds: 754,
  distanceMeters: 950,
  path: ROUTE_PATH,
  steps: [],
};
const DRIVE_ROUTE = { ...WALK_ROUTE, mode: "drive", durationSeconds: 320, distanceMeters: 3608 };
const TRANSIT_ROUTE = {
  mode: "transit",
  durationSeconds: 1384,
  distanceMeters: 3608,
  path: ROUTE_PATH,
  steps: [
    { kind: "walk", durationSeconds: 193, distanceMeters: 246 },
    {
      kind: "transit",
      vehicle: "BUS",
      line: "12",
      headsign: "Centro",
      departureStop: "Rua das Palmeiras",
      arrivalStop: "Catedral",
      departureTime: "16:47",
      stopCount: 5,
      durationSeconds: 360,
    },
    { kind: "walk", durationSeconds: 684, distanceMeters: 758 },
  ],
};
const FIX = { latitude: -26.9, longitude: -49.07, accuracy: 5 };

async function openPlaceWithFix(withFix = true) {
  await renderMap();
  if (withFix) await act(async () => mockPositionListener.current?.({ coords: FIX }));
  await act(async () => mockMapProps.current.onMarkerClick({ id: "1" }));
}

function routeSection() {
  return within(screen.getByTestId("route-section"));
}

describe("Route to a place", () => {
  beforeEach(() => {
    mockRequestRoute.mockResolvedValue({ ok: true, route: WALK_ROUTE });
  });

  it("offers the route and sends nothing before a press", async () => {
    await openPlaceWithFix();

    expect(screen.getByRole("header", { name: "Directions" })).toBeTruthy();
    expect(screen.getByLabelText("Travel mode")).toBeTruthy();
    for (const mode of ["Walk", "Car", "Transit"]) {
      expect(screen.getByRole("radio", { name: mode })).toBeTruthy();
    }
    expect(screen.getByText("To draw the route, we send your position to Google.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Draw route" })).toBeTruthy();
    expect(mockRequestRoute).not.toHaveBeenCalled();
    expect(mockMapProps.current.polylines).toEqual([]);
  });

  it("draws the walking route, fits the camera and clears it", async () => {
    await openPlaceWithFix();
    mockSetCameraPosition.mockClear();

    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));

    expect(mockRequestRoute).toHaveBeenCalledWith(expect.objectContaining(FIX), 1, "walk", "en");
    expect(screen.getByText("13 min · 950 m")).toBeTruthy();
    expect(screen.getByText("On foot · path suggested by Google")).toBeTruthy();
    expect(mockMapProps.current.polylines).toEqual([
      { id: "route", coordinates: ROUTE_PATH, color: color.action.default, width: 6 },
    ]);
    const camera = mockSetCameraPosition.mock.calls.at(-1)?.[0];
    expect(camera.coordinates.latitude).toBeLessThan(-26.91);
    expect(camera.coordinates.longitude).toBeCloseTo(-49.063, 3);

    await fireEvent.press(screen.getByRole("button", { name: "Clear route" }));

    expect(mockMapProps.current.polylines).toEqual([]);
    expect(screen.queryByText("13 min · 950 m")).toBeNull();
    expect(screen.getByRole("button", { name: "Draw route" })).toBeTruthy();
  });

  it("fits the route again above a taller sheet", async () => {
    await openPlaceWithFix();
    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));
    const before = mockSetCameraPosition.mock.calls.at(-1)?.[0];

    await fireEvent(screen.getByTestId("location-sheet"), "layout", {
      nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 560 } },
    });

    const after = mockSetCameraPosition.mock.calls.at(-1)?.[0];
    expect(after).not.toBe(before);
    expect(after.coordinates.latitude).toBeLessThan(before.coordinates.latitude);
  });

  it("fits the pin of the place when the line starts on another street", async () => {
    const street = [
      { latitude: -26.93, longitude: -49.09 },
      { latitude: -26.92, longitude: -49.08 },
    ];
    mockRequestRoute.mockResolvedValue({ ok: true, route: { ...WALK_ROUTE, path: street } });
    await openPlaceWithFix();

    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));

    const camera = mockSetCameraPosition.mock.calls.at(-1)?.[0];
    expect(camera.coordinates.longitude).toBeCloseTo(-49.075, 3);
  });

  it("draws the Android line 6 points wide in pixels", async () => {
    const os = jest.replaceProperty(Platform, "OS", "android");
    const ratio = jest.spyOn(PixelRatio, "getPixelSizeForLayoutSize").mockReturnValue(21);
    try {
      await openPlaceWithFix();
      await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));

      expect(ratio).toHaveBeenCalledWith(6);
      expect(mockMapProps.current.polylines?.[0]?.width).toBe(21);
    } finally {
      ratio.mockRestore();
      os.restore();
    }
  });

  it("draws a transit route with its steps when the person picks the mode", async () => {
    mockRequestRoute.mockResolvedValue({ ok: true, route: TRANSIT_ROUTE });
    await openPlaceWithFix();

    await fireEvent.press(screen.getByRole("radio", { name: "Transit" }));

    expect(mockRequestRoute).toHaveBeenCalledWith(expect.anything(), 1, "transit", "en");
    expect(screen.getByText("23 min · 1 bus")).toBeTruthy();
    expect(screen.getByText("Leaves at 16:47 · Google schedules")).toBeTruthy();
    const steps = within(screen.getByTestId("route-steps"));
    expect(steps.getByLabelText("Walk 3 min, to Rua das Palmeiras")).toBeTruthy();
    expect(steps.getByLabelText("Bus 12 · Centro, 5 stops · 6 min · get off at Catedral")).toBeTruthy();
    expect(steps.getByLabelText("Walk 11 min, to the place")).toBeTruthy();
  });

  it("shows the distance and no steps for a car route", async () => {
    mockRequestRoute.mockResolvedValue({ ok: true, route: DRIVE_ROUTE });
    await openPlaceWithFix();

    await fireEvent.press(screen.getByRole("radio", { name: "Car" }));

    expect(screen.getByText("5 min · 3.6 km")).toBeTruthy();
    expect(screen.getByText("By car · no live traffic")).toBeTruthy();
    expect(screen.queryByTestId("route-steps")).toBeNull();
  });

  it("asks for the location when the phone has no position yet", async () => {
    await openPlaceWithFix(false);

    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));

    expect(mockRequestRoute).not.toHaveBeenCalled();
    expect(routeSection().getByText("Allow location access to draw the route.")).toBeTruthy();
    expect(routeSection().getByRole("button", { name: "Allow location" })).toBeTruthy();
  });

  it.each([
    ["limit", "Route limit reached"],
    ["no_route", "No route"],
    ["no_location", "Place unavailable"],
    ["unavailable", "Route unavailable"],
  ])("explains a %s answer and lets the person try again", async (reason, title) => {
    mockRequestRoute.mockResolvedValue({ ok: false, reason });
    await openPlaceWithFix();

    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));

    expect(routeSection().getByText(title)).toBeTruthy();
    expect(mockMapProps.current.polylines).toEqual([]);
    mockRequestRoute.mockResolvedValue({ ok: true, route: WALK_ROUTE });
    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));
    expect(screen.getByText("13 min · 950 m")).toBeTruthy();
  });

  it("sends the person to sign in again when the session ended", async () => {
    mockRequestRoute.mockResolvedValue({ ok: false, reason: "session" });
    await openPlaceWithFix();

    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));
    await fireEvent.press(routeSection().getByRole("button", { name: "Sign in" }));

    expect(mockClearSession).toHaveBeenCalled();
  });

  it("keeps only the answer of the newest mode", async () => {
    let answerWalk: (value: unknown) => void = () => undefined;
    mockRequestRoute
      .mockReturnValueOnce(new Promise((resolve) => (answerWalk = resolve)))
      .mockResolvedValueOnce({ ok: true, route: DRIVE_ROUTE });
    await openPlaceWithFix();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Draw route" }));
    });
    expect(screen.getByText("Drawing the route…")).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Car" }));
    await act(async () => answerWalk({ ok: true, route: WALK_ROUTE }));

    expect(screen.getByText("By car · no live traffic")).toBeTruthy();
    expect(screen.queryByText("On foot · path suggested by Google")).toBeNull();
  });

  it("removes the line when the sheet closes, also for a late answer", async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockRequestRoute.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    await openPlaceWithFix();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Draw route" }));
    });
    await fireEvent.press(within(screen.getByTestId("location-sheet")).getByRole("button", { name: "Close" }));
    await act(async () => answer({ ok: true, route: WALK_ROUTE }));
    expect(mockMapProps.current.polylines).toEqual([]);

    await act(async () => mockMapProps.current.onMarkerClick({ id: "1" }));
    await fireEvent.press(screen.getByRole("button", { name: "Draw route" }));
    expect(mockMapProps.current.polylines).toHaveLength(1);
    await act(async () => mockMapProps.current.onMarkerClick({ id: "2" }));
    expect(mockMapProps.current.polylines).toEqual([]);
    expect(screen.getByRole("button", { name: "Draw route" })).toBeTruthy();
  });

  it("clears the route when the language changes", async () => {
    renderTheme.current = "light";
    try {
      mockRequestRoute.mockResolvedValue({ ok: true, route: TRANSIT_ROUTE });
      const { rerender, authValue, usabilityValue } = await renderMap();
      await act(async () => mockPositionListener.current?.({ coords: FIX }));
      await act(async () => mockMapProps.current.onMarkerClick({ id: "1" }));
      await fireEvent.press(screen.getByRole("radio", { name: "Transit" }));
      expect(screen.getByText("Leaves at 16:47 · Google schedules")).toBeTruthy();

      await rerender(
        <PreferencesContext.Provider
          value={{ language: "pt-BR", theme: "light", setLanguage: jest.fn(), setTheme: jest.fn() }}
        >
          <AuthenticationContext.Provider value={authValue}>
            <UsabilityContext.Provider value={usabilityValue}>
              <MapScreen />
            </UsabilityContext.Provider>
          </AuthenticationContext.Provider>
        </PreferencesContext.Provider>
      );

      expect(screen.getByRole("header", { name: "Como chegar" })).toBeTruthy();
      expect(screen.queryByText(/16:47/)).toBeNull();
      expect(mockMapProps.current.polylines).toEqual([]);
      expect(screen.getByRole("button", { name: "Traçar rota" })).toBeTruthy();
    } finally {
      renderTheme.current = "auto";
    }
  });

  it("opens the privacy policy from the notice", async () => {
    await openPlaceWithFix();

    await fireEvent.press(routeSection().getByRole("link", { name: "Privacy Policy" }));

    expect(mockOpenBrowser).toHaveBeenCalledWith(expect.stringMatching(/\/en\/privacy$/), {
      controlsColor: color.action.default,
    });
  });

  it("speaks Portuguese and sends the Portuguese locale", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    mockRequestRoute.mockResolvedValue({ ok: true, route: DRIVE_ROUTE });
    await openPlaceWithFix();

    expect(screen.getByRole("header", { name: "Como chegar" })).toBeTruthy();
    expect(screen.getByText("Para traçar a rota, enviamos a sua posição ao Google.")).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Carro" }));

    expect(mockRequestRoute).toHaveBeenCalledWith(expect.anything(), 1, "drive", "pt-BR");
    expect(screen.getByText("5 min · 3,6 km")).toBeTruthy();
    expect(screen.getByText("De carro · sem trânsito em tempo real")).toBeTruthy();
  });
});
