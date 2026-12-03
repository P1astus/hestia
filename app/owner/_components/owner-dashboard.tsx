"use client";

import { Bell, ClipboardList, LayoutGrid, Wallet } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorBlock, LoadingBlock, Money, PageHeader } from "@/components/index";
import { WalletReceipt } from "@/components/wallet-receipt";
import { useBootstrap, useCompanies, useInvoices, useTickets, useViewer } from "@/lib/hooks";
import type { TicketStatus } from "@/types";
import { OwnerInvoices } from "./owner-invoices";
import { OwnerRepairRow, OwnerTask, OwnerTicketSheet } from "./owner-ticket";

const needsYou: TicketStatus[] = ["emergency", "needs_human", "awaiting_owner"];
const finished: TicketStatus[] = ["done", "invoiced", "paid"];

export function OwnerDashboard() {
  const viewer = useViewer("p_maria");
  const bootstrap = useBootstrap();
  const tickets = useTickets({ owner_id: viewer });
  const companies = useCompanies();
  const invoices = useInvoices({ owner_id: viewer });
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);
  const lastOpenedTicket = useRef<string | null>(null);

  const companyList = companies.data;
  const people = bootstrap.data?.people;
  const owner = people?.find(({ id, role }) => id === viewer && role === "owner");
  const units = bootstrap.data?.units.filter(({ owner_id }) => owner_id === viewer);
  const property = bootstrap.data?.properties.find(({ id }) => id === units?.[0]?.property_id);
  const openTicket = tickets.data?.find(({ id }) => id === openTicketId);
  const tasks = tickets.data?.filter(({ status }) => needsYou.includes(status));
  const repairs = tickets.data
    ?.filter(({ status }) => !needsYou.includes(status))
    .sort((a, b) => Number(finished.includes(a.status)) - Number(finished.includes(b.status)) || Date.parse(b.created_at) - Date.parse(a.created_at));
  const openCount = tickets.data?.filter(({ status }) => !finished.includes(status)).length;
  const paidFromWallet = invoices.data
    ?.filter(({ payer, status }) => payer === "owner" && status === "paid")
    .reduce((sum, { amount_eur }) => sum + amount_eur, 0);
  const error = bootstrap.error ?? tickets.error ?? companies.error;

  function open(id: string) {
    lastOpenedTicket.current = id;
    setOpenTicketId(id);
  }

  const rowProps = (ticketId: string, unitId: string, companyId: string | null, tenantId: string) => ({
    unit: units?.find(({ id }) => id === unitId),
    company: companyList?.find(({ id }) => id === companyId),
    tenant: people?.find(({ id }) => id === tenantId),
    onOpen: () => open(ticketId),
  });

  const paidInvoices = invoices.data
    ?.filter(({ payer, status }) => payer === "owner" && status === "paid")
    .sort((a, b) => Date.parse(b.paid_at ?? b.issued_at) - Date.parse(a.paid_at ?? a.issued_at));

  return (
    <AppShell
      context={property ? `${property.address}, ${property.city}` : "Your homes"}
      nav={[
        { label: "Overview", href: "#overview", icon: <LayoutGrid /> },
        { label: "Needs you", href: "#needs", icon: <Bell />, count: tasks?.length || undefined, tone: "alert" },
        { label: "All repairs", href: "#repairs", icon: <ClipboardList />, count: repairs?.length },
        { label: "Wallet", href: "#wallet", icon: <Wallet /> },
      ]}
      person={owner ? { name: owner.name, role: "Owner" } : undefined}
    >
      <PageHeader
        bar={false}
        title={property?.address ?? "Your homes"}
        subtitle={property && units ? `${property.city} · ${units.length} ${units.length === 1 ? "home" : "homes"}` : undefined}
      />
      <main key={viewer} className="mx-auto w-full max-w-6xl space-y-12 px-4 pb-16 sm:px-8">
        {bootstrap.data && !owner && !bootstrap.error ? (
          <EmptyState title="Owner unavailable" description="No owner matches this viewer" />
        ) : (
          <>
            <dl id="overview" className="stagger grid scroll-mt-28 grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_2.2fr]">
              <Stat label="Need you" value={tasks?.length} accent={Boolean(tasks?.length)} />
              <Stat label="Open repairs" value={openCount} />
              <Stat label="Homes" value={units?.length} />
              <div className="relative col-span-2 flex h-32 overflow-hidden rounded-2xl border bg-card lg:col-span-1">
                <div className="flex flex-col justify-between p-5">
                  <dt className="text-[13px] text-muted-foreground">Paid from your wallet</dt>
                  <dd className="tabular text-[28px] leading-none font-medium tracking-[-0.02em]">
                    {paidFromWallet === undefined ? <Placeholder /> : <Money value={paidFromWallet} />}
                  </dd>
                </div>
                {paidInvoices && companyList && paidInvoices.length > 0 && (
                  <div className="absolute top-6 right-5 bottom-0 hidden w-[56%] sm:flex sm:items-end">
                    <WalletReceipt invoices={paidInvoices} companies={companyList} />
                  </div>
                )}
              </div>
            </dl>

            <section id="needs" aria-labelledby="needs-heading" className="scroll-mt-20 space-y-3">
              <h2 id="needs-heading" className="flex items-baseline gap-2 text-[15px] font-medium">
                Needs you
                {tasks && tasks.length > 0 && <span className="tabular font-mono text-xs text-brand-text">{tasks.length}</span>}
              </h2>
              {error ? <ErrorBlock message={error.message} onRetry={() => void Promise.all([bootstrap.mutate(), tickets.mutate(), companies.mutate()])} />
                : !tasks || !units || !companyList ? <LoadingBlock lines={2} />
                : !tasks.length ? <EmptyState title="Nothing needs you" description="Hestia asks you when a repair needs a decision" />
                : <div className="space-y-3">{tasks.map((ticket) => (
                    <OwnerTask key={ticket.id} ticket={ticket} {...rowProps(ticket.id, ticket.unit_id, ticket.company_id, ticket.tenant_id)} />
                  ))}</div>}
            </section>

            <section id="repairs" aria-labelledby="repairs-heading" className="scroll-mt-20 space-y-3">
              <h2 id="repairs-heading" className="text-[15px] font-medium">All repairs</h2>
              {error ? null
                : !repairs || !units || !companyList ? <LoadingBlock />
                : !repairs.length ? <EmptyState title="No repairs yet" description="Repairs your tenants report appear here" />
                : (
                  <div className="overflow-hidden rounded-2xl border bg-card">
                    <div aria-hidden="true" className="hidden grid-cols-[88px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_96px] gap-4 border-b px-5 py-3 text-xs text-faint md:grid">
                      <span>Home</span><span>Problem</span><span>Company</span><span>Status</span><span className="text-right">Cost</span>
                    </div>
                    <ul className="divide-y">
                      {repairs.map((ticket) => (
                        <OwnerRepairRow key={ticket.id} ticket={ticket} {...rowProps(ticket.id, ticket.unit_id, ticket.company_id, ticket.tenant_id)} />
                      ))}
                    </ul>
                  </div>
                )}
            </section>

            <OwnerInvoices ownerId={viewer} units={units} companies={companyList} people={people}
              lookupError={bootstrap.error ?? companies.error}
              retryLookups={() => Promise.all([bootstrap.mutate(), companies.mutate()])} />
            <OwnerTicketSheet ticketId={openTicket?.id ?? null}
              unit={units?.find(({ id }) => id === openTicket?.unit_id)}
              onClose={() => setOpenTicketId(null)}
              restoreFocus={() => document.getElementById(`owner-repair-${lastOpenedTicket.current}`)?.focus()} />
          </>
        )}
      </main>
    </AppShell>
  );
}

function Placeholder() {
  return <span className="inline-block h-7 w-12 rounded-md bg-white/8" aria-label="Loading" />;
}

function Stat({ label, value, accent = false }: { label: string; value: ReactNode; accent?: boolean }) {
  return (
    <div className="flex h-32 flex-col justify-between rounded-2xl border bg-card p-5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className={`tabular text-[28px] leading-none font-medium tracking-[-0.02em] ${accent ? "text-brand-text" : ""}`}>
        {value ?? <Placeholder />}
      </dd>
    </div>
  );
}
