"use client";

import { Check, LoaderCircle, X } from "lucide-react";
import { useState } from "react";
import { ClarifyRepair } from "@/components/clarify";
import { toast } from "sonner";
import { TenantContactCard } from "@/components/contact-card";
import {
  EmptyState, ErrorBlock, GroupedList, GroupedRow, LoadingBlock, Money,
  StatusPill, Timeline, asLabel, formatDate, formatDateTime, formatMoney,
} from "@/components/index";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { approveTicket } from "@/lib/api-client";
import { refreshAll, useBootstrap, useCompanies, useTicket } from "@/lib/hooks";
import { MatchBreakdown } from "@/components/match-breakdown";
import { RepairProgress } from "@/components/repair-progress";
import type { Company, Person, Ticket, Unit } from "@/types";

function useDecision(ticket: Ticket) {
  const [pending, setPending] = useState<"approve" | "decline" | null>(null);
  const [approved, setApproved] = useState(false);

  async function decide(approve: boolean) {
    setPending(approve ? "approve" : "decline");
    try {
      const updated = await approveTicket(ticket.id, approve);
      if (updated.owner_approval !== (approve ? "approved" : "rejected")) {
        await refreshAll();
        toast.error(updated.events.at(-1)?.message ?? "The repair could not be updated.");
      } else {
        if (approve) {
          setApproved(true);
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
        await refreshAll();
        toast.success(approve ? "Approved · the tenant can book a time now" : "Estimate declined");
      }
    } catch (error) {
      toast.error((error as Error).message);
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
  const { pending, approved, decide } = useDecision(ticket);
  const awaiting = ticket.status === "awaiting_owner" && ticket.owner_approval === "pending";
  const unclear = ticket.status === "needs_human";
  const emergency = ticket.status === "emergency";
  const summary = asLabel(ticket.triage?.summary ?? ticket.claim);
  const home = unit?.label ?? "your home";
  const candidate = ticket.candidates.find(({ company_id }) => company_id === ticket.company_id);

  const kicker = emergency ? "Emergency" : unclear ? "Hestia can't tell what's wrong" : `Above your ${formatMoney(300)} limit`;
  const headline = unclear || emergency ? `${home[0].toUpperCase()}${home.slice(1)}` : summary;
  const detail = unclear
    ? `${tenant?.name ?? "The tenant"} wrote \u201c${asLabel(ticket.claim)}\u201d`
    : [company?.name, home].filter(Boolean).join(" · ");

  return (
    <article className="grid gap-5 rounded-2xl border bg-card p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col">
        <p className={`flex items-center gap-2 text-[13px] ${emergency ? "text-[#ff7a7e]" : "text-brand-text"}`}>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{kicker}
        </p>
        <h3 className="mt-2 text-lg font-medium tracking-[-0.01em] wrap-anywhere">
          {awaiting && ticket.est_cost_eur !== null ? <>{summary} <span className="tabular text-muted-foreground">· <Money value={ticket.est_cost_eur} /></span></> : headline}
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
                {approved ? <><Check aria-hidden="true" /> Approved</> : (
                  <>
                    {pending === "approve" && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
                    Approve <Money value={ticket.est_cost_eur ?? 0} />
                  </>
                )}
              </Button>
              <Button variant="outline" disabled={pending !== null} onClick={() => void decide(false)}>
                {pending === "decline" && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
                Decline
              </Button>
              <Button id={`owner-repair-${ticket.id}`} variant="ghost" aria-haspopup="dialog" onClick={onOpen}>Details</Button>
            </>
          ) : (
            <>
              <Button id={`owner-repair-${ticket.id}`} aria-haspopup="dialog" onClick={onOpen}>{unclear ? "Clarify" : "Open"}</Button>
              {unclear && tenant && <Button variant="outline" asChild><a href={`tel:${tenant.phone.replace(/\s/g, "")}`}>Call {tenant.name.split(" ")[0]}</a></Button>}
            </>
          )}
        </div>
      </div>
      {awaiting && candidate ? <MatchBreakdown candidate={candidate} /> : null}
    </article>
  );
}

function nextLine(ticket: Ticket, company?: Company) {
  if (ticket.status === "scheduled" && ticket.appointment_at) return formatDateTime(ticket.appointment_at);
  if (ticket.status === "matched" && company?.booking === "phone") return "Calling for times";
  if (ticket.status === "matched") return "Waiting for the tenant to pick a time";
  if (ticket.status === "paid" && ticket.rating !== null) return `Rated ${ticket.rating}/10`;
  return null;
}

/** One repair in the owner's list. The whole row opens the details sheet. */
export function OwnerRepairRow({ ticket, company, unit, tenant, onOpen }: RowProps) {
  const summary = asLabel(ticket.triage?.summary ?? ticket.claim);
  const next = nextLine(ticket, company);

  return (
    <li className="relative">
      <button
        id={`owner-repair-${ticket.id}`}
        type="button"
        aria-haspopup="dialog"
        aria-label={`View repair details: ${summary}`}
        onClick={onOpen}
        className="peer absolute inset-0 z-10 cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      />
      <div className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-2 px-5 py-4 transition-colors duration-150 peer-hover:bg-[#1c1c1e] md:grid-cols-[88px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_96px] md:items-center">
        <span className="text-[13px] text-faint">{unit?.label ?? "—"}</span>
        <span className="min-w-0">
          <span className="block text-sm wrap-anywhere">{summary}</span>
          <span className="block text-[13px] text-muted-foreground">{tenant?.name ?? "Tenant"} · {formatDate(ticket.created_at)}</span>
        </span>
        <span className="col-start-2 min-w-0 md:col-start-auto">
          <span className="block text-sm wrap-anywhere">{company?.name ?? "Not assigned"}</span>
          {company && (
            <span className="block text-[13px] text-muted-foreground">
              {company.is_partner ? "Partner" : company.booking === "phone" ? "Books by phone" : "Company"}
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
          {ticket.est_cost_eur !== null ? <Money value={ticket.est_cost_eur} /> : <span className="text-faint">—</span>}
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
  return (
    <Sheet open={ticketId !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent showCloseButton={false} className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}>
        <SheetHeader className="relative shrink-0 p-5 pr-16">
          <SheetTitle className="text-xl font-medium">Repair details</SheetTitle>
          <SheetDescription>{unit?.label ?? "Property repair"}</SheetDescription>
          <SheetClose asChild>
            <Button type="button" variant="ghost" size="icon" className="absolute top-3 right-3 min-h-11 min-w-11">
              <X aria-hidden="true" /><span className="sr-only">Close</span>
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

  return (
    <div className="space-y-5 px-5 pb-6">
      {error ? <ErrorBlock message={error.message} onRetry={() => void Promise.all([ticket.mutate(), companies.mutate(), bootstrap.mutate()])} />
        : !data || !companies.data || !bootstrap.data ? <LoadingBlock />
        : (
          <>
            {tenant && data.status !== "done" && data.status !== "invoiced" && data.status !== "paid" && (
              <TenantContactCard tenant={tenant} status={data.status} claim={data.claim}
                unitLabel={unit?.label ?? "your unit"} senderName={owner?.name ?? "Your landlord"} />
            )}
            <ClarifyRepair ticket={data} actor="owner" companies={companies.data} property={property}
              tenantName={tenant?.name.trim().split(/\s+/)[0] || "The tenant"} />
            <GroupedList>
              <GroupedRow title="Status" value={<span aria-live="polite"><StatusPill status={data.status} /></span>} />
              <GroupedRow title="Tenant’s report" subtitle={data.claim} />
              <GroupedRow title="Triage summary" subtitle={data.triage?.summary ?? "Triage pending"} />
              <GroupedRow title="Company" subtitle={company?.name ?? "Company not assigned"} />
              <GroupedRow title="Appointment" subtitle={data.appointment_at
                ? <time dateTime={data.appointment_at}>{formatDateTime(data.appointment_at)}</time>
                : "Not booked yet"} />
            </GroupedList>
            <section aria-labelledby="timeline-heading" className="space-y-2">
              <h3 id="timeline-heading" className="section-label ">Timeline</h3>
              {data.events.length ? <Timeline events={data.events} /> : <EmptyState title="No activity yet" />}
            </section>
          </>
        )}
    </div>
  );
}
