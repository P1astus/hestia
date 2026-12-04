import type { Company, Ticket, TicketEvent } from "../types";
import { en, pl, type Text } from "./text";
import { nowIso } from "./time";

export const usesCalendar = (company: Pick<Company, "is_partner" | "booking">) =>
  company.is_partner && company.booking === "calendar";

export const isUnscheduledMatch = (ticket: Ticket) =>
  ticket.status === "matched" && ticket.proposed_slots.length === 0 && !ticket.appointment_at;

export function event(t: Ticket, actor: TicketEvent["actor"], type: string, message: Text, at = nowIso()) {
  const message_pl = pl(message);
  t.events.push({ at, actor, type, message: en(message), ...(message_pl ? { message_pl } : {}) });
}

export function sendToHuman(t: Ticket, status: "needs_human" | "emergency", reason: Text) {
  t.status = status;
  if (t.triage) {
    t.triage.needs_human = true;
    const reasonEn = en(reason);
    const reasonPl = pl(reason);
    t.triage.reason = t.triage.reason ? `${t.triage.reason} ${reasonEn}`.trim() : reasonEn;
    if (reasonPl !== undefined) {
      t.triage.reason_pl = t.triage.reason_pl ? `${t.triage.reason_pl} ${reasonPl}`.trim() : reasonPl;
    }
  }
  event(t, "agent", status, reason);
}

export function markManualAssignment(t: Ticket, actor: "owner" | "admin") {
  t.triage ??= {
    trade: null, urgency: t.status === "emergency" ? "emergency" : "normal", confidence: 0,
    summary: "Repair assigned after manual review.", summary_pl: "Naprawę przydzielono po ręcznym sprawdzeniu zgłoszenia.", source: "rules", needs_human: false, reason: "",
  };
  t.triage.needs_human = false;
  t.triage.reason = `Assigned manually by the ${actor}.`;
  t.triage.reason_pl = actor === "owner" ? "Właściciel ręcznie przypisał firmę." : "Zarządca ręcznie przypisał firmę.";
}

export function companyUnavailableReason(company: Company) {
  return { en: `${company.name} is no longer available.`, pl: `Firma ${company.name} nie jest już dostępna.` };
}

export function markCompanyUnavailable(t: Ticket, company: Company) {
  const reason = companyUnavailableReason(company);
  if (!t.appointment_at && (t.status === "matched" || t.status === "awaiting_owner")) {
    t.proposed_slots = [];
    sendToHuman(t, "needs_human", reason);
  }
  return reason.en;
}

export function lastCallEvent(ticket: Ticket) {
  for (let i = ticket.events.length - 1; i >= 0; i--) {
    const entry = ticket.events[i];
    if (entry.type === "matched") break;
    if (entry.type === "calling_company" || entry.type === "call_started") return entry;
  }
}
