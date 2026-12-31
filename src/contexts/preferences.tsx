import { createContext, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { errorName } from "@services/error-name";
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type LanguagePreference,
  type Preferences,
  type ThemePreference,
} from "@services/preferences";

export interface PreferencesContextValue extends Preferences {
  setLanguage: (language: LanguagePreference) => void;
  setTheme: (theme: ThemePreference) => void;
}

// Without a provider the app follows the device, which is the default choice.
const PreferencesContext = createContext<PreferencesContextValue>({
  ...DEFAULT_PREFERENCES,
  setLanguage: () => undefined,
  setTheme: () => undefined,
});

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const current = useRef<Preferences>(DEFAULT_PREFERENCES);
  // Writes run one after the other, so a fast double tap cannot store the
  // older choice last.
  const writes = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let active = true;
    void loadPreferences().then((stored) => {
      if (!active) return;
      current.current = stored;
      setPreferences(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  const update = useCallback((change: Partial<Preferences>) => {
    const next = { ...current.current, ...change };
    current.current = next;
    setPreferences(next);
    writes.current = writes.current
      .then(() => savePreferences(next))
      .catch((error: unknown) => console.error("Unable to save the preferences", errorName(error)));
  }, []);

  const value = useMemo<PreferencesContextValue>(
    () => ({
      ...(preferences ?? DEFAULT_PREFERENCES),
      setLanguage: (language) => update({ language }),
      setTheme: (theme) => update({ theme }),
    }),
    [preferences, update],
  );

  // The native splash stays up until the stored choice is known, so the first
  // screen does not show in one language or theme and then switch.
  if (preferences === null) return null;

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export default PreferencesContext;
