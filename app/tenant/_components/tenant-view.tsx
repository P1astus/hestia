"use client";

import { CalendarDays, Home, MessageCircle, Plus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { HearthBackdrop, RefractFilter } from "@/components/hearth-backdrop";
import { ErrorBlock, LoadingBlock } from "@/components/index";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { BRAND } from "@/lib/brand";
import { useBootstrap, useCompanies, useInvoices, useTickets, useViewer } from "@/lib/hooks";
import type { Ticket, TicketStatus } from "@/types";
import { FinishedCard, GlassEmpty, InvoiceCard, NextVisit, RequestCard, VisitCard } from "./repair-activity";
import { RepairSheet } from "./repair-sheet";
import { TenantSheet } from "./tenant-sheet";

const openStatuses: TicketStatus[] = ["reported", "needs_human", "emergency", "matched", "awaiting_owner"];
const finishedStatuses: TicketStatus[] = ["done", "invoiced", "paid"];
const segments = [
  { id: "open", label: "Open" },
  { id: "visits", label: "Visits" },
  { id: "done", label: "Done" },
] as const;
type Segment = (typeof segments)[number]["id"];

export function TenantView() {
  const viewer = useViewer("p_lena");
  return <Resident key={viewer} viewer={viewer} />;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

function Resident({ viewer }: { viewer: string }) {
  const bootstrap = useBootstrap();
  const tickets = useTickets({ tenant_id: viewer });
  const companies = useCompanies();
  const invoices = useInvoices({ tenant_id: viewer });
  const [mode, setMode] = useState<"report" | Ticket | null>(null);
  const [segment, setSegment] = useState<Segment>("open");
  const [supportOpen, setSupportOpen] = useState(false);
  const [minimised, setMinimised] = useState(false);
  const reportButton = useRef<HTMLButtonElement>(null);
  const repairTrigger = useRef<HTMLButtonElement | null>(null);

  const person = bootstrap.data?.people.find(({ id, role }) => id === viewer && role === "tenant");
  const unit = bootstrap.data?.units.find(({ tenant_id }) => tenant_id === viewer);
  const property = bootstrap.data?.properties.find(({ id }) => id === unit?.property_id);

  const upcoming = tickets.data?.filter((ticket): ticket is Ticket & { appointment_at: string } => (
    ticket.status === "scheduled" && Boolean(ticket.appointment_at)
  )).sort((a, b) => Date.parse(a.appointment_at) - Date.parse(b.appointment_at));
  const requests = tickets.data?.filter(({ status }) => openStatuses.includes(status));
  const finished = tickets.data?.filter(({ status }) => finishedStatuses.includes(status));
  const toPay = invoices.data?.filter(({ payer, status }) => payer === "tenant" && status === "not_paid");
  const paidByTenant = invoices.data?.filter(({ payer, status }) => payer === "tenant" && status === "paid");

  // The tab bar shrinks to one pill while scrolling down, and comes back on the way up.
  useEffect(() => {
    let last = window.scrollY;
    function onScroll() {
      const y = window.scrollY;
      if (y > last + 4 && y > 80) setMinimised(true);
      else if (y < last - 4) setMinimised(false);
      last = y;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function companyFor(id: string | null) {
    return companies.data?.find((company) => company.id === id);
  }

  function openRepair(next: "report" | Ticket, trigger: HTMLButtonElement) {
    repairTrigger.current = trigger;
    setMode(next);
  }

  const summary = upcoming && requests
    ? [
        upcoming.length ? `${upcoming.length} ${upcoming.length === 1 ? "visit" : "visits"} booked` : null,
        requests.length ? `${requests.length} in progress` : null,
      ].filter(Boolean).join(", ") || "Nothing open right now"
    : undefined;

  const errorBlock = (tickets.error ?? companies.error) && (
    <ErrorBlock message={(tickets.error ?? companies.error)!.message} onRetry={() => void Promise.all([tickets.mutate(), companies.mutate()])} />
  );
  const ready = tickets.data && companies.data;

  return (
    <div className="relative mx-auto w-full max-w-[460px] text-[#f5f3f0]">
      <HearthBackdrop seed={viewer} />
      <RefractFilter />

      <header className="sticky top-3 z-30 px-4 pt-3">
        <div className="lg-glass lg-refract flex h-[50px] items-center justify-between rounded-full pr-[7px] pl-4">
          <span className="flex items-center gap-2 font-medium">
            <svg aria-hidden="true" viewBox="0 0 32 32" className="size-5 fill-current">
              <rect x="5" y="4" width="7.5" height="24" rx="3.75" /><rect x="19.5" y="4" width="7.5" height="24" rx="3.75" /><rect x="8" y="12.75" width="16" height="6.5" rx="3.25" />
            </svg>
            {BRAND.name}
          </span>
          {person && (
            <span aria-label={person.name} className="lg-glass grid size-9 place-items-center rounded-full text-[13px] font-medium">
              {initials(person.name)}
            </span>
          )}
        </div>
      </header>

      <main className="px-4 pt-6 pb-36">
        {bootstrap.error ? (
          <ErrorBlock message={bootstrap.error.message} onRetry={() => void bootstrap.mutate()} />
        ) : bootstrap.isLoading ? (
          <LoadingBlock lines={2} />
        ) : !person || !unit ? (
          <GlassEmpty title="No home linked" description="Your property manager can link your account to your home" />
        ) : (
          <div className="fade-in">
            <p className="px-1 font-mono text-xs text-white/50">{[property?.address, unit.label].filter(Boolean).join(" · ")}</p>
            <h1 className="mt-1 px-1 text-[34px] leading-[1.05] font-medium tracking-[-0.025em]">Your home</h1>
            {summary && <p className="mt-1.5 px-1 text-sm text-white/70">{summary}</p>}

            <div className="mt-5">
              {errorBlock ?? (!ready || !upcoming ? <LoadingBlock lines={2} />
                : upcoming[0] ? <NextVisit ticket={upcoming[0]} company={companyFor(upcoming[0].company_id)} />
                : <GlassEmpty title="No visit booked" description="When a company is booked, the time shows here" />)}
            </div>

            <div role="tablist" aria-label="Repairs" className="lg-glass relative mt-6 grid h-11 grid-cols-3 rounded-full p-1">
              <span
                aria-hidden="true"
                className="absolute inset-y-1 left-1 w-[calc((100%-8px)/3)] rounded-full bg-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.4),0_4px_14px_rgb(0_0_0/0.25)] transition-transform duration-500 ease-[var(--ease-sheet)]"
                style={{ transform: `translateX(${segments.findIndex(({ id }) => id === segment) * 100}%)` }}
              />
              {segments.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={segment === id}
                  onClick={() => setSegment(id)}
                  className="relative z-10 rounded-full text-sm font-medium text-white/65 transition-colors duration-300 aria-selected:text-white focus-visible:outline-2 focus-visible:outline-white"
                >
                  {label}
                </button>
              ))}
            </div>

            <div key={segment} role="tabpanel" className="fade-in mt-3.5 grid gap-2.5">
              {errorBlock ?? (!ready ? <LoadingBlock /> : segment === "open" ? (
                requests?.length || toPay?.length ? (
                  <>
                    {requests?.map((ticket) => (
                      <RequestCard key={ticket.id} ticket={ticket} company={companyFor(ticket.company_id)} onPickTime={(trigger) => openRepair(ticket, trigger)} />
                    ))}
                    {toPay?.map((invoice) => <InvoiceCard key={invoice.id} invoice={invoice} company={companyFor(invoice.company_id)} />)}
                  </>
                ) : <GlassEmpty title="Nothing open" description="Report a problem with the + button" />
              ) : segment === "visits" ? (
                upcoming?.length
                  ? upcoming.map((ticket) => <VisitCard key={ticket.id} ticket={ticket} company={companyFor(ticket.company_id)} />)
                  : <GlassEmpty title="No visits booked" />
              ) : (
                finished?.length || paidByTenant?.length ? (
                  <>
                    {finished?.map((ticket) => <FinishedCard key={ticket.id} ticket={ticket} company={companyFor(ticket.company_id)} />)}
                    {paidByTenant?.map((invoice) => <InvoiceCard key={invoice.id} invoice={invoice} company={companyFor(invoice.company_id)} />)}
                  </>
                ) : <GlassEmpty title="No finished repairs yet" />
              ))}
            </div>
          </div>
        )}
      </main>

      {person && unit && (
        <Dock
          minimised={minimised}
          segment={segment}
          onHome={() => { setSegment("open"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
          onVisits={() => setSegment("visits")}
          onMessages={() => setSupportOpen(true)}
          reportButton={reportButton}
          onReport={(trigger) => openRepair("report", trigger)}
        />
      )}

      <RepairSheet
        mode={mode}
        unit={unit}
        onClose={() => setMode(null)}
        restoreFocus={() => {
          const trigger = repairTrigger.current;
          if (trigger?.isConnected) trigger.focus();
          else reportButton.current?.focus();
        }}
      />
      <Support open={supportOpen} onClose={() => setSupportOpen(false)} />
    </div>
  );
}

function Dock({ minimised, segment, onHome, onVisits, onMessages, reportButton, onReport }: {
  minimised: boolean;
  segment: Segment;
  onHome: () => void;
  onVisits: () => void;
  onMessages: () => void;
  reportButton: React.RefObject<HTMLButtonElement | null>;
  onReport: (trigger: HTMLButtonElement) => void;
}) {
  const tabs: { id: string; label: string; icon: ReactNode; onClick: () => void; active: boolean }[] = [
    { id: "home", label: "Home", icon: <Home />, onClick: onHome, active: segment !== "visits" },
    { id: "visits", label: "Visits", icon: <CalendarDays />, onClick: onVisits, active: segment === "visits" },
    { id: "messages", label: "Messages", icon: <MessageCircle />, onClick: onMessages, active: false },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-[460px] items-end justify-between gap-2.5 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <nav
        aria-label="App"
        className={`lg-glass lg-refract pointer-events-auto flex h-16 items-center justify-around overflow-hidden rounded-full px-1.5 transition-[width] duration-600 ease-[var(--ease-sheet)] ${minimised ? "w-16" : "w-[calc(100%-74px)]"}`}
      >
        {tabs.map((tab) => {
          const hidden = minimised && !tab.active;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              aria-current={tab.active ? "page" : undefined}
              tabIndex={hidden ? -1 : undefined}
              aria-hidden={hidden || undefined}
              className={`grid shrink-0 justify-items-center gap-0.5 overflow-hidden rounded-full py-1.5 text-[11px] text-white/65 transition-[background-color,color,opacity,max-width,padding] duration-500 ease-[var(--ease-sheet)] aria-[current=page]:bg-white/12 aria-[current=page]:text-[#ffb27a] focus-visible:outline-2 focus-visible:outline-white [&_svg]:size-[22px] [&_svg]:stroke-[1.5] ${hidden ? "max-w-0 px-0 opacity-0" : "max-w-30 px-4"}`}
            >
              {tab.icon}
              {!minimised && <span>{tab.label}</span>}
            </button>
          );
        })}
      </nav>
      <button
        ref={reportButton}
        type="button"
        aria-label="Report a problem"
        onClick={(event) => onReport(event.currentTarget)}
        className="lg-glass lg-press pointer-events-auto grid size-16 shrink-0 place-items-center rounded-full text-[#ffb27a] focus-visible:outline-2 focus-visible:outline-white"
      >
        <Plus aria-hidden="true" className="size-[26px]" strokeWidth={2} />
      </button>
    </div>
  );
}

function Support({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [message, setMessage] = useState("");

  function close() {
    onClose();
    setMessage("");
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!message.trim()) return;
    toast.info("Message previewed · it reaches your property manager in the real app");
    close();
  }

  return (
    <TenantSheet
      open={open}
      onClose={close}
      restoreFocus={() => undefined}
      title="Message your property manager"
      description="A preview in this demo"
    >
      <form onSubmit={send} className="space-y-3">
        <Textarea
          aria-label="Your message"
          placeholder="Write a message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          className="min-h-28 rounded-2xl border-white/15 bg-black/25 p-3.5"
          required
        />
        <Button type="submit" variant="light" disabled={!message.trim()} className="h-12 w-full rounded-2xl">Send</Button>
      </form>
    </TenantSheet>
  );
}
