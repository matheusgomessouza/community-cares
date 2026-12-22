import axios from "axios";
import {
  getAccessToken,
  getRefreshToken,
  saveRefreshedSession,
  sessionEpoch,
  SessionExpiredError,
  type ServerSession,
} from "./session";
import * as interfaces from "@interfaces/index";
import { env } from "../env";

const communityCaresServerInstance = axios.create({
  baseURL: env.EXPO_PUBLIC_API,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

export async function getLocations() {
  try {
    const response = await communityCaresServerInstance.get(`/locations`);
    return response;
  } catch (error) {
    console.error("Unable to retrieve Locations data /getLocations", error);
  }
}

export async function postAuthenticateUser(
  code: string,
  codeVerifier: string,
  adultTextVersion: string
) {
  try {
    return await communityCaresServerInstance.post<interfaces.SuccessGithubResponseProps>(
      `/users/authenticate/github`,
      {
        code: code,
        code_verifier: codeVerifier,
        env: "mobile",
        adult_confirmed: true,
        adult_text_version: adultTextVersion,
      }
    );
  } catch (error) {
    // The axios error holds the request body with the OAuth code, so only
    // the status reaches the log.
    console.error(
      `Unable to authenticate /postAuthenticateUser: ${axios.isAxiosError(error) ? `${error.response?.status} ${error.message}` : "unexpected error"}`
    );
    throw error;
  }
}

function isUnauthorized(error: unknown) {
  return axios.isAxiosError(error) && error.response?.status === 401;
}

// The server answers 403 with this code when the token is valid but its
// mobile account is gone. A refresh cannot bring the account back.
function isAccountMissing(error: unknown) {
  return (
    axios.isAxiosError(error) &&
    error.response?.status === 403 &&
    (error.response.data as { code?: unknown } | undefined)?.code === "adult_confirmation_required"
  );
}

let refreshing: { epoch: number; promise: Promise<string> } | null = null;

// The server rotates the refresh token: a 2nd refresh with the same token
// gets 401 and would end the session. Parallel 401s of 1 session share 1
// refresh; a call of the next session never joins it.
function refreshAccessToken(epoch: number): Promise<string> {
  // A late 401 of the previous account stops here. It must not replace the
  // shared refresh of the current account, or the next 401 of that account
  // would send the same refresh token a 2nd time and get 401.
  if (sessionEpoch() !== epoch) return Promise.reject(new SessionExpiredError());
  if (refreshing?.epoch === epoch) return refreshing.promise;
  const promise = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken || sessionEpoch() !== epoch) throw new SessionExpiredError();
      let response;
      try {
        response = await communityCaresServerInstance.post<ServerSession>("/auth/refresh", {
          refresh_token: refreshToken,
        });
      } catch (error) {
        if (isUnauthorized(error)) throw new SessionExpiredError();
        throw error;
      }
      const saved = await saveRefreshedSession(epoch, refreshToken, response.data);
      if (!saved || sessionEpoch() !== epoch) {
        // A sign-out or a new sign-in came while the refresh ran. The server
        // already rotated the pair, and only this answer holds the new
        // refresh token, so the app revokes it instead of keeping a live
        // session that nobody can end.
        if (response.data?.refresh_token) postLogout(response.data.refresh_token);
        throw new SessionExpiredError();
      }
      return response.data.access_token;
    } finally {
      if (refreshing?.promise === promise) refreshing = null;
    }
  })();
  refreshing = { epoch, promise };
  return promise;
}

// The epoch defaults to the session of the moment of the call. The event
// queue passes the epoch of the moment of the user action instead.
async function withSession<T>(
  call: (headers: { Authorization: string }) => Promise<T>,
  epoch: number = sessionEpoch()
): Promise<T> {
  const accessToken = await getAccessToken();
  if (sessionEpoch() !== epoch) throw new SessionExpiredError();
  if (accessToken) {
    try {
      return await call({ Authorization: `Bearer ${accessToken}` });
    } catch (error) {
      if (isAccountMissing(error)) throw new SessionExpiredError();
      // The access token lives 15 minutes; any other error is real.
      if (!isUnauthorized(error)) throw error;
    }
  }
  const freshToken = await refreshAccessToken(epoch);
  if (sessionEpoch() !== epoch) throw new SessionExpiredError();
  try {
    return await call({ Authorization: `Bearer ${freshToken}` });
  } catch (error) {
    // A new access token that still gets 401 means that the server ended
    // the account or the session, so the app must ask for a new sign-in.
    if (isUnauthorized(error) || isAccountMissing(error)) throw new SessionExpiredError();
    throw error;
  }
}

export async function deleteAccount(): Promise<void> {
  try {
    await withSession((headers) => communityCaresServerInstance.delete("/me", { headers }));
  } catch (error) {
    // The axios error holds the Authorization header, so only the status
    // reaches the log.
    if (axios.isAxiosError(error)) {
      console.error(`Unable to delete the account /deleteAccount: ${error.response?.status}`);
    }
    throw error;
  }
}

// The app does not wait for this call: the free server can take about 1
// minute to wake up, and the sign-out must not hang. An unrevoked token still
// expires after 30 days.
export function postLogout(refreshToken: string): void {
  communityCaresServerInstance
    .post("/auth/logout", { refresh_token: refreshToken })
    .catch((error: unknown) => {
      console.error(
        `Unable to revoke the session /postLogout: ${axios.isAxiosError(error) ? error.response?.status : "unexpected error"}`
      );
    });
}

export interface AchievementState {
  id: string;
  points: number;
  public: boolean;
  unlockedOn: string | null;
}

export interface AchievementsResponse {
  catalogVersion: number;
  points: number;
  achievements: AchievementState[];
  progress: { usageDays: number; approvedSuggestions: number };
}

export type AppEvent =
  | { type: "app_opened" }
  | { type: "filter_used" }
  | { type: "place_opened"; placeId: number };

export interface UnlockedAchievement {
  id: string;
  points: number;
  public: boolean;
}

export interface EventResponse {
  counted: boolean;
  unlocked: UnlockedAchievement[];
}

export async function getAchievements(): Promise<AchievementsResponse> {
  try {
    const response = await withSession((headers) =>
      communityCaresServerInstance.get<AchievementsResponse>("/me/achievements", { headers })
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(`Unable to read the achievements /getAchievements: ${error.response?.status}`);
    }
    throw error;
  }
}

// Render wakes the free server in about 1 minute, and the request waits for
// it. A dead connection must not keep the event queue busy forever.
const EVENT_TIMEOUT_MS = 90_000;

// The log keeps only the status: the body has the place id, and an aid place
// tells who looks for food, shelter or health care.
export async function postEvent(event: AppEvent, epoch?: number): Promise<EventResponse> {
  try {
    const response = await withSession(
      (headers) =>
        communityCaresServerInstance.post<EventResponse>("/me/events", event, {
          headers,
          timeout: EVENT_TIMEOUT_MS,
        }),
      epoch
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(`Unable to send the event /postEvent: ${error.response?.status ?? error.code}`);
    }
    throw error;
  }
}
