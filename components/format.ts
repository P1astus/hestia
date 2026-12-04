import type { Locale } from "@/lib/i18n/locale";

const berlin = { timeZone: "Europe/Berlin" } as const;
const tag = (locale: Locale) => locale === "pl" ? "pl-PL" : "en-GB";

const cache = new Map<string, Intl.DateTimeFormat>();
function fmt(locale: Locale, kind: "date" | "weekday" | "time") {
  const key = `${locale}:${kind}`;
  let f = cache.get(key);
  if (!f) {
    const options: Intl.DateTimeFormatOptions = kind === "date" ? { ...berlin, day: "numeric", month: "short" }
      : kind === "weekday" ? { ...berlin, weekday: "short" }
      : { ...berlin, hour: "2-digit", minute: "2-digit", hourCycle: "h23" };
    f = new Intl.DateTimeFormat(tag(locale), options);
    cache.set(key, f);
  }
  return f;
}

/** All formatters take an optional locale; English is the default. */
export function formatDate(iso: string, locale: Locale = "en"): string {
  return fmt(locale, "date").format(new Date(iso));
}

export function formatSlot(iso: string, locale: Locale = "en"): { day: string; time: string } {
  const date = new Date(iso);
  return {
    day: `${fmt(locale, "weekday").format(date)} ${fmt(locale, "date").format(date)}`,
    time: fmt(locale, "time").format(date),
  };
}

export function formatDateTime(iso: string, locale: Locale = "en"): string {
  const { day, time } = formatSlot(iso, locale);
  return `${day}, ${time}`;
}

/** Short labels end without a period: "Kitchen tap leaks when shut." → "Kitchen tap leaks when shut". */
export function asLabel(text: string): string {
  const trimmed = text.trim();
  return /[^.]\.$/.test(trimmed) ? trimmed.slice(0, -1) : trimmed;
}
