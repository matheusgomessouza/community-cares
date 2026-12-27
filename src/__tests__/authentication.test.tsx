import { useContext } from "react";
import { Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";

import AuthenticationContext, { AuthenticationProvider } from "@contexts/authentication";

const calls: string[] = [];
const mockClearSession = jest.fn();
const mockSaveSession = jest.fn();
const mockSaveGithubToken = jest.fn();
const mockAuthenticate = jest.fn();

const mockSessionListeners = new Set<() => void>();
jest.mock("@services/session", () => ({
  onSessionChange: (listener: () => void) => {
    mockSessionListeners.add(listener);
    return () => mockSessionListeners.delete(listener);
  },
  clearSession: () => {
    calls.push("clearSession");
    return mockClearSession();
  },
  saveSession: (session: unknown) => {
    calls.push("saveSession");
    return mockSaveSession(session);
  },
}));
jest.mock("@services/github-auth", () => ({
  removeLegacyToken: async () => undefined,
  saveGithubToken: (data: unknown) => {
    calls.push("saveGithubToken");
    return mockSaveGithubToken(data);
  },
}));
jest.mock("@services/index", () => ({
  CommunityCaresService: {
    postAuthenticateUser: (...args: unknown[]) => mockAuthenticate(...args),
  },
}));

let context: React.ContextType<typeof AuthenticationContext>;

function Probe() {
  context = useContext(AuthenticationContext);
  return (
    <Text>
      {context.isUserAuthenticated ? "signed-in" : "signed-out"}
      {context.showSignInError ? " error" : ""}
      {context.profileData?.login ? ` ${context.profileData.login}` : ""}
    </Text>
  );
}

beforeEach(() => {
  calls.length = 0;
  jest.clearAllMocks();
  mockAuthenticate.mockResolvedValue({
    data: { access_token: "at", refresh_token: "rt", provider: { access_token: "gho" } },
  });
  mockClearSession.mockResolvedValue(true);
  mockSaveSession.mockResolvedValue(true);
});

it("removes the old session before it writes the new tokens", async () => {
  render(
    <AuthenticationProvider>
      <Probe />
    </AuthenticationProvider>
  );

  await act(async () => {
    await context.codeExchange("code-1", "verifier-1", "2026-12-19");
  });

  expect(mockAuthenticate).toHaveBeenCalledWith("code-1", "verifier-1", "2026-12-19");
  expect(calls).toEqual(["clearSession", "saveGithubToken", "saveSession"]);
  expect(screen.getByText("signed-in")).toBeTruthy();
});

it("writes no new token when the old session stays on the device", async () => {
  mockClearSession.mockResolvedValue(false);
  render(
    <AuthenticationProvider>
      <Probe />
    </AuthenticationProvider>
  );

  await act(async () => {
    await context.codeExchange("code-1", "verifier-1", "2026-12-19");
  });

  expect(calls).toEqual(["clearSession"]);
  expect(screen.getByText("signed-out error")).toBeTruthy();
});

it("forgets the profile of the previous account when the session changes", async () => {
  render(
    <AuthenticationProvider>
      <Probe />
    </AuthenticationProvider>
  );
  act(() => context.setProfileInfo({ login: "first-account" } as never));
  expect(screen.getByText(/first-account/)).toBeTruthy();

  act(() => {
    for (const listener of mockSessionListeners) listener();
  });

  expect(screen.queryByText(/first-account/)).toBeNull();
});

it("stops listening when the provider unmounts", () => {
  const view = render(
    <AuthenticationProvider>
      <Probe />
    </AuthenticationProvider>
  );
  expect(mockSessionListeners.size).toBe(1);
  view.unmount();
  expect(mockSessionListeners.size).toBe(0);
});
