import { RANKING_TEXT_VERSION, legalUrl } from "@constants/legal";
import { joinBlockedUntil, localIsoDate, monthName, monthTitle } from "@hooks/useRanking";
import { translate, type AppLocale, type MessageKey } from "@i18n/index";

jest.mock("@services/index", () => ({ CommunityCaresService: {} }));
jest.mock("@services/events", () => ({ appEvents: { onUnlock: () => () => undefined } }));
jest.mock("@services/session", () => ({ SessionExpiredError: class extends Error {} }));

const tr = (locale: AppLocale) => (key: MessageKey, params?: Record<string, string | number>) =>
  translate(locale, key, params);

describe("legal constants", () => {
  // The server accepts only the versions in RANKING_TEXT_VERSIONS
  // (community-cares-server api/lib/legal-versions.ts).
  it("names the consent text that the server accepts", () => {
    expect(RANKING_TEXT_VERSION).toBe("2026-12-22");
  });

  it("opens the website pages of the app language", () => {
    expect(legalUrl("pt-BR", "privacy")).toBe("https://community-cares-web.vercel.app/privacy");
    expect(legalUrl("pt-BR", "terms")).toBe("https://community-cares-web.vercel.app/terms");
    expect(legalUrl("en", "privacy")).toBe("https://community-cares-web.vercel.app/en/privacy");
    expect(legalUrl("en", "terms")).toBe("https://community-cares-web.vercel.app/en/terms");
  });
});

describe("joinBlockedUntil", () => {
  it("lets the person join on the eligible day and after it", () => {
    expect(joinBlockedUntil("2026-12-22", "2026-12-22")).toBeNull();
    expect(joinBlockedUntil("2026-11-01", "2026-12-22")).toBeNull();
  });

  it("gives the eligible day while it is in the future", () => {
    expect(joinBlockedUntil("2026-12-23", "2026-12-22")).toBe("2026-12-23");
  });

  it("blocks without a day when GitHub sent no creation date", () => {
    expect(joinBlockedUntil(null, "2026-12-22")).toBe("");
  });
});

describe("localIsoDate", () => {
  it("uses the calendar day of the device with 2 digits for month and day", () => {
    expect(localIsoDate(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
    expect(localIsoDate(new Date(2026, 11, 22, 0, 1))).toBe("2026-12-22");
  });
});

describe("month names", () => {
  it("titles the month with a capital letter in both languages", () => {
    expect(monthTitle(tr("pt-BR"), "2026-12")).toBe("Dezembro de 2026");
    expect(monthTitle(tr("en"), "2027-01")).toBe("January 2027");
  });

  it("keeps the month in lower case inside a Portuguese sentence", () => {
    expect(monthName(tr("pt-BR"), "2026-03")).toBe("março");
    expect(monthName(tr("en"), "2026-03")).toBe("March");
  });
});

describe("consent text", () => {
  // SOT projects/community-cares/legal/consentimento-ranking.md, version
  // 2026-12-22. A change here needs a new RANKING_TEXT_VERSION.
  it("shows the approved English text word for word", () => {
    const t = tr("en");
    expect(t("consent.title")).toBe("Join the monthly ranking");
    expect(t("consent.body")).toBe(
      "When you turn the ranking on, your nickname, your points and your position become visible to everyone signed in to the Community Cares app."
    );
    expect(t("consent.item1")).toBe(
      "Achievements tied to aid places stay private and do not count points."
    );
    expect(t("consent.item2")).toBe(
      "You can turn the ranking off whenever you want, in the profile. When you turn it off, you leave the rankings of the current month and of past months at once."
    );
    expect(t("consent.item3")).toBe(
      "We keep the date, the time and the version of this text as a record of your consent."
    );
    expect(`${t("consent.learnMore")}${t("legal.privacy")}${t("consent.learnMoreSuffix")}`).toBe(
      "Learn more in the Privacy Policy."
    );
    expect(t("consent.accept")).toBe("Turn on the ranking");
    expect(t("consent.decline")).toBe("Not now");
  });

  it("shows the approved Portuguese buttons", () => {
    const t = tr("pt-BR");
    expect(t("consent.accept")).toBe("Ligar o ranking");
    expect(t("consent.decline")).toBe("Agora não");
  });
});
