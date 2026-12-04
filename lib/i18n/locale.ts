"use client";

import { createContext, useContext, useSyncExternalStore } from "react";

/** The whole app has two versions: English and Polish. The choice lives in one cookie. */
export type Locale = "en" | "pl";
export const LOCALES: Locale[] = ["en", "pl"];

const cookieName = "hestia_lang";
const listeners = new Set<() => void>();

function readLocale(): Locale | undefined {
  const value = document.cookie.split("; ").find((cookie) => cookie.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  return value === "pl" || value === "en" ? value : undefined;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setLocale(locale: Locale) {
  document.cookie = `${cookieName}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`;
  listeners.forEach((listener) => listener());
}

const serverLocale = () => undefined;

/** A default when no cookie is set, e.g. the tenant's own language. */
export const LanguageContext = createContext<Locale | undefined>(undefined);

export function useLocale(): { locale: Locale; setLocale: typeof setLocale } {
  const preferred = useSyncExternalStore(subscribe, readLocale, serverLocale);
  const fallback = useContext(LanguageContext);
  return { locale: preferred ?? fallback ?? "en", setLocale };
}

type Vars = Record<string, string | number>;

export function format(template: string, vars?: Vars): string {
  return vars ? template.replace(/\{(\w+)\}/g, (match, key: string) => key in vars ? String(vars[key]) : match) : template;
}

/**
 * Build a `useXT()` hook for one area's dictionary. `pl` must have exactly the keys of `en`:
 *   const en = { title: "Repairs" }; const pl = { title: "Naprawy" } satisfies Record<keyof typeof en, string>;
 *   export const useOwnerT = makeT({ en, pl });
 */
export function makeT<K extends string>(strings: Record<Locale, Record<K, string>>) {
  return function useT() {
    const { locale, setLocale: set } = useLocale();
    const t = (key: K, vars?: Vars) => format(strings[locale][key], vars);
    return { t, locale, setLocale: set };
  };
}

/** Pick the Polish copy of server text when the app is in Polish and one exists. */
export function localized(locale: Locale, english: string, polish: string | undefined): string {
  return locale === "pl" && polish ? polish : english;
}

/** Intl locale tag for dates and money. */
export const intlLocale = (locale: Locale) => locale === "pl" ? "pl-PL" : "en-GB";
