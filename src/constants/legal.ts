import type { AppLocale } from "@i18n/index";

// The server accepts only the 18+ text versions that it knows
// (community-cares-server api/lib/legal-versions.ts). A new text of the
// sign-in confirmation needs a new version on both sides.
export const ADULT_TEXT_VERSION = "2026-12-19";

// The consent sheet shows the ranking text of this version word for word
// (SOT projects/community-cares/legal/consentimento-ranking.md). The server
// stores the version with each consent, so a changed text needs a new
// version here and in RANKING_TEXT_VERSIONS on the server.
export const RANKING_TEXT_VERSION = "2026-12-22";

const SITE_URL = "https://community-cares-web.vercel.app";

export type LegalDocument = "privacy" | "terms";

// The website serves Portuguese without a prefix and English under /en.
export function legalUrl(locale: AppLocale, document: LegalDocument): string {
  return `${SITE_URL}${locale === "en" ? "/en" : ""}/${document}`;
}
