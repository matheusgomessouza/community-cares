import { router } from "expo-router";

// expo-router 6 `navigate` pushes a new screen unless the target is the
// current one. A sign-out that only replaced the top screen left the map of
// the previous account mounted under the sign-in, with its location watcher
// and its filter sheet. The stack goes back to 1 screen first.
export function showSignIn() {
  if (router.canDismiss()) router.dismissAll();
  router.replace("/signin");
}
