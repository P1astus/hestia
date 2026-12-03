"use client";

import { CalendarDays, ChevronDown, ChevronRight, LoaderCircle, Phone } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { asLabel, formatDate, formatSlot, Money, StatusPill, Timeline } from "@/components/index";
import { RepairProgress } from "@/components/repair-progress";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { payInvoice, rateTicket, type CompanyView } from "@/lib/api-client";
import { refreshAll } from "@/lib/hooks";
import type { Invoice, Ticket } from "@/types";

const card = "lg-glass lg-refract rounded-3xl p-4";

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
  const { day, time } = formatSlot(ticket.appointment_at);

  return (
    <section aria-label="Next visit" className="lg-glass lg-refract rounded-[30px] p-5">
      <p className="font-mono text-xs text-[#ffb27a]">Next visit</p>
      <time dateTime={ticket.appointment_at} className="tabular mt-2.5 block text-[40px] leading-none font-medium tracking-[-0.03em]">{time}</time>
      <p className="mt-1.5 text-[17px] text-white/70">{day} · {asLabel(ticket.triage?.summary || ticket.claim)}</p>
      <RepairProgress status={ticket.status} className="mt-4 max-w-none" />
      {company ? (
        <div className="mt-4 flex items-center gap-3 rounded-[20px] bg-black/20 p-3">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#f5f3f0] text-sm font-semibold text-[#1a1310]">
            {initials(company.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-medium">{company.name}</p>
            <p className="truncate text-[13px] text-white/65">
              {company.is_partner ? "Partner" : "Company"}{ticket.consent ? " · has your number" : ""}
            </p>
          </div>
          <a
            href={`tel:${company.phone.replace(/\s/g, "")}`}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-brand pr-4 pl-3 text-sm font-medium text-[#1a1310] shadow-[inset_0_1px_0_rgb(255_255_255/0.35)] transition-[transform,background-color] duration-300 ease-[var(--ease-sheet)] hover:bg-[#ff9a55] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <Phone aria-hidden="true" className="size-4 fill-current" strokeWidth={0} /> Call
          </a>
        </div>
      ) : (
        <p className="mt-4 text-sm text-white/65">Company contact details are unavailable</p>
      )}
      {ticket.events.length > 0 && (
        <details className="group mt-3">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between rounded-xl px-1 text-sm text-white/70 hover:text-white focus-visible:outline-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
            What happened so far
            <ChevronDown className="size-4 transition-transform duration-300 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="[&_ol]:bg-black/20 [&_ol]:border-0">
            <Timeline events={ticket.events} />
          </div>
        </details>
      )}
    </section>
  );
}

/** A booked visit in the Visits list. */
export function VisitCard({ ticket, company }: { ticket: Ticket & { appointment_at: string }; company?: CompanyView }) {
  const { day, time } = formatSlot(ticket.appointment_at);
  return (
    <article className={`${card} flex items-center gap-3`}>
      <span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10">
        <CalendarDays className="size-5" strokeWidth={1.5} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="tabular font-medium">{day} · {time}</p>
        <p className="truncate text-[13px] text-white/65">{company?.name ?? "Company"} · {asLabel(ticket.triage?.summary || ticket.claim)}</p>
      </div>
    </article>
  );
}

export function RequestCard({ ticket, company, onPickTime }: {
  ticket: Ticket;
  company?: CompanyView;
  onPickTime: (trigger: HTMLButtonElement) => void;
}) {
  const bookable = ticket.status === "matched" && !ticket.appointment_at && ticket.proposed_slots.length > 0;
  const update = isCallingCompany(ticket)
    ? `Calling ${company?.name ?? "the company"} for times`
    : ticket.owner_approval === "rejected" ? "Your landlord declined the estimate"
    : ticket.status === "awaiting_owner" ? "Waiting for your landlord to approve"
    : ticket.status === "needs_human" ? "Hestia couldn't tell what's wrong · your landlord will call"
    : bookable ? `${company?.name ?? "The company"} offered ${ticket.proposed_slots.length} times`
    : null;
  const title = asLabel(ticket.triage?.summary || ticket.claim);

  return (
    <article className={`${card} relative`}>
      {!bookable && (
        <button
          type="button"
          aria-label={`Open ${title}`}
          onClick={(event) => onPickTime(event.currentTarget)}
          className="lg-press absolute inset-0 z-10 rounded-3xl focus-visible:outline-2 focus-visible:outline-white"
        />
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium wrap-anywhere">{title}</p>
          <p className="mt-0.5 text-[13px] text-white/65">
            {update ?? <time dateTime={ticket.created_at}>Reported {formatDate(ticket.created_at)}</time>}
          </p>
        </div>
        {!bookable && <ChevronRight aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-white/50" />}
      </div>
      <RepairProgress status={ticket.status} className="mt-3.5 max-w-none" />
      {bookable && (
        <Button type="button" variant="light" className="mt-4 h-11 w-full rounded-2xl" onClick={(event) => onPickTime(event.currentTarget)}>
          <CalendarDays aria-hidden="true" /> Pick a time
        </Button>
      )}
    </article>
  );
}

export function FinishedCard({ ticket, company }: { ticket: Ticket; company?: CompanyView }) {
  const [rating, setRating] = useState(5);
  const [busy, setBusy] = useState(false);
  const questionId = useId();
  const savedRating = ticket.rating;

  async function submitRating() {
    if (busy || savedRating !== null) return;
    setBusy(true);
    try {
      await rateTicket(ticket.id, rating);
      await refreshAll();
      toast.success("Thanks · your rating helps other tenants");
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={card}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium wrap-anywhere">{asLabel(ticket.triage?.summary || ticket.claim)}</p>
          <p className="mt-0.5 text-[13px] text-white/65">
            {company?.name ?? "Company"}{savedRating !== null ? ` · you rated ${savedRating}/10` : ""}
          </p>
        </div>
        <StatusPill status={ticket.status} />
      </div>
      {savedRating === null && (ticket.status === "invoiced" || ticket.status === "paid") && (
        <div className="mt-4 space-y-2 rounded-[20px] bg-black/20 p-4">
          <div className="flex items-center justify-between gap-3">
            <p id={questionId} className="text-sm">How happy are you with the repair?</p>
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
          <Button type="button" variant="light" onClick={submitRating} disabled={busy} className="h-11 w-full rounded-2xl">
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
            {busy ? "Sending" : "Send rating"}
          </Button>
        </div>
      )}
    </article>
  );
}

export function InvoiceCard({ invoice, company }: { invoice: Invoice; company?: CompanyView }) {
  const [busy, setBusy] = useState(false);
  const paid = invoice.status === "paid";

  async function pay() {
    if (busy || invoice.payer !== "tenant" || invoice.status !== "not_paid") return;
    setBusy(true);
    try {
      await payInvoice(invoice.id);
      await refreshAll();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`${card} flex items-center justify-between gap-3`}>
      <div className="min-w-0">
        <p className="tabular font-medium"><Money value={invoice.amount_eur} /> {paid ? "paid" : "to pay"}</p>
        <p className="truncate text-[13px] text-white/65">{company?.name ?? "Company"} · due {formatDate(invoice.due_at)}</p>
      </div>
      {!paid && (
        <Button type="button" variant="light" onClick={pay} disabled={busy} className="h-10 rounded-full px-5">
          {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />}
          {busy ? "Paying" : "Pay"}
        </Button>
      )}
    </article>
  );
}

export function GlassEmpty({ title, description }: { title: string; description?: string }) {
  return (
    <div className="lg-glass rounded-3xl px-5 py-7 text-center">
      <p className="font-medium">{title}</p>
      {description && <p className="mt-1 text-sm text-white/65">{description}</p>}
    </div>
  );
}
