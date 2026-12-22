import { useContext } from "react";
import { Alert } from "react-native";

import AuthenticationContext from "@contexts/authentication";
import { useI18n } from "@i18n/index";
import { appEvents } from "@services/events";
import { showSignIn } from "@services/navigation";
import { clearSession } from "@services/session";

export function useSignInAgain() {
  const { setIsUserAuthenticated } = useContext(AuthenticationContext);
  const { t } = useI18n();

  // The launch screen opens the map while a refresh token is on the device,
  // so the app leaves only after the tokens are gone.
  async function signInAgain() {
    appEvents.clear();
    if (!(await clearSession())) {
      Alert.alert(t("achievements.clearFailedTitle"), t("achievements.clearFailedBody"), [
        { text: t("common.close"), style: "cancel" },
        { text: t("common.retry"), onPress: signInAgain },
      ]);
      return;
    }
    setIsUserAuthenticated(false);
    showSignIn();
  }

  return signInAgain;
}
