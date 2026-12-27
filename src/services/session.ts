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

// A sign-out or a new sign-in starts a new epoch. A request remembers the
// epoch it started in, so a late refresh or retry of the previous account
// cannot write its tokens back or act with the tokens of the next account.
let epoch = 0;
const changeListeners = new Set<() => void>();

export function sessionEpoch(): number {
  return epoch;
}

export function onSessionChange(listener: () => void): () => void {
  changeListeners.add(listener);
  return () => {
    changeListeners.delete(listener);
  };
}

function startEpoch() {
  epoch += 1;
  for (const listener of changeListeners) listener();
}

// onSessionChange runs before the sign-in or the sign-out writes the keys, so
// a listener that reads the keys there gets the old session.
const settledListeners = new Set<() => void>();

export function onSessionSettled(listener: () => void): () => void {
  settledListeners.add(listener);
  return () => {
    settledListeners.delete(listener);
  };
}

function notifySettled() {
  for (const listener of settledListeners) listener();
}

function startEpochAndWrite(task: () => Promise<boolean>): Promise<boolean> {
  startEpoch();
  const run = inStoreChain(task);
  run.then(notifySettled, notifySettled);
  return run;
}

// Every write of the token pair runs in this chain. Without it, a refresh
// could check the epoch, a sign-out could delete the keys, and the refresh
// could then write the old pair back.
let storeChain: Promise<unknown> = Promise.resolve();

function inStoreChain<T>(task: () => Promise<T>): Promise<T> {
  const run = storeChain.then(task, task);
  storeChain = run.catch(() => undefined);
  return run;
}

// For a new sign-in. A refresh uses saveRefreshedSession.
export function saveSession(session?: Partial<ServerSession>): Promise<boolean> {
  return startEpochAndWrite(() => writeSession(session));
}

// The refresh saves its rotated pair only if the session that asked for it is
// still the one on the device.
export function saveRefreshedSession(
  expectedEpoch: number,
  usedRefreshToken: string,
  session: Partial<ServerSession>
): Promise<boolean> {
  return inStoreChain(async () => {
    if (epoch !== expectedEpoch) return false;
    if ((await SecureStore.getItemAsync(REFRESH_TOKEN_KEY)) !== usedRefreshToken) return false;
    return writeSession(session);
  });
}

async function writeSession(session?: Partial<ServerSession>): Promise<boolean> {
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
export function clearSession(attempts = 2): Promise<boolean> {
  return startEpochAndWrite(() => removeAllKeys(attempts));
}

async function removeAllKeys(attempts: number): Promise<boolean> {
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
