import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatLateBy } from "@/components/deadline-chip";
import { PhotoStrip } from "@/components/photo-strip";
import { RepairProgress } from "@/components/repair-progress";
import { StatusPill } from "@/components/status-pill";
import { Timeline } from "@/components/timeline";
import { LanguageContext, type Locale } from "@/lib/i18n/locale";
import { sharedStrings } from "@/lib/i18n/shared";

const placeholders = (value: string) =>
  [...value.matchAll(/\{(\w+)\}/g)].map(([, name]) => name).sort();

function renderIn(locale: Locale, component: ReactNode) {
  return renderToStaticMarkup(createElement(LanguageContext.Provider, { value: locale }, component));
}

describe("shared translations", () => {
  const { en, pl } = sharedStrings;

  it("uses the same keys in English and Polish", () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(pl).sort());
  });

  it.each(Object.entries(en) as [keyof typeof en, string][])("%s has nonempty translations with matching placeholders", (key, english) => {
    expect(english.trim()).not.toBe("");
    expect(pl[key].trim()).not.toBe("");
    expect(placeholders(english)).toEqual(placeholders(pl[key]));
  });

  it.each([
    [1, "1 h"],
    [2, "2 h"],
    [5, "5 h"],
    [48, "2 dni"],
    [120, "5 dni"],
    [528, "22 dni"],
  ])("formats %s late hours in Polish", (hours, expected) => {
    expect(formatLateBy(hours * 3_600_000, "pl")).toBe(expected);
  });

  it("uses the selected language for statuses and default repair progress", () => {
    const status = createElement(StatusPill, { status: "scheduled" });
    const progress = createElement(RepairProgress, { status: "scheduled" });
    expect(renderIn("pl", status)).toContain("Umówione");
    expect(renderIn("pl", progress)).toContain('aria-label="Krok 3 z 6: Umówiono"');
    expect(renderIn("en", status)).toContain("Scheduled");
    expect(renderIn("en", progress)).toContain('aria-label="Step 3 of 6: Booked"');
  });

  it("keeps the supplied repair progress labels", () => {
    const progress = createElement(RepairProgress, {
      status: "reported",
      labels: ["Przyjęte", "Wybrane", "Umówione", "Gotowe", "Faktura", "Opłacone"],
      progressLabel: (step, total, label) => `${step}/${total} · ${label}`,
    });
    expect(renderIn("pl", progress)).toContain('aria-label="1/6 · Przyjęte"');
  });

  it("localizes photo alt text and retains the caller’s group label", () => {
    const photos = createElement(PhotoStrip, { ids: ["one"], label: "Before" });
    expect(renderIn("pl", photos)).toContain('alt="Zdjęcie 1"');
    expect(renderIn("en", photos)).toContain('alt="Before 1"');
    expect(renderIn("pl", photos)).toContain(">Before</p>");
  });

  it("uses Polish event messages and dates while supporting older events", () => {
    const timeline = createElement(Timeline, { events: [
      { at: "2026-06-07T22:30:00Z", actor: "tenant", type: "reported", message: "Report received", message_pl: "Przyjęto zgłoszenie" },
      { at: "2026-06-08T08:30:00Z", actor: "admin", type: "approved", message: "Older event" },
    ] });

    const polish = renderIn("pl", timeline);
    expect(polish).toContain("Przyjęto zgłoszenie");
    expect(polish).toContain("pon. 8 cze, 00:30");
    expect(polish).toContain("Najemca");
    expect(polish).toContain("Older event");
    expect(renderIn("en", timeline)).toContain("Report received");
  });
});
