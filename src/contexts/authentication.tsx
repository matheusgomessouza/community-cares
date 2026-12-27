import { createContext, useEffect, useState } from "react";
import * as interfaces from "../interfaces";
import * as Services from "@services/index";
import { removeLegacyToken, saveGithubToken } from "@services/github-auth";
import { errorName } from "@services/error-name";
import { clearSession, onSessionChange, saveSession } from "@services/session";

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

  // The map writes the GitHub profile only when GitHub answers. A Google
  // sign-in gets no GitHub profile, so the profile of the previous account
  // stayed on the profile screen.
  useEffect(() => onSessionChange(() => setProfileInfo(undefined)), []);

  // The provider wraps every route, so a launch by deep link that skips the
  // index screen also removes the old token.
  useEffect(() => {
    removeLegacyToken().catch((error) =>
      console.error("Unable to remove the old GitHub token", errorName(error))
    );
  }, []);

  async function codeExchange(
    code: string,
    codeVerifier: string,
    adultTextVersion: string
  ): Promise<void> {
    try {
      setIsAuthenticating(true);
      const response = await Services.CommunityCaresService.postAuthenticateUser(
        code,
        codeVerifier,
        adultTextVersion
      );
      // The old server session goes first. If the app stops between the 2
      // writes below, the device keeps a GitHub token without a session,
      // and the launch screen removes it. It never keeps an old session
      // beside the new GitHub token.
      if (!(await clearSession())) {
        setShowSignInError(true);
        return;
      }
      await saveGithubToken(response.data);
      if (await saveSession(response.data)) {
        setIsUserAuthenticated(true);
      } else {
        setShowSignInError(true);
      }
    } catch {
      // postAuthenticateUser logs the status; the error object holds the
      // OAuth code, so it stays out of the log.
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
