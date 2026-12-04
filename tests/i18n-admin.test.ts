import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TicketTimeline } from "@/app/admin/_components/ticket-timeline";
import { adminStrings, useAdminT } from "@/lib/i18n/admin";
import { format, LanguageContext } from "@/lib/i18n/locale";
import type { TicketEvent } from "@/types";
import { tenantPlural } from "@/lib/i18n/tenant";

const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

function OperationsName() {
  const { t } = useAdminT();
  return createElement("h1", null, t("operationsName"));
}

describe("operations translations", () => {
  const { en, pl } = adminStrings;

  it("uses the same keys in English and Polish", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort());
  });

  it.each(Object.keys(en) as (keyof typeof en)[])("%s has nonempty translations with matching placeholders", (key) => {
    expect(en[key].trim()).not.toBe("");
    expect(pl[key].trim()).not.toBe("");
    expect(placeholders(en[key])).toEqual(placeholders(pl[key]));
  });

  it.each([
    [1, "1 ocena"],
    [2, "2 oceny"],
    [5, "5 ocen"],
    [12, "12 ocen"],
    [22, "22 oceny"],
  ])("inflects the Polish review count %i", (count, label) => {
    const key = `reviewsAbove6_${tenantPlural("pl", count)}` as const;
    expect(format(pl[key], { count, score: "0,75" })).toBe(`${label} powyżej 6 · wynik 0,75`);
  });

  it.each([
    ["en", "Hestia Operations"],
    ["pl", "Hestia Operacje"],
  ] as const)("uses the %s locale for the operations name", (locale, title) => {
    const html = renderToStaticMarkup(createElement(
      LanguageContext.Provider,
      { value: locale },
      createElement(OperationsName),
    ));
    expect(html).toBe(`<h1>${title}</h1>`);
  });
  it("renders Polish event text and dates with a fallback for older events", () => {
    const events: TicketEvent[] = [
      { at: "2026-06-07T22:30:00Z", actor: "admin", type: "booked",
        message: "Appointment confirmed", message_pl: "Potwierdzono wizytę" },
      { at: "2026-06-07T22:29:00Z", actor: "tenant", type: "reported",
        message: "Legacy report" },
    ];
    const html = renderToStaticMarkup(createElement(
      LanguageContext.Provider,
      { value: "pl" },
      createElement(TicketTimeline, { events }),
    ));
    expect(html).toContain("Umówiono wizytę");
    expect(html).toContain("Potwierdzono wizytę");
    expect(html).toContain("pon. 8 cze, 00:30");
    expect(html).toContain("Zarządca");
    expect(html).toContain("Legacy report");
    expect(html).not.toContain("Appointment confirmed");
  });
});
