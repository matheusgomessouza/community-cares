import { useEffect, useState } from "react";

import { errorName } from "@services/error-name";
import { getRefreshToken } from "@services/session";

// null while the device storage answers. An incoming link can open any screen
// without the launch screen, so a screen cannot assume a session.
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    getRefreshToken()
      .catch((error: unknown) => {
        console.error("Unable to read the session", errorName(error));
        return null;
      })
      .then((token) => {
        if (active) setSignedIn(!!token);
      });
    return () => {
      active = false;
    };
  }, []);

  return signedIn;
}
