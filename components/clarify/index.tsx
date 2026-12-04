"use client";

import { adminErrorMessage, useAdminT } from "@/lib/i18n/admin";
import { useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { PartnerPill } from "@/components/index";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { assignTicket, clarifyTicket, type CompanyView } from "@/lib/api-client";
import { refreshAll } from "@/lib/hooks";
import { isUnscheduledMatch } from "@/lib/ticket-state";
import type { Property, Ticket } from "@/types";
import { CompanyList } from "./company-list";
import { localized } from "@/lib/i18n/locale";
import { WebResults } from "./web-results";

export { tradeLabels } from "./trades";

function feedbackKey(ticket: Ticket) {
  const last = ticket.events.at(-1);
  return [ticket.id, ticket.status, ticket.rating, ticket.events.length, last?.at, last?.type].join("|");
}

export function ClarifyRepair({ ticket, actor, companies, property, tenantName }: {
  ticket: Ticket;
  actor: "owner" | "admin";
  companies: CompanyView[];
  property?: Property;
  tenantName: string;
}) {
  const { t, locale } = useAdminT();
  const id = useId();
  const [note, setNote] = useState("");
  const [step, setStep] = useState<"reading" | "matching" | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<string | null>(null);
  const result = feedback === feedbackKey(ticket) ? ticket : null;
  const canClarify = ticket.status === "needs_human" || ticket.status === "emergency";
  const canAssign = canClarify || isUnscheduledMatch(ticket);
  const emergency = ticket.status === "emergency";
  const active = companies.filter((company) => company.status === "active");
  const chosen = companies.find((company) => company.id === result?.company_id);
  const chosenTrade = result?.triage?.trade;
  const matched = result?.status === "matched" || result?.status === "awaiting_owner";
  const latestMatch = result?.events.findLastIndex((event) => event.type === "matched") ?? -1;
  const calling = result?.status === "matched" && result.proposed_slots.length === 0
    && result.events.slice(latestMatch + 1).some((event) => event.type === "calling_company");
  const trade = ticket.triage?.trade;
  const disabled = step !== null || assigning !== null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);
    setStep("reading");
    const timer = setTimeout(() => setStep("matching"), 700);
    try {
      const updated = await clarifyTicket(ticket.id, note, actor);
      setFeedback(feedbackKey(updated));
      setNote("");
      await refreshAll();
    } catch (error) {
      toast.error(adminErrorMessage(error, locale, t("clarifyError")));
    } finally {
      clearTimeout(timer);
      setStep(null);
    }
  }

  async function assign(company: CompanyView) {
    setAssigning(company.id);
    try {
      const updated = await assignTicket(ticket.id, company.id, actor);
      setFeedback(null);
      await refreshAll();
      toast.success(updated.status === "awaiting_owner"
        ? t("assignedApproval", { company: company.name })
        : t("assigned", { company: company.name, tenant: tenantName }));
      return true;
    } catch (error) {
      toast.error(adminErrorMessage(error, locale, t("assignError")));
      return false;
    } finally {
      setAssigning(null);
    }
  }

  if (!canAssign && !matched) return null;

  return (
    <div className="space-y-4">
      {(canClarify || matched) && <section aria-labelledby={id} className="space-y-3 rounded-2xl border border bg-card p-4">
        <h3 id={id} className="font-medium">{t("actualProblem")}</h3>
        {canClarify && (
          <form className="space-y-3" onSubmit={submit}>
            {emergency && <p className="text-sm text-muted-foreground">{t("emergencyAssignment")}</p>}
            <Textarea aria-labelledby={id} placeholder={t("clarifyPlaceholder")}
              value={note} onChange={(event) => setNote(event.target.value)} minLength={5} maxLength={1000}
              required disabled={disabled} rows={3} className="resize-y" />
            <Button type="submit" className="min-h-11 dark:text-black" disabled={disabled || note.trim().length < 5}>
              {t(emergency ? "updateProblem" : "findCompany")}
            </Button>
          </form>
        )}
        <div role="status" className="text-sm [&:empty]:hidden">
          {step ? (
            <p className="text-muted-foreground">{t(step === "reading" ? "readingNote" : "matchingCompanies")}</p>
          ) : matched && chosenTrade && chosen ? (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{calling
                ? t("callingForTimes", { company: chosen.name })
                : t(result.status === "awaiting_owner" ? "clarifiedMatchApproval" : "clarifiedMatch", {
                  trade: t(`trade_${chosenTrade}`), company: chosen.name, tenant: tenantName,
                })}</span>
              <PartnerPill isPartner={chosen.is_partner} />
            </p>
          ) : result?.status === "needs_human" ? (
            <p>{result.owner_approval === "rejected"
              ? localized(locale, result.triage?.reason ?? "", result.triage?.reason_pl)
              : t("stillUnclear")}</p>
          ) : result?.status === "emergency" ? (
            <p>{t("problemUpdated")}</p>
          ) : null}
        </div>
      </section>}
      {canAssign && <CompanyList ticket={ticket} companies={active} disabled={disabled} assigning={assigning} onAssign={assign} />}
      {canClarify && trade && property && <WebResults key={`${trade}:${property.id}`} trade={trade} property={property} />}
    </div>
  );
}
