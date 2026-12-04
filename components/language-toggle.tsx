"use client";

import { useLocale, type Locale } from "@/lib/i18n/locale";

/** "PL / EN" switch. Changes the whole app at once (one cookie). */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { locale, setLocale } = useLocale();
  const option = (value: Locale, label: string, name: string) => (
    <button
      type="button"
      onClick={() => setLocale(value)}
      aria-pressed={locale === value}
      aria-label={name}
      className={`min-h-8 rounded-md px-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring ${locale === value ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground"}`}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label="Language / Język" className={`inline-flex items-center gap-0.5 ${className}`}>
      {option("pl", "PL", "Polski")}
      <span aria-hidden="true" className="text-faint">/</span>
      {option("en", "EN", "English")}
    </div>
  );
}
