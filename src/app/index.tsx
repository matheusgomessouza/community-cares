import { useContext, useEffect, useState } from "react";

import SignInScreen from "./signin";
import MapScreen from "./map";
import AuthenticationContext from "@contexts/authentication";
import { deleteGithubToken } from "@services/github-auth";
import { getRefreshToken } from "@services/session";

export default function Redirect() {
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
      console.error("Error retrieving token:", error);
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
  return hasToken ? <MapScreen /> : <SignInScreen />;
}
