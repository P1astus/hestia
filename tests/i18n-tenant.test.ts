import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { format, tenantMoney, tenantSlot, tenantStrings } from "@/lib/i18n/tenant";

import { TenantLanguageContext, useTenantT } from "@/lib/i18n/use-locale";
import { builtinSeed } from "@/lib/seed";

function LocalizedTitle() {
  const { t, locale } = useTenantT();
  return createElement("h1", { lang: locale }, t("yourHome"));
}

const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

describe("tenant translations", () => {
  const { en, pl } = tenantStrings;

  it("uses the same keys in English and Polish", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort());
  });

  it.each(Object.entries(en) as [keyof typeof en, string][])("%s has nonempty translations with matching placeholders", (key, english) => {
    const polish = pl[key];
    expect(english.trim()).not.toBe("");
    expect(polish.trim()).not.toBe("");
    expect(placeholders(english)).toEqual(placeholders(polish));
  });

  it("inserts template values without interpreting text inside those values", () => {
    expect(format(pl.shareDetails, { company: "Firma {name}" })).toContain("Firma {name}");
  });

  it("uses a Polish weekday and Berlin local time for visits", () => {
    const appointment = "2026-06-07T22:30:00Z";
    expect(tenantSlot(appointment, "pl")).toMatchObject({ shortDay: "pon.", time: "0:30" });
    expect(tenantSlot(appointment, "en")).toMatchObject({ shortDay: "Mon", time: "00:30" });
  });

  it.each([
    ["p_kasia", "pl", "Twój dom"],
    ["p_lena", "en", "Your home"],
  ])("uses the seed language for %s when there is no cookie", (id, locale, title) => {
    const person = builtinSeed().people.find((tenant) => tenant.id === id);
    expect(person).toBeDefined();
    const html = renderToStaticMarkup(createElement(
      TenantLanguageContext.Provider,
      { value: person?.language },
      createElement(LocalizedTitle),
    ));
    expect(html).toBe(`<h1 lang="${locale}">${title}</h1>`);
  });

  it("formats euro amounts in the selected language", () => {
    expect(tenantMoney(12.5, "pl")).toMatch(/^12,50\s€$/);
    expect(tenantMoney(12.5, "en")).toBe("€12.50");
  });
});
