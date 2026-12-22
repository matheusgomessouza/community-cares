import type { ReactNode } from "react";
import { AccessibilityInfo, Alert, AppState, Linking, Platform, StyleSheet, Text } from "react-native";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";

import AuthenticationContext from "@contexts/authentication";
import UsabilityContext from "@contexts/usability";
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
jest.mock("expo-web-browser", () => ({ maybeCompleteAuthSession: jest.fn() }));
jest.mock("env", () => ({ env: { EXPO_PUBLIC_CLIENT_ID: "client" } }), { virtual: true });

const mockDeleteToken = jest.fn();
jest.mock("@services/github-auth", () => ({
  GITHUB_SCOPES: ["read:user"],
  deleteGithubToken: () => mockDeleteToken(),
}));

const mockClearSession = jest.fn();
const mockGetRefreshToken = jest.fn();
jest.mock("@services/session", () => {
  class SessionExpiredError extends Error {}
  return {
    SessionExpiredError,
    clearSession: () => mockClearSession(),
    getRefreshToken: () => mockGetRefreshToken(),
  };
});

const mockGetLocations = jest.fn();
const mockDeleteAccount = jest.fn();
const mockPostLogout = jest.fn();
const mockGetAchievements = jest.fn();
jest.mock("@services/index", () => ({
  CommunityCaresService: {
    getLocations: () => mockGetLocations(),
    deleteAccount: () => mockDeleteAccount(),
    postLogout: (token: string) => mockPostLogout(token),
    getAchievements: () => mockGetAchievements(),
  },
  GitHubService: { getUserData: async () => undefined },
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
  return { GoogleMaps: { View: MapView }, AppleMaps: { View: MapView } };
});

import ProfileScreen from "../app/profile";
import AchievementsScreen from "../app/achievements";
import { AchievementToastHost, TOAST_DURATION_MS } from "@components/AchievementToastHost";
import SignInScreen from "../app/signin";
import MapScreen from "../app/map";
import { setToastOffset, toastOffset } from "@services/toast-offset";
import LaunchScreen from "../app/index";
import { SessionExpiredError } from "@services/session";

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

function renderWithContexts(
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

  return {
    authValue,
    usabilityValue,
    ...render(
      <AuthenticationContext.Provider value={authValue}>
        <UsabilityContext.Provider value={usabilityValue}>{ui}</UsabilityContext.Provider>
      </AuthenticationContext.Provider>
    ),
  };
}

async function renderProfile(auth: Partial<interfaces.AuthenticationContextProps> = {}) {
  const result = renderWithContexts(<ProfileScreen />, auth);
  await act(async () => {});
  return result;
}

beforeEach(() => {
  jest.clearAllMocks();
  mockUnlockListeners.clear();
  mockResetListeners.clear();
  mockGetAchievements.mockReset();
  mockGetAchievements.mockResolvedValue(ACHIEVEMENTS_RESPONSE);
  mockLocales.current = [{ languageCode: "en" }];
  mockPermission.current = { status: "granted", canAskAgain: true };
  mockMapProps.current = {} as MapProps;
  mockPositionListener.current = null;
  // clearAllMocks keeps queued one-time implementations; a leftover deferred
  // permission request would hang the next map test.
  mockRequestPermission.mockReset();
  mockRequestPermission.mockImplementation(async () => mockPermission.current);
  mockSetCameraPosition.mockReset();
  mockAuthResponse.current = null;
  mockGetRefreshToken.mockResolvedValue("rt-1");
  mockClearSession.mockResolvedValue(true);
});

describe("Text scaling", () => {
  it("never turns off font scaling and never fixes a text height", async () => {
    mockLocales.current = [{ languageCode: "pt" }];
    await renderProfile();

    for (const node of screen.UNSAFE_getAllByType(Text)) {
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

  it("shows no sample activity or impact numbers (ADR-002)", async () => {
    await renderProfile();

    expect(screen.queryByText("Recent activity")).toBeNull();
    expect(screen.queryByText("My impact")).toBeNull();
    expect(screen.queryByText("85")).toBeNull();
  });

  it("revokes the server session, signs out and opens the sign-in screen", async () => {
    const { authValue } = await renderProfile();

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(mockPostLogout).toHaveBeenCalledWith("rt-1");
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
  });

  it("deletes the account only after the confirmation", async () => {
    mockDeleteAccount.mockResolvedValue(undefined);
    const { authValue } = await renderProfile();

    fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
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

    fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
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

    fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
    fireEvent.press(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDeleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete your account?")).toBeNull();
  });

  it("keeps the session and warns when the deletion fails", async () => {
    mockDeleteAccount.mockRejectedValue(new Error("Network Error"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockLocales.current = [{ languageCode: "pt" }];
    const { authValue } = await renderProfile();

    fireEvent.press(screen.getByRole("button", { name: "Excluir conta" }));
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

    fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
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

    fireEvent.press(screen.getByRole("button", { name: "Questions and answers" }));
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

    fireEvent.press(screen.getByRole("button", { name: "Back" }));
    expect(mockRouter.dismissTo).toHaveBeenCalledWith("/map");
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });
});

describe("Sign-in screen", () => {
  it("starts the GitHub sign-in only after the 18+ confirmation", () => {
    renderWithContexts(<SignInScreen />);

    const button = screen.getByRole("button", { name: "Continue with GitHub" });
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
    fireEvent.press(button);
    expect(mockSignIn).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole("checkbox", { name: "I confirm that I am 18 or older" }));
    fireEvent.press(screen.getByRole("button", { name: "Continue with GitHub" }));
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });

  it("sends the code with the 18+ text version after the confirmation", () => {
    const { authValue, usabilityValue, rerender } = renderWithContexts(<SignInScreen />);
    fireEvent.press(screen.getByRole("checkbox", { name: "I confirm that I am 18 or older" }));

    mockAuthResponse.current = { type: "success", params: { code: "code-1" } };
    // The same tree keeps the screen mounted, so the checkbox state stays.
    rerender(
      <AuthenticationContext.Provider value={authValue}>
        <UsabilityContext.Provider value={usabilityValue}>
          <SignInScreen />
        </UsabilityContext.Provider>
      </AuthenticationContext.Provider>
    );

    expect(authValue.codeExchange).toHaveBeenCalledWith("code-1", "verifier", "2026-12-19");
  });

  it("does not exchange a code without the 18+ confirmation", () => {
    mockAuthResponse.current = { type: "success", params: { code: "code-1" } };
    const { authValue } = renderWithContexts(<SignInScreen />);

    expect(authValue.codeExchange).not.toHaveBeenCalled();
  });

  it("shows a busy button while the code exchange runs", () => {
    mockLocales.current = [{ languageCode: "pt" }];
    renderWithContexts(<SignInScreen />, { isAuthenticating: true });

    const button = screen.getByRole("button", { name: "Entrando com GitHub…" });
    expect(button.props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  });

  it("retries from the error dialog", () => {
    const { authValue } = renderWithContexts(<SignInScreen />, { showSignInError: true });
    fireEvent.press(screen.getByRole("checkbox", { name: "I confirm that I am 18 or older" }));

    expect(screen.getByText("Could not sign in")).toBeTruthy();
    fireEvent.press(screen.getByRole("button", { name: "Try again" }));

    expect(authValue.setShowSignInError).toHaveBeenCalledWith(false);
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });

  it("replaces the sign-in with the map after the sign-in", () => {
    renderWithContexts(<SignInScreen />, { isUserAuthenticated: true });

    expect(mockRouter.dismissAll).toHaveBeenCalledTimes(1);
    expect(mockRouter.replace).toHaveBeenCalledWith("/map");
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it("does not show the Google button that has no sign-in flow", () => {
    renderWithContexts(<SignInScreen />);
    expect(screen.queryByText(/Google/)).toBeNull();
  });
});

describe("Launch screen", () => {
  it("sends an install without a server session to the sign-in and removes its GitHub token", async () => {
    mockGetRefreshToken.mockResolvedValue(null);
    renderWithContexts(<LaunchScreen />);

    await act(async () => {});
    expect(mockRedirect).toHaveBeenCalledWith("/signin");
    expect(mockRedirect).not.toHaveBeenCalledWith("/map");
    expect(mockDeleteToken).toHaveBeenCalledTimes(1);
  });

  it("keeps a signed-in install on the map", async () => {
    renderWithContexts(<LaunchScreen />);

    await act(async () => {});
    expect(mockRedirect).toHaveBeenCalledWith("/map");
    expect(mockRedirect).not.toHaveBeenCalledWith("/signin");
    expect(mockDeleteToken).not.toHaveBeenCalled();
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
  const result = renderWithContexts(<MapScreen />, {}, usability);
  await act(async () => {});
  return result;
}

describe("Map screen", () => {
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

    fireEvent.press(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText("Rua XV, 100")).toBeNull();
  });

  it("applies the filter choice only on Show on map", async () => {
    const { usabilityValue } = await renderMap({ showFilter: true });

    fireEvent.press(screen.getByRole("checkbox", { name: "Hospital" }));
    expect(usabilityValue.setSelectedFilters).not.toHaveBeenCalled();

    fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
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

    unmount();
    await act(async () => grant({ status: "granted", canAskAgain: true }));

    expect(mockRemoveWatcher).toHaveBeenCalledTimes(mockStartWatcher.mock.calls.length);
  });

  it("keeps one watcher when the locate button runs during the first request", async () => {
    let grant: (value: { status: string; canAskAgain: boolean }) => void = () => undefined;
    mockRequestPermission.mockImplementationOnce(
      () => new Promise((resolve) => (grant = resolve))
    );
    const { unmount } = await renderMap();

    fireEvent.press(screen.getByRole("button", { name: "Center on my location" }));
    await act(async () => grant({ status: "granted", canAskAgain: true }));
    fireEvent.press(screen.getByRole("button", { name: "Center on my location" }));
    await act(async () => {});

    expect(mockStartWatcher).toHaveBeenCalledTimes(1);
    unmount();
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

      act(() => mockMapProps.current.onMapLoaded?.());
      expect(mockSetCameraPosition).toHaveBeenCalledTimes(1);
      expect(mockSetCameraPosition).toHaveBeenCalledWith(
        expect.objectContaining({ coordinates: { latitude: -26.9, longitude: -49.07 }, zoom: 13 })
      );

      fireEvent.press(screen.getByRole("button", { name: "Center on my location" }));
      expect(mockSetCameraPosition).toHaveBeenCalledTimes(2);
      act(() => mockMapProps.current.onMapLoaded?.());
      expect(mockSetCameraPosition).toHaveBeenCalledTimes(2);
    } finally {
      os.restore();
    }
  });

  it("opens the profile from the top bar", async () => {
    await renderMap();

    fireEvent.press(screen.getByRole("button", { name: "Open profile" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("profile");
  });
});

function unlock(achievements: unknown[]) {
  for (const listener of mockUnlockListeners) listener(achievements);
}

describe("Profile achievements", () => {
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

    fireEvent.press(screen.getByRole("button", { name: "See all" }));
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
  const result = renderWithContexts(<AchievementsScreen />);
  await act(async () => {});
  return result;
}

describe("Achievements screen", () => {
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

    fireEvent.press(screen.getByRole("button", { name: "Back" }));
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
    act(() => onChange("background"));
    expect(mockTrack).toHaveBeenCalledTimes(1);
    act(() => onChange("active"));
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
    fireEvent(screen.getByTestId("location-sheet"), "layout", {
      nativeEvent: { layout: { height: 240 } },
    });
    expect(toastOffset()).toBe(240);

    fireEvent.press(within(screen.getByTestId("location-sheet")).getByRole("button", { name: "Close" }));
    expect(toastOffset()).toBe(0);

    await act(async () => mockMapProps.current.onMarkerClick({ id: "2" }));
    expect(toastOffset()).toBe(240);
    act(() => mockFocus.blur());
    expect(toastOffset()).toBe(0);
  });

  it("reports a filter use only when a type is selected", async () => {
    await renderMap({ showFilter: true });

    fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
    expect(mockTrack).not.toHaveBeenCalledWith({ type: "filter_used" });

    fireEvent.press(screen.getByRole("checkbox", { name: "Shelter" }));
    fireEvent.press(screen.getByRole("button", { name: "Show on map" }));
    expect(mockTrack).toHaveBeenCalledWith({ type: "filter_used" });
  });
});

describe("Achievement toast", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows the ADR-002 copy and the points, then leaves after 6 s", () => {
    mockLocales.current = [{ languageCode: "pt" }];
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    render(<AchievementToastHost />);

    act(() => unlock([{ id: "guide", points: 10, public: true }]));

    expect(screen.getByText("Conquista desbloqueada")).toBeTruthy();
    expect(screen.getByText("Guia: você usou o filtro do mapa")).toBeTruthy();
    expect(screen.getByText("+10 pontos")).toBeTruthy();
    expect(announce).toHaveBeenCalledWith(
      "Conquista desbloqueada. Guia: você usou o filtro do mapa. +10 pontos"
    );

    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 1));
    expect(screen.getByTestId("achievement-toast")).toBeTruthy();
    act(() => jest.advanceTimersByTime(1));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });

  it("sits 16 above the place sheet while the map shows it", () => {
    render(<AchievementToastHost />);
    act(() => unlock([{ id: "guide", points: 10, public: true }]));
    const bottom = () =>
      StyleSheet.flatten(screen.getByTestId("achievement-toast-layer").props.style).bottom;

    expect(bottom()).toBe(16 + 16);
    act(() => setToastOffset(240));
    expect(bottom()).toBe(240 + 16);
    act(() => setToastOffset(0));
    expect(bottom()).toBe(16 + 16);
  });

  it("sits at the bottom and takes at most 70% of the screen width", () => {
    render(<AchievementToastHost />);

    act(() => unlock([{ id: "guide", points: 10, public: true }]));

    const layer = StyleSheet.flatten(screen.getByTestId("achievement-toast-layer").props.style);
    expect(layer.top).toBeUndefined();
    expect(typeof layer.bottom).toBe("number");
    const toast = StyleSheet.flatten(screen.getByTestId("achievement-toast").props.style);
    expect(toast.maxWidth).toBe("70%");
    expect(toast.width).toBeUndefined();
  });

  it("shows and speaks a private unlock with no name, no action and no points", () => {
    mockLocales.current = [{ languageCode: "pt" }];
    const announce = jest.spyOn(AccessibilityInfo, "announceForAccessibility");
    render(<AchievementToastHost />);

    act(() => unlock([{ id: "first_aid", points: 0, public: false }]));

    const toast = screen.getByTestId("achievement-toast");
    expect(within(toast).getByText("Conquista desbloqueada")).toBeTruthy();
    expect(within(toast).getByText("Nova conquista privada. Veja no seu perfil.")).toBeTruthy();
    const spoken = "Conquista desbloqueada. Nova conquista privada. Veja no seu perfil.";
    expect(announce).toHaveBeenCalledWith(spoken);
    expect(toast.props.accessibilityLabel).toBe(spoken);
    expect(screen.queryByText(/Primeiro socorro|hospital|pontos/)).toBeNull();
  });

  it("shows 2 unlocks one after the other", () => {
    render(<AchievementToastHost />);

    act(() =>
      unlock([
        { id: "welcome", points: 10, public: true },
        { id: "regular", points: 10, public: true },
      ])
    );

    expect(screen.getByText("Welcome: you signed in and opened the map")).toBeTruthy();
    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.getByText("Regular: 3 days of app use")).toBeTruthy();
    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });

  it("closes on a tap and shows the next unlock for its full time", () => {
    render(<AchievementToastHost />);

    act(() =>
      unlock([
        { id: "welcome", points: 10, public: true },
        { id: "guide", points: 10, public: true },
      ])
    );
    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 1000));
    fireEvent.press(screen.getByTestId("achievement-toast"));

    expect(screen.getByText("Guide: you used the map filter")).toBeTruthy();
    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS - 1));
    expect(screen.getByText("Guide: you used the map filter")).toBeTruthy();
  });

  it("removes a private toast when the session ends", () => {
    render(<AchievementToastHost />);

    act(() =>
      unlock([
        { id: "first_aid", points: 0, public: false },
        { id: "shelter_builder", points: 0, public: false },
      ])
    );
    expect(screen.getByTestId("achievement-toast")).toBeTruthy();

    act(() => mockResetListeners.forEach((listener) => listener()));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
    act(() => jest.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });

  it("ignores an id that this app version does not know", () => {
    render(<AchievementToastHost />);

    act(() => unlock([{ id: "night_owl", points: 10, public: true }]));
    expect(screen.queryByTestId("achievement-toast")).toBeNull();
  });
});
