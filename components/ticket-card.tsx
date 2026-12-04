"use client";

import { useSharedT } from "@/lib/i18n/shared";
import { CalendarDays } from "lucide-react";
import type { ReactNode } from "react";
import { localized } from "@/lib/i18n/locale";
import type { Company, Ticket, Unit } from "@/types";
import { formatDateTime } from "./format";
import { Money } from "./money";
import { PartnerPill } from "./partner-pill";
import { StatusPill } from "./status-pill";

export function TicketCard({
  ticket,
  company,
  unit,
  actions,
}: {
  ticket: Ticket;
  company?: Company | null;
  unit?: Unit | null;
  actions?: ReactNode;
}) {
  const { t, locale } = useSharedT();

  return (
    <article className="shadow-soft space-y-3 rounded-2xl bg-card p-4 text-card-foreground sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm font-medium wrap-anywhere text-muted-foreground">{unit?.label ?? ticket.unit_id}</p>
        <StatusPill status={ticket.status} />
      </div>
      <p className="text-base font-medium wrap-anywhere">{localized(locale, ticket.triage?.summary ?? ticket.claim, ticket.triage?.summary_pl)}</p>
      {company && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span>{company.name}</span>
          <PartnerPill isPartner={company.is_partner} />
        </div>
      )}
      {ticket.est_cost_eur !== null && (
        <p className="text-sm text-muted-foreground">
          {t("estimatedCost")} <Money locale={locale} value={ticket.est_cost_eur} className="font-medium text-card-foreground tabular-nums" />
        </p>
      )}
      {ticket.appointment_at && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays aria-hidden="true" className="size-4 shrink-0" />
          <span className="sr-only">{t("appointment")} </span>
          <time dateTime={ticket.appointment_at}>{formatDateTime(ticket.appointment_at, locale)}</time>
        </p>
      )}
      {actions != null && <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>}
    </article>
  );
}
