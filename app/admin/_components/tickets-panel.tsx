"use client";

import { adminErrorMessage, useAdminT } from "@/lib/i18n/admin";
import { tradeCategory } from "@/components/clarify/trades";
import { ChevronRight, ClipboardList } from "lucide-react";
import { useRef, useState } from "react";
import { CostTypeChip } from "./cost-type";
import { DeadlineChip, useNow } from "@/components/deadline-chip";
import {
  EmptyState, ErrorBlock, formatDateTime, GroupedList, LoadingBlock, Money, PartnerPill, StatusPill,
} from "@/components/index";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deadlineState } from "@/lib/deadlines";
import { refreshAll, useBootstrap, useCompanies, useTickets } from "@/lib/hooks";
import type { Ticket, TicketStatus } from "@/types";
import { FilterChips } from "./filter-chips";
import { TicketSheet } from "./ticket-sheet";

const filters = [
  { value: "all", label: "all" },
  { value: "late", label: "lateCount" },
  { value: "human", label: "human" },
  { value: "owner", label: "waitingForOwner" },
  { value: "scheduled", label: "scheduled" },
  { value: "invoices", label: "invoicedOrPaid" },
] as const;

type Filter = typeof filters[number]["value"];

const filteredStatuses: Record<Exclude<Filter, "all" | "late">, TicketStatus[]> = {
  human: ["needs_human", "emergency"],
  owner: ["awaiting_owner"],
  scheduled: ["scheduled"],
  invoices: ["invoiced", "paid"],
};

const columns = ["created", "unit", "repair", "trade", "company", "status", "deadline", "cost"] as const;

function TicketCompany({ name, partnerType }: { name: string; partnerType: Ticket["partner_type"] }) {
  const { t } = useAdminT();
  return (
    <span className="block wrap-anywhere">
      {name}
      {partnerType === "contracted" ? (
        <span className="block text-xs text-muted-foreground">{t("contracted")}</span>
      ) : partnerType && (
        <span className="mt-1 block"><PartnerPill isPartner={partnerType === "partner"} /></span>
      )}
    </span>
  );
}

export function TicketsPanel() {
  const { t, locale } = useAdminT();
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const filterRow = useRef<HTMLDivElement>(null);
  const tickets = useTickets();
  const bootstrap = useBootstrap();
  const companies = useCompanies();
  const now = useNow();

  const error = tickets.error ?? bootstrap.error ?? companies.error;
  const units = new Map(bootstrap.data?.units.map((unit) => [unit.id, unit.label]));
  const names = new Map(companies.data?.map((company) => [company.id, company.name]));
  const lateTickets = tickets.data?.filter((ticket) => {
    const deadline = deadlineState(ticket, now);
    return deadline.late && deadline.stage !== "met";
  });
  const options = filters.map(({ value, label }) => ({
    value,
    label: t(label, { count: lateTickets?.length ?? 0 }),
  }));
  const shown = filter === "late"
    ? lateTickets
    : tickets.data?.filter(({ status }) => filter === "all" || filteredStatuses[filter].includes(status));

  function companyName(ticket: Ticket) {
    return ticket.company_id ? names.get(ticket.company_id) ?? ticket.company_id : "–";
  }

  function openTicket(id: string, button: HTMLButtonElement | null) {
    trigger.current = button;
    setSelectedId(id);
  }

  function restoreFocus() {
    if (trigger.current?.getClientRects().length) {
      trigger.current.focus();
    } else {
      filterRow.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    }
  }

  return (
    <div className="space-y-4">
      <div ref={filterRow}>
        <FilterChips label={t("filterTickets")} options={options} value={filter} onChange={setFilter} />
      </div>
      {error ? (
        <ErrorBlock message={adminErrorMessage(error, locale, t("loadTicketsError"))} onRetry={() => void refreshAll()} />
      ) : !shown || !bootstrap.data || !companies.data ? (
        <LoadingBlock lines={5} />
      ) : shown.length === 0 ? (
        <EmptyState icon={<ClipboardList />} title={t(filter === "all" ? "noTickets" : "noFilteredTickets")} />
      ) : (
        <>
          <div role="region" aria-label={t("ticketsTable")} tabIndex={0}
            className="hidden overflow-x-auto rounded-2xl border bg-card focus-visible:outline-2 focus-visible:outline-ring lg:block [&>[data-slot=table-container]]:overflow-visible">
            <Table aria-label={t("repairTickets")} className="min-w-[960px] table-fixed text-sm">
              <colgroup>
                <col className="w-[12%]" />
                <col className="w-[9%]" />
                <col className="w-[20%]" />
                <col className="w-[8%]" />
                <col className="w-[12%]" />
                <col className="w-[13%]" />
                <col className="w-[14%]" />
                <col className="w-[12%]" />
              </colgroup>
              <TableHeader className="bg-muted/35">
                <TableRow className="hover:bg-transparent">
                  {columns.map((column) => (
                    <TableHead key={column} scope="col" className="h-12 text-muted-foreground first:pl-5">{t(column)}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((ticket) => (
                  <TableRow
                    key={ticket.id}
                    className="cursor-pointer focus-within:bg-muted/40"
                    onClick={(event) => openTicket(ticket.id, event.currentTarget.querySelector("button"))}
                  >
                    <TableCell className="py-3 pl-5 whitespace-normal text-muted-foreground">
                      <time dateTime={ticket.created_at}>{formatDateTime(ticket.created_at, locale)}</time>
                    </TableCell>
                    <TableCell className="whitespace-normal wrap-anywhere">{units.get(ticket.unit_id) ?? ticket.unit_id}</TableCell>
                    <TableCell className="py-1">
                      <button
                        type="button"
                        aria-haspopup="dialog"
                        className="block min-h-11 w-full cursor-pointer rounded-md py-2 text-left font-medium whitespace-normal wrap-anywhere hover:text-brand-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                      >
                        <span className="line-clamp-2">{ticket.claim}</span>
                        {ticket.tenant_confirmed === false && <span className="block text-xs font-normal text-brand-text">{t("notFixed")}</span>}
                      </button>
                    </TableCell>
                    <TableCell className={locale === "en" ? "whitespace-normal capitalize" : "whitespace-normal"}>{ticket.triage?.trade ? tradeCategory(ticket.triage.trade, locale) : "–"}</TableCell>
                    <TableCell className="whitespace-normal"><TicketCompany name={companyName(ticket)} partnerType={ticket.partner_type} /></TableCell>
                    <TableCell><StatusPill status={ticket.status} /></TableCell>
                    <TableCell><DeadlineChip ticket={ticket} now={now} /></TableCell>
                    <TableCell>
                      <CostTypeChip costType={ticket.cost_type} />
                      {ticket.est_cost_eur !== null && (
                        <span className="mt-1 block text-xs text-muted-foreground">
                          <span className="sr-only">{t("estimatedCost")} </span><Money locale={locale} value={ticket.est_cost_eur} />
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="lg:hidden">
            <GroupedList>
              {shown.map((ticket) => (
                <button
                  key={ticket.id}
                  type="button"
                  aria-haspopup="dialog"
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 px-4 py-3 text-start hover:bg-muted/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
                  onClick={(event) => openTicket(ticket.id, event.currentTarget)}
                >
                  <span className="grid min-w-0 flex-1 gap-1.5">
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <time dateTime={ticket.created_at}>{formatDateTime(ticket.created_at, locale)}</time>
                      <span className="wrap-anywhere">{units.get(ticket.unit_id) ?? ticket.unit_id}</span>
                    </span>
                    <span className="line-clamp-2 font-medium">{ticket.claim}</span>
                    {ticket.tenant_confirmed === false && <span className="text-xs text-brand-text">{t("notFixed")}</span>}
                    <span className={locale === "en" ? "text-sm text-muted-foreground capitalize" : "text-sm text-muted-foreground"}>{ticket.triage?.trade ? tradeCategory(ticket.triage.trade, locale) : "–"}</span>
                    <TicketCompany name={companyName(ticket)} partnerType={ticket.partner_type} />
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusPill status={ticket.status} />
                      <DeadlineChip ticket={ticket} now={now} />
                      <CostTypeChip costType={ticket.cost_type} />
                      {ticket.est_cost_eur !== null && (
                        <span className="text-xs text-muted-foreground">
                          <span className="sr-only">{t("estimatedCost")} </span><Money locale={locale} value={ticket.est_cost_eur} />
                        </span>
                      )}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </GroupedList>
          </div>
        </>
      )}
      <TicketSheet id={selectedId} onClose={() => setSelectedId(null)} restoreFocus={restoreFocus} />
    </div>
  );
}
