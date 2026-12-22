// The GitHub sign-in returns to community-cares://?code=...&state=..., and
// expo-auth-session reads that link itself. expo-router also turns every
// incoming link into a navigation, so it stacked the launch screen over the
// sign-in, and Back on the map then went to a 2nd sign-in. A falsy return
// keeps the current screen.
const AUTH_CALLBACK = [/[?&]code=[^&]+/, /[?&]state=[^&]+/];

export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  // A cold start through the callback has no sign-in screen to keep, so the
  // launch screen decides as usual.
  if (!initial && AUTH_CALLBACK.every((pattern) => pattern.test(path))) return null;
  return path;
}
