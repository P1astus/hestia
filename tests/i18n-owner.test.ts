import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { format, LanguageContext } from "@/lib/i18n/locale";
import { ownerErrorMessage, ownerStrings, useOwnerT } from "@/lib/i18n/owner";
import { tenantPlural } from "@/lib/i18n/tenant";

function HomeCount({ count }: { count: number }) {
  const { t, locale } = useOwnerT();
  return createElement("span", { lang: locale }, t(`homes_${tenantPlural(locale, count)}`, { count }));
}

const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

describe("owner translations", () => {
  const { en, pl } = ownerStrings;

  it("uses the same keys in English and Polish", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort());
  });

  it.each(Object.keys(en) as (keyof typeof en)[])("%s has nonempty translations with matching placeholders", (key) => {
    expect(en[key].trim()).not.toBe("");
    expect(pl[key].trim()).not.toBe("");
    expect(placeholders(en[key])).toEqual(placeholders(pl[key]));
  });

  it.each([
    [0, "0 mieszkań"],
    [1, "1 mieszkanie"],
    [2, "2 mieszkania"],
    [5, "5 mieszkań"],
    [12, "12 mieszkań"],
    [22, "22 mieszkania"],
  ])("formats the Polish home count %s", (count, label) => {
    const html = renderToStaticMarkup(createElement(
      LanguageContext.Provider,
      { value: "pl" },
      createElement(HomeCount, { count }),
    ));
    expect(html).toBe(`<span lang="pl">${label}</span>`);
  });

  it("keeps English as the default and preserves English plurals", () => {
    expect(renderToStaticMarkup(createElement(HomeCount, { count: 1 }))).toBe('<span lang="en">1 home</span>');
    expect(renderToStaticMarkup(createElement(HomeCount, { count: 2 }))).toBe('<span lang="en">2 homes</span>');
  });

  it("preserves names and claims inside translated sentences", () => {
    expect(format(pl.tenantWrote, { tenant: "Anna Kowalska", claim: "Pękł {element}" }))
      .toBe("Anna Kowalska: „Pękł {element}”");
  });

  it("localizes client timeout errors and preserves Polish API detail", () => {
    const timeout = new Error("The request timed out");
    expect(ownerErrorMessage("pl", timeout)).toBe(pl.requestTimedOut);
    expect(ownerErrorMessage("en", timeout)).toBe(timeout.message);
    const apiError = new Error("Wycena wymaga ponownego przeliczenia");
    expect(ownerErrorMessage("pl", apiError)).toBe(apiError.message);
  });
});
