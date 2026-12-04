"use client";

import { Check, ChevronDown, LoaderCircle, X } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useId, useState } from "react";
import { ClarifyRepair } from "@/components/clarify";
import { toast } from "sonner";
import { TenantContactCard } from "@/components/contact-card";
import {
  EmptyState, ErrorBlock, GroupedList, GroupedRow, LoadingBlock, Money, PartnerPill,
  StatusPill, Timeline, asLabel, formatDate, formatDateTime, formatMoney,
} from "@/components/index";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CostTypeChip } from "@/components/cost-type-chip";
import { DeadlineChip } from "@/components/deadline-chip";
import { PhotoStrip } from "@/components/photo-strip";
import { approveTicket, setCostType } from "@/lib/api-client";
import { COST_TYPE_LABEL } from "@/lib/cost-type";
import { refreshAll, useBootstrap, useCompanies, useTicket } from "@/lib/hooks";
import { localized } from "@/lib/i18n/locale";
import { ownerErrorMessage, useOwnerT } from "@/lib/i18n/owner";
import { MatchBreakdown } from "@/components/match-breakdown";
import { RepairProgress } from "@/components/repair-progress";
import type { Company, CostType, Person, Ticket, Unit } from "@/types";

const costTypes = Object.keys(COST_TYPE_LABEL) as CostType[];

export function CostTypeControl({ ticket, actor, developer }: {
  ticket: Ticket;
  actor: "owner" | "admin";
  developer?: string | null;
}) {
  const { t, locale } = useOwnerT();
  const [pending, setPending] = useState(false);
  const hintId = useId();
  const costType = ticket.cost_type ?? "running";
  const issued = Boolean(ticket.invoice_id);
  const note = costType === "running" ? undefined : t(`costNote_${costType}`);

  async function change(type: CostType) {
    if (pending || issued || type === costType) return;
    setPending(true);
    try {
      await setCostType(ticket.id, type, actor);
      await refreshAll();
      toast.success(t("costTypeUpdated"));
    } catch (error) {
      toast.error(ownerErrorMessage(locale, error as Error));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2 px-4 py-3" aria-busy={pending}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{t("costType")}</p>
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger asChild disabled={issued}>
            <Button type="button" variant="outline" size="sm" aria-label={t("changeCostType")}
              aria-describedby={issued ? hintId : undefined}>
              {t("change")} <ChevronDown aria-hidden="true" />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content align="end" sideOffset={4} collisionPadding={8}
              className="z-60 min-w-36 rounded-lg border bg-popover p-1 text-sm text-popover-foreground">
              <DropdownMenu.RadioGroup value={costType}>
                {costTypes.map((type) => (
                  <DropdownMenu.RadioItem key={type} value={type} disabled={pending}
                    onSelect={() => void change(type)}
                    className="relative flex min-h-9 cursor-pointer items-center rounded-md py-1.5 pr-3 pl-8 outline-none data-disabled:cursor-default data-disabled:opacity-45 data-highlighted:bg-muted data-highlighted:outline-1 data-highlighted:-outline-offset-1 data-highlighted:outline-ring">
                    <DropdownMenu.ItemIndicator className="absolute left-2">
                      <Check aria-hidden="true" className="size-4" />
                    </DropdownMenu.ItemIndicator>
                    {t(`cost_${type}`)}
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <CostTypeChip costType={costType} />
        {costType === "warranty" && developer && <span className="text-xs text-muted-foreground">{t("developerName", { developer })}</span>}
      </div>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
      {issued && <p id={hintId} className="text-xs text-muted-foreground">{t("invoiceAlreadyIssued")}</p>}
    </div>
  );
}

export function TicketPhotosAndAnswers({ ticket }: { ticket: Ticket }) {
  const { t } = useOwnerT();
  const { photos = [], answers = [], work_photos } = ticket;
  const { before = [], after = [] } = work_photos ?? {};

  return (
    <>
      {(photos.length > 0 || answers.length > 0) && (
        <div className="space-y-3 px-4 py-3">
          <PhotoStrip ids={photos} label={t("tenantPhotos")} />
          {answers.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{t("tenantAnswers")}</p>
              <ul className="space-y-1">
                {answers.map(({ q, a }, index) => <li key={index} className="wrap-anywhere">{q} — {a}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
      {(before.length > 0 || after.length > 0) && (
        <div className="space-y-3 px-4 py-3">
          <p className="font-medium">{t("workPhotos")}</p>
          <PhotoStrip ids={before} label={t("before")} />
          <PhotoStrip ids={after} label={t("after")} />
        </div>
      )}
    </>
  );
}

function useDecision(ticket: Ticket) {
  const { t, locale } = useOwnerT();
  const [pending, setPending] = useState<"approve" | "decline" | null>(null);
  const [approved, setApproved] = useState(false);

  async function decide(approve: boolean) {
    setPending(approve ? "approve" : "decline");
    try {
      const updated = await approveTicket(ticket.id, approve);
      if (updated.owner_approval !== (approve ? "approved" : "rejected")) {
        await refreshAll();
        const lastEvent = updated.events.at(-1);
        toast.error(lastEvent ? localized(locale, lastEvent.message, lastEvent.message_pl) : t("repairUpdateFailed"));
      } else {
        if (approve) {
          setApproved(true);
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
        await refreshAll();
        toast.success(approve ? t("approvedToast") : t("estimateDeclined"));
      }
    } catch (error) {
      toast.error(ownerErrorMessage(locale, error as Error));
    } finally {
      setPending(null);
    }
  }

  return { pending, approved, decide };
}

type RowProps = {
  ticket: Ticket;
  company?: Company;
  unit?: Unit;
  tenant?: Person;
  onOpen: () => void;
};

/** A repair that waits for the owner: what is asked, why, and the decision on the right. */
export function OwnerTask({ ticket, company, unit, tenant, onOpen }: RowProps) {
  const { t, locale } = useOwnerT();
  const { pending, approved, decide } = useDecision(ticket);
  const awaiting = ticket.status === "awaiting_owner" && ticket.owner_approval === "pending";
  const unclear = ticket.status === "needs_human";
  const emergency = ticket.status === "emergency";
  const summary = asLabel(ticket.triage ? localized(locale, ticket.triage.summary, ticket.triage.summary_pl) : ticket.claim);
  const home = unit?.label ?? t("yourHome");
  const candidate = ticket.candidates.find(({ company_id }) => company_id === ticket.company_id);

  const kicker = emergency ? t("emergency") : unclear ? t("unclearRepair") : t("aboveLimit", { amount: formatMoney(300, locale) });
  const headline = unclear || emergency ? `${home[0].toUpperCase()}${home.slice(1)}` : summary;
  const detail = unclear
    ? t("tenantWrote", { tenant: tenant?.name ?? t("unspecifiedTenant"), claim: asLabel(ticket.claim) })
    : [company?.name, home].filter(Boolean).join(" · ");

  return (
    <article className="grid gap-5 rounded-2xl border bg-card p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col">
        <p className={`flex items-center gap-2 text-[13px] ${emergency ? "text-[#ff7a7e]" : "text-brand-text"}`}>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{kicker}
        </p>
        <h3 className="mt-2 text-lg font-medium tracking-[-0.01em] wrap-anywhere">
          {awaiting && ticket.est_cost_eur !== null ? <>{summary} <span className="tabular text-muted-foreground">· <Money locale={locale} value={ticket.est_cost_eur} /></span></> : headline}
        </h3>
        <p className="mt-1 text-sm wrap-anywhere text-muted-foreground">{detail}</p>
        <div className="mt-5 flex flex-wrap gap-2 lg:mt-auto lg:pt-5">
          {awaiting ? (
            <>
              <Button
                variant={approved ? "lime" : "default"}
                disabled={pending !== null && !approved}
                onClick={() => void decide(true)}
              >
                {approved ? <><Check aria-hidden="true" /> {t("approved")}</> : (
                  <>
                    {pending === "approve" && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
                    {t("approve")} <Money locale={locale} value={ticket.est_cost_eur ?? 0} />
                  </>
                )}
              </Button>
              <Button variant="outline" disabled={pending !== null} onClick={() => void decide(false)}>
                {pending === "decline" && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
                {t("decline")}
              </Button>
              <Button id={`owner-repair-${ticket.id}`} variant="ghost" aria-haspopup="dialog" onClick={onOpen}>{t("details")}</Button>
            </>
          ) : (
            <>
              <Button id={`owner-repair-${ticket.id}`} aria-haspopup="dialog" onClick={onOpen}>{unclear ? t("clarify") : t("open")}</Button>
              {unclear && tenant && <Button variant="outline" asChild><a href={`tel:${tenant.phone.replace(/\s/g, "")}`}>{t("callTenant", { name: tenant.name.split(" ")[0] })}</a></Button>}
            </>
          )}
        </div>
      </div>
      {awaiting && candidate ? <MatchBreakdown candidate={candidate} /> : null}
    </article>
  );
}

function useNextLine(ticket: Ticket, company?: Company) {
  const { t, locale } = useOwnerT();
  if (ticket.status === "scheduled" && ticket.appointment_at) return formatDateTime(ticket.appointment_at, locale);
  if (ticket.status === "matched" && company?.booking === "phone") return t("callingForTimes");
  if (ticket.status === "matched") return t("waitingForTenant");
  if (ticket.status === "paid" && ticket.rating !== null) return t("rated", { rating: ticket.rating });
  return null;
}

/** One repair in the owner's list. The whole row opens the details sheet. */
export function OwnerRepairRow({ ticket, company, unit, tenant, onOpen }: RowProps) {
  const { t, locale } = useOwnerT();
  const summary = asLabel(ticket.triage ? localized(locale, ticket.triage.summary, ticket.triage.summary_pl) : ticket.claim);
  const next = useNextLine(ticket, company);

  return (
    <li className="relative">
      <button
        id={`owner-repair-${ticket.id}`}
        type="button"
        aria-haspopup="dialog"
        aria-label={t("viewRepairDetails", { summary })}
        onClick={onOpen}
        className="peer absolute inset-0 z-10 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      />
      <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-2 px-5 py-4 transition-colors duration-150 peer-hover:bg-[#1c1c1e] md:grid-cols-[88px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_96px] md:items-center">
        <span className="text-[13px] text-faint">{unit?.label ?? "—"}</span>
        <span className="min-w-0">
          <span className="block text-sm wrap-anywhere">{summary}</span>
          <span className="block text-[13px] text-muted-foreground">{tenant?.name ?? t("tenant")} · {formatDate(ticket.created_at, locale)}</span>
        </span>
        <span className="col-start-2 min-w-0 md:col-start-auto">
          <span className="block text-sm wrap-anywhere">{company?.name ?? t("notAssigned")}</span>
          {company && (
            <span className="block text-[13px] text-muted-foreground">
              {ticket.partner_type === "contracted" ? t("contracted") : company.is_partner ? t("partner") : company.booking === "phone" ? t("booksByPhone") : t("company")}
            </span>
          )}
        </span>
        <span className="col-start-2 flex min-w-0 flex-col gap-2 md:col-start-auto">
          <span className="flex flex-wrap items-center gap-2">
            <StatusPill status={ticket.status} />
            {next && <span className="text-[13px] text-muted-foreground">{next}</span>}
          </span>
          <RepairProgress status={ticket.status} />
        </span>
        <span className="tabular col-start-2 text-sm md:col-start-auto md:text-right">
          {ticket.est_cost_eur !== null ? <Money locale={locale} value={ticket.est_cost_eur} /> : <span className="text-faint">—</span>}
        </span>
      </div>
    </li>
  );
}

export function OwnerTicketSheet({ ticketId, unit, onClose, restoreFocus }: {
  ticketId: string | null;
  unit?: Unit;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const { t } = useOwnerT();
  return (
    <Sheet open={ticketId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent showCloseButton={false} className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}>
        <SheetHeader className="relative shrink-0 p-5 pr-16">
          <SheetTitle className="text-xl font-medium">{t("repairDetails")}</SheetTitle>
          <SheetDescription>{unit?.label ?? t("propertyRepair")}</SheetDescription>
          <SheetClose asChild>
            <Button type="button" variant="ghost" size="icon" className="absolute top-3 right-3 min-h-11 min-w-11">
              <X aria-hidden="true" /><span className="sr-only">{t("close")}</span>
            </Button>
          </SheetClose>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {ticketId && <TicketDetails key={ticketId} ticketId={ticketId} />}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function TicketDetails({ ticketId }: { ticketId: string }) {
  const { t, locale } = useOwnerT();
  const ticket = useTicket(ticketId);
  const companies = useCompanies();
  const bootstrap = useBootstrap();
  const error = ticket.error ?? companies.error ?? bootstrap.error;
  const data = ticket.data;
  const company = companies.data?.find(({ id }) => id === data?.company_id);
  const unit = bootstrap.data?.units.find(({ id }) => id === data?.unit_id);
  const property = bootstrap.data?.properties.find(({ id }) => id === unit?.property_id);
  const tenant = bootstrap.data?.people.find(({ id }) => id === data?.tenant_id);
  const owner = bootstrap.data?.people.find(({ id }) => id === unit?.owner_id);
  const triage = data?.triage;
  const summary = triage ? localized(locale, triage.summary, triage.summary_pl) : undefined;

  return (
    <div className="space-y-5 px-5 pb-6">
      {error ? <ErrorBlock message={ownerErrorMessage(locale, error)} onRetry={() => void Promise.all([ticket.mutate(), companies.mutate(), bootstrap.mutate()])} />
        : !data || !companies.data || !bootstrap.data ? <LoadingBlock />
        : (
          <>
            <h3 className="text-lg font-medium wrap-anywhere">{asLabel(summary ?? data.claim)}</h3>
            {tenant && data.status !== "done" && data.status !== "invoiced" && data.status !== "paid" && (
              <TenantContactCard tenant={tenant} status={data.status} claim={data.claim}
                unitLabel={unit?.label ?? t("yourUnit")} senderName={owner?.name ?? t("yourLandlord")} />
            )}
            <ClarifyRepair
              ticket={triage && locale === "pl"
                ? { ...data, triage: { ...triage, reason: localized(locale, triage.reason, triage.reason_pl) } }
                : data}
              actor="owner" companies={companies.data} property={property}
              tenantName={tenant?.name.trim().split(/\s+/)[0] || t("unspecifiedTenant")} />
            <GroupedList>
              <GroupedRow title={t("status")} value={<span aria-live="polite"><StatusPill status={data.status} /></span>}
                subtitle={data.tenant_confirmed === false && <span className="text-brand-text">{t("tenantSaysNotFixed")}</span>} />
              <GroupedRow title={t("deadline")} value={<DeadlineChip ticket={data} />} />
              <GroupedRow title={t("tenantReport")} subtitle={data.claim} />
              <GroupedRow title={t("triageSummary")} subtitle={summary ?? t("triagePending")} />
              <GroupedRow title={t("company")} subtitle={company?.name ?? t("companyNotAssigned")}
                value={data.partner_type && <PartnerPill isPartner={data.partner_type !== "non_partner"}
                  contracted={data.partner_type === "contracted"} />} />
              <GroupedRow title={t("appointment")} subtitle={data.appointment_at
                ? <time dateTime={data.appointment_at}>{formatDateTime(data.appointment_at, locale)}</time>
                : t("notBooked")} />
              <CostTypeControl ticket={data} actor="owner" developer={property?.developer} />
              <TicketPhotosAndAnswers ticket={data} />
            </GroupedList>
            <section aria-labelledby="timeline-heading" className="space-y-2">
              <h3 id="timeline-heading" className="section-label ">{t("timeline")}</h3>
              {data.events.length ? <Timeline events={data.events.map((event) => ({
                ...event,
                message: localized(locale, event.message, event.message_pl),
              }))} /> : <EmptyState title={t("noActivity")} />}
            </section>
          </>
        )}
    </div>
  );
}
