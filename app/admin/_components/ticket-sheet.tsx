"use client";

import { adminDecimal, adminErrorMessage, adminStrings, useAdminT } from "@/lib/i18n/admin";
import { Code2, History, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ClarifyRepair } from "@/components/clarify";
import { intlLocale, localized } from "@/lib/i18n/locale";
import { TenantContactCard } from "@/components/contact-card";
import { DeadlineChip } from "@/components/deadline-chip";
import {
  EmptyState, ErrorBlock, formatDateTime, GroupedList, LoadingBlock, Money, PartnerPill, StatusPill,
} from "@/components/index";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Bootstrap, CompanyView } from "@/lib/api-client";
import { refreshAll, useBootstrap, useCompanies, useTicket } from "@/lib/hooks";
import type { MatchCandidate, Property, Ticket } from "@/types";
import { CostTypeControl } from "./cost-type";
import { TicketPhotosAndAnswers } from "./ticket-attachments";
import { TicketTimeline } from "./ticket-timeline";

const weights = ["reviews", "price", "distance"] as const satisfies readonly (keyof MatchCandidate["parts"])[];
const consentFields: ReadonlyMap<string, keyof typeof adminStrings.en> = new Map([
  ["name", "consent_name"],
  ["phone", "consent_phone"],
  ["email", "consent_email"],
  ["address", "consent_address"],
  ["access_notes", "consent_access_notes"],
]);

function DetailSection({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section>
      <h3 id={id} tabIndex={id ? -1 : undefined} className="section-label mb-2 scroll-mt-4 px-1 font-medium">{title}</h3>
      {children}
    </section>
  );
}

function JobLink({ token }: { token: string }) {
  const { t } = useAdminT();
  const path = `/job/${encodeURIComponent(token)}`;
  const url = typeof location === "undefined" ? path : `${location.origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${location.origin}${path}`);
      toast.success(t("copySuccess"));
    } catch {
      toast.error(t("copyError"));
    }
  }

  return (
    <div className="space-y-2 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{t("jobLink")}</p>
        <Button type="button" variant="outline" size="sm" aria-label={t("copyJobLink")} onClick={() => void copy()}>{t("copy")}</Button>
      </div>
      <a href={path} className="rounded-sm text-sm wrap-anywhere text-brand-text hover:underline focus-visible:outline-2 focus-visible:outline-ring">
        {url}
      </a>
    </div>
  );
}

function TicketDetails({ ticket, bootstrap, companies, unitLabel, property }: {
  ticket: Ticket;
  bootstrap: Bootstrap;
  companies: CompanyView[];
  unitLabel: string;
  property?: Property;
}) {
  const { t, locale } = useAdminT();
  const percent = new Intl.NumberFormat(intlLocale(locale), { style: "percent" });
  const [showRaw, setShowRaw] = useState(false);
  const rawId = useId();
  const timelineId = useId();
  const { triage, consent } = ticket;
  const reason = triage ? localized(locale, triage.reason, triage.reason_pl) : "";
  const tenant = bootstrap.people.find((person) => person.id === ticket.tenant_id);
  const awaitingManualHelp = ticket.status === "needs_human" || ticket.status === "emergency";
  const companyById = new Map(companies.map((company) => [company.id, company]));

  return (
    <div className="min-w-0 space-y-6">
      {tenant && (
        <TenantContactCard tenant={tenant} status={ticket.status} claim={ticket.claim}
          unitLabel={unitLabel} senderName={t("propertyManager")} />
      )}
      <ClarifyRepair ticket={ticket} actor="admin" companies={companies} property={property}
        tenantName={tenant?.name.trim().split(/\s+/)[0] || t("tenantFallback")} />
      <DetailSection title={t("claim")}>
        <div className="space-y-3 rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{tenant?.name ?? t("tenant")}</p>
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={ticket.status} />
              <DeadlineChip ticket={ticket} />
            </div>
          </div>
          <blockquote className="text-base leading-relaxed whitespace-pre-wrap wrap-anywhere">{locale === "pl" ? "„" : "“"}{ticket.claim}”</blockquote>
          {ticket.tenant_confirmed === false && <p className="text-sm text-brand-text">{t("notFixed")}</p>}
          {ticket.events.length > 0 && (
            <a href={`#${timelineId}`} className="inline-flex min-h-9 items-center gap-2 rounded-lg bg-muted px-3 text-sm font-medium text-brand-text hover:underline focus-visible:outline-2 focus-visible:outline-ring">
              <History aria-hidden="true" className="size-4" /> {t("viewTimeline")}
            </a>
          )}
        </div>
      </DetailSection>
      <GroupedList>
        <CostTypeControl ticket={ticket} developer={property?.developer} />
        <TicketPhotosAndAnswers ticket={ticket} />
        {ticket.job_token && <JobLink token={ticket.job_token} />}
      </GroupedList>
      <DetailSection title={t("triage")}>
        {triage ? (
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <Badge variant="secondary" className="rounded-md">{t(triage.source === "model" ? "aiModel" : "rulesFallback")}</Badge>
            <dl className="grid grid-cols-3 gap-2">
              <div><dt className="text-xs text-muted-foreground">{t("trade")}</dt><dd className={locale === "en" ? "mt-1 font-medium capitalize" : "mt-1 font-medium"}>{triage.trade ? t(`trade_${triage.trade}`) : "–"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t("urgency")}</dt><dd className={locale === "en" ? "mt-1 font-medium capitalize" : "mt-1 font-medium"}>{t(`urgency_${triage.urgency}`)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">{t("confidence")}</dt><dd className="mt-1 font-medium tabular-nums">{percent.format(triage.confidence)}</dd></div>
            </dl>
            <p className="wrap-anywhere">{localized(locale, triage.summary, triage.summary_pl)}</p>
            {reason && (
              <p className={triage.needs_human ? "rounded-lg bg-warning/12 px-3 py-2 text-sm wrap-anywhere" : "text-sm text-muted-foreground wrap-anywhere"}>
                {reason}
              </p>
            )}
          </div>
        ) : <EmptyState title={t("noTriage")} />}
      </DetailSection>
      {!awaitingManualHelp && (
        <DetailSection title={t("whyCompany")}>
          {ticket.candidates.length === 0 ? (
            <EmptyState title={t("noCandidates")} />
          ) : (
            <ol className="space-y-2">
              {ticket.candidates.map((candidate) => {
                const company = companyById.get(candidate.company_id);
                const chosen = candidate.company_id === ticket.company_id;
                return (
                  <li
                    key={candidate.company_id}
                    className={`rounded-2xl border border bg-card p-4 ${chosen ? "border-primary/40" : "border-transparent"}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium wrap-anywhere">{company?.name ?? candidate.company_id}</span>
                      <div className="flex flex-wrap items-center gap-2">
                        {company && <PartnerPill isPartner={company.is_partner}
                          contracted={chosen && ticket.partner_type === "contracted"} />}
                        {chosen && <span className="text-xs font-medium text-brand-text">{t("chosen")}</span>}
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {t("match")} <strong className="font-medium text-foreground">{adminDecimal(candidate.match, 2, locale)}</strong>
                      {" · "}{adminDecimal(candidate.distance_km, 1, locale)} km
                      {" · "}<Money locale={locale} value={candidate.est_cost_eur} /> {t("estimated")}
                    </p>
                    <div className="mt-4 grid grid-cols-3 gap-3">
                      {weights.map((part) => {
                        const label = t(`weight_${part}`);
                        return (
                          <div key={part} className="space-y-1.5">
                            <p className="text-xs leading-tight text-muted-foreground">{label}</p>
                            <div
                              role="meter"
                              aria-label={label}
                              aria-valuemin={0}
                              aria-valuemax={1}
                              aria-valuenow={candidate.parts[part]}
                              className="h-1.5 overflow-hidden rounded-full bg-muted"
                            >
                              <div className="h-full origin-left rounded-full bg-primary" style={{ transform: `scaleX(${candidate.parts[part]})` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </DetailSection>
      )}
      <DetailSection title={t("consent")}>
        {consent ? (
          <dl className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <dt className="text-xs text-muted-foreground">{t("sharedData")}</dt>
              <dd className="mt-1 wrap-anywhere">
                {consent.data_shared.map((field) => {
                  const key = consentFields.get(field);
                  return key ? t(key) : field.replaceAll("_", " ");
                }).join(", ") || "–"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("when")}</dt>
              <dd className="mt-1"><time dateTime={consent.given_at}>{formatDateTime(consent.given_at, locale)}</time></dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t("channel")}</dt>
              <dd className={locale === "en" ? "mt-1 capitalize" : "mt-1"}>{t(`channel_${consent.channel}`)}</dd>
            </div>
          </dl>
        ) : <EmptyState title={t("noConsent")} />}
      </DetailSection>
      <DetailSection title={t("timeline")} id={timelineId}>
        {ticket.events.length ? <TicketTimeline events={ticket.events} /> : <EmptyState title={t("noEvents")} />}
      </DetailSection>
      <div className="rounded-2xl border bg-card p-2">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 w-full justify-start px-2"
          aria-expanded={showRaw}
          aria-controls={rawId}
          onClick={() => setShowRaw(!showRaw)}
        >
          <Code2 aria-hidden="true" className="size-4" />
          {t("rawJson")}
        </Button>
        <pre id={rawId} hidden={!showRaw} tabIndex={0} aria-label={t("rawTicketJson")} className="max-h-72 overflow-auto rounded-lg bg-muted p-3 font-mono text-xs focus-visible:outline-2 focus-visible:outline-ring">
          {showRaw ? JSON.stringify(ticket, null, 2) : null}
        </pre>
      </div>
    </div>
  );
}

export function TicketSheet({ id, onClose, restoreFocus }: { id: string | null; onClose: () => void; restoreFocus: () => void }) {
  const { t, locale } = useAdminT();
  const ticket = useTicket(id);
  const bootstrap = useBootstrap();
  const companies = useCompanies();
  const error = ticket.error ?? bootstrap.error ?? companies.error;
  const unit = bootstrap.data?.units.find((entry) => entry.id === ticket.data?.unit_id);
  const property = bootstrap.data?.properties.find((entry) => entry.id === unit?.property_id);

  return (
    <Sheet open={id !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent
        className="gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-[620px]"
        showCloseButton={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
      >
        <SheetHeader className="glass relative shrink-0 gap-1 border-b px-5 py-4 pr-16">
          <SheetTitle className="text-xl font-medium">{t("ticketDetails")}</SheetTitle>
          <SheetDescription className="wrap-anywhere">
            {unit ? [unit.label, property?.address].filter(Boolean).join(" · ") : t("repairRequest")}
          </SheetDescription>
          <SheetClose asChild>
            <Button type="button" variant="ghost" className="absolute top-2 right-2 size-11" aria-label={t("closeDetails")}>
              <X aria-hidden="true" className="size-5" />
            </Button>
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-8 sm:px-5">
          {error ? (
            <ErrorBlock message={adminErrorMessage(error, locale, t("loadTicketError"))} onRetry={() => void refreshAll()} />
          ) : !ticket.data || !companies.data || !bootstrap.data ? (
            <LoadingBlock />
          ) : (
            <TicketDetails key={ticket.data.id} ticket={ticket.data} companies={companies.data}
              bootstrap={bootstrap.data} unitLabel={unit?.label ?? t("yourUnit")} property={property} />
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
