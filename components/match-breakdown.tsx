"use client";

import { useSharedT } from "@/lib/i18n/shared";
import { intlLocale } from "@/lib/i18n/locale";
import type { MatchCandidate } from "@/types";

const rows = [
  { key: "reviews", label: "matchReviews", weight: 50 },
  { key: "price", label: "matchPrice", weight: 30 },
  { key: "distance", label: "matchDistance", weight: 20 },
] as const;

const percent = (value: number) => Math.round(value * 100);

/**
 * Why Hestia picked this company: the three scores the formula weighs, drawn
 * from the stored match. The total is the one figure that gets the accent.
 */
export function MatchBreakdown({ candidate }: { candidate: MatchCandidate }) {
  const { t, locale } = useSharedT();
  const distance = locale === "pl" ? candidate.distance_km.toLocaleString(intlLocale(locale)) : candidate.distance_km;

  return (
    <figure className="rounded-xl border bg-[#141415] p-4">
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-muted-foreground">{t("matchWhy")}</span>
        <span className="tabular text-sm">
          <span className="font-mono text-faint">{t("matchScore")} </span>
          <span className="font-medium text-brand-text">{percent(candidate.match)}</span>
        </span>
      </figcaption>
      <dl className="mt-4 space-y-3">
        {rows.map(({ key, label, weight }) => {
          const value = candidate.parts[key];
          return (
            <div key={key} className="grid grid-cols-[104px_minmax(0,1fr)_28px] items-center gap-3">
              <dt className="text-[13px] whitespace-nowrap text-muted-foreground">
                {t(label)} <span className="font-mono text-xs text-faint">{weight}%</span>
              </dt>
              <dd className="h-1.5 rounded-full bg-white/8">
                <span className="block h-full rounded-full bg-foreground/70" style={{ width: `${percent(value)}%` }} />
              </dd>
              <dd className="tabular text-right font-mono text-xs text-muted-foreground">{percent(value)}</dd>
            </div>
          );
        })}
      </dl>
      <p className="mt-4 border-t pt-3 font-mono text-xs text-faint">{t("matchDistanceAway", { distance })}</p>
    </figure>
  );
}
