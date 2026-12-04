import type { Locale } from "@/lib/i18n/locale";

const euro = {
  en: new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }),
  pl: new Intl.NumberFormat("pl-PL", { style: "currency", currency: "EUR" }),
};

export function formatMoney(n: number, locale: Locale = "en"): string {
  return euro[locale].format(n);
}

export function Money({ value, className, locale = "en" }: { value: number; className?: string; locale?: Locale }) {
  return <span className={className}>{formatMoney(value, locale)}</span>;
}
