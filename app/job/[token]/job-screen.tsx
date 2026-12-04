"use client";

import { Camera, Check, Clock3, LockKeyhole, MapPin } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import useSWR from "swr";
import { asLabel, formatSlot } from "@/components/format";
import { HestiaMark } from "@/components/hestia-mark";
import { LanguageToggle } from "@/components/language-toggle";
import { formatMoney } from "@/components/money";
import { PartnerDeadline, PartnerError, PartnerLoading, usePartnerErrorText } from "@/app/partner/_components/partner-ui";
import { PhotoStrip } from "@/components/photo-strip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { acceptJob, addWorkPhotos, ApiError, completeJob, getJob, type JobView } from "@/lib/api-client";
import { BRAND } from "@/lib/brand";
import { localized } from "@/lib/i18n/locale";
import { usePartnerT } from "@/lib/i18n/partner";
import { refreshAll } from "@/lib/hooks";
import { downscaleImage } from "@/lib/image";
import { parseAmount } from "@/lib/parse-amount";

const card = "rounded-2xl border bg-card p-4";
const inlineError = "text-sm wrap-anywhere text-[#ff7a7e]";
const stages = ["before", "after"] as const;
type PhotoStage = typeof stages[number];
type Action = PhotoStage | "accept" | "complete";
type ActionError =
  | { action: Action; error: unknown }
  | { action: Action; key: "photoBatchLimit" | "photoLimit_before" | "photoLimit_after" | "jobInvalidAmount" };

function isInvalidLink(error: unknown) {
  return error instanceof ApiError && (error.status === 400 || error.status === 404);
}

function JobDetails({ job }: { job: JobView }) {
  const { t, locale } = usePartnerT();
  return (
    <article className={`${card} space-y-3 wrap-anywhere`}>
      <PartnerDeadline deadline={job.deadline} quiet="bg-muted" />
      <h1 className="text-[26px] leading-[1.12] font-medium tracking-tight">{asLabel(localized(locale, job.summary, job.summary_pl))}</h1>
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          {job.address ? [job.address, job.unit_label].filter(Boolean).join(", ") : t("jobAddressAfterConsent")}
          {job.access_notes && <> · {t("jobAccess", { notes: job.access_notes })}</>}
        </span>
      </p>
      {(job.tenant_name || job.tenant_phone) && (
        <div className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {job.tenant_name && <span>{job.tenant_name}</span>}
          {job.tenant_phone && (
            <a href={`tel:${job.tenant_phone}`} className="inline-flex min-h-11 items-center rounded-md underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-ring">
              {job.tenant_phone}
            </a>
          )}
        </div>
      )}
      <PhotoStrip ids={job.tenant_photos} label={t("tenantPhotos")} />
      {job.answers.length > 0 && (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {job.answers.map(({ q, a }, index) => <li key={index}>{q} — {a}</li>)}
        </ul>
      )}
    </article>
  );
}

function Appointment({ job, busy, onAccept }: { job: JobView; busy: Action | null; onAccept: () => void }) {
  const { t, locale } = usePartnerT();
  const slot = job.appointment_at ? formatSlot(job.appointment_at, locale) : null;
  return (
    <section aria-labelledby="job-appointment" className={`${card} flex flex-wrap items-center justify-between gap-2`}>
      <div className="space-y-1">
        <h2 id="job-appointment" className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock3 aria-hidden="true" className="size-4" /> {t("appointment")}
        </h2>
        {slot && job.appointment_at
          ? <time dateTime={job.appointment_at} className="block text-xl font-medium tracking-tight tabular-nums">{slot.day}, {slot.time}</time>
          : <p className="text-sm text-muted-foreground">{t("awaitingTime")}</p>}
      </div>
      {slot && (job.accepted
        ? <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><Check aria-hidden="true" className="size-4" /> {t("confirmed")}</p>
        : job.status === "scheduled" && (
          <Button type="button" className="min-h-11" disabled={busy !== null} onClick={onAccept}>
            {busy === "accept" ? t("confirming") : t("confirmTime")}
          </Button>
        ))}
    </section>
  );
}

function WorkPhotoTile({ stage, ids, busy, onUpload }: {
  stage: PhotoStage; ids: string[]; busy: Action | null; onUpload: (files: File[]) => void;
}) {
  const { t } = usePartnerT();
  return (
    <div className="min-w-0 space-y-2">
      <label className="relative grid min-h-[74px] cursor-pointer place-content-center justify-items-center gap-1 rounded-[10px] border border-dashed border-foreground/30 text-sm focus-within:outline-2 focus-within:outline-ring has-disabled:cursor-default has-disabled:opacity-50">
        <Camera aria-hidden="true" className="size-4 text-muted-foreground" />
        {busy === stage ? t("uploading") : t(stage)}
        <input
          type="file" accept="image/*" capture="environment" multiple
          aria-label={t(`add_${stage}`)} disabled={busy !== null}
          className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            event.currentTarget.value = "";
            if (files.length > 0) onUpload(files);
          }}
        />
      </label>
      <PhotoStrip ids={ids} label={t(`photos_${stage}`)} size={56} />
    </div>
  );
}

export function JobScreen({ token }: { token: string }) {
  const { t, locale } = usePartnerT();
  const errorText = usePartnerErrorText();
  const title = t("jobTitle");
  useEffect(() => {
    document.title = `${title} · ${BRAND.name}`;
  }, [title]);

  const { data: job, error, mutate } = useSWR<JobView, Error>(["/api/job", token], () => getJob(token), {
    refreshInterval: 10_000,
    shouldRetryOnError: (error) => !isInvalidLink(error),
  });
  const [amountDraft, setAmountDraft] = useState<string>();
  const [actionError, setActionError] = useState<ActionError>();
  const [linkExpired, setLinkExpired] = useState(false);
  const [busy, setBusy] = useState<Action | null>(null);
  const pending = useRef(false);
  const actionMessage = actionError && ("key" in actionError ? t(actionError.key) : errorText(actionError.error));

  async function runAction(action: Action, request: () => Promise<JobView>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(action);
    setActionError(undefined);
    try {
      await mutate(request, { revalidate: false });
      void refreshAll();
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) setLinkExpired(true);
      else setActionError({ action, error });
    } finally {
      pending.current = false;
      setBusy(null);
    }
  }

  function upload(stage: PhotoStage, files: File[]) {
    if (files.length > 3) {
      setActionError({ action: stage, key: "photoBatchLimit" });
      return;
    }
    if (job && job.work_photos[stage].length + files.length > 6) {
      setActionError({ action: stage, key: `photoLimit_${stage}` });
      return;
    }
    void runAction(stage, async () => {
      const images: string[] = [];
      for (const file of files) images.push(await downscaleImage(file));
      return addWorkPhotos(token, stage, images);
    });
  }

  const estimate = job?.est_cost_eur?.toFixed(2) ?? "";
  const amount = amountDraft ?? (locale === "pl" ? estimate.replace(".", ",") : estimate);
  const hasAfterPhoto = Boolean(job?.work_photos.after.length);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasAfterPhoto) return;
    const text = amount.trim();
    const value = /^\d+(?:[.,]\d{0,2})?$/.test(text) ? parseAmount(text) : null;
    if (value === null || value <= 0) {
      setActionError({ action: "complete", key: "jobInvalidAmount" });
      return;
    }
    void runAction("complete", () => completeJob(token, value));
  }

  const invalid = linkExpired || isInvalidLink(error);
  const header = (
    <header className="flex min-h-14 items-center gap-2 border-b bg-sidebar px-4 py-2">
      <HestiaMark />
      {job && !invalid && <p className="text-sm wrap-anywhere">{job.company_name}</p>}
      <LanguageToggle className="ml-auto shrink-0" />
    </header>
  );

  if (invalid) {
    return (
      <div lang={locale} className="flex flex-1 flex-col">
        {header}
        <div className="m-auto space-y-2 px-4 py-8 text-center">
          <h1 className="large-title">{t("invalidLink")}</h1>
          <p className="text-sm text-muted-foreground">{t("newLinkHint")}</p>
        </div>
      </div>
    );
  }

  const readError = error && <PartnerError error={error} onRetry={() => void mutate()} />;
  if (!job) {
    return (
      <div lang={locale}>
        {header}
        <div className="p-4">{readError ?? <PartnerLoading />}</div>
      </div>
    );
  }

  const done = job.status === "invoiced" || job.status === "paid";
  return (
    <div lang={locale}>
      {header}
      <div className="fade-in space-y-3 p-4 pb-8">
        <JobDetails job={job} />
        <Appointment job={job} busy={busy} onAccept={() => void runAction("accept", () => acceptJob(token))} />
        {readError}
        {actionError?.action === "accept" && <p role="alert" className={inlineError}>{actionMessage}</p>}
        {job.status === "scheduled" && (
          <section aria-labelledby="work-photos" className={`${card} space-y-3`}>
            <h2 id="work-photos" className="font-medium">{t("workPhotos")}</h2>
            <div className="grid grid-cols-2 gap-2">
              {stages.map((stage) => (
                <WorkPhotoTile key={stage} stage={stage} ids={job.work_photos[stage]} busy={busy} onUpload={(files) => upload(stage, files)} />
              ))}
            </div>
            {(actionError?.action === "before" || actionError?.action === "after") && (
              <p role="alert" className={inlineError}>{actionMessage}</p>
            )}
            <form onSubmit={submit} className="space-y-3">
              <label className="block space-y-1 text-sm" htmlFor="job-amount">
                <span>{t("amount")}</span>
                <span className="relative block">
                  <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-base text-muted-foreground">€</span>
                  <Input id="job-amount" aria-label={t("amountInEuros")} className="h-11 rounded-[10px] bg-muted pl-8 text-base tabular-nums dark:bg-muted" type="text" inputMode="decimal" autoComplete="off" required value={amount} onChange={(event) => setAmountDraft(event.target.value)} disabled={busy !== null} />
                </span>
              </label>
              {actionError?.action === "complete" && <p role="alert" className={inlineError}>{actionMessage}</p>}
              <Button type="submit" variant="accent" size="lg" className="w-full" disabled={!hasAfterPhoto || busy !== null} aria-describedby={hasAfterPhoto ? undefined : "completion-hint"}>
                {busy === "complete" ? t("sendingInvoice") : t("markAsDone")}
              </Button>
              {!hasAfterPhoto && (
                <p id="completion-hint" className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <LockKeyhole aria-hidden="true" className="size-3.5 shrink-0" /> {t("afterPhotoHint")}
                </p>
              )}
            </form>
          </section>
        )}
        {done && (
          <section aria-labelledby="job-done" className={`${card} space-y-3`}>
            <h2 id="job-done" className="flex items-center gap-2 font-medium tabular-nums">
              <Check aria-hidden="true" className="size-4 shrink-0 text-success" />
              <span>{job.amount_eur === null
                ? t("jobDone")
                : t("jobDoneInvoice", { amount: locale === "pl" ? formatMoney(job.amount_eur, locale) : `€${job.amount_eur.toFixed(2)}` })}</span>
            </h2>
            <PhotoStrip ids={job.work_photos.after} label={t("photos_after")} />
          </section>
        )}
      </div>
    </div>
  );
}
