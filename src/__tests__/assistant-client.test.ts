import * as SecureStore from "expo-secure-store";

import type { AssistantClient } from "@services/assistant";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "@services/session";

const mockPost = jest.fn();
const mockEnv: Record<string, string | undefined> = {};

jest.mock("axios", () => {
  const actual = jest.requireActual("axios");
  return { ...actual, create: () => ({ post: (...args: unknown[]) => mockPost(...args) }) };
});
jest.mock("../env", () => ({ env: mockEnv }));
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

const { __store: store } = SecureStore as unknown as { __store: Map<string, string> };

const QUESTION = "Where can I eat tonight?";
const UNAVAILABLE = { ok: false, reason: "unavailable" };

// The module reads the flag once, when it loads.
function loadClient(flag: string | undefined): AssistantClient | null {
  mockEnv.EXPO_PUBLIC_ASSISTANT_ENABLED = flag;
  let client: AssistantClient | null = null;
  jest.isolateModules(() => {
    jest.doMock("expo-secure-store", () => SecureStore);
    client = jest.requireActual<typeof import("@services/assistant")>("@services/assistant")
      .assistantClient;
  });
  return client;
}

function axiosError(status: number, data?: unknown) {
  return Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    config: { headers: { Authorization: "Bearer at-1" }, data: QUESTION },
    response: { status, data },
  });
}

function connectionError(code: string) {
  return Object.assign(new Error(QUESTION), { isAxiosError: true, code });
}

let log: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockPost.mockReset();
  store.clear();
  store.set(ACCESS_TOKEN_KEY, "at-1");
  store.set(REFRESH_TOKEN_KEY, "rt-1");
  log = jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => log.mockRestore());

describe("assistantClient switch", () => {
  it.each([undefined, "", "false", "1", "TRUE", " true"])("is null with the flag %j", (flag) => {
    expect(loadClient(flag)).toBeNull();
  });

  it("exists with the flag true", () => {
    expect(loadClient("true")).toEqual(expect.any(Function));
  });
});

describe("assistantClient", () => {
  const ask = () => loadClient("true")!(QUESTION, "pt-BR");

  it("sends only the question, the locale and the bearer token, and waits 60 s", async () => {
    mockPost.mockResolvedValue({ status: 200, data: { text: "Answer." } });

    await ask();

    expect(mockPost.mock.calls).toEqual([
      [
        "/assistant/messages",
        { question: QUESTION, locale: "pt-BR" },
        { headers: { Authorization: "Bearer at-1" }, timeout: 60_000 },
      ],
    ]);
  });

  it("returns the text of a 200", async () => {
    mockPost.mockResolvedValue({ status: 200, data: { text: "Answer." } });

    await expect(ask()).resolves.toEqual({ ok: true, text: "Answer." });
  });

  it("returns limit for a 429 with the limit reason", async () => {
    mockPost.mockRejectedValue(axiosError(429, { reason: "limit" }));

    await expect(ask()).resolves.toEqual({ ok: false, reason: "limit" });
  });

  it.each([
    ["503", 503, { reason: "unavailable" }],
    ["503 that names the limit", 503, { reason: "limit" }],
    ["400", 400, { reason: "invalid" }],
    ["500 with no body", 500, undefined],
    ["429 with another reason", 429, { reason: "host" }],
    ["429 with a text body", 429, "Too many requests"],
    ["429 with no body", 429, undefined],
  ])("returns unavailable for a %s", async (_name, status, data) => {
    mockPost.mockRejectedValue(axiosError(status, data));

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
  });

  it.each([
    ["an empty text", 200, { text: "" }],
    ["a text that is not a string", 200, { text: 7 }],
    ["no text", 200, {}],
    ["a null body", 200, null],
    ["an HTML body", 200, "<html></html>"],
    ["a status that is not 200", 202, { text: "Answer." }],
  ])("returns unavailable for an answer with %s", async (_name, status, data) => {
    mockPost.mockResolvedValue({ status, data });

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
  });

  it.each([
    ["a network error", "ERR_NETWORK"],
    ["a timeout", "ECONNABORTED"],
  ])("returns unavailable for %s and logs only its code", async (_name, code) => {
    mockPost.mockRejectedValue(connectionError(code));

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
    expect(log.mock.calls).toEqual([
      [`Unable to ask the assistant /postAssistantMessage: ${code}`],
    ]);
  });

  it.each([429, 400, 500])("logs only the status of a %i, never the question", async (status) => {
    const error = axiosError(status, { reason: "limit" });
    expect(error.config.data).toBe(QUESTION);
    mockPost.mockRejectedValue(error);

    await ask();

    expect(log.mock.calls).toEqual([
      [`Unable to ask the assistant /postAssistantMessage: ${status}`],
    ]);
  });

  it("refreshes the session after a 401 and asks again with the new token", async () => {
    mockPost
      .mockRejectedValueOnce(axiosError(401))
      .mockResolvedValueOnce({ data: { access_token: "at-2", refresh_token: "rt-2" } })
      .mockResolvedValueOnce({ status: 200, data: { text: "Answer." } });

    await expect(ask()).resolves.toEqual({ ok: true, text: "Answer." });
    expect(mockPost).toHaveBeenNthCalledWith(
      2,
      "/auth/refresh",
      { refresh_token: "rt-1" },
      { timeout: 90_000 }
    );
    expect(mockPost).toHaveBeenNthCalledWith(
      3,
      "/assistant/messages",
      { question: QUESTION, locale: "pt-BR" },
      { headers: { Authorization: "Bearer at-2" }, timeout: 60_000 }
    );
  });

  it("returns unavailable if the call after the refresh also gets 401", async () => {
    mockPost
      .mockRejectedValueOnce(axiosError(401))
      .mockResolvedValueOnce({ data: { access_token: "at-2", refresh_token: "rt-2" } })
      .mockRejectedValueOnce(axiosError(401));

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
    expect(mockPost).toHaveBeenCalledTimes(3);
  });

  it("returns unavailable and sends nothing without a session", async () => {
    store.clear();

    await expect(ask()).resolves.toEqual(UNAVAILABLE);
    expect(mockPost).not.toHaveBeenCalled();
  });
});
