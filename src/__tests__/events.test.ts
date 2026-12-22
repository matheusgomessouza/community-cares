import { appEvents } from "@services/events";
import { clearSession, saveSession } from "@services/session";

jest.mock("@services/community-cares", () => ({
  postEvent: jest.fn(() => new Promise(() => undefined)),
}));
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    setItemAsync: jest.fn(async (key: string, value: string) => void store.set(key, value)),
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    deleteItemAsync: jest.fn(async (key: string) => void store.delete(key)),
  };
});

describe("appEvents", () => {
  it.each([
    ["a sign-out", () => clearSession()],
    ["a sign-in that skips the profile", () => saveSession({ access_token: "at-b", refresh_token: "rt-b" })],
  ])("empties the queue and the toasts on %s", async (_name, change) => {
    const reset = jest.fn();
    const stop = appEvents.onReset(reset);
    appEvents.track({ type: "app_opened" });
    appEvents.track({ type: "place_opened", placeId: 4 });
    expect(appEvents.pendingCount()).toBe(2);

    await change();

    expect(appEvents.pendingCount()).toBe(0);
    expect(reset).toHaveBeenCalledTimes(1);
    stop();
  });
});
