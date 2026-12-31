import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";

import { legalUrl, type LegalDocument } from "@constants/legal";
import type { AppLocale } from "@i18n/index";

// openBrowserAsync throws when the device has no browser that supports the
// in-app tab, and on iOS when another browser tab is open. The system
// browser is the fallback, so the link never does nothing.
export async function openLegalDocument(
  locale: AppLocale,
  document: LegalDocument,
  controlsColor: string,
) {
  const url = legalUrl(locale, document);
  try {
    await WebBrowser.openBrowserAsync(url, { controlsColor });
  } catch {
    await Linking.openURL(url).catch(() => undefined);
  }
}
