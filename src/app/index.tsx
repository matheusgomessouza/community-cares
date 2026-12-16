import { useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";

import SignInScreen from "./signin";
import MapScreen from "./map";
import AuthenticationContext from "@contexts/authentication";
import { GITHUB_TOKEN_KEY } from "@services/github-auth";

export default function Redirect() {
  const { isUserAuthenticated } = useContext(AuthenticationContext);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  async function getUserToken() {
    try {
      const response = await SecureStore.getItemAsync(GITHUB_TOKEN_KEY);
      setHasToken(!!response);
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
