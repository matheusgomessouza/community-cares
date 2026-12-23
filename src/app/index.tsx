import { useContext, useEffect, useState } from "react";
import { Redirect } from "expo-router";

import AuthenticationContext from "@contexts/authentication";
import { deleteGithubToken } from "@services/github-auth";
import { getRefreshToken } from "@services/session";
import { errorName } from "@services/error-name";

export default function LaunchScreen() {
  const { isUserAuthenticated } = useContext(AuthenticationContext);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  async function getUserToken() {
    try {
      const session = await getRefreshToken();
      if (!session) {
        // Builds before ADR-002 kept only the GitHub token. Those users sign
        // in again once, with the 18+ confirmation, to get a server session.
        await deleteGithubToken();
      }
      setHasToken(!!session);
    } catch (error) {
      console.error("Error retrieving token:", errorName(error));
    } finally {
      setIsLoading(false);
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
