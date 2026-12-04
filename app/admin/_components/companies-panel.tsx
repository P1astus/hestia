"use client";

import { adminDecimal, adminErrorMessage, adminStrings, useAdminT } from "@/lib/i18n/admin";
import { tradeCategory } from "@/components/clarify/trades";
import { tenantPlural } from "@/lib/i18n/tenant";
import { Building2, ShieldBan } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, ErrorBlock, GroupedList, LoadingBlock, Money, PartnerPill, RatingMeter } from "@/components/index";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CompanyView } from "@/lib/api-client";
import { useCompanies } from "@/lib/hooks";

type DirectoryView = "companies" | "partners" | "potential" | "blacklist";

const directories: Record<DirectoryView, { includes: (company: CompanyView) => boolean; empty: keyof typeof adminStrings.en }> = {
  companies: { includes: () => true, empty: "noCompanies" },
  partners: { includes: (company) => company.is_partner, empty: "noPartners" },
  potential: { includes: (company) => company.rating.potential_partner, empty: "noPotential" },
  blacklist: { includes: (company) => company.status === "blacklisted", empty: "noBlacklisted" },
};

function CompanyRow({ company, view }: { company: CompanyView; view: Exclude<DirectoryView, "blacklist"> }) {
  const { t, locale } = useAdminT();
  const active = company.status === "active";
  return (
    <div className="grid items-center gap-x-6 gap-y-4 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:px-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(9rem,1fr)]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-medium wrap-anywhere">{company.name}</h3>
          <PartnerPill isPartner={company.is_partner} />
        </div>
        <p className={locale === "en" ? "mt-1 text-sm capitalize text-muted-foreground" : "mt-1 text-sm text-muted-foreground"}>{company.trades.map((trade) => tradeCategory(trade, locale)).join(", ") || "–"}</p>
      </div>
      <div className="min-w-0 [&_.bg-linear-to-r]:bg-muted [&_.bg-linear-to-r]:bg-none">
        <RatingMeter rating={company.rating} size="sm" />
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 sm:col-span-2 lg:col-span-1 lg:justify-end lg:text-right">
        <Badge variant="secondary" className={`h-auto rounded-md px-2.5 py-1 ${active ? "bg-highlight/12 text-highlight" : "bg-destructive/12 text-destructive"}`}>
          {t(active ? "active" : "blacklisted")}
        </Badge>
        {view === "partners" && (
          <p className="text-sm text-muted-foreground">
            <Money locale={locale} value={company.hourly_rate_eur} />{t("perHour")} · <span className={locale === "en" ? "capitalize" : undefined}>{t(`booking_${company.booking}`)}</span>
          </p>
        )}
        {view === "potential" && (
          <>
            <p className="text-sm text-muted-foreground">
              {t(`reviewsAbove6_${tenantPlural(locale, company.rating.above6_count)}`, {
                count: company.rating.above6_count,
                score: company.rating.score === null ? "–" : adminDecimal(company.rating.score, 2, locale),
              })}
            </p>
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 px-4"
              aria-label={t("approachCompany", { company: company.name })}
              onClick={() => toast.info(t("outreachPreview", { company: company.name }))}
            >
              {t("approach")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function BlacklistRow({ company }: { company: CompanyView }) {
  const { t, locale } = useAdminT();
  const recent = [...company.reviews]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .slice(0, 5);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-5">
      <div className="min-w-0">
        <h3 className="text-base font-medium wrap-anywhere">{company.name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{t("autoRemoved")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm tabular-nums">{t("score")} <strong>{company.rating.score === null ? "–" : adminDecimal(company.rating.score, 2, locale)}</strong></p>
        <ul aria-label={t("lastFiveRatings")} className="flex flex-wrap gap-1">
          {recent.map((review) => (
            <li key={review.ticket_id}>
              <Badge variant="secondary" className="h-6 min-w-6 justify-center rounded-md tabular-nums">{review.rating}</Badge>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function CompaniesPanel({ view }: { view: DirectoryView }) {
  const { t, locale } = useAdminT();
  const { data, error, mutate } = useCompanies();
  if (error) return <ErrorBlock message={adminErrorMessage(error, locale, t("loadCompaniesError"))} onRetry={() => void mutate()} />;
  if (!data) return <LoadingBlock />;

  const directory = directories[view];
  const companies = data.filter(directory.includes).sort(
    (a, b) => (b.rating.score ?? -Infinity) - (a.rating.score ?? -Infinity) || a.name.localeCompare(b.name),
  );

  if (!companies.length) {
    return <EmptyState icon={view === "blacklist" ? <ShieldBan /> : <Building2 />} title={t(directory.empty)} />;
  }

  return (
    <GroupedList>
      {companies.map((company) => view === "blacklist"
        ? <BlacklistRow key={company.id} company={company} />
        : <CompanyRow key={company.id} company={company} view={view} />)}
    </GroupedList>
  );
}
