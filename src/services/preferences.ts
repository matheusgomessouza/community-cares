import * as SecureStore from "expo-secure-store";

import type { AppLocale } from "@i18n/index";
import { errorName } from "@services/error-name";

export type LanguagePreference = "auto" | AppLocale;
export type ThemePreference = "auto" | "light" | "dark";

export interface Preferences {
  language: LanguagePreference;
  theme: ThemePreference;
}

export const DEFAULT_PREFERENCES: Preferences = { language: "auto", theme: "auto" };

const PREFERENCES_KEY = "preferences";
const LANGUAGES: readonly LanguagePreference[] = ["auto", "pt-BR", "en"];
const THEMES: readonly ThemePreference[] = ["auto", "light", "dark"];

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

// A value from an older or newer app version falls back field by field, so one
// unknown theme does not also reset the language.
export async function loadPreferences(): Promise<Preferences> {
  try {
    const raw = await SecureStore.getItemAsync(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const stored: unknown = JSON.parse(raw);
    if (typeof stored !== "object" || stored === null) return DEFAULT_PREFERENCES;
    const { language, theme } = stored as Record<string, unknown>;
    return {
      language: pick(language, LANGUAGES, DEFAULT_PREFERENCES.language),
      theme: pick(theme, THEMES, DEFAULT_PREFERENCES.theme),
    };
  } catch (error) {
    console.error("Unable to read the preferences", errorName(error));
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(preferences: Preferences): Promise<void> {
  await SecureStore.setItemAsync(PREFERENCES_KEY, JSON.stringify(preferences));
}
