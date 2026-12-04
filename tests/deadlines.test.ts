import { describe, expect, it } from "vitest";
import { deadlineState } from "@/lib/deadlines";
import { builtinSeed } from "@/lib/seed";
import type { Ticket, Triage } from "@/types";

const created = Date.parse("2026-11-23T15:00:00Z");
const hour = 60 * 60 * 1000;
const iso = (ms: number) => new Date(ms).toISOString();
const seeded = builtinSeed(created).tickets.find(({ id }) => id === "t_boiler")!;

function report(urgency: Triage["urgency"]): Ticket {
  return {
    ...seeded,
    created_at: iso(created),
    status: "matched",
    appointment_at: null,
    triage: { ...seeded.triage!, urgency },
    events: [{ at: iso(created), actor: "tenant", type: "reported", message: "Reported" }],
  };
}

describe.each([
  { urgency: "emergency", bookHours: 2, fixHours: 24 },
  { urgency: "urgent", bookHours: 24, fixHours: 72 },
  { urgency: "normal", bookHours: 72, fixHours: 336 },
] satisfies { urgency: Triage["urgency"]; bookHours: number; fixHours: number }[])("$urgency deadlines", ({ urgency, bookHours, fixHours }) => {
  const bookDue = created + bookHours * hour;
  const fixDue = created + fixHours * hour;

  it("stays in book stage and becomes late one millisecond after the booking deadline", () => {
    const ticket = report(urgency);
    const onTime = { stage: "book", due_at: iso(bookDue), late: false, late_by_ms: 0 };
    expect(deadlineState(ticket, bookDue - 1)).toEqual(onTime);
    expect(deadlineState(ticket, bookDue)).toEqual(onTime);
    expect(deadlineState(ticket, bookDue + 1)).toEqual({ ...onTime, late: true, late_by_ms: 1 });
  });

  it("uses the fix deadline after booking and computes the exact delay", () => {
    const ticket: Ticket = { ...report(urgency), status: "scheduled", appointment_at: iso(bookDue) };
    const onTime = { stage: "fix", due_at: iso(fixDue), late: false, late_by_ms: 0 };
    expect(deadlineState(ticket, fixDue - 1)).toEqual(onTime);
    expect(deadlineState(ticket, fixDue)).toEqual(onTime);
    expect(deadlineState(ticket, fixDue + 1)).toEqual({ ...onTime, late: true, late_by_ms: 1 });
    expect(deadlineState(ticket, fixDue + hour + 17)).toEqual({ ...onTime, late: true, late_by_ms: hour + 17 });
  });

  it.each(["invoiced", "paid"] as const)("marks a %s ticket met and measures delay at completion", (status) => {
    const base = report(urgency);
    const completed = (at: number): Ticket => ({
      ...base,
      status,
      appointment_at: iso(bookDue),
      events: [
        ...base.events,
        { at: iso(at), actor: "company", type: "invoiced", message: "Repair finished" },
      ],
    });
    const now = fixDue + 2 * hour;
    const onTime = { stage: "met", due_at: iso(fixDue), late: false, late_by_ms: 0 };
    expect(deadlineState(completed(fixDue), now)).toEqual(onTime);
    expect(deadlineState(completed(fixDue + 250), now)).toEqual({ ...onTime, late: true, late_by_ms: 250 });
  });
});
