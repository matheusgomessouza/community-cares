import { useContext, useEffect, useState } from "react";
import { Redirect } from "expo-router";

import AuthenticationContext from "@contexts/authentication";
import LaunchContext from "@contexts/launch";
import { clearSession, getRefreshToken } from "@services/session";
import { errorName } from "@services/error-name";

export default function LaunchScreen() {
  const { isUserAuthenticated } = useContext(AuthenticationContext);
  const { markReady } = useContext(LaunchContext);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  async function getUserToken() {
    try {
      const session = await getRefreshToken();
      if (!session) {
        // Builds before ADR-002 kept only the GitHub token, and a write that
        // stops halfway can keep an access token. Without a refresh token the
        // user signs in again, so no other token may stay on the device.
        await clearSession();
      }
      setHasToken(!!session);
    } catch (error) {
      console.error("Error retrieving token:", errorName(error));
    } finally {
      setIsLoading(false);
      markReady();
    }
  }

  useEffect(() => {
    getUserToken();
  }, [isUserAuthenticated]);

  if (isLoading) {
    return null;
  }
  // A screen drawn here would stay under the next route: the map of the
  // launch and the map of the sign-in were both mounted, each with its own
  // filter sheet. The redirect replaces this route.
  return <Redirect href={hasToken ? "/map" : "/signin"} />;
}
