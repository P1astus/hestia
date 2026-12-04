"use client";

import { CalendarDays, Check, Clock3, LoaderCircle, Mail, MapPin, Phone, Wrench } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  EmptyState, GroupedList, Money, asLabel, formatDate, formatDateTime, formatMoney,
} from "@/components/index";
import { useNow } from "@/components/deadline-chip";
import { PhotoStrip } from "@/components/photo-strip";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { acceptTicket, completeTicket } from "@/lib/api-client";
import type { PartnerPerson } from "@/lib/bootstrap";
import { parseAmount } from "@/lib/parse-amount";
import { refreshAll, useBootstrap, useInvoices, useTickets } from "@/lib/hooks";
import { deadlineState } from "@/lib/deadlines";
import { localized } from "@/lib/i18n/locale";
import { usePartnerT } from "@/lib/i18n/partner";
import { PartnerDeadline, PartnerError, PartnerLoading, usePartnerErrorText } from "./partner-ui";
import type { Property, Ticket, Unit } from "@/types";

const activeStatuses: Ticket["status"][] = ["matched", "awaiting_owner", "scheduled"];
const doneStatuses: Ticket["status"][] = ["done", "invoiced", "paid"];
const activeStatusTone = {
  matched: "bg-[#232325] text-muted-foreground",
  awaiting_owner: "bg-brand/14 text-brand-text",
  scheduled: "bg-[#232325] text-foreground",
} satisfies Partial<Record<Ticket["status"], string>>;

function JobCard({ ticket, unit, property, tenant, pastAppointment }: {
  ticket: Ticket; unit?: Unit; property?: Property; tenant?: PartnerPerson; pastAppointment: string | null;
}) {
  const { t, locale } = usePartnerT();
  const errorText = usePartnerErrorText();
  const now = useNow();
  const [accepting, setAccepting] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string>();
  const { job_token: jobToken, answers, photos } = ticket;
  const accepted = ticket.events.some(({ type }) => type === "accepted");
  const scheduled = ticket.status === "scheduled";
  const shared = ticket.consent?.data_shared ?? [];
  const [pastAppointmentStart, pastAppointmentEnd] = t("pastAppointment").split("{date}");
  const hasAddress = shared.includes("address");
  const address = property && `${property.address}, ${property.postcode} ${property.city}`;

  async function accept() {
    setAccepting(true);
    try {
      await acceptTicket(ticket.id);
      await refreshAll();
      toast.success(t("jobAccepted"));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setAccepting(false);
    }
  }

  async function copyJobLink(token: string) {
    try {
      await navigator.clipboard.writeText(`${location.origin}/job/${token}`);
      setCopiedToken(token);
    } catch {
      setCopiedToken(undefined);
      toast.error(t("copyFailed"));
    }
  }

  return (
    <article className={`lift flex min-w-0 flex-col gap-4 rounded-2xl border bg-card p-5 ${pastAppointment ? "border-brand/40" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Clock3 aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          {ticket.appointment_at
            ? <time dateTime={ticket.appointment_at}>{formatDateTime(ticket.appointment_at, locale)}</time>
            : t("notBooked")}
        </p>
        {ticket.status in activeStatusTone && (
          <Badge variant="secondary" className={`h-auto gap-1.5 rounded-md px-2 py-0.5 font-normal leading-tight ${activeStatusTone[ticket.status as keyof typeof activeStatusTone]}`}>
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            {t(`status_${ticket.status}`)}
          </Badge>
        )}
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <PartnerDeadline deadline={deadlineState(ticket, now)} />
          {ticket.partner_type === "contracted" && <Badge variant="secondary" className="h-auto rounded-md bg-[#232325] px-2 py-0.5 font-normal leading-tight text-foreground">{t("contracted")}</Badge>}
        </div>
        <h3 className="text-[17px] leading-snug font-medium wrap-anywhere">{asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl))}</h3>
        <div className="flex items-start gap-2 text-sm text-muted-foreground">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 wrap-anywhere">
            <p className="font-medium text-foreground">{hasAddress ? unit?.label ?? t("unitUnavailable") : property?.city ?? t("propertyLocation")}</p>
            <p>{hasAddress ? address ?? t("addressUnavailable") : t("addressAfterConsent")}</p>
          </div>
        </div>
        <p className="text-sm wrap-anywhere text-muted-foreground">
          <span className="font-medium text-foreground">{t("accessNotes")}</span>{" · "}
          {shared.includes("access_notes") ? unit?.access_notes || t("noAccessNotes") : t("sharedAfterConfirmation")}
        </p>
        {photos && <PhotoStrip ids={photos} label={t("tenantPhotos")} />}
        {answers && answers.length > 0 && (
          <ul className="space-y-1 text-sm wrap-anywhere text-muted-foreground">
            {answers.map(({ q, a }, index) => <li key={index}>{q} — {a}</li>)}
          </ul>
        )}
      </div>
      <div className="rounded-xl border">
        <TenantContact tenant={tenant} consent={ticket.consent} />
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-4">
        {pastAppointment && (
          <p className="w-full text-sm text-muted-foreground">
            {pastAppointmentStart}<time dateTime={pastAppointment}>{formatDateTime(pastAppointment, locale)}</time>{pastAppointmentEnd}
          </p>
        )}
        {accepted
          ? <span className="flex min-h-11 items-center gap-2 pr-2 text-sm text-muted-foreground"><Check aria-hidden="true" className="size-4" />{t("accepted")}</span>
          : <Button variant="secondary" className="min-h-11" disabled={!scheduled || accepting} onClick={accept}>
              {accepting && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
              {t("accept")}
            </Button>}
        {scheduled
          ? <InvoiceDialog ticket={ticket} accepting={accepting} pastDue={pastAppointment !== null} />
          : <span className="text-sm text-muted-foreground">
              {ticket.owner_approval === "rejected"
                ? t("estimateDeclined")
                : ticket.status === "awaiting_owner"
                  ? ticket.est_cost_eur !== null
                    ? t("awaitingEstimate", { amount: formatMoney(ticket.est_cost_eur, locale) })
                    : t("awaitingCostEstimate")
                  : ticket.proposed_slots.length > 0
                    ? t("awaitingTenantSlot")
                    : t("acceptAfterBooking")}
            </span>}
        {jobToken && (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => void copyJobLink(jobToken)}>
            <span aria-live="polite">{copiedToken === jobToken ? t("copied") : t("copyJobLink")}</span>
          </Button>
        )}
      </div>
    </article>
  );
}

function TenantContact({ tenant, consent }: { tenant?: PartnerPerson; consent: Ticket["consent"] }) {
  const { t, locale } = usePartnerT();
  const shared = consent?.data_shared ?? [];
  const name = shared.includes("name") ? tenant?.name ?? t("tenant") : t("tenant");
  const phone = shared.includes("phone") ? tenant?.phone : undefined;
  const email = shared.includes("email") ? tenant?.email : undefined;
  const linkClass = "inline-flex min-h-11 min-w-11 max-w-full items-center gap-2 rounded-md text-sm font-medium text-brand-text underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:text-brand-text";

  return (
    <div className="rounded-2xl border bg-card p-4 text-card-foreground">
      <p className="font-medium">{name}</p>
      {consent && (phone || email) ? (
        <>
          <div className="mt-1 flex flex-wrap gap-x-4">
            {phone && (
              <a className={linkClass} href={`tel:${phone.replace(/[\s().-]/g, "")}`}>
                <Phone aria-hidden="true" className="size-4 shrink-0" />
                <span className="wrap-anywhere">{phone}</span>
              </a>
            )}
            {email && (
              <a className={linkClass} href={`mailto:${email}`}>
                <Mail aria-hidden="true" className="size-4 shrink-0" />
                <span className="wrap-anywhere">{email}</span>
              </a>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("sharedContact", { date: formatDate(consent.given_at, locale), channel: t(`channel_${consent.channel}`) })}
          </p>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">{t("contactAfterConfirmation")}</p>
      )}
    </div>
  );
}

function InvoiceDialog({ ticket, accepting, pastDue }: { ticket: Ticket; accepting: boolean; pastDue: boolean }) {
  const { t, locale } = usePartnerT();
  const errorText = usePartnerErrorText();
  const amountId = useId();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [sending, setSending] = useState(false);

  function changeOpen(next: boolean) {
    if (sending) return;
    if (next) setAmount(ticket.est_cost_eur?.toFixed(2).replace(".", ",") ?? "");
    setOpen(next);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = parseAmount(amount);
    if (value === null || value <= 0) {
      toast.error(t("amountExample"));
      return;
    }

    setSending(true);
    try {
      await completeTicket(ticket.id, value);
      setOpen(false);
      await refreshAll();
      toast.success(t("repairPaid"));
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button
          variant={pastDue ? "accent" : "default"}
          disabled={accepting || sending}
        >
          {pastDue ? t("markAsDone") : t("markDone")}
        </Button>
      </DialogTrigger>
      <DialogContent lang={locale} showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{t("markRepairDone")}</DialogTitle>
          <DialogDescription>{t("invoiceHint")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor={amountId} className="font-medium">{t("invoiceAmount")}</label>
            <Input id={amountId} className="min-h-11" type="text" inputMode="decimal" autoComplete="off"
              required value={amount} onChange={(event) => setAmount(event.target.value)} disabled={sending} />
          </div>
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="secondary" className="min-h-11" disabled={sending}>{t("cancel")}</Button></DialogClose>
            <Button type="submit" className="min-h-11" disabled={sending}>
              {sending && <LoaderCircle aria-hidden="true" className="motion-safe:animate-spin" />}
              {t("sendInvoice")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function appointmentOrder(a: Ticket, b: Ticket) {
  const first = a.appointment_at ? Date.parse(a.appointment_at) : Infinity;
  const second = b.appointment_at ? Date.parse(b.appointment_at) : Infinity;
  return (first === second ? 0 : first - second) || Date.parse(a.created_at) - Date.parse(b.created_at);
}

export function PartnerJobs({ companyId }: { companyId: string }) {
  const { t } = usePartnerT();
  const tickets = useTickets({ company_id: companyId });
  const bootstrap = useBootstrap(companyId);
  const lookups = bootstrap.data;
  const error = tickets.error ?? bootstrap.error;
  // Recheck the appointment against the current time whenever the jobs render.
  // eslint-disable-next-line react-hooks/purity
  const now = Date.now();
  const jobs = tickets.data?.filter(({ status }) => activeStatuses.includes(status))
    .map((ticket) => {
      const appointment = ticket.appointment_at;
      const pastAppointment = ticket.status === "scheduled" && appointment && Date.parse(appointment) < now ? appointment : null;
      return { ticket, pastAppointment };
    })
    .sort((a, b) => Number(Boolean(b.pastAppointment)) - Number(Boolean(a.pastAppointment)) || appointmentOrder(a.ticket, b.ticket));

  return (
    <section aria-labelledby="jobs-heading" className="space-y-3">
      <h2 id="jobs-heading" className="section-label ">{t("activeJobs")}</h2>
      {error ? <PartnerError error={error} onRetry={() => void Promise.all([tickets.mutate(), bootstrap.mutate()])} />
        : !jobs || !lookups ? <PartnerLoading />
        : !jobs.length ? <EmptyState icon={<CalendarDays className="size-5" />} title={t("noActiveJobs")} description={t("activeJobsHint")} />
        : <div className="stagger grid gap-4 sm:grid-cols-2">{jobs.map(({ ticket, pastAppointment }) => {
            const unit = lookups.units.find(({ id }) => id === ticket.unit_id);
            const property = lookups.properties.find(({ id }) => id === unit?.property_id);
            const tenant = lookups.people.find(({ id }) => id === ticket.tenant_id);
            return <JobCard key={ticket.id} {...{ ticket, unit, property, tenant, pastAppointment }} />;
          })}</div>}
    </section>
  );
}

export function DoneJobs({ companyId }: { companyId: string }) {
  const { t, locale } = usePartnerT();
  const tickets = useTickets({ company_id: companyId });
  const invoices = useInvoices({ company_id: companyId });
  const invoiceList = invoices.data;
  const bootstrap = useBootstrap(companyId);
  const lookups = bootstrap.data;
  const error = tickets.error ?? invoices.error ?? bootstrap.error;
  const jobs = tickets.data?.filter(({ status }) => doneStatuses.includes(status));

  return (
    <section aria-labelledby="done-heading" className="space-y-3">
      <h2 id="done-heading" className="section-label ">{t("completedJobs")}</h2>
      <p className="text-sm text-muted-foreground">{t("completedJobsPayment")}</p>
      {error ? <PartnerError error={error} onRetry={() => void Promise.all([tickets.mutate(), invoices.mutate(), bootstrap.mutate()])} />
        : !jobs || !invoiceList || !lookups ? <PartnerLoading />
        : !jobs.length ? <EmptyState icon={<Wrench className="size-5" />} title={t("noCompletedJobs")} description={t("completedJobsHint")} />
        : <GroupedList>{jobs.map((ticket) => {
            const invoice = invoiceList.find(({ ticket_id }) => ticket_id === ticket.id);
            const unit = lookups.units.find(({ id }) => id === ticket.unit_id);
            const date = invoice?.issued_at ?? ticket.appointment_at ?? ticket.created_at;
            return (
              <article key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                <div className="min-w-0 flex-1 basis-52 space-y-1 wrap-anywhere">
                  <p className="text-sm text-muted-foreground">
                    <time dateTime={date}>{formatDate(date, locale)}</time> · {unit?.label ?? t("unitUnavailable")}
                  </p>
                  <h3 className="font-medium">{asLabel(localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl))}</h3>
                </div>
                {invoice
                  ? <div className="flex flex-wrap items-center gap-2">
                      <Money value={invoice.amount_eur} locale={locale} className="font-medium tabular-nums" />
                      <Badge variant="secondary" className="h-auto rounded-md px-2.5 py-1">{t("invoiceSent")}</Badge>
                    </div>
                  : <p className="text-sm text-muted-foreground">{t("noInvoice")}</p>}
              </article>
            );
          })}</GroupedList>}
    </section>
  );
}
