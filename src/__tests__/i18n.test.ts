import { resolveLocale, translate } from "@i18n/index";
import { en } from "@i18n/en";
import { ptBR } from "@i18n/pt-BR";

describe("resolveLocale", () => {
  it("picks pt-BR for any Portuguese device language", () => {
    expect(resolveLocale([{ languageCode: "pt" }])).toBe("pt-BR");
  });

  it("follows the device preference order", () => {
    expect(resolveLocale([{ languageCode: "es" }, { languageCode: "pt" }])).toBe("pt-BR");
    expect(resolveLocale([{ languageCode: "en" }, { languageCode: "pt" }])).toBe("en");
  });

  it("falls back to English for unsupported or missing languages", () => {
    expect(resolveLocale([{ languageCode: "de" }])).toBe("en");
    expect(resolveLocale([{ languageCode: null }])).toBe("en");
    expect(resolveLocale([])).toBe("en");
  });
});

describe("translate", () => {
  it("fills named parameters", () => {
    expect(translate("en", "profile.achievementsCount", { done: 5, total: 15 })).toBe("5 of 15");
    expect(translate("pt-BR", "profile.achievementsCount", { done: 5, total: 15 })).toBe("5 de 15");
  });

  it("keeps a placeholder that has no value", () => {
    expect(translate("en", "profile.achievementsCount", { done: 1 })).toBe("1 of {total}");
  });
});

describe("message catalogs", () => {
  it("have the same keys and no empty text", () => {
    expect(Object.keys(ptBR).sort()).toEqual(Object.keys(en).sort());
    for (const value of [...Object.values(en), ...Object.values(ptBR)]) {
      expect(value.trim()).not.toBe("");
    }
  });

  it("use the same placeholders in both languages", () => {
    const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(placeholders(ptBR[key])).toEqual(placeholders(en[key]));
    }
  });
});
