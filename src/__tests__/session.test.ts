import * as SecureStore from "expo-secure-store";

import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  SessionExpiredError,
  clearSession,
  onSessionChange,
  onSessionSettled,
  saveSession,
  sessionEpoch,
} from "@services/session";
import { GITHUB_TOKEN_KEY } from "@services/github-auth";
import {
  deleteAccount,
  getAchievements,
  getRanking,
  LOGOUT_WAIT_MS,
  postAuthenticateUser,
  postEvent,
  postLogout,
  putNickname,
  putRankingConsent,
  RankingRefusedError,
  REFRESH_TIMEOUT_MS,
} from "@services/community-cares";

const mockPost = jest.fn();
const mockDelete = jest.fn();
const mockGet = jest.fn();
const mockPut = jest.fn();

jest.mock("axios", () => {
  const actual = jest.requireActual("axios");
  return {
    ...actual,
    create: () => ({
      get: (...args: unknown[]) => mockGet(...args),
      post: (...args: unknown[]) => mockPost(...args),
      delete: (...args: unknown[]) => mockDelete(...args),
      put: (...args: unknown[]) => mockPut(...args),
    }),
  };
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

function axiosError(status: number, secret = "", data?: unknown) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    config: { headers: { Authorization: `Bearer ${secret}` }, data: secret },
    response: { status, data },
  });
}

let log: jest.SpyInstance;

beforeEach(() => {
  store.clear();
  jest.clearAllMocks();
  log = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => log.mockRestore());

describe("saveSession", () => {
  it("keeps both server tokens", async () => {
    expect(await saveSession({ access_token: "at-1", refresh_token: "rt-1" })).toBe(true);
    expect(store.get(ACCESS_TOKEN_KEY)).toBe("at-1");
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-1");
  });

  it("removes both server tokens when the 2nd write fails", async () => {
    store.set(ACCESS_TOKEN_KEY, "old-at");
    store.set(REFRESH_TOKEN_KEY, "old-rt");
    jest
      .mocked(SecureStore.setItemAsync)
      .mockImplementationOnce(async (key: string, value: string) => void store.set(key, value))
      .mockRejectedValueOnce(new Error("keychain busy"));

    expect(await saveSession({ access_token: "at-1", refresh_token: "rt-1" })).toBe(false);
    expect(store.has(ACCESS_TOKEN_KEY)).toBe(false);
    expect(store.has(REFRESH_TOKEN_KEY)).toBe(false);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/at-1|rt-1/);
  });

  it("removes the previous session when the answer has no refresh token", async () => {
    store.set(ACCESS_TOKEN_KEY, "old-at");
    store.set(REFRESH_TOKEN_KEY, "old-rt");

    expect(await saveSession({ access_token: "at-1" })).toBe(false);
    expect(store.size).toBe(0);
  });
});

describe("onSessionSettled", () => {
  it("runs after the sign-in and the sign-out change the keys, and onSessionChange runs before", async () => {
    store.set(REFRESH_TOKEN_KEY, "rt-old");
    const seenAtChange: Array<string | undefined> = [];
    const seenAtSettled: Array<string | undefined> = [];
    const stopChange = onSessionChange(() => seenAtChange.push(store.get(REFRESH_TOKEN_KEY)));
    const stopSettled = onSessionSettled(() => seenAtSettled.push(store.get(REFRESH_TOKEN_KEY)));

    await saveSession({ access_token: "at-new", refresh_token: "rt-new" });
    await clearSession();

    expect(seenAtChange).toEqual(["rt-old", "rt-new"]);
    expect(seenAtSettled).toEqual(["rt-new", undefined]);

    stopChange();
    stopSettled();
    await saveSession({ access_token: "at-3", refresh_token: "rt-3" });
    expect(seenAtSettled).toHaveLength(2);
  });

  it("runs also when the write rejects", async () => {
    store.set(REFRESH_TOKEN_KEY, "rt-old");
    const settled = jest.fn();
    const stop = onSessionSettled(settled);
    // A sign-in answer with no refresh token deletes the keys with no catch.
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error("keychain busy"));

    await expect(saveSession({ access_token: "at-1" })).rejects.toThrow("keychain busy");
    expect(settled).toHaveBeenCalledTimes(1);
    stop();
  });
});

describe("clearSession", () => {
  it("removes the server tokens and the GitHub token", async () => {
    store.set(ACCESS_TOKEN_KEY, "at");
    store.set(REFRESH_TOKEN_KEY, "rt");
    store.set(GITHUB_TOKEN_KEY, "gho");

    expect(await clearSession()).toBe(true);
    expect(store.size).toBe(0);
  });

  it("logs the error class only when a delete fails", async () => {
    store.set(REFRESH_TOKEN_KEY, "rt");
    jest
      .mocked(SecureStore.deleteItemAsync)
      .mockRejectedValueOnce(new Error("keystore entry rt-value is locked"));

    expect(await clearSession()).toBe(true);
    expect(JSON.stringify(log.mock.calls)).not.toContain("rt-value");
    expect(log).toHaveBeenCalledWith("Unable to delete a session token", "Error");
  });

  it("reports a failure when a token stays on the device", async () => {
    store.set(REFRESH_TOKEN_KEY, "rt");
    jest.mocked(SecureStore.deleteItemAsync).mockImplementation(async () => {
      throw new Error("keychain busy");
    });

    expect(await clearSession()).toBe(false);
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt");
    jest.mocked(SecureStore.deleteItemAsync).mockImplementation(
      async (key: string) => void store.delete(key)
    );
  });
});

describe("postAuthenticateUser", () => {
  it("sends the 18+ confirmation and its text version", async () => {
    mockPost.mockResolvedValue({ data: {} });

    await postAuthenticateUser("code-1", "verifier-1", "2026-12-19");

    expect(mockPost).toHaveBeenCalledWith("/users/authenticate/github", {
      code: "code-1",
      code_verifier: "verifier-1",
      env: "mobile",
      adult_confirmed: true,
      adult_text_version: "2026-12-19",
    });
  });

  it("throws, so the sign-in shows its error, and logs no OAuth code", async () => {
    mockPost.mockRejectedValue(axiosError(500, "code-secret"));

    await expect(postAuthenticateUser("code-secret", "v", "2026-12-19")).rejects.toThrow();
    expect(JSON.stringify(log.mock.calls)).not.toContain("code-secret");
  });
});

describe("deleteAccount", () => {
  beforeEach(() => {
    store.set(ACCESS_TOKEN_KEY, "at-old");
    store.set(REFRESH_TOKEN_KEY, "rt-old");
  });

  it("sends the access token", async () => {
    mockDelete.mockResolvedValue({ status: 204 });

    await deleteAccount();

    expect(mockDelete).toHaveBeenCalledWith("/me", {
      headers: { Authorization: "Bearer at-old" },
    });
  });

  it("refreshes an expired access token once and saves the new pair", async () => {
    mockDelete
      .mockRejectedValueOnce(axiosError(401, "at-old"))
      .mockResolvedValueOnce({ status: 204 });
    mockPost.mockResolvedValue({ data: { access_token: "at-new", refresh_token: "rt-new" } });

    await deleteAccount();

    expect(mockPost).toHaveBeenCalledWith(
      "/auth/refresh",
      { refresh_token: "rt-old" },
      { timeout: REFRESH_TIMEOUT_MS }
    );
    expect(mockDelete).toHaveBeenLastCalledWith("/me", {
      headers: { Authorization: "Bearer at-new" },
    });
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-new");
  });

  it("stops waiting for a refresh that never answers and keeps the session for the next call", async () => {
    expect(REFRESH_TIMEOUT_MS).toBe(90_000);
    mockDelete.mockRejectedValue(axiosError(401, "at-old"));
    const timeout = Object.assign(new Error("timeout of 90000ms exceeded"), {
      isAxiosError: true,
      code: "ECONNABORTED",
      config: { data: "rt-old" },
    });
    mockPost.mockRejectedValueOnce(timeout);

    await expect(deleteAccount()).rejects.toBe(timeout);
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-old");

    mockDelete.mockReset();
    mockDelete
      .mockRejectedValueOnce(axiosError(401, "at-old"))
      .mockResolvedValueOnce({ status: 204 });
    mockPost.mockResolvedValueOnce({ data: { access_token: "at-new", refresh_token: "rt-new" } });

    await deleteAccount();

    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-new");
  });

  it("shares 1 refresh between parallel calls, because the server rotates the token", async () => {
    let release: (value: unknown) => void = () => undefined;
    mockDelete.mockImplementation(async (_url: string, config: { headers: { Authorization: string } }) => {
      if (config.headers.Authorization === "Bearer at-old") throw axiosError(401);
      return { status: 204 };
    });
    mockPost.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = () => resolve({ data: { access_token: "at-new", refresh_token: "rt-new" } });
        })
    );

    const calls = Promise.all([deleteAccount(), deleteAccount(), deleteAccount()]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    release(undefined);
    await calls;

    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it("ends the session when the call with the new access token also gets 401", async () => {
    mockDelete.mockRejectedValue(axiosError(401));
    mockPost.mockResolvedValue({ data: { access_token: "at-new", refresh_token: "rt-new" } });

    await expect(deleteAccount()).rejects.toBeInstanceOf(SessionExpiredError);
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockDelete).toHaveBeenCalledTimes(2);
  });

  it("ends the session without a refresh when the mobile account is gone", async () => {
    mockDelete.mockRejectedValue(
      axiosError(403, "at-old", { code: "adult_confirmation_required" })
    );

    await expect(deleteAccount()).rejects.toBeInstanceOf(SessionExpiredError);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("keeps the session on another 403", async () => {
    mockDelete.mockRejectedValue(axiosError(403, "at-old", { code: "forbidden" }));

    await expect(deleteAccount()).rejects.not.toBeInstanceOf(SessionExpiredError);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it("keeps the session when the refresh gets 429 and refreshes again on the next call", async () => {
    mockDelete.mockRejectedValueOnce(axiosError(401, "at-old"));
    mockPost.mockRejectedValueOnce(axiosError(429));

    await expect(deleteAccount()).rejects.not.toBeInstanceOf(SessionExpiredError);
    expect(store.get(ACCESS_TOKEN_KEY)).toBe("at-old");
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-old");

    mockDelete
      .mockRejectedValueOnce(axiosError(401, "at-old"))
      .mockResolvedValueOnce({ status: 204 });
    mockPost.mockResolvedValueOnce({ data: { access_token: "at-new", refresh_token: "rt-new" } });

    await deleteAccount();
    expect(mockPost).toHaveBeenCalledTimes(2);
  });

  it("ends the session when the refresh token is refused", async () => {
    mockDelete.mockRejectedValue(axiosError(401));
    mockPost.mockRejectedValue(axiosError(401, "rt-old"));

    await expect(deleteAccount()).rejects.toBeInstanceOf(SessionExpiredError);
  });

  it("does not refresh on an error that is not 401", async () => {
    mockDelete.mockRejectedValue(axiosError(500, "at-old"));

    await expect(deleteAccount()).rejects.toThrow("500");
    expect(mockPost).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toContain("at-old");
  });
});

describe("postLogout", () => {
  // clearAllMocks keeps return values, and a request that never answers would
  // hang the next test that posts.
  afterEach(() => {
    jest.useRealTimers();
    mockPost.mockReset();
  });

  function track(promise: Promise<void>) {
    const state = { done: false };
    void promise.then(() => (state.done = true));
    return state;
  }

  it("waits until the server revokes the refresh token", async () => {
    let answer: (value: unknown) => void = () => undefined;
    mockPost.mockReturnValue(new Promise((resolve) => (answer = resolve)));

    const logout = track(postLogout("rt-1"));
    await Promise.resolve();
    expect(mockPost).toHaveBeenCalledWith("/auth/logout", { refresh_token: "rt-1" });
    expect(logout.done).toBe(false);

    answer({ status: 200 });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(logout.done).toBe(true);
  });

  it("stops the wait at the limit but does not cancel the request", async () => {
    jest.useFakeTimers();
    mockPost.mockReturnValue(new Promise(() => undefined));

    const logout = track(postLogout("rt-1"));
    await jest.advanceTimersByTimeAsync(LOGOUT_WAIT_MS - 1);
    expect(logout.done).toBe(false);

    await jest.advanceTimersByTimeAsync(1);
    expect(logout.done).toBe(true);
    expect(mockPost.mock.calls[0]).toHaveLength(2);
  });

  it("resolves and logs the status only when the server fails", async () => {
    mockPost.mockRejectedValue(axiosError(503, "rt-secret"));

    await expect(postLogout("rt-secret")).resolves.toBeUndefined();

    expect(log).toHaveBeenCalledWith("Unable to revoke the session /postLogout: 503");
    expect(JSON.stringify(log.mock.calls)).not.toContain("rt-secret");
  });
});

describe("getAchievements", () => {
  beforeEach(async () => {
    await saveSession({ access_token: "at-1", refresh_token: "rt-1" });
  });

  it("reads the achievements with the access token", async () => {
    const data = { catalogVersion: 1, points: 0, achievements: [], progress: { usageDays: 0, approvedSuggestions: 0 } };
    mockGet.mockResolvedValue({ data });

    await expect(getAchievements()).resolves.toEqual(data);
    expect(mockGet).toHaveBeenCalledWith("/me/achievements", {
      headers: { Authorization: "Bearer at-1" },
    });
  });

  it("logs the status only", async () => {
    mockGet.mockRejectedValue(axiosError(500, "at-1"));

    await expect(getAchievements()).rejects.toThrow();
    expect(JSON.stringify(log.mock.calls)).not.toContain("at-1");
    expect(log).toHaveBeenCalledWith("Unable to read the achievements /getAchievements: 500");
  });
});

describe("postEvent", () => {
  beforeEach(async () => {
    await saveSession({ access_token: "at-1", refresh_token: "rt-1" });
  });

  it("sends the event in the body with a timeout for a sleeping server", async () => {
    mockPost.mockResolvedValue({ data: { counted: true, unlocked: [] } });

    await expect(postEvent({ type: "place_opened", placeId: 7 })).resolves.toEqual({
      counted: true,
      unlocked: [],
    });
    expect(mockPost).toHaveBeenCalledWith(
      "/me/events",
      { type: "place_opened", placeId: 7 },
      { headers: { Authorization: "Bearer at-1" }, timeout: 90_000 }
    );
  });

  it("logs no place id and no token when the event fails", async () => {
    mockPost.mockRejectedValue(
      Object.assign(axiosError(400, "at-1"), { config: { data: '{"placeId":7}' } })
    );

    await expect(postEvent({ type: "place_opened", placeId: 7 })).rejects.toThrow();
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).not.toContain("placeId");
    expect(logged).not.toContain("at-1");
    expect(log).toHaveBeenCalledWith("Unable to send the event /postEvent: 400");
  });

  it("names the network failure when no answer came", async () => {
    mockPost.mockRejectedValue(
      Object.assign(new Error("timeout of 90000ms exceeded"), { isAxiosError: true, code: "ECONNABORTED" })
    );

    await expect(postEvent({ type: "app_opened" })).rejects.toThrow();
    expect(log).toHaveBeenCalledWith("Unable to send the event /postEvent: ECONNABORTED");
  });
});

function deferredPost() {
  let resolve: (value: unknown) => void = () => undefined;
  const promise = new Promise((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("session epoch", () => {
  it("starts a new epoch on every sign-in and sign-out and tells the listeners", async () => {
    const listener = jest.fn();
    const stop = onSessionChange(listener);
    const start = sessionEpoch();

    await saveSession({ access_token: "at-1", refresh_token: "rt-1" });
    await clearSession();

    expect(sessionEpoch()).toBe(start + 2);
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
  });

  it("writes no token back when a refresh ends after the sign-out, and revokes the new token", async () => {
    await saveSession({ access_token: "at-old", refresh_token: "rt-old" });
    mockDelete.mockRejectedValueOnce(axiosError(401, "at-old"));
    const refresh = deferredPost();
    mockPost.mockImplementation((url: string) =>
      url === "/auth/refresh" ? refresh.promise : Promise.resolve({ status: 204 })
    );

    const call = deleteAccount();
    await tick();
    expect(await clearSession()).toBe(true);
    refresh.resolve({ data: { access_token: "at-new", refresh_token: "rt-new" } });

    await expect(call).rejects.toBeInstanceOf(SessionExpiredError);
    expect(store.size).toBe(0);
    expect(mockPost).toHaveBeenCalledWith("/auth/logout", { refresh_token: "rt-new" });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("keeps the pair of the next account when the refresh of the previous one ends late", async () => {
    await saveSession({ access_token: "at-a", refresh_token: "rt-a" });
    mockDelete.mockRejectedValueOnce(axiosError(401, "at-a"));
    const refresh = deferredPost();
    mockPost.mockImplementation((url: string) =>
      url === "/auth/refresh" ? refresh.promise : Promise.resolve({ status: 204 })
    );

    const call = deleteAccount();
    await tick();
    await clearSession();
    await saveSession({ access_token: "at-b", refresh_token: "rt-b" });
    refresh.resolve({ data: { access_token: "at-a2", refresh_token: "rt-a2" } });

    await expect(call).rejects.toBeInstanceOf(SessionExpiredError);
    expect(store.get(ACCESS_TOKEN_KEY)).toBe("at-b");
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-b");
    expect(mockPost).toHaveBeenCalledWith("/auth/logout", { refresh_token: "rt-a2" });
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it("removes a refreshed pair when the sign-out comes during its write", async () => {
    await saveSession({ access_token: "at-old", refresh_token: "rt-old" });
    mockDelete.mockRejectedValueOnce(axiosError(401, "at-old"));
    mockPost.mockImplementation((url: string) =>
      url === "/auth/refresh"
        ? Promise.resolve({ data: { access_token: "at-new", refresh_token: "rt-new" } })
        : Promise.resolve({ status: 204 })
    );
    const write = deferredPost();
    let writeStarted: (value: unknown) => void = () => undefined;
    const started = new Promise((resolve) => {
      writeStarted = resolve;
    });
    jest.mocked(SecureStore.setItemAsync).mockImplementationOnce(async (key, value) => {
      writeStarted(undefined);
      await write.promise;
      store.set(key, value);
    });

    const call = deleteAccount();
    await started;
    const signOut = clearSession();
    let signedOut = false;
    void signOut.then(() => {
      signedOut = true;
    });
    await tick();
    // The sign-out waits for the write, so it deletes the pair after it.
    expect(signedOut).toBe(false);
    write.resolve(undefined);

    await expect(call).rejects.toBeInstanceOf(SessionExpiredError);
    expect(await signOut).toBe(true);
    expect(store.size).toBe(0);
    expect(mockPost).toHaveBeenCalledWith("/auth/logout", { refresh_token: "rt-new" });
  });

  it("does not make the next account wait for the refresh of the previous one", async () => {
    await saveSession({ access_token: "at-a", refresh_token: "rt-a" });
    const refreshOfA = deferredPost();
    mockDelete.mockImplementation(async (_url: string, config: { headers: { Authorization: string } }) => {
      if (config.headers.Authorization === "Bearer at-b2") return { status: 204 };
      throw axiosError(401);
    });
    mockPost.mockImplementation((url: string, body: { refresh_token: string }) => {
      if (url !== "/auth/refresh") return Promise.resolve({ status: 204 });
      return body.refresh_token === "rt-a"
        ? refreshOfA.promise
        : Promise.resolve({ data: { access_token: "at-b2", refresh_token: "rt-b2" } });
    });

    const callOfA = deleteAccount();
    await tick();
    await clearSession();
    await saveSession({ access_token: "at-b", refresh_token: "rt-b" });

    await expect(deleteAccount()).resolves.toBeUndefined();
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-b2");
    refreshOfA.resolve({ data: { access_token: "at-a2", refresh_token: "rt-a2" } });
    await expect(callOfA).rejects.toBeInstanceOf(SessionExpiredError);
    expect(store.get(REFRESH_TOKEN_KEY)).toBe("rt-b2");
  });

  it("keeps 1 refresh for the current account when a late 401 of the previous one arrives", async () => {
    await saveSession({ access_token: "at-a", refresh_token: "rt-a" });
    const lateAnswerOfA = deferredPost();
    const refreshOfB = deferredPost();
    mockDelete.mockImplementation((_url: string, config: { headers: { Authorization: string } }) => {
      if (config.headers.Authorization === "Bearer at-a") return lateAnswerOfA.promise;
      if (config.headers.Authorization === "Bearer at-b2") return Promise.resolve({ status: 204 });
      return Promise.reject(axiosError(401));
    });
    mockPost.mockImplementation((url: string) =>
      url === "/auth/refresh" ? refreshOfB.promise : Promise.resolve({ status: 204 })
    );

    const callOfA = deleteAccount();
    await tick();
    await clearSession();
    await saveSession({ access_token: "at-b", refresh_token: "rt-b" });
    const firstOfB = deleteAccount();
    await tick();
    lateAnswerOfA.resolve(Promise.reject(axiosError(401, "at-a")));
    await expect(callOfA).rejects.toBeInstanceOf(SessionExpiredError);
    const secondOfB = deleteAccount();
    await tick();

    expect(mockPost.mock.calls.filter(([url]) => url === "/auth/refresh")).toHaveLength(1);
    refreshOfB.resolve({ data: { access_token: "at-b2", refresh_token: "rt-b2" } });
    await expect(Promise.all([firstOfB, secondOfB])).resolves.toEqual([undefined, undefined]);
  });

  it("never retries an event of the previous account with the token of the next one", async () => {
    await saveSession({ access_token: "at-a", refresh_token: "rt-a" });
    const epochOfA = sessionEpoch();
    const answer = deferredPost();
    mockPost.mockImplementation((url: string) =>
      url === "/me/events" ? answer.promise : Promise.resolve({ data: {} })
    );

    const call = postEvent({ type: "place_opened", placeId: 5 }, epochOfA);
    await tick();
    await clearSession();
    await saveSession({ access_token: "at-b", refresh_token: "rt-b" });
    answer.resolve(Promise.reject(axiosError(401, "at-a")));

    await expect(call).rejects.toBeInstanceOf(SessionExpiredError);
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost).not.toHaveBeenCalledWith("/auth/refresh", { refresh_token: "rt-b" });
  });

  it("does not send an event that waited across a change of account", async () => {
    await saveSession({ access_token: "at-a", refresh_token: "rt-a" });
    const epochOfA = sessionEpoch();
    await clearSession();
    await saveSession({ access_token: "at-b", refresh_token: "rt-b" });

    await expect(postEvent({ type: "app_opened" }, epochOfA)).rejects.toBeInstanceOf(
      SessionExpiredError
    );
    expect(mockPost).not.toHaveBeenCalled();
  });
});

describe("ranking calls", () => {
  beforeEach(() => {
    store.set(ACCESS_TOKEN_KEY, "at-1");
    store.set(REFRESH_TOKEN_KEY, "rt-1");
  });

  it("reads the ranking with the access token", async () => {
    const ranking = { minimumUsers: 5, profile: {}, months: [] };
    mockGet.mockResolvedValue({ data: ranking });

    await expect(getRanking()).resolves.toBe(ranking);
    expect(mockGet).toHaveBeenCalledWith("/me/ranking", {
      headers: { Authorization: "Bearer at-1" },
    });
  });

  it("sends the nickname", async () => {
    mockPut.mockResolvedValue({ data: { nickname: "ana.lima", nicknameChangeOn: null } });

    await expect(putNickname("ana.lima")).resolves.toEqual({
      nickname: "ana.lima",
      nicknameChangeOn: null,
    });
    expect(mockPut).toHaveBeenCalledWith(
      "/me/nickname",
      { nickname: "ana.lima" },
      { headers: { Authorization: "Bearer at-1" } }
    );
  });

  it("names the consent text of 2026-12-22 on the opt-in and on the opt-out", async () => {
    mockPut.mockResolvedValue({ data: {} });

    await putRankingConsent(true);
    await putRankingConsent(false);

    expect(mockPut).toHaveBeenNthCalledWith(
      1,
      "/me/ranking/consent",
      { opt_in: true, text_version: "2026-12-22" },
      { headers: { Authorization: "Bearer at-1" } }
    );
    expect(mockPut).toHaveBeenNthCalledWith(
      2,
      "/me/ranking/consent",
      { opt_in: false, text_version: "2026-12-22" },
      { headers: { Authorization: "Bearer at-1" } }
    );
  });

  it.each([
    [409, { code: "nickname_taken" }, "nickname_taken", null],
    [400, { code: "nickname_invalid" }, "nickname_invalid", null],
    [
      409,
      { code: "nickname_change_too_soon", nicknameChangeOn: "2027-01-14" },
      "nickname_change_too_soon",
      "2027-01-14",
    ],
  ])("turns a %i answer into a refusal with its code and date", async (status, data, code, date) => {
    mockPut.mockRejectedValue(axiosError(status, "", data));

    const failure = await putNickname("ana.lima").catch((error: unknown) => error);

    expect(failure).toBeInstanceOf(RankingRefusedError);
    expect(failure).toMatchObject({ code, date });
    expect(log).not.toHaveBeenCalled();
  });

  it("gives the day of a refused opt-in of a new account", async () => {
    mockPut.mockRejectedValue(
      axiosError(409, "", { code: "ranking_account_too_new", eligibleOn: "2027-01-14" })
    );

    await expect(putRankingConsent(true)).rejects.toMatchObject({
      code: "ranking_account_too_new",
      date: "2027-01-14",
    });
  });

  it("keeps any other failure and logs the status without the nickname (ADR-002)", async () => {
    const failure = axiosError(500, "secret.nick");
    mockPut.mockRejectedValue(failure);

    await expect(putNickname("secret.nick")).rejects.toBe(failure);
    expect(log).toHaveBeenCalledWith("Unable to save the nickname /putNickname: 500");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret.nick");
  });

  it("does not treat a 409 without a code as a refusal", async () => {
    const failure = axiosError(409, "", {});
    mockPut.mockRejectedValue(failure);

    await expect(putRankingConsent(true)).rejects.toBe(failure);
  });
});
