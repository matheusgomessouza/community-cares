import axios from "axios";
import {
  getAccessToken,
  getRefreshToken,
  saveSession,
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

let refreshing: Promise<string> | null = null;

// The server rotates the refresh token: a 2nd refresh with the same token
// gets 401 and would end the session. Parallel 401s share 1 refresh.
function refreshAccessToken(): Promise<string> {
  refreshing ??= (async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) throw new SessionExpiredError();
      let response;
      try {
        response = await communityCaresServerInstance.post<ServerSession>("/auth/refresh", {
          refresh_token: refreshToken,
        });
      } catch (error) {
        if (isUnauthorized(error)) throw new SessionExpiredError();
        throw error;
      }
      if (!(await saveSession(response.data))) throw new SessionExpiredError();
      return response.data.access_token;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function withSession<T>(
  call: (headers: { Authorization: string }) => Promise<T>
): Promise<T> {
  const accessToken = await getAccessToken();
  if (accessToken) {
    try {
      return await call({ Authorization: `Bearer ${accessToken}` });
    } catch (error) {
      if (isAccountMissing(error)) throw new SessionExpiredError();
      // The access token lives 15 minutes; any other error is real.
      if (!isUnauthorized(error)) throw error;
    }
  }
  const freshToken = await refreshAccessToken();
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
