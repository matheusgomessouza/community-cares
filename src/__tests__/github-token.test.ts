import * as SecureStore from "expo-secure-store";

import {
  deleteGithubToken,
  GITHUB_SCOPES,
  GITHUB_TOKEN_KEY,
  removeLegacyToken,
  saveGithubToken,
} from "@services/github-auth";
import { getUserData } from "@services/github";
import { postAchievements } from "@services/community-cares";

const mockGet = jest.fn();
const mockPost = jest.fn();

jest.mock("axios", () => {
  const actual = jest.requireActual("axios");
  return { ...actual, create: () => ({
      get: (...args: unknown[]) => mockGet(...args),
      post: (...args: unknown[]) => mockPost(...args),
    }) };
});
jest.mock("../env", () => ({ env: { EXPO_PUBLIC_API: "https://api.example.test" } }));
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

const store: Map<string, string> = (SecureStore as unknown as { __store: Map<string, string> })
  .__store;

beforeEach(() => {
  store.clear();
  jest.clearAllMocks();
});

describe("saveGithubToken", () => {
  it("keeps the GitHub token and never the server tokens", async () => {
    await saveGithubToken({
      access_token: "server.jwt.token",
      refresh_token: "server.refresh.token",
      provider: { access_token: "gho_github_token" },
    });

    expect(store.get(GITHUB_TOKEN_KEY)).toBe("gho_github_token");
    expect([...store.values()]).toEqual(["gho_github_token"]);
  });

  it("removes the previous GitHub token when the server sends none", async () => {
    store.set(GITHUB_TOKEN_KEY, "gho_previous_token");

    await saveGithubToken({ access_token: "server.jwt.token" } as never);

    expect(store.size).toBe(0);
  });
});

describe("getUserData", () => {
  it("sends the stored GitHub token to api.github.com", async () => {
    store.set(GITHUB_TOKEN_KEY, "gho_github_token");
    mockGet.mockResolvedValue({ data: { name: "Ana", avatar_url: "a", bio: "b", location: "c" } });

    const profile = await getUserData();

    expect(profile?.name).toBe("Ana");
    expect(mockGet).toHaveBeenCalledWith("/user", {
      headers: { Authorization: "Bearer gho_github_token" },
    });
  });

  it("does not call GitHub with the server token that older builds saved", async () => {
    store.set("github-token", "server.jwt.token");

    expect(await getUserData()).toBeUndefined();
    expect(mockGet).not.toHaveBeenCalled();
  });
});

describe("removeLegacyToken", () => {
  it("removes the server token that older builds saved under github-token", async () => {
    store.set("github-token", "server.jwt.token");

    await removeLegacyToken();

    expect(store.has("github-token")).toBe(false);
  });
});

it("asks GitHub for read access to the profile and the e-mail only", () => {
  expect(GITHUB_SCOPES).toEqual(["read:user", "user:email"]);
});

describe("postAchievements", () => {
  it("does not log the GitHub token when the request fails", async () => {
    store.set(GITHUB_TOKEN_KEY, "gho_github_token");
    mockPost.mockRejectedValue(
      Object.assign(new Error("Request failed with status code 500"), {
        isAxiosError: true,
        config: { headers: { Authorization: "Bearer gho_github_token" } },
        response: { status: 500 },
      }),
    );
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    await postAchievements({ username: "ana", provider: "github", achievements: [] } as never);

    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(log.mock.calls)).not.toContain("gho_github_token");
    log.mockRestore();
  });
});

describe("deleteGithubToken", () => {
  it("confirms the logout when the token is gone", async () => {
    store.set(GITHUB_TOKEN_KEY, "gho_github_token");

    expect(await deleteGithubToken()).toBe(true);
    expect(store.has(GITHUB_TOKEN_KEY)).toBe(false);
  });

  it("tries again when the first delete fails", async () => {
    store.set(GITHUB_TOKEN_KEY, "gho_github_token");
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error("keychain busy"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    expect(await deleteGithubToken()).toBe(true);
    expect(store.has(GITHUB_TOKEN_KEY)).toBe(false);
    log.mockRestore();
  });

  it("refuses the logout while the token stays on the device", async () => {
    store.set(GITHUB_TOKEN_KEY, "gho_github_token");
    jest
      .mocked(SecureStore.deleteItemAsync)
      .mockRejectedValueOnce(new Error("keychain locked"))
      .mockRejectedValueOnce(new Error("keychain locked"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});

    expect(await deleteGithubToken()).toBe(false);
    expect(store.get(GITHUB_TOKEN_KEY)).toBe("gho_github_token");
    log.mockRestore();
  });
});
