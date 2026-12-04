"use client";

import { LanguageContext, setLocale, useLocale } from "./locale";
import { format, tenantStrings, type TenantLocale, type TenantT } from "./tenant";

/** The tenant's own language is the default when no language was chosen yet. */
export const TenantLanguageContext = LanguageContext;

export function useTenantT(): { t: TenantT; locale: TenantLocale; setLocale: typeof setLocale } {
  const { locale } = useLocale();
  return {
    t: (key, vars) => vars ? format(tenantStrings[locale][key], vars) : tenantStrings[locale][key],
    locale,
    setLocale,
  };
}
