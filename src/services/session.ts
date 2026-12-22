import * as SecureStore from "expo-secure-store";
import { GITHUB_TOKEN_KEY } from "./github-auth";
import { errorName } from "./error-name";

export const ACCESS_TOKEN_KEY = "cc-access-token";
export const REFRESH_TOKEN_KEY = "cc-refresh-token";

export interface ServerSession {
  access_token: string;
  refresh_token: string;
}

export class SessionExpiredError extends Error {
  constructor() {
    super("The Community Cares session ended");
    this.name = "SessionExpiredError";
  }
}

const SERVER_KEYS = [ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY];
const ALL_KEYS = [...SERVER_KEYS, GITHUB_TOKEN_KEY];

export async function saveSession(session?: Partial<ServerSession>): Promise<boolean> {
  if (!session?.access_token || !session.refresh_token) {
    // A sign-in without a server session must not leave the previous one.
    for (const key of SERVER_KEYS) await SecureStore.deleteItemAsync(key);
    return false;
  }
  try {
    await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, session.access_token);
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, session.refresh_token);
    return true;
  } catch (error) {
    // A pair with 1 token is a broken session: the refresh token of an old
    // session with the access token of a new one.
    console.error("Unable to save the session tokens", errorName(error));
    for (const key of SERVER_KEYS) {
      await SecureStore.deleteItemAsync(key).catch(() => undefined);
    }
    return false;
  }
}

export function getAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
}

// The launch screen opens the map when the refresh token exists, so a
// sign-out or an account deletion must not finish while a token is still on
// the device.
export async function clearSession(attempts = 2): Promise<boolean> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    for (const key of ALL_KEYS) {
      try {
        await SecureStore.deleteItemAsync(key);
      } catch (error) {
        console.error("Unable to delete a session token", errorName(error));
      }
    }
    try {
      const left = await Promise.all(ALL_KEYS.map((key) => SecureStore.getItemAsync(key)));
      if (left.every((value) => value === null)) return true;
    } catch (error) {
      console.error("Unable to read the session tokens", errorName(error));
    }
  }
  return false;
}
