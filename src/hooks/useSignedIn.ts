import { useEffect, useState } from "react";

import { errorName } from "@services/error-name";
import { getRefreshToken, onSessionSettled } from "@services/session";

// null while the device storage answers. An incoming link can open any screen
// without the launch screen, so a screen cannot assume a session. A sign-in or
// a sign-out on another screen reads the storage again, and only the last read
// sets the value.
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    let latest = 0;
    const read = () => {
      const ticket = ++latest;
      getRefreshToken()
        .catch((error: unknown) => {
          console.error("Unable to read the session", errorName(error));
          return null;
        })
        .then((token) => {
          if (active && ticket === latest) setSignedIn(!!token);
        });
    };
    read();
    const stop = onSessionSettled(read);
    return () => {
      active = false;
      stop();
    };
  }, []);

  return signedIn;
}
