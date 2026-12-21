import * as SecureStore from "expo-secure-store";
import { errorName } from "./error-name";
import * as interfaces from "@interfaces/index";

export const GITHUB_TOKEN_KEY = "github-oauth-token";

// Builds before GITHUB_TOKEN_KEY saved the Community Cares server JWT under
// this key and sent it to api.github.com as a GitHub token.
const LEGACY_TOKEN_KEY = "github-token";

export async function removeLegacyToken(): Promise<void> {
  await SecureStore.deleteItemAsync(LEGACY_TOKEN_KEY);
}

// The server reads /user and /user/emails. "user" would also let the token on
// the device change the GitHub profile.
export const GITHUB_SCOPES = ["read:user", "user:email"];

// access_token in the server answer is the Community Cares server JWT. Only
// the GitHub token in provider.access_token may go to api.github.com.
export async function saveGithubToken(
  data?: interfaces.SuccessGithubResponseProps
): Promise<void> {
  const githubToken = data?.provider?.access_token;
  if (githubToken) {
    await SecureStore.setItemAsync(GITHUB_TOKEN_KEY, githubToken);
  } else {
    // A sign-in without a GitHub token must not leave the previous session on
    // the device.
    await SecureStore.deleteItemAsync(GITHUB_TOKEN_KEY);
  }
}

// The launch screen signs the user in when the token exists, so the logout
// must not finish while the token is still on the device.
export async function deleteGithubToken(attempts = 2): Promise<boolean> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      await SecureStore.deleteItemAsync(GITHUB_TOKEN_KEY);
    } catch (error) {
      console.error("Unable to delete the GitHub token", errorName(error));
    }
    try {
      if ((await SecureStore.getItemAsync(GITHUB_TOKEN_KEY)) === null) {
        return true;
      }
    } catch (error) {
      console.error("Unable to read the GitHub token", errorName(error));
    }
  }
  return false;
}
