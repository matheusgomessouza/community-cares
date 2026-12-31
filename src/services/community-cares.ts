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
import { RANKING_TEXT_VERSION } from "@constants/legal";
import type { AppLocale } from "@i18n/index";
import { env } from "../env";
import { errorName } from "./error-name";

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
    console.error(
      `Unable to retrieve Locations data /getLocations: ${axios.isAxiosError(error) ? (error.response?.status ?? error.code) : errorName(error)}`
    );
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

// Every call of the session waits for the shared refresh, so a dead connection
// held all of them with no limit. The budget covers the start of the free
// server. If the server rotates the pair after the app stops waiting, the
// next refresh gets 401 and the user signs in again.
export const REFRESH_TIMEOUT_MS = 90_000;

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
        response = await communityCaresServerInstance.post<ServerSession>(
          "/auth/refresh",
          { refresh_token: refreshToken },
          { timeout: REFRESH_TIMEOUT_MS }
        );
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

// The free server can take about 1 minute to wake up, so the sign-out waits
// for the revocation only up to this limit. The request is not cancelled at the
// limit: a server that wakes up later still revokes the token, as long as the
// app stays open. An unrevoked token expires after 30 days.
export const LOGOUT_WAIT_MS = 10_000;

export async function postLogout(refreshToken: string): Promise<void> {
  const request = communityCaresServerInstance
    .post("/auth/logout", { refresh_token: refreshToken })
    .then(
      () => undefined,
      (error: unknown) => {
        console.error(
          `Unable to revoke the session /postLogout: ${axios.isAxiosError(error) ? error.response?.status : "unexpected error"}`
        );
      }
    );
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, LOGOUT_WAIT_MS);
  });
  try {
    await Promise.race([request, limit]);
  } finally {
    clearTimeout(timer);
  }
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

// The free server can sleep, and the first request waits while it starts.
const ASSISTANT_TIMEOUT_MS = 60_000;

// The log keeps only the status: the axios error holds the question.
export async function postAssistantMessage(
  question: string,
  locale: AppLocale
): Promise<{ status: number; data: unknown }> {
  try {
    const { status, data } = await withSession((headers) =>
      communityCaresServerInstance.post<unknown>(
        "/assistant/messages",
        { question, locale },
        { headers, timeout: ASSISTANT_TIMEOUT_MS }
      )
    );
    return { status, data };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        `Unable to ask the assistant /postAssistantMessage: ${error.response?.status ?? error.code}`
      );
    }
    throw error;
  }
}

// The free server can sleep, and the first request waits while it starts.
const ROUTE_TIMEOUT_MS = 60_000;

// The log keeps only the status: the axios error holds the position.
export async function postRoute(body: {
  origin: { latitude: number; longitude: number };
  locationId: number;
  mode: string;
  locale: AppLocale;
}): Promise<{ status: number; data: unknown }> {
  try {
    const { status, data } = await withSession((headers) =>
      communityCaresServerInstance.post<unknown>("/routes", body, {
        headers,
        timeout: ROUTE_TIMEOUT_MS,
      })
    );
    return { status, data };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(`Unable to draw the route /postRoute: ${error.response?.status ?? error.code}`);
    }
    throw error;
  }
}

export interface RankingEntry {
  position: number;
  nickname: string;
  points: number;
}

// me is null when the person has no public points in the month; position is
// null while the month has fewer people than minimumUsers.
export interface RankingMonth {
  month: string;
  available: boolean;
  top: RankingEntry[];
  me: { position: number | null; points: number } | null;
}

export interface RankingProfile {
  optIn: boolean;
  nickname: string | null;
  nicknameChangeOn: string | null;
  eligibleOn: string | null;
  textVersion: string | null;
}

export interface RankingResponse {
  minimumUsers: number;
  profile: RankingProfile;
  months: RankingMonth[];
}

export interface NicknameResponse {
  nickname: string;
  nicknameChangeOn: string | null;
}

// A refusal that the screen explains to the person: code is the server code
// (nickname_taken, ranking_account_too_new...) and date the day it names.
export class RankingRefusedError extends Error {
  constructor(
    readonly code: string,
    readonly date: string | null
  ) {
    super(code);
    this.name = "RankingRefusedError";
  }
}

function refusal(error: unknown): RankingRefusedError | null {
  if (!axios.isAxiosError(error)) return null;
  const status = error.response?.status;
  if (status !== 400 && status !== 409) return null;
  const data = error.response?.data as
    | { code?: unknown; nicknameChangeOn?: unknown; eligibleOn?: unknown }
    | undefined;
  if (typeof data?.code !== "string") return null;
  const date = [data.nicknameChangeOn, data.eligibleOn].find(
    (value): value is string => typeof value === "string"
  );
  return new RankingRefusedError(data.code, date ?? null);
}

// The axios error holds the request body with the nickname, and ADR-002 keeps
// nicknames out of the logs, so only the status reaches the log.
function rankingFailure(operation: string, error: unknown): unknown {
  const refused = refusal(error);
  if (refused) return refused;
  if (axios.isAxiosError(error)) {
    console.error(`Unable to ${operation}: ${error.response?.status ?? error.code}`);
  }
  return error;
}

export async function getRanking(): Promise<RankingResponse> {
  try {
    const response = await withSession((headers) =>
      communityCaresServerInstance.get<RankingResponse>("/me/ranking", { headers })
    );
    return response.data;
  } catch (error) {
    throw rankingFailure("read the ranking /getRanking", error);
  }
}

export async function putNickname(nickname: string): Promise<NicknameResponse> {
  try {
    const response = await withSession((headers) =>
      communityCaresServerInstance.put<NicknameResponse>("/me/nickname", { nickname }, { headers })
    );
    return response.data;
  } catch (error) {
    throw rankingFailure("save the nickname /putNickname", error);
  }
}

// An opt-in names the consent text that the sheet showed. The opt-out sends
// the same version, and the server accepts an opt-out with any version.
export async function putRankingConsent(optIn: boolean): Promise<void> {
  try {
    await withSession((headers) =>
      communityCaresServerInstance.put(
        "/me/ranking/consent",
        { opt_in: optIn, text_version: RANKING_TEXT_VERSION },
        { headers }
      )
    );
  } catch (error) {
    throw rankingFailure("save the ranking choice /putRankingConsent", error);
  }
}
