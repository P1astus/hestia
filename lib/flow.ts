import { randomBytes, randomUUID } from "node:crypto";
import type {
  Company, CompanyRating, CostType, Invoice, Ticket, Trade, Triage,
} from "../types";
import { startCompanyCall, voiceConfigured } from "./agent/voice";
import { claimWithAnswers, emergencyHit, TRADE_LABEL_PL, triageClaim } from "./agent/triage";
import { photoDataUrls } from "./photos";
import { COST_TYPE_LABEL, payerFor, suggestCostType } from "./cost-type";
import { deadlineState, type DeadlineState } from "./deadlines";
import { badRequest, conflict, notFound, requireState } from "./errors";
import { tenantMoney, tenantPlural } from "./i18n/tenant";
import { manualCandidate, matchCompanies, optionsFor, rankOptions } from "./matching";
import { notify } from "./notify";
import { applyBlacklist, companyRating } from "./rating";
import { getState, getTicketState, mutate, type State, type VoiceAttempt } from "./store";
import { companyUnavailableReason, event, isUnscheduledMatch, markCompanyUnavailable, markManualAssignment, sendToHuman, usesCalendar } from "./ticket-state";
import { en, pl, type Text } from "./text";
import { addDays, nowIso, roundMoney, workdaySlots } from "./time";

export const OWNER_APPROVAL_ABOVE_EUR = 300;
const SLOT_LEAD_MS = 2 * 60 * 60 * 1000; // partners: first slot at least 2 h from now
const SLOTS_OFFERED = 3;

const euroPl = (amount: number) => tenantMoney(amount, "pl");
const scoreNumberPl = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const slotCountPl = (count: number) => `${count} ${{ one: "wolny termin", few: "wolne terminy", other: "wolnych terminów" }[tenantPlural("pl", count)]}`;
const COST_TYPE_LABEL_PL = {
  running: "koszty bieżące", warranty: "gwarancja", tenant: "koszt najemcy", insurance: "ubezpieczenie",
} satisfies Record<keyof typeof COST_TYPE_LABEL, string>;
const PARTNER_LABEL_PL = { contracted: "firma z umową", partner: "firma partnerska", non_partner: "firma spoza sieci" };
const URGENCY_LABEL_PL = { emergency: "awaria", urgent: "pilne", normal: "standardowy priorytet" } satisfies Record<Triage["urgency"], string>;
const RATING_LABEL_PL = { new: "nowa firma", bad: "słaba", neutral: "przeciętna", good: "dobra" } satisfies Record<CompanyRating["label"], string>;
const SHARED_FIELD_PL: Readonly<Record<string, string>> = {
  name: "imię i nazwisko", phone: "numer telefonu", email: "adres e-mail",
  address: "adres", access_notes: "wskazówki dotyczące dostępu",
};

// ---------- lookups ----------
const LOOKUP_LABEL_PL = {
  Ticket: "zgłoszenie", Company: "firma", Unit: "lokal", Invoice: "faktura",
  Property: "nieruchomość", Owner: "właściciel", Tenant: "najemca",
};
function byId<T extends { id: string }>(items: T[], id: string, kind: keyof typeof LOOKUP_LABEL_PL): T {
  const item = items.find((x) => x.id === id);
  if (!item) throw notFound({ en: `${kind} ${id} not found`, pl: `Nie znaleziono: ${LOOKUP_LABEL_PL[kind]} (${id}).` });
  return item;
}
export const findTicket = (s: State, id: string) => byId(s.tickets, id, "Ticket");
const findCompany = (s: State, id: string) => byId(s.companies, id, "Company");
const findUnit = (s: State, id: string) => byId(s.units, id, "Unit");
const findInvoice = (s: State, id: string) => byId(s.invoices, id, "Invoice");
const propertyOf = (s: State, t: Ticket) => byId(s.properties, findUnit(s, t.unit_id).property_id, "Property");
const ownerOf = (s: State, t: Ticket) => byId(s.people, findUnit(s, t.unit_id).owner_id, "Owner");

/** Candidate list for the admin panel when nothing auto-matched: every active company for the trade, radius ignored. */
function suggestionsFor(s: State, t: Ticket, trade: Trade | null) {
  return rankOptions(optionsFor(propertyOf(s, t), s.companies, trade));
}

// ---------- views ----------
export const ticketsNewestFirst = (tickets: Ticket[]) => [...tickets].sort((a, b) => b.created_at.localeCompare(a.created_at));
export const invoiceView = (i: Invoice, now = Date.now()) => ({ ...i, overdue: i.status === "not_paid" && now > Date.parse(i.due_at) });
export const companyView = (c: Company) => ({ ...c, rating: companyRating(c) });

export function filterTickets(s: State, f: { tenant_id?: string; owner_id?: string; company_id?: string; status?: string }) {
  const ownerByUnit = new Map(s.units.map((u) => [u.id, u.owner_id]));
  return ticketsNewestFirst(s.tickets.filter((t) =>
    (!f.tenant_id || t.tenant_id === f.tenant_id)
    && (!f.owner_id || ownerByUnit.get(t.unit_id) === f.owner_id)
    && (!f.company_id || t.company_id === f.company_id)
    && (!f.status || t.status === f.status)));
}

export function filterInvoices(s: State, f: { owner_id?: string; tenant_id?: string; company_id?: string }) {
  const ownerByUnit = new Map(s.units.map((u) => [u.id, u.owner_id]));
  const tenantByTicket = new Map(s.tickets.map((t) => [t.id, t.tenant_id]));
  const now = Date.now();
  return s.invoices
    .filter((i) =>
      (!f.owner_id || ownerByUnit.get(i.unit_id) === f.owner_id)
      && (!f.tenant_id || (i.payer === "tenant" && tenantByTicket.get(i.ticket_id) === f.tenant_id))
      && (!f.company_id || i.company_id === f.company_id))
    .sort((a, b) => b.issued_at.localeCompare(a.issued_at))
    .map((i) => invoiceView(i, now));
}

// ---------- matching + scheduling ----------
type PendingCall = VoiceAttempt | null;

/** Assign a company, then owner approval or slots. Returns a pending voice call for companies that book by phone. */
function assignCompany(s: State, t: Ticket, company: Company, cost: number, actor: "agent" | "admin" | "owner"): PendingCall {
  const contracted = (propertyOf(s, t).contracted_company_ids ?? []).includes(company.id);
  t.company_id = company.id;
  t.partner_type = contracted ? "contracted" : company.is_partner ? "partner" : "non_partner";
  t.job_token = newJobToken(); // a new link per assignment, so a previous company's link stops working
  t.work_photos = { before: [], after: [] };
  t.est_cost_eur = cost;
  t.proposed_slots = [];
  t.status = "matched";
  const kind = contracted ? "contracted company" : company.is_partner ? "partner" : "non-partner";
  event(t, actor, "matched", {
    en: `Matched with ${company.name} (${kind}), estimate €${cost.toFixed(2)}.`,
    pl: `Wybrano wykonawcę: ${company.name} (${PARTNER_LABEL_PL[t.partner_type]}). Szacowany koszt: ${euroPl(cost)}.`,
  });

  if (cost > OWNER_APPROVAL_ABOVE_EUR) {
    t.owner_approval = "pending";
    t.status = "awaiting_owner";
    event(t, "agent", "owner_approval_requested", {
      en: `Estimate €${cost.toFixed(2)} is over €${OWNER_APPROVAL_ABOVE_EUR}: asked the owner to approve.`,
      pl: `Szacowany koszt ${euroPl(cost)} przekracza ${OWNER_APPROVAL_ABOVE_EUR} €. Poproszono właściciela o zgodę.`,
    });
    return null;
  }
  t.owner_approval = "not_needed";
  return proposeSlots(s, t, company);
}

const newJobToken = () => randomBytes(18).toString("base64url"); // 24 characters

function proposeSlots(s: State, t: Ticket, company: Company): PendingCall {
  // Calendar partners: times come from their calendar. Everyone else (phone-booking partners and
  // non-partners) is called by the voice agent, which posts the agreed times back.
  if (!usesCalendar(company)) {
    const history = s.voiceCalls[t.id] ??= { companies: [] };
    const acceptsLegacyResult = !history.companies.includes(company.id);
    if (acceptsLegacyResult) history.companies.push(company.id);
    const attempt: VoiceAttempt = {
      ticket_id: t.id, company_id: company.id, generation: s.generation,
      attempt_id: randomUUID(), acceptsLegacyResult,
    };
    history.latest = attempt;
    event(t, "agent", "calling_company", {
      en: `Calling ${company.name} to agree on a time.`,
      pl: `Trwa kontakt telefoniczny z firmą ${company.name} w celu ustalenia terminu.`,
    });
    return attempt;
  }
  proposeCalendarSlots(s, t, company);
  return null;
}

function bookedTimes(s: State, companyId: string) {
  return new Set(s.tickets.filter((t) => t.company_id === companyId && t.appointment_at)
    .map((t) => Date.parse(t.appointment_at!)));
}

function proposeCalendarSlots(s: State, t: Ticket, company: Company) {
  const taken = bookedTimes(s, company.id);
  const earliest = Date.now() + SLOT_LEAD_MS;
  t.proposed_slots = company.calendar_slots
    .filter((slot) => Date.parse(slot) > earliest && !taken.has(Date.parse(slot)))
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .slice(0, SLOTS_OFFERED);
  if (t.proposed_slots.length) {
    event(t, "agent", "slots_proposed", {
      en: `${t.proposed_slots.length} free times from ${company.name}'s calendar offered to the tenant.`,
      pl: `Zaproponowano najemcy ${slotCountPl(t.proposed_slots.length)} z kalendarza firmy ${company.name}.`,
    });
  } else {
    sendToHuman(t, "needs_human", {
      en: `No free times left in ${company.name}'s calendar.`,
      pl: `W kalendarzu firmy ${company.name} nie ma już wolnych terminów.`,
    });
  }
}

function staleResult(action: string, ticketId: string) {
  console.info(JSON.stringify({ at: action, ticket: ticketId, ignored: "stale result" }));
}

function requireGeneration(s: State, generation: number, id: string) {
  if (s.generation === generation) return;
  staleResult("ticket.reset", id);
  throw conflict({ en: "The demo was reset. Please try again.", pl: "Wersję demonstracyjną zresetowano. Spróbuj ponownie." });
}

function waitingTicket(s: State, call: VoiceAttempt) {
  const t = s.tickets.find(({ id }) => id === call.ticket_id);
  if (s.generation === call.generation && s.voiceCalls[call.ticket_id]?.latest?.attempt_id === call.attempt_id
    && t && t.company_id === call.company_id && isUnscheduledMatch(t)) return t;
  staleResult("voice.start", call.ticket_id);
}

/** After the state is saved: start the call (outside the store lock), then record the outcome. */
async function runPendingCall(call: PendingCall): Promise<void> {
  if (!call) return;
  const s = await getState();
  const t = waitingTicket(s, call);
  if (!t) return;
  const company = findCompany(s, call.company_id);

  if (!voiceConfigured()) {
    // Demo fallback until the ElevenLabs agent is connected: clearly labelled in the timeline.
    const slots = workdaySlots(Date.now(), 1, 1);
    await mutate((st) => {
      if (!waitingTicket(st, call)) return;
      recordVoiceResult(st, {
        ticket_id: t.id, company_id: company.id, attempt_id: call.attempt_id,
        slots, summary: {
          en: "Simulated call (voice agent not configured).",
          pl: "Symulacja rozmowy (asystent głosowy nie jest skonfigurowany).",
        },
      });
    });
    return;
  }

  const result = await startCompanyCall(t, company, propertyOf(s, t), call.attempt_id);
  await mutate((st) => {
    const ticket = waitingTicket(st, call);
    if (!ticket) return;
    if (result.status === "started") {
      event(ticket, "agent", "call_started", {
        en: `AI voice agent is on the phone with ${company.name}.`,
        pl: `Asystent głosowy rozmawia z firmą ${company.name}.`,
      });
    } else {
      sendToHuman(ticket, "needs_human", {
        en: `Couldn't reach ${company.name} by phone.`,
        pl: `Nie udało się dodzwonić do firmy ${company.name}.`,
      });
    }
  });
}

async function ticketAfterCall(id: string, generation: number, call: PendingCall) {
  await runPendingCall(call);
  const state = await getState();
  requireGeneration(state, generation, id);
  return findTicket(state, id);
}

// ---------- routes ----------
export async function createTicket(input: {
  tenant_id: string; unit_id: string; claim: string;
  photo_ids?: string[]; answers?: { q: string; a: string }[];
}): Promise<Ticket> {
  // Validate references and gather context without holding the store.
  const before = await getState();
  const unit = findUnit(before, input.unit_id);
  const tenant = byId(before.people, input.tenant_id, "Tenant");
  if (tenant.role !== "tenant" || unit.tenant_id !== tenant.id) throw badRequest({
    en: "This tenant doesn't live in this unit",
    pl: "Ten najemca nie mieszka w tym lokalu.",
  });
  const property = byId(before.properties, unit.property_id, "Property");

  const photos = input.photo_ids?.length ? await photoDataUrls(input.photo_ids) : [];
  const { triage } = await triageClaim(claimWithAnswers(input.claim, input.answers), { unit, property, photos });

  const id = `t_${randomUUID()}`;
  const { result: call } = await mutate((s) => {
    requireGeneration(s, before.generation, id);
    const created_at = nowIso();
    const t: Ticket = {
      id, unit_id: unit.id, tenant_id: tenant.id, created_at, claim: input.claim.trim(),
      triage, candidates: [], company_id: null, partner_type: null, est_cost_eur: null,
      owner_approval: "not_needed", proposed_slots: [], appointment_at: null, consent: null,
      invoice_id: null, rating: null, status: "reported", events: [],
      photos: input.photo_ids ?? [], answers: input.answers ?? [],
    };
    t.cost_type = suggestCostType(t, unit, property, emergencyHit(t.claim));
    s.tickets.push(t);
    event(t, "tenant", "reported", { en: "Repair request submitted.", pl: "Przyjęto zgłoszenie usterki." }, created_at);
    event(t, "agent", "triaged", triageMessage(triage));
    if (t.cost_type !== "running") event(t, "agent", "cost_type_suggested", {
      en: `Suggested cost type: ${COST_TYPE_LABEL[t.cost_type]}.`,
      pl: `Sugerowany sposób rozliczenia: ${COST_TYPE_LABEL_PL[t.cost_type]}.`,
    });

    return routeAfterTriage(s, t, triage);
  });

  return ticketAfterCall(id, before.generation, call);
}

function routeAfterTriage(s: State, t: Ticket, triage: Triage, clarified = false): PendingCall {
  const { trade } = triage;
  if (triage.needs_human || trade === null) {
    t.status = triage.urgency === "emergency" ? "emergency" : "needs_human";
    t.candidates = suggestionsFor(s, t, clarified && t.status === "needs_human" ? null : trade);
    event(t, "agent", t.status, { en: triage.reason, pl: triage.reason_pl || "Zgłoszenie wymaga sprawdzenia przez zarządcę." });
    return null;
  }

  const { candidates, pool } = matchCompanies(propertyOf(s, t), s.companies, trade);
  t.candidates = candidates;
  if (pool === "none") {
    t.candidates = suggestionsFor(s, t, trade);
    sendToHuman(t, "needs_human", {
      en: `No active ${trade.replaceAll("_", " ")} company covers this address.`,
      pl: `Żadna aktywna firma z kategorii „${TRADE_LABEL_PL[trade]}” nie obsługuje tego adresu.`,
    });
    return null;
  }
  if (pool === "non_partner") event(t, "agent", "no_partner", {
    en: "No partner covers this job: searched local non-partner companies.",
    pl: "Żadna firma partnerska nie obsługuje tego zgłoszenia. Sprawdzono lokalne firmy spoza sieci.",
  });
  const top = candidates[0];
  return assignCompany(s, t, findCompany(s, top.company_id), top.est_cost_eur, "agent");
}

export async function clarifyTicket(id: string, note: string, actor: "owner" | "admin"): Promise<Ticket> {
  const before = await getTicketState();
  const previous = findTicket(before, id);
  requireState(previous.status === "needs_human" || previous.status === "emergency", {
    en: "This ticket isn't waiting for clarification",
    pl: "To zgłoszenie nie czeka na uzupełnienie.",
  });
  const clarification = note.trim();
  const { triage } = await triageClaim(`${previous.claim}\nClarification from the ${actor}: ${clarification}`, {
    unit: findUnit(before, previous.unit_id), property: propertyOf(before, previous),
  }, clarification);

  const { result: call } = await mutate((s) => {
    requireGeneration(s, before.generation, id);
    const t = findTicket(s, id);
    requireState(t.status === previous.status && t.events.length === previous.events.length, {
      en: "This ticket changed while it was being clarified. Try again.",
      pl: "Zgłoszenie zmieniło się podczas uzupełniania. Spróbuj ponownie.",
    });
    if (t.status === "emergency" && triage.urgency !== "emergency") {
      triage.urgency = "emergency";
      triage.needs_human = true;
      triage.reason = "A person must assign a company to this emergency.";
      triage.reason_pl = "Do obsługi tej awarii trzeba ręcznie przypisać firmę.";
    }
    const declinedSameTrade = triage.urgency !== "emergency"
      && t.owner_approval === "rejected" && triage.trade === t.triage?.trade;
    t.triage = triage;
    if (!t.events.some((e) => e.type === "cost_type_changed")) {
      t.cost_type = suggestCostType(t, findUnit(s, t.unit_id), propertyOf(s, t), emergencyHit(t.claim));
    }
    event(t, actor, "clarified", { en: clarification, pl: clarification });
    event(t, "agent", "triaged", triageMessage(triage));
    if (declinedSameTrade) {
      triage.reason = "";
      triage.reason_pl = "";
      sendToHuman(t, "needs_human", {
        en: "The owner declined the estimate. Assign a company manually.",
        pl: "Właściciel odrzucił wycenę. Przypisz firmę ręcznie.",
      });
      return null;
    }
    return routeAfterTriage(s, t, triage, true);
  });
  return ticketAfterCall(id, before.generation, call);
}

function triageMessage(t: Triage): Text {
  const what = t.trade ? t.trade.replaceAll("_", " ") : "unclear trade";
  const how = t.source === "model" ? `AI triage, confidence ${Math.round(t.confidence * 100)}%` : "safety rules";
  const whatPl = t.trade ? TRADE_LABEL_PL[t.trade] : "nieustalona kategoria";
  const howPl = t.source === "model" ? `analiza AI, pewność ${Math.round(t.confidence * 100)}%` : "reguły bezpieczeństwa";
  const detailsPl = `${whatPl}, ${URGENCY_LABEL_PL[t.urgency]}; ${howPl}`;
  return {
    en: `${t.summary} (${what}, ${t.urgency}; ${how}).`,
    pl: t.summary_pl ? `${t.summary_pl} (${detailsPl}).` : `Sprawdzono zgłoszenie (${detailsPl}).`,
  };
}

export async function assignTicket(id: string, company_id: string, actor: "owner" | "admin" = "admin"): Promise<Ticket> {
  const { state, result: call } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState(t.status === "needs_human" || t.status === "emergency" || isUnscheduledMatch(t), {
      en: "This ticket isn't waiting for a company",
      pl: "To zgłoszenie nie czeka na przypisanie firmy.",
    });
    const company = findCompany(s, company_id);
    requireState(company.status === "active", {
      en: `${company.name} is removed and can't get jobs`,
      pl: `Firmę ${company.name} usunięto z listy wykonawców i nie może ona otrzymywać zleceń.`,
    });
    let candidate = t.candidates.find((c) => c.company_id === company.id);
    if (!candidate) {
      candidate = manualCandidate(propertyOf(s, t), s.companies, t.candidates, company, t.triage?.trade ?? null);
      t.candidates.push(candidate);
    }
    markManualAssignment(t, actor);
    return assignCompany(s, t, company, candidate.est_cost_eur, actor);
  });
  return ticketAfterCall(id, state.generation, call);
}

export async function approveTicket(id: string, approved: boolean): Promise<Ticket> {
  const { state, result: call } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState(t.status === "awaiting_owner" && t.owner_approval === "pending", {
      en: "This ticket isn't waiting for owner approval",
      pl: "To zgłoszenie nie czeka na zgodę właściciela.",
    });
    const company = findCompany(s, t.company_id!);
    if (company.status !== "active") {
      markCompanyUnavailable(t, company);
      return null;
    }
    if (!approved) {
      t.owner_approval = "rejected";
      event(t, "owner", "rejected", { en: "The owner declined the estimate.", pl: "Właściciel odrzucił wycenę." });
      sendToHuman(t, "needs_human", {
        en: "Owner declined the estimate: the property manager decides next steps.",
        pl: "Właściciel odrzucił wycenę. O dalszych krokach zdecyduje zarządca.",
      });
      return null;
    }
    t.owner_approval = "approved";
    t.status = "matched";
    event(t, "owner", "approved", {
      en: `The owner approved the €${t.est_cost_eur?.toFixed(2)} estimate.`,
      pl: t.est_cost_eur === null ? "Właściciel zaakceptował wycenę." : `Właściciel zaakceptował wycenę na ${euroPl(t.est_cost_eur)}.`,
    });
    return proposeSlots(s, t, company);
  });
  return ticketAfterCall(id, state.generation, call);
}

export async function bookSlot(id: string, slot: string, data_shared: string[]): Promise<Ticket> {
  const { result } = await mutate((s) => {
    const t = findTicket(s, id);
    const company = t.company_id ? findCompany(s, t.company_id) : null;
    if (!t.appointment_at && company && company.status !== "active") {
      markCompanyUnavailable(t, company);
      return conflict(companyUnavailableReason(company));
    }
    const time = Date.parse(slot);
    const taken = t.company_id !== null && s.tickets.some((other) =>
      other.id !== t.id && other.company_id === t.company_id && other.appointment_at
      && Date.parse(other.appointment_at) === time);
    requireState(!taken, { en: "That time was just taken. Please pick another.", pl: "Ten termin został właśnie zajęty. Wybierz inny." });
    requireState(company !== null && t.status === "matched" && (t.owner_approval === "not_needed" || t.owner_approval === "approved"), {
      en: "This ticket can't be booked right now",
      pl: "Nie można teraz umówić wizyty dla tego zgłoszenia.",
    });
    const offered = t.proposed_slots.some((p) => Date.parse(p) === time);
    requireState(offered && time > Date.now(), {
      en: "This time is no longer available, pick another one",
      pl: "Ten termin nie jest już dostępny. Wybierz inny.",
    });

    const at = nowIso();
    t.appointment_at = new Date(time).toISOString();
    t.consent = { data_shared: [...new Set(data_shared)], given_at: at, channel: "portal" };
    t.status = "scheduled";
    company.calendar_slots = company.calendar_slots.filter((x) => Date.parse(x) !== time);
    for (const other of s.tickets) {
      if (other.status !== "matched" || other.appointment_at || other.company_id !== company.id
        || !other.proposed_slots.some((x) => Date.parse(x) === time)) continue;
      other.proposed_slots = other.proposed_slots.filter((x) => Date.parse(x) !== time);
      if (usesCalendar(company)) proposeCalendarSlots(s, other, company);
    }
    const shared = t.consent.data_shared.length ? t.consent.data_shared.join(", ").replaceAll("_", " ") : "nothing";
    const sharedPl = t.consent.data_shared.map((field) => SHARED_FIELD_PL[field] ?? field).join(", ");
    event(t, "tenant", "booked", {
      en: `Appointment booked. Tenant agreed to share: ${shared}.`,
      pl: sharedPl ? `Umówiono wizytę. Najemca wyraził zgodę na udostępnienie następujących danych: ${sharedPl}.` : "Umówiono wizytę. Najemca nie udostępnił żadnych danych.",
    }, at);
    return { t, company };
  });
  if (result instanceof Error) throw result;
  void notify({ ticket_id: id, event: "booked", to: result.company.email, message: `New job booked for ${result.t.appointment_at}.` });
  return result.t;
}

export async function acceptTicket(id: string): Promise<Ticket> {
  const { result } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState(t.status === "scheduled" && !t.events.some((e) => e.type === "accepted"), {
      en: "This job can't be accepted",
      pl: "Nie można przyjąć tego zlecenia.",
    });
    const companyName = findCompany(s, t.company_id!).name;
    event(t, "company", "accepted", { en: `${companyName} confirmed the job.`, pl: `Firma ${companyName} potwierdziła przyjęcie zlecenia.` });
    return t;
  });
  return result;
}

export async function completeTicket(id: string, amount_eur: number): Promise<{ ticket: Ticket; invoice: Invoice }> {
  const { result } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState(t.status === "scheduled", {
      en: "Only a scheduled job can be completed",
      pl: "Tylko umówioną naprawę można oznaczyć jako wykonaną.",
    });
    if (t.est_cost_eur !== null) {
      requireState(amount_eur <= OWNER_APPROVAL_ABOVE_EUR || amount_eur <= t.est_cost_eur * 1.25, {
        en: `The amount is well above the approved estimate (€${t.est_cost_eur.toFixed(2)}). Ask the owner before invoicing.`,
        pl: `Kwota znacznie przekracza zaakceptowaną wycenę (${euroPl(t.est_cost_eur)}). Poproś właściciela o zgodę przed wystawieniem faktury.`,
      });
    }
    const unit = findUnit(s, t.unit_id);
    const owner = ownerOf(s, t);
    const at = nowIso();
    const payer = payerFor(t.cost_type);
    const fromWallet = payer === "owner";
    const invoice: Invoice = {
      id: `inv_${t.id.slice(2)}`, ticket_id: t.id, company_id: t.company_id!, unit_id: unit.id,
      property_id: unit.property_id, amount_eur: roundMoney(amount_eur), issued_at: at, due_at: addDays(at, 14),
      payer, forwarded_at: null, status: fromWallet ? "paid" : "not_paid", paid_at: fromWallet ? at : null,
    };
    s.invoices.push(invoice);
    t.invoice_id = invoice.id;
    t.status = fromWallet ? "paid" : "invoiced";
    t.tenant_confirmed = null; // ask the tenant "Is it fixed?"
    event(t, "company", "invoiced", {
      en: `Repair done. Invoice for €${invoice.amount_eur.toFixed(2)} linked to ${unit.label}.`,
      pl: `Naprawa zakończona. Fakturę na ${euroPl(invoice.amount_eur)} przypisano do lokalu: ${unit.label}.`,
    }, at);
    const developer = propertyOf(s, t).developer;
    const billed = {
      owner: { en: `Paid from ${owner.name}'s wallet.`, pl: `Opłacono z portfela właściciela: ${owner.name}.` },
      tenant: { en: "Invoice sent to the tenant (cost type: tenant).", pl: "Fakturę przekazano najemcy (koszt najemcy)." },
      developer: {
        en: `Warranty repair: send the invoice to ${developer ?? "the developer"} instead of paying from the wallet.`,
        pl: `Naprawa w ramach gwarancji. Przekaż fakturę ${developer ?? "deweloperowi"} bez obciążania portfela.`,
      },
      insurance: {
        en: "Claim this invoice with the building insurance instead of paying from the wallet.",
        pl: "Rozlicz fakturę z ubezpieczenia budynku, bez obciążania portfela.",
      },
    }[payer];
    event(t, "agent", fromWallet ? "paid_from_wallet" : `billed_to_${payer}`, billed, at);
    return { ticket: t, invoice, owner, billed };
  });
  void notify({ ticket_id: id, event: "invoiced", to: result.owner.email, message: `Repair finished, €${result.invoice.amount_eur.toFixed(2)}. ${result.billed.en}` });
  return { ticket: result.ticket, invoice: result.invoice };
}

export async function rateTicket(id: string, rating: number): Promise<{ ticket: Ticket; company_rating: CompanyRating }> {
  const { result } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState((t.status === "invoiced" || t.status === "paid") && t.rating === null && t.company_id !== null, {
      en: "This repair can't be rated",
      pl: "Nie można ocenić tej naprawy.",
    });
    const company = findCompany(s, t.company_id!);
    const before = companyRating(company);
    const at = nowIso();
    t.rating = rating;
    company.reviews.push({ ticket_id: t.id, rating, created_at: at });
    const removed = applyBlacklist(company);
    const company_rating = companyRating(company);
    const score = company_rating.score === null ? `new, ${company_rating.review_count}/5 reviews` : `score ${company_rating.score.toFixed(2)}, ${company_rating.label}`;
    const scorePl = company_rating.score === null ? `nowa firma, ${company_rating.review_count}/5 opinii`
      : `wynik ${scoreNumberPl.format(company_rating.score)}, ocena ${RATING_LABEL_PL[company_rating.label]}`;
    event(t, "tenant", "rated", {
      en: `The tenant rated the repair ${rating}/10. ${company.name}: ${score}.`,
      pl: `Najemca ocenił naprawę na ${rating}/10. ${company.name}: ${scorePl}.`,
    }, at);
    if (removed) {
      event(t, "agent", "company_removed", {
        en: `${company.name} dropped below -0.3 and was removed.`,
        pl: `Ocena firmy ${company.name} spadła poniżej −0,3. Firmę usunięto z listy wykonawców.`,
      }, at);
      for (const other of s.tickets) {
        if (other.company_id === company.id) markCompanyUnavailable(other, company);
      }
    }
    if (company_rating.potential_partner && !before.potential_partner) {
      event(t, "agent", "potential_partner", {
        en: `${company.name} is now a potential partner.`,
        pl: `Firma ${company.name} może zostać firmą partnerską.`,
      }, at);
    }
    return { ticket: t, company_rating };
  });
  return result;
}

export async function forwardInvoice(id: string): Promise<Invoice> {
  const { result } = await mutate((s) => {
    const inv = findInvoice(s, id);
    requireState(inv.payer === "owner" && inv.status === "paid", {
      en: "Only an owner invoice paid from the wallet can be forwarded",
      pl: "Najemcy można przekazać tylko fakturę właściciela opłaconą z portfela.",
    });
    const t = findTicket(s, inv.ticket_id);
    const at = nowIso();
    inv.payer = "tenant";
    inv.forwarded_at = at;
    inv.status = "not_paid";
    inv.paid_at = null;
    t.status = "invoiced";
    event(t, "owner", "forwarded_to_tenant", {
      en: `Invoice for €${inv.amount_eur.toFixed(2)} forwarded to the tenant and the wallet refunded.`,
      pl: `Fakturę na ${euroPl(inv.amount_eur)} przekazano najemcy, a środki zwrócono do portfela.`,
    }, at);
    return inv;
  });
  return result;
}

export async function payInvoice(id: string): Promise<Invoice> {
  const { result } = await mutate((s) => {
    const inv = findInvoice(s, id);
    requireState(inv.payer !== "owner" && inv.status === "not_paid", {
      en: "Only an unpaid tenant, developer or insurance invoice can be marked paid",
      pl: "Jako opłaconą można oznaczyć tylko nieopłaconą fakturę rozliczaną przez najemcę, dewelopera lub z ubezpieczenia.",
    });
    const t = findTicket(s, inv.ticket_id);
    const at = nowIso();
    inv.status = "paid";
    inv.paid_at = at;
    if (t.status === "invoiced") t.status = "paid";
    const who = { tenant: "The tenant", developer: "The developer", insurance: "The building insurance" }[inv.payer];
    const payerPl = { tenant: "Płatnik: najemca.", developer: "Płatnik: deweloper.", insurance: "Płatność z ubezpieczenia budynku." }[inv.payer];
    event(t, inv.payer === "tenant" ? "tenant" : "admin", "invoice_paid", {
      en: `${who} paid €${inv.amount_eur.toFixed(2)}.`,
      pl: `Opłacono ${euroPl(inv.amount_eur)}. ${payerPl}`,
    }, at);
    return inv;
  });
  return result;
}

export function recordVoiceResult(s: State, body: {
  ticket_id: string; company_id: string; attempt_id?: string; slots: string[]; summary: Text;
}) {
  const t = s.tickets.find(({ id }) => id === body.ticket_id);
  const company = s.companies.find(({ id }) => id === body.company_id);
  const history = s.voiceCalls[body.ticket_id];
  const attempt = history?.latest;
  const lastEvent = t?.events.at(-1)?.type;
  const waiting = lastEvent === "calling_company" || lastEvent === "call_started";
  const matches = attempt
    ? attempt.generation === s.generation && attempt.company_id === body.company_id
      && (body.attempt_id === undefined ? attempt.acceptsLegacyResult : attempt.attempt_id === body.attempt_id)
    : s.generation === 0 && body.attempt_id === undefined;
  if (!t || !company || company.status !== "active" || usesCalendar(company) || t.company_id !== company.id
    || !isUnscheduledMatch(t) || !waiting || !matches) {
    staleResult("voice.result", body.ticket_id);
    throw conflict({ en: "This ticket isn't waiting for this call result.", pl: "To zgłoszenie nie czeka na wynik tej rozmowy." });
  }
  if (history) delete history.latest;
  const taken = bookedTimes(s, company.id);
  const slots = [...new Set(body.slots.map((x) => new Date(x).toISOString()))]
    .filter((x) => Date.parse(x) > Date.now() && !taken.has(Date.parse(x)))
    .sort();
  if (!slots.length) {
    sendToHuman(t, "needs_human", {
      en: `${company.name} couldn't offer a time by phone.`,
      pl: `Firma ${company.name} nie była w stanie zaproponować terminu przez telefon.`,
    });
    return t;
  }
  t.proposed_slots = slots.slice(0, SLOTS_OFFERED);
  const summary = en(body.summary);
  const note = summary ? ` ${summary}` : "";
  const translatedNote = pl(body.summary);
  const notePl = translatedNote ? ` ${translatedNote}` : "";
  event(t, "agent", "slots_proposed", {
    en: `${company.name} offered ${t.proposed_slots.length} times by phone.${note}`,
    pl: `Firma ${company.name} zaproponowała telefonicznie ${slotCountPl(t.proposed_slots.length)}.${notePl}`,
  });
  return t;
}

// ---------- job link (no login for the company; the token is the key) ----------
function findByToken(s: State, token: string): Ticket {
  const t = s.tickets.find((x) => x.job_token && x.job_token === token && x.company_id);
  if (!t) throw notFound({ en: "This link is no longer valid", pl: "Ten link stracił ważność." });
  return t;
}

export type JobView = {
  token: string; ticket_id: string; status: Ticket["status"]; company_name: string;
  summary: string; summary_pl?: string; claim: string; urgency: Triage["urgency"] | null; trade: Trade | null;
  appointment_at: string | null; proposed_slots: string[]; accepted: boolean;
  est_cost_eur: number | null; unit_label: string;
  // Shared only with the tenant's consent:
  address: string | null; access_notes: string | null; tenant_name: string | null; tenant_phone: string | null;
  work_photos: { before: string[]; after: string[] }; amount_eur: number | null;
  tenant_photos: string[]; answers: { q: string; a: string }[]; deadline: DeadlineState;
};

function jobView(s: State, t: Ticket): JobView {
  const unit = findUnit(s, t.unit_id);
  const property = propertyOf(s, t);
  const tenant = s.people.find((p) => p.id === t.tenant_id);
  const shared = new Set(t.consent?.data_shared ?? []);
  const invoice = t.invoice_id ? s.invoices.find((i) => i.id === t.invoice_id) : undefined;
  return {
    token: t.job_token!, ticket_id: t.id, status: t.status, company_name: findCompany(s, t.company_id!).name,
    summary: t.triage?.summary || t.claim, summary_pl: t.triage?.summary_pl, claim: t.claim, urgency: t.triage?.urgency ?? null, trade: t.triage?.trade ?? null,
    appointment_at: t.appointment_at, proposed_slots: t.proposed_slots, accepted: t.events.some((e) => e.type === "accepted"),
    est_cost_eur: t.est_cost_eur, unit_label: unit.label,
    address: shared.has("address") ? `${property.address}, ${property.postcode} ${property.city}` : null,
    access_notes: shared.has("access_notes") ? unit.access_notes : null,
    tenant_name: shared.has("name") ? tenant?.name ?? null : null,
    tenant_phone: shared.has("phone") ? tenant?.phone ?? null : null,
    work_photos: t.work_photos ?? { before: [], after: [] }, amount_eur: invoice?.amount_eur ?? null,
    tenant_photos: t.photos ?? [], answers: t.answers ?? [], deadline: deadlineState(t),
  };
}

export async function getJob(token: string): Promise<JobView> {
  const s = await getTicketState();
  return jobView(s, findByToken(s, token));
}

export async function acceptJob(token: string): Promise<JobView> {
  const s = await getTicketState();
  await acceptTicket(findByToken(s, token).id);
  return getJob(token);
}

export async function addWorkPhotos(token: string, stage: "before" | "after", photoIds: string[]): Promise<JobView> {
  const { state, result } = await mutate((s) => {
    const t = findByToken(s, token);
    requireState(t.status === "scheduled", {
      en: "Photos can only be added to a booked job",
      pl: "Zdjęcia można dodawać tylko do zleceń z umówioną wizytą.",
    });
    const stagePl = stage === "before" ? "przed naprawą" : "po naprawie";
    t.work_photos ??= { before: [], after: [] };
    requireState(t.work_photos[stage].length + photoIds.length <= 6, {
      en: `At most 6 ${stage} photos per job`,
      pl: `Do zlecenia można dodać maksymalnie 6 zdjęć ${stagePl}.`,
    });
    t.work_photos[stage].push(...photoIds);
    const companyName = findCompany(s, t.company_id!).name;
    const photoLabel = { one: "zdjęcie", few: "zdjęcia", other: "zdjęć" }[tenantPlural("pl", photoIds.length)];
    event(t, "company", `${stage}_photos`, {
      en: `${companyName} added ${photoIds.length} ${stage} photo${photoIds.length === 1 ? "" : "s"}.`,
      pl: `Firma ${companyName} dodała ${photoIds.length} ${photoLabel} ${stagePl}.`,
    });
    return t;
  });
  return jobView(state, result);
}

/** Completing through the link needs proof: at least one "after" photo. */
export async function completeJob(token: string, amount_eur: number): Promise<JobView> {
  const s = await getTicketState();
  const t = findByToken(s, token);
  requireState((t.work_photos?.after.length ?? 0) > 0, {
    en: "Add at least one photo of the finished repair first",
    pl: "Najpierw dodaj co najmniej jedno zdjęcie po naprawie.",
  });
  await completeTicket(t.id, amount_eur);
  return getJob(token);
}

// ---------- tenant confirmation ----------
export async function confirmFixed(id: string, fixed: boolean): Promise<Ticket> {
  const { result } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState((t.status === "invoiced" || t.status === "paid") && (t.tenant_confirmed ?? null) === null,
      { en: "This repair isn't waiting for your confirmation", pl: "Ta naprawa nie czeka na Twoje potwierdzenie." });
    t.tenant_confirmed = fixed;
    if (fixed) event(t, "tenant", "confirmed_fixed", {
      en: "The tenant confirmed the repair is fixed.",
      pl: "Najemca potwierdził usunięcie usterki.",
    });
    else event(t, "tenant", "not_fixed", {
      en: "The tenant says the problem is not fixed. Needs follow-up.",
      pl: "Najemca zgłasza, że usterka nadal występuje. Potrzebne są dalsze działania.",
    });
    return t;
  });
  return result;
}

// ---------- who pays ----------
export async function setCostType(id: string, cost_type: CostType, actor: "owner" | "admin"): Promise<Ticket> {
  const { result } = await mutate((s) => {
    const t = findTicket(s, id);
    requireState(!t.invoice_id, {
      en: "The invoice is already issued; the cost type can't change now",
      pl: "Faktura została już wystawiona. Nie można zmienić sposobu rozliczenia.",
    });
    if (t.cost_type === cost_type) return t;
    t.cost_type = cost_type;
    event(t, actor, "cost_type_changed", {
      en: `Cost type set to ${COST_TYPE_LABEL[cost_type]} by the ${actor}.`,
      pl: `${actor === "owner" ? "Właściciel" : "Zarządca"} zmienił sposób rozliczenia na „${COST_TYPE_LABEL_PL[cost_type]}”.`,
    });
    return t;
  });
  return result;
}
