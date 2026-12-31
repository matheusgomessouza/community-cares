import { useContext, useMemo } from "react";
import { useLocales, type Locale as DeviceLocale } from "expo-localization";

import PreferencesContext from "@contexts/preferences";

import { en, type MessageKey } from "./en";
import { ptBR } from "./pt-BR";

export type AppLocale = "en" | "pt-BR";
export type { MessageKey };

const messages: Record<AppLocale, Record<MessageKey, string>> = {
  en,
  "pt-BR": ptBR,
};

// The device list is ordered by user preference, so the first supported
// language wins. A phone set to "es, pt" shows Portuguese, not English.
export function resolveLocale(
  deviceLocales: Pick<DeviceLocale, "languageCode">[],
): AppLocale {
  for (const { languageCode } of deviceLocales) {
    if (languageCode === "pt") return "pt-BR";
    if (languageCode === "en") return "en";
  }
  return "en";
}

export function translate(
  locale: AppLocale,
  key: MessageKey,
  params?: Record<string, string | number>,
): string {
  const template = messages[locale][key];
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function useI18n() {
  const deviceLocales = useLocales();
  const { language } = useContext(PreferencesContext);
  const locale = language === "auto" ? resolveLocale(deviceLocales) : language;
  return useMemo(
    () => ({
      locale,
      t: (key: MessageKey, params?: Record<string, string | number>) =>
        translate(locale, key, params),
      // Noon local time keeps the same calendar day in every time zone; a bare
      // date parses as UTC midnight and shows the day before in Brazil.
      formatDate: (isoDate: string) =>
        new Date(`${isoDate}T12:00:00`).toLocaleDateString(locale),
    }),
    [locale],
  );
}
