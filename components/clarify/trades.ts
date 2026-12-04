import { adminStrings } from "@/lib/i18n/admin";
import { intlLocale, type Locale } from "@/lib/i18n/locale";
import type { Trade } from "@/types";

export const tradeLabels: Record<Trade, string> = {
  heating: adminStrings.en.trade_heating,
  plumbing: adminStrings.en.trade_plumbing,
  electrical: adminStrings.en.trade_electrical,
  locksmith: adminStrings.en.trade_locksmith,
  appliances: adminStrings.en.trade_appliances,
  windows_doors: adminStrings.en.trade_windows_doors,
  pest_control: adminStrings.en.trade_pest_control,
  roofing: adminStrings.en.trade_roofing,
  general: adminStrings.en.trade_general,
};

export function tradeCategory(trade: Trade, locale: Locale): string {
  return locale === "pl" ? adminStrings.pl[`trade_${trade}`] : trade.replaceAll("_", " ");
}

export function sortedTrades(locale: Locale): Trade[] {
  const labels = adminStrings[locale];
  return (Object.keys(tradeLabels) as Trade[]).sort((a, b) =>
    labels[`trade_${a}`].localeCompare(labels[`trade_${b}`], intlLocale(locale)),
  );
}
