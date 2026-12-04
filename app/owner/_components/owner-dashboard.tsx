"use client";

import { Bell, ClipboardList, LayoutGrid, Wallet } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { EmptyState, ErrorBlock, LoadingBlock, Money, PageHeader } from "@/components/index";
import { WalletReceipt } from "@/components/wallet-receipt";
import { useBootstrap, useCompanies, useInvoices, useTickets, useViewer } from "@/lib/hooks";
import { ownerErrorMessage, useOwnerT } from "@/lib/i18n/owner";
import { tenantPlural } from "@/lib/i18n/tenant";
import type { Invoice, TicketStatus } from "@/types";
import { OwnerInvoices } from "./owner-invoices";
import { OwnerRepairRow, OwnerTask, OwnerTicketSheet } from "./owner-ticket";

const needsYou: TicketStatus[] = ["emergency", "needs_human", "awaiting_owner"];
const finished: TicketStatus[] = ["done", "invoiced", "paid"];
const billedPayers = [
  ["developer", "billedToDeveloper"],
  ["insurance", "billedToInsurance"],
  ["tenant", "billedToTenant"],
] as const satisfies readonly [Invoice["payer"], string][];

export function OwnerPageFallback() {
  const { t } = useOwnerT();
  return (
    <>
      <PageHeader title={t("yourProperties")} />
      <main className="mx-auto w-full max-w-7xl px-4 pb-12 sm:px-6"><LoadingBlock /></main>
    </>
  );
}

export function OwnerDashboard() {
  const { t, locale } = useOwnerT();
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
  const paidInvoices = invoices.data
    ?.filter(({ payer, status }) => payer === "owner" && status === "paid")
    .sort((a, b) => Date.parse(b.paid_at ?? b.issued_at) - Date.parse(a.paid_at ?? a.issued_at));
  const paidFromWallet = paidInvoices?.reduce((sum, { amount_eur }) => sum + amount_eur, 0);
  const billedTotals = invoices.data?.reduce((totals, { payer, amount_eur }) => {
    if (payer !== "owner") totals[payer] += amount_eur;
    return totals;
  }, { developer: 0, insurance: 0, tenant: 0 });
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

  const receipt = paidInvoices?.length && companyList
    ? <WalletReceipt invoices={paidInvoices} companies={companyList} />
    : null;

  return (
    <AppShell
      context={property ? `${property.address}, ${property.city}` : t("yourHomes")}
      nav={[
        { label: t("overview"), href: "#overview", icon: <LayoutGrid /> },
        { label: t("needsYou"), href: "#needs", icon: <Bell />, count: tasks?.length || undefined, tone: "alert" },
        { label: t("allRepairs"), href: "#repairs", icon: <ClipboardList />, count: repairs?.length },
        { label: t("wallet"), href: "#wallet", icon: <Wallet /> },
      ]}
      person={owner ? { name: owner.name, role: t("owner") } : undefined}
    >
      <PageHeader
        bar={false}
        title={property?.address ?? t("yourHomes")}
        subtitle={property && units ? `${property.city} · ${t(`homes_${tenantPlural(locale, units.length)}`, { count: units.length })}` : undefined}
      />
      <main key={viewer} className="mx-auto w-full max-w-6xl space-y-12 px-4 pb-16 sm:px-8">
        {bootstrap.data && !owner && !bootstrap.error ? (
          <EmptyState title={t("ownerUnavailable")} description={t("noMatchingOwner")} />
        ) : (
          <>
            <div id="overview" className="stagger grid scroll-mt-28 grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_2.2fr]">
              <Stat label={t("needYou")} value={tasks?.length} accent={Boolean(tasks?.length)} />
              <Stat label={t("openRepairs")} value={openCount} />
              <Stat label={t("homes")} value={units?.length} />
              <div className="@container col-span-2 overflow-hidden rounded-2xl border bg-card lg:col-span-1">
                <div className="flex min-h-32 gap-4 px-5">
                  <dl className="flex min-w-0 flex-1 flex-col justify-between gap-3 py-5">
                    <dt className="text-[13px] text-muted-foreground">{t("paidFromYourWallet")}</dt>
                    <dd className="tabular text-[28px] leading-none font-medium tracking-[-0.02em]">
                      {paidFromWallet === undefined ? <Placeholder /> : <Money locale={locale} value={paidFromWallet} />}
                    </dd>
                  </dl>
                  {receipt && <div className="hidden w-1/2 shrink-0 self-end @min-[22rem]:block">{receipt}</div>}
                </div>
                {billedTotals && (
                  <dl className="space-y-1 border-t px-5 py-3 text-xs text-muted-foreground">
                    {billedPayers.map(([payer, label]) => (
                      <div key={payer} className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                        <dt>{t(label)}</dt>
                        <dd className="tabular-nums text-foreground"><Money locale={locale} value={billedTotals[payer]} /></dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>

            <section id="needs" aria-labelledby="needs-heading" className="scroll-mt-20 space-y-3">
              <h2 id="needs-heading" className="flex items-baseline gap-2 text-[15px] font-medium">
                {t("needsYou")}
                {tasks && tasks.length > 0 && <span className="tabular font-mono text-xs text-brand-text">{tasks.length}</span>}
              </h2>
              {error ? <ErrorBlock message={ownerErrorMessage(locale, error)} onRetry={() => void Promise.all([bootstrap.mutate(), tickets.mutate(), companies.mutate()])} />
                : !tasks || !units || !companyList ? <LoadingBlock lines={2} />
                : !tasks.length ? <EmptyState title={t("nothingNeedsYou")} description={t("decisionDescription")} />
                : <div className="space-y-3">{tasks.map((ticket) => (
                    <OwnerTask key={ticket.id} ticket={ticket} {...rowProps(ticket.id, ticket.unit_id, ticket.company_id, ticket.tenant_id)} />
                  ))}</div>}
            </section>

            <section id="repairs" aria-labelledby="repairs-heading" className="scroll-mt-20 space-y-3">
              <h2 id="repairs-heading" className="text-[15px] font-medium">{t("allRepairs")}</h2>
              {error ? null
                : !repairs || !units || !companyList ? <LoadingBlock />
                : !repairs.length ? <EmptyState title={t("noRepairs")} description={t("noRepairsDescription")} />
                : (
                  <div className="overflow-hidden rounded-2xl border bg-card">
                    <div aria-hidden="true" className="hidden grid-cols-[88px_minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_96px] gap-4 border-b px-5 py-3 text-xs text-faint md:grid">
                      <span>{t("home")}</span><span>{t("problem")}</span><span>{t("company")}</span><span>{t("status")}</span><span className="text-right">{t("cost")}</span>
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
  const { t } = useOwnerT();
  return <span className="inline-block h-7 w-12 rounded-md bg-white/8" aria-label={t("loading")} />;
}

function Stat({ label, value, accent = false }: { label: string; value: ReactNode; accent?: boolean }) {
  return (
    <dl className="flex h-32 flex-col justify-between rounded-2xl border bg-card p-5">
      <dt className="text-[13px] text-muted-foreground">{label}</dt>
      <dd className={`tabular text-[28px] leading-none font-medium tracking-[-0.02em] ${accent ? "text-brand-text" : ""}`}>
        {value ?? <Placeholder />}
      </dd>
    </dl>
  );
}
