"use client";

import { CalendarDays, ChevronDown, ChevronRight, LoaderCircle, Phone } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { asLabel } from "@/components/format";
import { Badge } from "@/components/ui/badge";
import { useNow } from "@/components/deadline-chip";
import { PhotoStrip } from "@/components/photo-strip";
import { RepairProgress } from "@/components/repair-progress";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { confirmFixed, payInvoice, rateTicket, type CompanyView } from "@/lib/api-client";
import { deadlineState } from "@/lib/deadlines";
import { refreshAll } from "@/lib/hooks";
import { tenantDate, tenantDateTime, tenantMoney, tenantPlural, tenantSlot, type TenantKey } from "@/lib/i18n/tenant";
import { localized } from "@/lib/i18n/locale";
import { useTenantT } from "@/lib/i18n/use-locale";
import type { Invoice, Ticket, TicketEvent, TicketStatus } from "@/types";

const card = "lg-glass lg-refract rounded-2xl p-4";

function TenantRepairProgress({ status, className }: { status: TicketStatus; className: string }) {
  const { t } = useTenantT();
  return (
    <RepairProgress
      status={status}
      className={className}
      labels={[t("reported"), t("matched"), t("booked"), t("completed"), t("invoiced"), t("paid")]}
      progressLabel={(step, total, label) => t("progress", { step, total, label })}
    />
  );
}

const eventLabels: ReadonlyMap<string, TenantKey> = new Map([
  ["reported", "reported"], ["clarified", "event_clarified"], ["triaged", "event_triaged"],
  ["needs_human", "managerReview"], ["emergency", "emergency"], ["no_partner", "event_no_partner"],
  ["matched", "matched"], ["owner_approval_requested", "event_owner_approval_requested"],
  ["approved", "event_approved"], ["rejected", "event_rejected"],
  ["calling_company", "event_calling_company"], ["call_started", "event_call_started"],
  ["company_contacted", "event_calling_company"], ["slots_proposed", "event_slots_proposed"],
  ["booked", "visitBooked"], ["accepted", "event_accepted"], ["done", "completed"],
  ["invoiced", "invoiced"], ["paid_from_wallet", "event_paid_from_wallet"],
  ["forwarded_to_tenant", "event_forwarded_to_tenant"], ["invoice_paid", "event_invoice_paid"],
  ["confirmed_fixed", "event_confirmed_fixed"], ["not_fixed", "event_not_fixed"],
  ["cost_type_changed", "event_cost_type_changed"], ["rated", "event_rated"], ["company_removed", "event_company_removed"], ["potential_partner", "event_potential_partner"],
]);

function TenantTimeline({ events }: { events: TicketEvent[] }) {
  const { t, locale } = useTenantT();
  const ordered = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  return (
    <ol className="space-y-3 rounded-2xl bg-black/20 p-4">
      {ordered.map(({ at, actor, type, message, message_pl }, index) => (
        <li key={`${at}-${actor}-${type}-${index}`} className="border-s border-white/15 ps-3">
          <p className="text-sm font-medium">{t(eventLabels.get(type) ?? "event_update")}</p>
          <p className="text-sm wrap-anywhere">{localized(locale, message, message_pl)}</p>
          <p className="mt-1 text-xs text-white/65">
            <time dateTime={at}>{tenantDateTime(at, locale)}</time> · {t(`actor_${actor}`)}
          </p>
        </li>
      ))}
    </ol>
  );
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

export function isCallingCompany(ticket: Ticket) {
  if (ticket.status !== "matched" || ticket.proposed_slots.length > 0) return false;
  const latest = ticket.events.findLast(({ type }) =>
    type === "matched" || type === "calling_company" || type === "call_started" || type === "slots_proposed");
  return latest?.type === "calling_company" || latest?.type === "call_started";
}

/** The next booked visit: the one big thing on the tenant's screen. */
export function NextVisit({ ticket, company }: { ticket: Ticket & { appointment_at: string }; company?: CompanyView }) {
  const { t, locale } = useTenantT();
  const { day, shortDay, time } = tenantSlot(ticket.appointment_at, locale);

  return (
    <section aria-label={t("nextVisit")} className="lg-glass lg-refract rounded-2xl p-5">
      <h2 className="flex items-center gap-2 font-mono text-xs text-[#ffb27a]">
        {locale === "pl" && <CalendarDays aria-hidden="true" className="size-4" />}
        {t("nextVisit")}
      </h2>
      {locale === "pl" ? (
        <p className="mt-2 text-base">
          <time dateTime={ticket.appointment_at} className="tabular text-[22px] font-medium">{time}<span className="text-base font-normal text-white/70"> · {shortDay}</span></time>
          {" · "}{asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl))}
        </p>
      ) : (
        <>
          <time dateTime={ticket.appointment_at} className="tabular mt-2.5 block text-[40px] leading-none font-medium tracking-[-0.03em]">{time}</time>
          <p className="mt-1.5 text-[17px] text-white/70">{day} · {asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl))}</p>
        </>
      )}
      <TenantRepairProgress status={ticket.status} className="mt-4 max-w-none" />
      {company ? (
        <div className="mt-4 flex items-center gap-3 rounded-[20px] bg-black/20 p-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f5f3f0] text-sm font-medium text-[#1a1310]">
            {initials(company.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{company.name}</p>
            <p className="truncate text-[13px] text-white/65">
              {t(ticket.partner_type === "contracted" ? "contracted" : company.is_partner ? "partner" : "company")}{ticket.consent && <> · {t("hasYourNumber")}</>}
            </p>
          </div>
          <a
            href={`tel:${company.phone.replace(/\s/g, "")}`}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-brand pr-4 pl-3 text-sm font-medium text-[#1a1310] shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] transition-[transform,background-color] duration-300 ease-[var(--ease-sheet)] hover:bg-[#ff9a55] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Phone aria-hidden="true" className="size-4 fill-current" strokeWidth={0} /> {t("call")}
          </a>
        </div>
      ) : (
        <p className="mt-4 text-sm text-white/65">{t("contactUnavailable")}</p>
      )}
      {ticket.events.length > 0 && (
        <details className="group mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-1 text-sm text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
            {t("timeline")}
            <ChevronDown className="size-4 transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <TenantTimeline events={ticket.events} />
        </details>
      )}
    </section>
  );
}

/** A booked visit in the Visits list. */
export function VisitCard({ ticket, company, onOpen }: {
  ticket: Ticket & { appointment_at: string };
  company?: CompanyView;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const { t, locale } = useTenantT();
  const { day, time } = tenantSlot(ticket.appointment_at, locale);
  const title = asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl));
  return (
    <article className={`${card} relative flex items-center gap-3`}>
      <button
        type="button"
        aria-label={t("openRepair", { title })}
        onClick={(event) => onOpen(event.currentTarget)}
        className="lg-press absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-white"
      />
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10">
        <CalendarDays className="size-5" strokeWidth={1.5} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="tabular font-medium">{day} · {time}</p>
        <p className="truncate text-[13px] text-white/65">{company?.name ?? t("company")} · {title}</p>
      </div>
    </article>
  );
}

export function RequestCard({ ticket, company, onPickTime }: {
  ticket: Ticket;
  company?: CompanyView;
  onPickTime: (trigger: HTMLButtonElement) => void;
}) {
  const { t, locale } = useTenantT();
  const now = useNow();
  const deadline = deadlineState(ticket, now);
  const due = deadline.stage === "book" && !deadline.late ? tenantSlot(deadline.due_at, locale) : null;
  const bookable = ticket.status === "matched" && !ticket.appointment_at && ticket.proposed_slots.length > 0;
  const count = ticket.proposed_slots.length;
  const plural = tenantPlural(locale, count);
  const update = isCallingCompany(ticket)
    ? company ? t("callingCompany", { company: company.name }) : t("callingUnnamedCompany")
    : ticket.owner_approval === "rejected" ? t("estimateDeclined")
    : ticket.status === "awaiting_owner" ? t("waitingForLandlord")
    : ticket.status === "needs_human" ? t("managerWillCall")
    : ticket.status === "emergency" ? t("emergency")
    : bookable ? company ? t(`offeredTimes_${plural}`, { company: company.name, count }) : t(`offeredUnnamedTimes_${plural}`, { count })
    : null;
  const title = asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl));

  return (
    <article className={`${card} relative`}>
      {!bookable && (
        <button
          type="button"
          aria-label={t("openRepair", { title })}
          onClick={(event) => onPickTime(event.currentTarget)}
          className="lg-press absolute inset-0 z-10 rounded-2xl focus-visible:outline-2 focus-visible:outline-white"
        />
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium wrap-anywhere">{title}</p>
          <p className="mt-0.5 text-[13px] text-white/65">
            {update ?? <time dateTime={ticket.created_at}>{t("reportedOn", { date: tenantDate(ticket.created_at, locale) })}</time>}
          </p>
        </div>
        {!bookable && <ChevronRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-white/50" />}
      </div>
      {deadline.stage === "book" && (
        <p className="mt-1 text-[13px] text-white/65">
          {due ? (
            <time dateTime={deadline.due_at}>{t("confirmVisitBy", { when: `${due.shortDay} ${due.time}` })}</time>
          ) : t("workingOnBooking")}
        </p>
      )}
      <TenantRepairProgress status={ticket.status} className="mt-3.5 max-w-none" />
      {bookable && (
        <Button type="button" variant="light" className="mt-4 h-11 w-full" onClick={(event) => onPickTime(event.currentTarget)}>
          <CalendarDays aria-hidden="true" /> {t("pickTime")}
        </Button>
      )}
    </article>
  );
}

export function canConfirmRepair(ticket: Ticket) {
  return Boolean(ticket.company_id) && (ticket.status === "invoiced" || ticket.status === "paid");
}

export function FinishedCard({ ticket, company, onOpen }: {
  ticket: Ticket;
  company?: CompanyView;
  onOpen: (trigger: HTMLButtonElement) => void;
}) {
  const { t, locale } = useTenantT();
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const [submittedConfirmation, setSubmittedConfirmation] = useState<boolean>();
  const confirmationResult = useRef<HTMLParagraphElement>(null);
  const questionId = useId();
  const savedRating = ticket.rating;
  const confirmation = ticket.tenant_confirmed ?? submittedConfirmation;
  const confirmable = canConfirmRepair(ticket);
  const showConfirmation = confirmable && confirmation !== true;
  const showRating = confirmable && confirmation === true && savedRating === null;
  const title = asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl));
  const shortName = company?.name.trim().split(/\s+/, 1)[0] || t("company");
  const before = ticket.work_photos?.before ?? [];
  const after = ticket.work_photos?.after ?? [];

  useEffect(() => {
    if (submittedConfirmation !== undefined) confirmationResult.current?.focus();
  }, [submittedConfirmation]);

  async function submitConfirmation(fixed: boolean) {
    if (busy || confirmation !== undefined) return;
    setBusy(true);
    try {
      const updated = await confirmFixed(ticket.id, fixed);
      setSubmittedConfirmation(updated.tenant_confirmed ?? fixed);
      void refreshAll();
    } catch {
      toast.error(t("confirmationError"));
    } finally {
      setBusy(false);
    }
  }

  async function submitRating() {
    if (busy || !showRating) return;
    setBusy(true);
    try {
      await rateTicket(ticket.id, rating);
      await refreshAll();
      toast.success(t("ratingThanks"));
    } catch {
      toast.error(t("ratingError"));
    } finally {
      setBusy(false);
    }
  }

  if (showConfirmation) {
    return (
      <article className="lg-glass lg-refract space-y-3 rounded-2xl p-4">
        <div>
          <p className="font-mono text-xs text-white/65">{t("isFixed")}</p>
          <h3 className="mt-1 font-medium">
            <button type="button" className="rounded-sm text-left wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={(event) => onOpen(event.currentTarget)}>
              {title} · {shortName}
            </button>
          </h3>
        </div>
        {(before.length > 0 || after.length > 0) && (
          <div className="flex flex-wrap gap-3">
            <PhotoStrip ids={before} label={t("before")} size={80} />
            <PhotoStrip ids={after} label={t("after")} size={80} />
          </div>
        )}
        {confirmation === false ? (
          <p ref={confirmationResult} tabIndex={-1} role="status" className="text-sm text-white/70">{t("managerNotified")}</p>
        ) : (
          <div aria-busy={busy} className="grid grid-cols-2 gap-2">
            <Button type="button" variant="light" onClick={() => void submitConfirmation(true)} disabled={busy} className="h-auto min-h-11 px-1 py-1 text-[13px] whitespace-normal">
              {t("yesFixed")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => void submitConfirmation(false)} disabled={busy} className="h-auto min-h-11 border-white/10 bg-white/10 px-1 py-1 text-[13px] whitespace-normal text-white hover:bg-white/15 hover:text-white">
              {t("stillBroken")}
            </Button>
          </div>
        )}
      </article>
    );
  }

  return (
    <article className={card}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <button type="button" className="rounded-sm text-left font-medium wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white" onClick={(event) => onOpen(event.currentTarget)}>
            {title}
          </button>
          <p className="mt-0.5 text-[13px] text-white/65">
            {company?.name ?? t("company")}{savedRating !== null && <> · {t("rated", { rating: savedRating })}</>}
          </p>
        </div>
        <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight ${ticket.status === "invoiced" ? "bg-muted text-muted-foreground" : "bg-success/12 text-success"}`}>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          {t(ticket.status === "done" ? "completed" : ticket.status)}
        </Badge>
      </div>
      {showRating && (
        <div className="mt-4 space-y-2 rounded-[20px] bg-black/20 p-4">
          <div className="flex items-center justify-between gap-3">
            <p ref={confirmationResult} id={questionId} tabIndex={-1} className="text-sm">{t("rateRepair")}</p>
            <p className="tabular shrink-0 text-2xl font-medium">{rating}<span className="text-sm text-white/60">/10</span></p>
          </div>
          <Slider
            ref={(element) => {
              element?.querySelector('[role="slider"]')?.setAttribute("aria-labelledby", questionId);
            }}
            className="min-h-11 [&_[data-slot=slider-range]]:bg-brand [&_[data-slot=slider-thumb]]:size-5 [&_[data-slot=slider-thumb]]:after:-inset-3"
            min={1}
            max={10}
            step={1}
            value={[rating]}
            onValueChange={([value]) => setRating(value)}
            disabled={busy}
          />
          <Button type="button" variant="light" onClick={submitRating} disabled={busy} className="h-11 w-full">
            {busy && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
            {busy ? t("sending") : t("sendRating")}
          </Button>
        </div>
      )}
    </article>
  );
}

export function InvoiceCard({ invoice, company }: { invoice: Invoice; company?: CompanyView }) {
  const { t, locale } = useTenantT();
  const [busy, setBusy] = useState(false);
  const paid = invoice.status === "paid";

  async function pay() {
    if (busy || invoice.payer !== "tenant" || invoice.status !== "not_paid") return;
    setBusy(true);
    try {
      await payInvoice(invoice.id);
      await refreshAll();
    } catch {
      toast.error(t("paymentError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`${card} flex items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="tabular font-medium">{t(paid ? "amountPaid" : "amountToPay", { amount: tenantMoney(invoice.amount_eur, locale) })}</p>
        <p className="truncate text-[13px] text-white/65">{company?.name ?? t("company")} · {t("invoiceDue", { date: tenantDate(invoice.due_at, locale) })}</p>
      </div>
      {!paid && (
        <Button type="button" variant="light" onClick={pay} disabled={busy} className="h-10 px-5">
          {busy && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
          {busy ? t("paying") : t("pay")}
        </Button>
      )}
    </article>
  );
}

export function GlassEmpty({ title, description }: { title: string; description?: string }) {
  return (
    <div className="lg-glass rounded-2xl px-5 py-7 text-center">
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 text-sm text-white/65">{description}</p>}
    </div>
  );
}
