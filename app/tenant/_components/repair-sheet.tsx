"use client";

import { AlertTriangle, CircleCheck, Clock3, LoaderCircle, PhoneCall, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { PhotoStrip } from "@/components/photo-strip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, bookSlot, createTicket, getFollowUpQuestions, uploadPhotos, type CompanyView, type FollowUpQuestion } from "@/lib/api-client";
import { refreshAll, useCompanies, useTicket } from "@/lib/hooks";
import { payerFor } from "@/lib/cost-type";
import { tenantDateTime, tenantMoney, tenantPlural, tenantSlot, type TenantKey } from "@/lib/i18n/tenant";
import { localized } from "@/lib/i18n/locale";
import { useTenantT } from "@/lib/i18n/use-locale";
import { MIN_REVIEWS } from "@/lib/rating";
import type { CompanyRating, Ticket, Unit } from "@/types";
import { PhotoPicker } from "./photo-picker";
import { isCallingCompany } from "./repair-activity";
import { TenantError, TenantLoading } from "./tenant-feedback";
import { TenantSheet } from "./tenant-sheet";

const steps = ["reviewingReport", "checkingOptions", "stillWorking"] as const;
type Booking = { appointment: string | null; company: string };
type FollowUp = { claim: string; questions: FollowUpQuestion[] };

export function RepairSheet({
  mode, unit, onClose, restoreFocus,
}: {
  mode: "report" | Ticket | null;
  unit: Unit | undefined;
  onClose: () => void;
  restoreFocus: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const { t, locale } = useTenantT();
  const [booked, setBooked] = useState<Booking | null>(null);
  const [hasReport, setHasReport] = useState(false);
  const [followUp, setFollowUp] = useState<FollowUp | null>(null);
  const doneButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (booked) doneButton.current?.focus();
  }, [booked]);

  function close() {
    setBooked(null);
    setHasReport(false);
    setFollowUp(null);
    onClose();
  }

  const reporting = mode === "report";
  const writing = reporting && !hasReport;
  const asking = writing && followUp;
  return (
    <TenantSheet
      open={mode !== null}
      onClose={close}
      restoreFocus={restoreFocus}
      busy={busy}
      title={t(booked ? "visitBooked" : asking ? "quickQuestions" : writing ? "whatsBroken" : "yourRepair")}
      description={asking ? asking.claim : t(booked ? "underVisits" : writing ? "oneSentence" : "latestUpdate")}
    >
      {booked ? (
        <div className="space-y-4">
          <div role="status" className="motion-safe:fade-in flex items-start gap-3 rounded-xl bg-success/12 p-4 font-medium">
            <CircleCheck className="size-5 shrink-0 text-success" aria-hidden="true" />
            <p>{booked.appointment
              ? t("bookedAtWithCompany", { when: tenantDateTime(booked.appointment, locale), company: booked.company })
              : t("bookedWith", { company: booked.company })}</p>
          </div>
          <Button ref={doneButton} type="button" className="min-h-12 w-full" onClick={close}>{t("finish")}</Button>
        </div>
      ) : mode && (
        <RepairFlow
          key={reporting ? "report" : mode.id}
          initialTicket={reporting ? undefined : mode}
          unit={unit}
          busy={busy}
          setBusy={setBusy}
          followUp={followUp}
          onFollowUp={setFollowUp}
          onReported={() => setHasReport(true)}
          onBooked={setBooked}
        />
      )}
    </TenantSheet>
  );
}

function RepairFlow({
  initialTicket, unit, busy, setBusy, followUp, onFollowUp, onReported, onBooked,
}: {
  initialTicket?: Ticket;
  unit?: Unit;
  busy: boolean;
  setBusy: (value: boolean) => void;
  followUp: FollowUp | null;
  onFollowUp: (followUp: FollowUp) => void;
  onReported: () => void;
  onBooked: (booking: Booking) => void;
}) {
  const { t, locale } = useTenantT();
  const [claim, setClaim] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [reported, setReported] = useState<Ticket>();
  const [step, setStep] = useState(0);
  const [sendError, setSendError] = useState<TenantKey>();
  const [mayBeProcessing, setMayBeProcessing] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  const questionForm = useRef<HTMLFormElement>(null);
  const uploaded = useRef<{ photos: string[]; ids: string[] } | null>(null);
  const questionId = useId();
  const snapshot = reported ?? initialTicket;
  const ticketQuery = useTicket(snapshot?.id);
  const companies = useCompanies();
  const ticket = ticketQuery.data ?? snapshot;

  useEffect(() => {
    if (reported || mayBeProcessing) result.current?.focus();
  }, [reported, mayBeProcessing]);

  useEffect(() => {
    if (followUp && !busy) questionForm.current?.focus();
  }, [followUp, busy]);

  async function send(includeAnswers = true) {
    const report = claim.trim();
    if (!unit?.tenant_id || report.length < 3 || busy || preparingPhotos) return;

    setBusy(true);
    setSendError(undefined);
    setStep(0);
    const matching = setTimeout(() => setStep(1), 1400);
    const waiting = setTimeout(() => setStep(2), 6000);
    let creatingTicket = false;
    try {
      if (photos.length && uploaded.current?.photos !== photos) {
        const { ids } = await uploadPhotos(photos);
        uploaded.current = { photos, ids };
      }
      const photo_ids = uploaded.current?.photos === photos ? uploaded.current.ids : [];

      if (!followUp) {
        const { questions } = await getFollowUpQuestions(report, photo_ids, locale).catch(() => ({ questions: [] }));
        if (questions.length) {
          onFollowUp({ claim: report, questions });
          return;
        }
      }

      const filledAnswers = includeAnswers && followUp
        ? followUp.questions.flatMap(({ question }, index) => {
            const answer = answers[index]?.trim();
            return answer ? [{ q: question, a: answer }] : [];
          })
        : [];
      creatingTicket = true;
      setReported(await createTicket({
        tenant_id: unit.tenant_id,
        unit_id: unit.id,
        claim: report,
        ...(photo_ids.length ? { photo_ids } : {}),
        ...(filledAnswers.length ? { answers: filledAnswers } : {}),
      }));
      onReported();
      void refreshAll();
    } catch (err) {
      if (creatingTicket && err instanceof ApiError && (err.status === 408 || err.status === 504)) {
        setMayBeProcessing(true);
        onReported();
        void refreshAll();
      } else {
        setSendError(creatingTicket ? "reportError" : "uploadError");
      }
    } finally {
      clearTimeout(matching);
      clearTimeout(waiting);
      setBusy(false);
    }
  }

  function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send();
  }

  if (mayBeProcessing) {
    return (
      <div ref={result} tabIndex={-1} className="rounded-xl bg-primary/8 p-4 outline-none">
        <p role="status">{t("mayBeProcessing")}</p>
      </div>
    );
  }

  if (ticket) {
    const company = companies.data?.find(({ id }) => id === ticket.company_id);
    const mayBook = ticket.status === "matched" && !ticket.appointment_at && ticket.proposed_slots.length > 0;
    return (
      <div ref={result} tabIndex={-1} className="motion-safe:fade-in space-y-3 rounded-xl outline-none">
        {ticketQuery.error && (
          <TenantError message="loadRepairError" onRetry={() => void ticketQuery.mutate()} />
        )}
        {mayBook ? (
          company ? (
            <SlotPicker
              key={ticket.company_id}
              ticket={ticket}
              company={company}
              busy={busy}
              setBusy={setBusy}
              onBooked={onBooked}
              refreshTicket={() => void ticketQuery.mutate()}
            />
          ) : companies.error ? (
            <TenantError message="loadCompaniesError" onRetry={() => void companies.mutate()} />
          ) : companies.isLoading ? (
            <TenantLoading />
          ) : (
            <EmptyState title={t("companyUnavailable")} description={t("checkOpenToBook")} />
          )
        ) : <RepairResult ticket={ticket} company={company} />}
        {ticket.cost_type && payerFor(ticket.cost_type) !== "tenant" && (
          <p className="text-sm text-white/65">{t("freeRepair")}</p>
        )}
        <PhotoStrip ids={ticket.photos ?? []} label={t("yourPhotos")} />
      </div>
    );
  }

  if (busy) {
    return (
      <div className="motion-safe:fade-in space-y-4 py-1">
        <p className="max-h-28 overflow-y-auto rounded-2xl bg-primary/8 p-4 wrap-anywhere">{claim.trim()}</p>
        <div role="status" className="flex items-center gap-3 rounded-2xl bg-background p-4">
          <LoaderCircle className="size-5 shrink-0 motion-safe:animate-spin text-brand-text" aria-hidden="true" />
          <p className="font-medium">{t(steps[step])}</p>
        </div>
      </div>
    );
  }

  if (followUp) {
    return (
      <form ref={questionForm} tabIndex={-1} aria-label={t("quickQuestions")} onSubmit={submitReport} className="space-y-4 outline-none">
        {followUp.questions.map(({ question, options }, index) => {
          const labelId = `${questionId}-${index}`;
          const answer = answers[index] ?? "";
          return (
            <fieldset key={labelId} className="min-w-0">
              <legend id={labelId} className="mb-1.5 text-sm wrap-anywhere">{question}</legend>
              {options.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {options.map((option) => (
                    <Button
                      key={option}
                      type="button"
                      variant="ghost"
                      aria-pressed={answer === option}
                      onClick={() => setAnswers({ ...answers, [index]: answer === option ? "" : option })}
                      className="h-auto min-h-11 max-w-full border-white/10 bg-white/6 px-2.5 py-1 text-[13px] font-normal wrap-anywhere whitespace-normal text-white hover:bg-white/12 hover:text-white aria-pressed:border-white/25 aria-pressed:bg-white/17 focus-visible:ring-white"
                    >
                      {option}
                    </Button>
                  ))}
                </div>
              ) : (
                <Input
                  aria-labelledby={labelId}
                  className="rounded-[10px] bg-background"
                  placeholder={t("yourAnswer")}
                  value={answer}
                  maxLength={300}
                  onChange={(event) => setAnswers({ ...answers, [index]: event.target.value })}
                />
              )}
            </fieldset>
          );
        })}
        {sendError && <p role="alert" className="text-sm font-medium text-destructive">{t(sendError)}</p>}
        <div className="space-y-1 text-center">
          <Button type="submit" className="min-h-12 w-full text-base">{t("sendReport")}</Button>
          <Button type="button" variant="link" onClick={() => void send(false)} className="min-h-11 text-white/70 underline">
            {t("skip")}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submitReport} className="space-y-4">
      <Textarea
        aria-label={t("whatsWrong")}
        aria-invalid={Boolean(sendError)}
        placeholder={t("reportPlaceholder")}
        value={claim}
        onChange={(event) => { setClaim(event.target.value); setSendError(undefined); }}
        className="min-h-[106px] resize-none rounded-[10px] bg-background p-3 md:text-base"
        maxLength={2000}
        required
      />
      <PhotoPicker photos={photos} onChange={setPhotos} preparing={preparingPhotos} onPreparingChange={setPreparingPhotos} />
      {sendError && <p role="alert" className="text-sm font-medium text-destructive">{t(sendError)}</p>}
      <Button type="submit" disabled={claim.trim().length < 3 || preparingPhotos} className="min-h-12 w-full text-base">
        {t("continue")}
      </Button>
    </form>
  );
}

function SlotPicker({
  ticket, company, busy, setBusy, onBooked, refreshTicket,
}: {
  ticket: Ticket;
  company: CompanyView;
  busy: boolean;
  setBusy: (value: boolean) => void;
  onBooked: (booking: Booking) => void;
  refreshTicket: () => void;
}) {
  const { t, locale } = useTenantT();
  const [selection, setSelection] = useState<string>();
  const [bookingError, setBookingError] = useState(false);
  const selected = selection && ticket.proposed_slots.includes(selection) ? selection : undefined;

  async function confirm() {
    if (!selected || busy) return;
    setBookingError(false);
    setBusy(true);
    try {
      const booking = await bookSlot(ticket.id, selected, ["name", "phone", "address", "access_notes"]);
      void refreshAll();
      onBooked({ appointment: booking.appointment_at, company: company.name });
    } catch {
      setBookingError(true);
      refreshTicket();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2.5 rounded-2xl bg-background px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-medium wrap-anywhere">{company.name}</h3>
          <Badge variant="secondary" className="h-auto rounded-md bg-muted px-2 py-0.5 font-normal">
            {t(ticket.partner_type === "contracted" ? "contracted" : company.is_partner ? "partner" : "nonPartner")}
          </Badge>
        </div>
        <TenantCompanyRating rating={company.rating} />
        <p>{localized(locale, ticket.triage?.summary || ticket.claim, ticket.triage?.summary_pl)}</p>
        {ticket.est_cost_eur !== null && (
          <p className="text-muted-foreground">
            {t(payerFor(ticket.cost_type) === "owner" ? "estimateOwner" : "estimate", { amount: tenantMoney(ticket.est_cost_eur, locale) })}
          </p>
        )}
      </div>
      <section aria-labelledby="tenant-slot-heading" className="space-y-2">
        <h3 id="tenant-slot-heading" className="text-base font-medium">{t("pickTime")}</h3>
        <div className="grid grid-cols-3 gap-2">
          {ticket.proposed_slots.map((slot) => {
            const { day, time } = tenantSlot(slot, locale);
            return (
              <Button
                key={slot}
                type="button"
                variant={slot === selected ? "default" : "outline"}
                aria-pressed={slot === selected}
                onClick={() => { setSelection(slot); setBookingError(false); }}
                disabled={busy}
                className="h-auto min-h-15 flex-col gap-0.5 px-1 py-2"
              >
                <span className="text-xs">{day}</span>
                <span className="text-base font-medium tabular-nums">{time}</span>
              </Button>
            );
          })}
        </div>
      </section>
      {bookingError && <p role="alert" className="text-sm font-medium text-destructive">{t("bookingError")}</p>}
      {selected && (
        <div className="motion-safe:fade-in space-y-3">
          <div className="flex items-start gap-3 rounded-xl bg-background p-4">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-brand-text" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-medium wrap-anywhere">{t("shareDetails", { company: company.name })}</p>
              <p className="text-muted-foreground">{t("shareOnConfirm")}</p>
            </div>
          </div>
          <Button type="button" onClick={confirm} disabled={busy} className="min-h-12 w-full text-base">
            {busy && <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden="true" />}
            {busy ? t("booking") : t("confirmBooking")}
          </Button>
        </div>
      )}
    </div>
  );
}

function RepairResult({ ticket, company }: { ticket: Ticket; company?: CompanyView }) {
  const { t, locale } = useTenantT();
  const emergency = ticket.status === "emergency";
  if (emergency || ticket.status === "needs_human") {
    const Icon = emergency ? AlertTriangle : UserRound;
    return (
      <div role={emergency ? "alert" : "status"} className={`space-y-2 rounded-xl p-4 ${emergency ? "bg-destructive/12" : "bg-background"}`}>
        <Icon className={`size-5 ${emergency ? "text-destructive" : "text-brand-text"}`} aria-hidden="true" />
        {emergency && (
          <p className="font-medium">{t("gasSafety")}</p>
        )}
        <p className="font-medium">{t(ticket.owner_approval === "rejected" ? "estimateDeclined" : "managerReview")}</p>
        <p className="text-muted-foreground">{t("updateInOpen")}</p>
      </div>
    );
  }

  if (ticket.status === "awaiting_owner") {
    return (
      <div role="status" className="space-y-2 rounded-xl bg-background p-4">
        <Clock3 className="size-5 text-brand-text" aria-hidden="true" />
        <p className="font-medium">{t("waitingForLandlord")}</p>
        <p className="text-muted-foreground">
          {ticket.est_cost_eur !== null && <>{t("estimate", { amount: tenantMoney(ticket.est_cost_eur, locale) })}. </>}
          {t("afterApproval")}
        </p>
      </div>
    );
  }

  if (ticket.status === "done" || ticket.status === "invoiced" || ticket.status === "paid") {
    return (
      <div className="space-y-1 rounded-xl bg-primary/8 p-4">
        <p className="font-medium">{t("repairCompleted")}</p>
        {company && <p className="text-sm text-white/65">{company.name}</p>}
      </div>
    );
  }

  if (ticket.appointment_at) {
    return (
      <p role="status" className="rounded-xl bg-success/12 p-4 font-medium">
        {company
          ? t("bookedAtWithCompany", { when: tenantDateTime(ticket.appointment_at, locale), company: company.name })
          : t("bookedAt", { when: tenantDateTime(ticket.appointment_at, locale) })}
      </p>
    );
  }

  if (isCallingCompany(ticket)) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-2xl bg-primary/8 p-4">
        <PhoneCall className="mt-0.5 size-5 shrink-0 text-brand-text" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium">{company ? t("callingCompany", { company: company.name }) : t("callingUnnamedCompany")}</p>
          <p className="text-muted-foreground">{t("timesWillAppear")}</p>
        </div>
      </div>
    );
  }

  return (
    <EmptyState
      icon={<Clock3 className="size-5" />}
      title={t(ticket.status === "matched" ? "noTimesYet" : "requestReceived")}
      description={t("followUnderOpen")}
    />
  );
}

function TenantCompanyRating({ rating }: { rating: CompanyRating }) {
  const { t, locale } = useTenantT();
  const { label, review_count: count } = rating;
  const score = label === "new" ? null : rating.score;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-medium">{t(`rating_${label}`)}</span>
        <span className="text-muted-foreground">
          {score === null ? t("reviewsSoFar", { count, min: MIN_REVIEWS }) : t(`reviews_${tenantPlural(locale, count)}`, { count })}
        </span>
      </div>
      {score !== null && (
        <div role="meter" aria-label={t("companyRating")} aria-valuemin={-1} aria-valuemax={1} aria-valuenow={score} className="flex h-1.5 items-center rounded-full bg-muted px-[7px]">
          <div className="relative grow">
            <span aria-hidden="true" className="absolute top-1/2 size-3 -translate-1/2 rounded-full border-2 border-card bg-foreground" style={{ left: `${((score + 1) / 2) * 100}%` }} />
          </div>
        </div>
      )}
      {rating.potential_partner && (
        <Badge variant="secondary" className="h-auto rounded-md bg-brand/14 px-2.5 py-1 text-brand-text">
          {t("event_potential_partner")}
        </Badge>
      )}
    </div>
  );
}
