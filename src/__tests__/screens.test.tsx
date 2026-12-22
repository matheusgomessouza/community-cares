import type { ReactNode } from "react";
import { Alert, Linking, StyleSheet, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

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
const mockRouter = { navigate: jest.fn(), replace: jest.fn() };
jest.mock("expo-router", () => {
  const router = {
    navigate: (...args: unknown[]) => mockRouter.navigate(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
  };
  return { router, useRouter: () => router };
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
    SafeAreaView: ({ children, style }: { children: ReactNode; style: unknown }) => (
      <View style={style}>{children}</View>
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
jest.mock("@services/index", () => ({
  CommunityCaresService: {
    getLocations: () => mockGetLocations(),
    deleteAccount: () => mockDeleteAccount(),
    postLogout: (token: string) => mockPostLogout(token),
  },
  GitHubService: { getUserData: async () => undefined },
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
import SignInScreen from "../app/signin";
import MapScreen from "../app/map";
import Redirect from "../app/index";
import { SessionExpiredError } from "@services/session";

const profile: interfaces.UserDataProps = {
  name: "Ana Souza",
  avatar_url: "",
  bio: "Volunteer",
  login: "ana",
  location: "Blumenau",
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

beforeEach(() => {
  jest.clearAllMocks();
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
  it("never turns off font scaling and never fixes a text height", () => {
    mockLocales.current = [{ languageCode: "pt" }];
    renderWithContexts(<ProfileScreen />);

    for (const node of screen.UNSAFE_getAllByType(Text)) {
      expect(node.props.allowFontScaling).not.toBe(false);
      expect(node.props.maxFontSizeMultiplier).toBeUndefined();
      expect(StyleSheet.flatten(node.props.style)?.height).toBeUndefined();
    }
  });
});

describe("Profile screen", () => {
  it("shows initials when the profile has no photo", () => {
    renderWithContexts(<ProfileScreen />);

    expect(screen.getByText("AS")).toBeTruthy();
    expect(screen.getByText("Ana Souza")).toBeTruthy();
    expect(screen.getByText("5 of 15")).toBeTruthy();
  });

  it("shows no sample activity or impact numbers (ADR-002)", () => {
    renderWithContexts(<ProfileScreen />);

    expect(screen.queryByText("Recent activity")).toBeNull();
    expect(screen.queryByText("My impact")).toBeNull();
    expect(screen.queryByText("85")).toBeNull();
  });

  it("revokes the server session, signs out and opens the sign-in screen", async () => {
    const { authValue } = renderWithContexts(<ProfileScreen />);

    await act(async () => {
      fireEvent.press(screen.getByRole("button", { name: "Sign out" }));
    });

    expect(mockPostLogout).toHaveBeenCalledWith("rt-1");
    expect(mockClearSession).toHaveBeenCalledTimes(1);
    expect(authValue.setIsUserAuthenticated).toHaveBeenCalledWith(false);
    expect(mockRouter.replace).toHaveBeenCalledWith("signin");
  });

  it("keeps the session and warns when the token stays on the device", async () => {
    mockClearSession.mockResolvedValue(false);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockLocales.current = [{ languageCode: "pt" }];
    const { authValue } = renderWithContexts(<ProfileScreen />);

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
    const { authValue } = renderWithContexts(<ProfileScreen />);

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
    expect(mockRouter.replace).toHaveBeenCalledWith("signin");
  });

  it("asks to try again when the device keeps its tokens after the deletion", async () => {
    mockDeleteAccount.mockResolvedValue(undefined);
    mockClearSession.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    const { authValue } = renderWithContexts(<ProfileScreen />);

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
    expect(mockRouter.replace).toHaveBeenCalledWith("signin");
  });

  it("cancels the deletion from the dialog", () => {
    renderWithContexts(<ProfileScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Delete account" }));
    fireEvent.press(screen.getByRole("button", { name: "Cancel" }));

    expect(mockDeleteAccount).not.toHaveBeenCalled();
    expect(screen.queryByText("Delete your account?")).toBeNull();
  });

  it("keeps the session and warns when the deletion fails", async () => {
    mockDeleteAccount.mockRejectedValue(new Error("Network Error"));
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
    mockLocales.current = [{ languageCode: "pt" }];
    const { authValue } = renderWithContexts(<ProfileScreen />);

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
    renderWithContexts(<ProfileScreen />);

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

  it("opens questions and answers from the help button", () => {
    renderWithContexts(<ProfileScreen />);

    fireEvent.press(screen.getByRole("button", { name: "Questions and answers" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("assistant");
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

  it("does not show the Google button that has no sign-in flow", () => {
    renderWithContexts(<SignInScreen />);
    expect(screen.queryByText(/Google/)).toBeNull();
  });
});

describe("Launch screen", () => {
  it("sends an install without a server session to the sign-in and removes its GitHub token", async () => {
    mockGetRefreshToken.mockResolvedValue(null);
    renderWithContexts(<Redirect />);

    expect(await screen.findByText("Continue with GitHub")).toBeTruthy();
    expect(mockDeleteToken).toHaveBeenCalledTimes(1);
  });

  it("keeps a signed-in install on the map", async () => {
    mockGetLocations.mockResolvedValue({ data: { payload: [] } });
    renderWithContexts(<Redirect />);

    expect(await screen.findByRole("button", { name: "Open profile" })).toBeTruthy();
    expect(screen.queryByText("Continue with GitHub")).toBeNull();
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

  it("opens the profile from the top bar", async () => {
    await renderMap();

    fireEvent.press(screen.getByRole("button", { name: "Open profile" }));
    expect(mockRouter.navigate).toHaveBeenCalledWith("profile");
  });
});
