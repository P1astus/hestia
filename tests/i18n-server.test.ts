import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as completeRoute } from "@/app/api/tickets/[id]/complete/route";
import { triageClaim } from "@/lib/agent/triage";
import { bookSlot, completeTicket, createTicket } from "@/lib/flow";
import { builtinSeed } from "@/lib/seed";
import { reset } from "@/lib/store";
import type { Ticket } from "@/types";

const model = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("openai", () => ({
  default: class {
    responses = { create: model.create };
  },
}));

const heating = {
  trade: "heating", urgency: "urgent", confidence: 0.93, is_repair: true,
  summary: "All radiators are cold.",
  summary_pl: "Wszystkie grzejniki są zimne.",
};
const report = { tenant_id: "p_lena", unit_id: "unit_2l", claim: heating.summary };

function expectPolishEvents(ticket: Ticket) {
  expect(ticket.events.length).toBeGreaterThan(0);
  for (const event of ticket.events) {
    expect(event.message_pl, `${ticket.id}: ${event.type}`).toMatch(/\S/);
  }
}

beforeEach(async () => {
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  for (const key of ["UPSTASH_REDIS_REST_URL", "KV_REST_API_URL", "ELEVENLABS_AGENT_ID", "N8N_WEBHOOK_URL"]) {
    vi.stubEnv(key, "");
  }
  model.create.mockReset();
  model.create.mockResolvedValue({ output_text: JSON.stringify(heating) });
  await reset();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("bilingual server text", () => {
  it("writes Polish timeline text from reporting through completion", async () => {
    const matched = await createTicket(report);
    expect(matched.status).toBe("matched");
    expect(matched.triage).toMatchObject({ summary: heating.summary, summary_pl: heating.summary_pl, source: "model" });
    expect(matched.events.find(({ type }) => type === "triaged")?.message_pl).toContain(heating.summary_pl);

    const scheduled = await bookSlot(matched.id, matched.proposed_slots[0], ["name", "phone", "address"]);
    expect(scheduled.status).toBe("scheduled");

    const { ticket, invoice } = await completeTicket(scheduled.id, 180);
    expect(invoice.status).toBe("paid");
    expect(ticket.events.map(({ type }) => type)).toEqual([
      "reported", "triaged", "matched", "slots_proposed", "booked", "invoiced", "paid_from_wallet",
    ]);
    expectPolishEvents(ticket);
  });

  it("writes a Polish needs-human reason and a bilingual state error from the API", async () => {
    model.create.mockResolvedValueOnce({ output_text: JSON.stringify({
      ...heating, trade: null, confidence: 0.2, summary: "Unclear fault.", summary_pl: "Niejasny opis usterki.",
    }) });
    const ticket = await createTicket({ ...report, claim: "Something seems wrong in the hall." });
    expect(ticket.status).toBe("needs_human");
    expect(ticket.triage?.reason_pl).toMatch(/\S/);
    expect(ticket.events.at(-1)?.message_pl).toBe(ticket.triage?.reason_pl);
    expectPolishEvents(ticket);

    const response = await completeRoute(new Request("http://localhost", {
      method: "POST", body: JSON.stringify({ amount_eur: 180 }),
    }), { params: Promise.resolve({ id: ticket.id }) });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "Only a scheduled job can be completed",
      error_pl: "Tylko umówioną naprawę można oznaczyć jako wykonaną.",
    });
  });

  it("requires Polish in model requests and accepts older responses without it", async () => {
    model.create.mockResolvedValueOnce({ output_text: JSON.stringify({ ...heating, summary_pl: undefined }) });
    const { triage } = await triageClaim(report.claim);
    expect(triage).toMatchObject({ source: "model", summary: heating.summary, needs_human: false });
    expect(triage.summary_pl).toBeUndefined();
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ text: { format: expect.objectContaining({
        strict: true, schema: expect.objectContaining({ required: expect.arrayContaining(["summary_pl"]) }),
      }) } }),
      expect.anything(),
    );
  });

  it("translates emergency summaries without calling the model", async () => {
    const { triage } = await triageClaim("There is a smell of gas in the flat.");
    expect(triage).toMatchObject({
      source: "rules", needs_human: true,
      summary: "Possible emergency (gas) reported by the tenant.",
      summary_pl: "Zgłoszono możliwą awarię (gaz).",
    });
    expect(triage.reason_pl).toContain("Zgłoszenie musi obsłużyć zarządca.");
    expect(model.create).not.toHaveBeenCalled();
  });

  it("localizes the simulated phone summary and appointment count", async () => {
    model.create.mockResolvedValueOnce({ output_text: JSON.stringify({
      ...heating, trade: "locksmith", summary: "The front door lock is jammed.", summary_pl: "Zamek drzwi wejściowych się zaciął.",
    }) });
    const ticket = await createTicket({ ...report, claim: "The front door lock is jammed." });
    expect(ticket.proposed_slots).toHaveLength(3);
    expect(ticket.events.at(-1)?.message_pl).toContain("3 wolne terminy. Symulacja rozmowy");
    expectPolishEvents(ticket);
  });

  it("includes Polish summaries, reasons where applicable and timeline text in the built-in seed", () => {
    const { tickets } = builtinSeed();
    expect(tickets.length).toBeGreaterThan(0);
    for (const ticket of tickets) {
      expect(ticket.triage?.summary_pl, ticket.id).toMatch(/\S/);
      if (ticket.triage?.needs_human) expect(ticket.triage.reason_pl, ticket.id).toMatch(/\S/);
      expectPolishEvents(ticket);
    }
  });
});
