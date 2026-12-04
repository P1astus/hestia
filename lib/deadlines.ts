import type { Ticket, Triage } from "../types";

/**
 * Repair deadlines: our own defaults, not a law or a contract. Change them here only.
 * "book": a visit must be booked (appointment set) within `book` hours of the report.
 * "fix":  the repair must be done (invoiced or paid) within `fix` hours of the report.
 */
export const DEADLINE_HOURS: Record<Triage["urgency"], { book: number; fix: number }> = {
  emergency: { book: 2, fix: 24 },
  urgent: { book: 24, fix: 72 },
  normal: { book: 72, fix: 14 * 24 },
};

const HOUR = 60 * 60 * 1000;
const DONE: Ticket["status"][] = ["done", "invoiced", "paid"];

export type DeadlineState = {
  stage: "book" | "fix" | "met";
  due_at: string;          // the deadline for the current stage (for "met": the fix deadline)
  late: boolean;           // current stage is past due; for "met": it finished after the deadline
  late_by_ms: number;      // how far past due (0 when not late)
};

/** When the ticket reached a stage, read from its timeline. */
function reachedAt(t: Ticket, types: string[]): number | null {
  const e = t.events.find((x) => types.includes(x.type));
  return e ? Date.parse(e.at) : null;
}

export function deadlineState(t: Ticket, now = Date.now()): DeadlineState {
  const hours = DEADLINE_HOURS[t.triage?.urgency ?? "normal"];
  const created = Date.parse(t.created_at);
  const bookDue = created + hours.book * HOUR;
  const fixDue = created + hours.fix * HOUR;
  const iso = (ms: number) => new Date(ms).toISOString();

  if (DONE.includes(t.status)) {
    const doneAt = reachedAt(t, ["invoiced", "done"]) ?? now;
    const lateBy = Math.max(0, doneAt - fixDue);
    return { stage: "met", due_at: iso(fixDue), late: lateBy > 0, late_by_ms: lateBy };
  }
  if (t.appointment_at) {
    const lateBy = Math.max(0, now - fixDue);
    return { stage: "fix", due_at: iso(fixDue), late: lateBy > 0, late_by_ms: lateBy };
  }
  const lateBy = Math.max(0, now - bookDue);
  return { stage: "book", due_at: iso(bookDue), late: lateBy > 0, late_by_ms: lateBy };
}
