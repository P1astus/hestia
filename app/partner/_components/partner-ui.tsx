"use client";

import { formatSlot } from "@/components/format";
import { formatMoney } from "@/components/money";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api-client";
import type { DeadlineState } from "@/lib/deadlines";
import { partnerStrings, usePartnerT } from "@/lib/i18n/partner";
import { tenantPlural } from "@/lib/i18n/tenant";
import type { CompanyRating } from "@/types";

export function PartnerLoading() {
  const { t } = usePartnerT();
  return (
    <div role="status" className="shadow-soft rounded-2xl bg-card p-4 sm:p-5">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden="true" className="space-y-3 motion-safe:animate-pulse">
        <div className="h-3 w-2/5 rounded-full bg-muted" />
        <div className="h-3 rounded-full bg-muted" />
        <div className="h-3 rounded-full bg-muted" />
      </div>
    </div>
  );
}

const errorKeys = [
  "timeout", "mockUnavailable", "serverError", "cannotAccept", "mustBeScheduled",
  "photosMustBeScheduled", "photoFull_before", "photoFull_after", "afterPhotoRequired",
  "chooseImage", "cannotPreparePhotos",
] as const;
const estimateError = /^The amount is well above the approved estimate \(€(\d+\.\d{2})\)\. Ask the owner before invoicing\.$/;

export function usePartnerErrorText() {
  const { t, locale } = usePartnerT();
  return (error: unknown) => {
    if (!(error instanceof Error)) return t("genericError");
    if (locale === "en") return error.message;

    const key = errorKeys.find((key) => partnerStrings.en[key] === error.message);
    if (key) return t(key);
    if (error instanceof ApiError) {
      const estimate = error.status === 409 ? estimateError.exec(error.message) : null;
      return estimate ? t("aboveEstimate", { amount: formatMoney(Number(estimate[1]), locale) }) : error.message;
    }
    return t("genericError");
  };
}

export function PartnerError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = usePartnerT();
  const errorText = usePartnerErrorText();
  return (
    <div className="shadow-soft flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card p-4 text-card-foreground sm:p-5">
      <p role="alert" className="min-w-0 text-sm font-medium wrap-anywhere text-destructive">{errorText(error)}</p>
      <Button type="button" variant="secondary" className="min-h-11 min-w-11 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

export function PartnerDeadline({ deadline, quiet = "bg-[#232325]" }: { deadline: DeadlineState; quiet?: string }) {
  const { t, locale } = usePartnerT();
  const hours = Math.max(1, Math.round(deadline.late_by_ms / 3_600_000));
  const days = Math.round(hours / 24);
  const duration = hours < 48
    ? t("hours", { count: hours })
    : t(`days_${tenantPlural(locale, days)}`, { count: days });

  if (deadline.stage === "met") {
    return <span className="text-xs text-faint">{deadline.late ? t("deadlineMetLate", { duration }) : t("deadlineMet")}</span>;
  }
  const { day, time } = formatSlot(deadline.due_at, locale);
  const label = deadline.late ? t("deadlineLate", { duration }) : t(`deadline_${deadline.stage}`, { day: day.split(" ")[0], time });
  const tone = deadline.late ? "bg-destructive/14 text-[#ff7a7e]" : `${quiet} text-muted-foreground`;
  return (
    <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight tabular-nums ${tone}`}>
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
}

export function PartnerRating({ rating, large = false }: { rating: CompanyRating; large?: boolean }) {
  const { t, locale } = usePartnerT();
  const score = rating.label === "new" ? null : rating.score;
  const count = rating.review_count;
  const reviewCount = score === null ? t("reviewsProgress", { count }) : t(`reviews_${tenantPlural(locale, count)}`, { count });

  return (
    <div className={large ? "space-y-3" : "space-y-2"}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className={large ? "text-xl font-medium" : "text-sm font-medium"}>{t(`rating_${rating.label}`)}</span>
        <span className="text-sm text-muted-foreground">{reviewCount}</span>
      </div>
      <div
        className={`flex items-center rounded-full bg-linear-to-r from-destructive/45 via-muted to-highlight/60 ${large ? "h-2.5" : "h-1.5"}`}
        role={score === null ? undefined : "meter"}
        aria-hidden={score === null ? true : undefined}
        aria-label={score === null ? undefined : t("ratingScore")}
        aria-valuemin={score === null ? undefined : -1}
        aria-valuemax={score === null ? undefined : 1}
        aria-valuenow={score ?? undefined}
      >
        {score !== null && (
          <div className="relative mx-[7px] flex grow items-center">
            <span
              aria-hidden="true"
              className={`absolute -translate-x-1/2 rounded-full border-2 border-card bg-foreground ${large ? "size-3.5" : "size-3"}"`}
              style={{ left: `${((score + 1) / 2) * 100}%` }}
            />
          </div>
        )}
      </div>
      {rating.potential_partner && (
        <Badge variant="secondary" className="h-auto rounded-md bg-primary/20 px-2.5 py-1 leading-tight text-brand-text">
          {t("potentialPartner")}
        </Badge>
      )}
    </div>
  );
}
