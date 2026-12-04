import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageContext, localized } from "@/lib/i18n/locale";
import { partnerStrings, usePartnerT } from "@/lib/i18n/partner";
import { tenantPlural } from "@/lib/i18n/tenant";

const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

describe("partner and job translations", () => {
  const { en, pl } = partnerStrings;

  it("uses the same keys in English and Polish", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort());
  });

  it.each(Object.entries(en) as [keyof typeof en, string][])("%s has nonempty translations with matching placeholders", (key, english) => {
    expect(english.trim()).not.toBe("");
    expect(pl[key].trim()).not.toBe("");
    expect(placeholders(english)).toEqual(placeholders(pl[key]));
  });

  it.each([
    [1, "1 opinia"],
    [2, "2 opinie"],
    [5, "5 opinii"],
    [12, "12 opinii"],
    [22, "22 opinie"],
  ])("formats a Polish review count of %i", (count, label) => {
    function ReviewCount() {
      const { t, locale } = usePartnerT();
      return createElement("span", null, t(`reviews_${tenantPlural(locale, count)}`, { count }));
    }

    expect(renderToStaticMarkup(createElement(
      LanguageContext.Provider,
      { value: "pl" },
      createElement(ReviewCount),
    ))).toBe(`<span>${label}</span>`);
  });

  it("uses Polish server text when available and preserves the English fallback", () => {
    expect(localized("pl", "Leaking tap", "Cieknący kran")).toBe("Cieknący kran");
    expect(localized("pl", "Leaking tap", undefined)).toBe("Leaking tap");
    expect(localized("en", "Leaking tap", "Cieknący kran")).toBe("Leaking tap");
  });
});
