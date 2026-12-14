import { createContext, useEffect, useState } from "react";
import * as interfaces from "../interfaces";
import * as SecureStore from "expo-secure-store";
import * as Services from "@services/index";
import {
  GITHUB_TOKEN_KEY,
  removeLegacyToken,
  saveGithubToken,
} from "@services/github-auth";

const AuthenticationContext =
  createContext<interfaces.AuthenticationContextProps>(
    {} as interfaces.AuthenticationContextProps
  );

export function AuthenticationProvider({
  children,
}: interfaces.AuthenticationProviderProps) {
  const [isUserAuthenticated, setIsUserAuthenticated] =
    useState<boolean>(false);
  const [showSignInError, setShowSignInError] = useState<boolean>(false);
  const [profileData, setProfileInfo] = useState<
    interfaces.UserDataProps | undefined
  >({} as interfaces.UserDataProps | undefined);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);

  // The provider wraps every route, so a launch by deep link that skips the
  // index screen also removes the old token.
  useEffect(() => {
    removeLegacyToken().catch((error) =>
      console.error("Unable to remove the old GitHub token", error)
    );
  }, []);

  async function codeExchange(code: string, codeVerifier: string): Promise<void> {
    try {
      setIsAuthenticating(true);
      const response =
        await Services.CommunityCaresService.postAuthenticateUser(code, codeVerifier);
      await saveGithubToken(response?.data);

      const savedToken = await SecureStore.getItemAsync(GITHUB_TOKEN_KEY);
      if (savedToken) setIsUserAuthenticated(true);
    } catch (error) {
      setIsAuthenticating(false);
      console.error(
        "Unable to perform code exchange with Community Cares server",
        error
      );
      setShowSignInError(true);
    } finally {
      setIsAuthenticating(false);
    }
  }

  return (
    <AuthenticationContext.Provider
      value={{
        profileData,
        setProfileInfo,
        isUserAuthenticated,
        setIsUserAuthenticated,
        showSignInError,
        setShowSignInError,
        codeExchange,
        isAuthenticating,
        setIsAuthenticating,
      }}
    >
      {children}
    </AuthenticationContext.Provider>
  );
}

export default AuthenticationContext;
