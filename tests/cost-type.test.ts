import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Trade, Triage } from "@/types";

// Stub only the model part of triage; safety rules and the code decision stay real.
const modelTriage = vi.hoisted(() => ({
  value: null as null | Omit<Triage, "needs_human" | "reason">,
  wait: null as Promise<void> | null,
  entered: null as (() => void) | null,
}));
vi.mock("@/lib/agent/triage", async (orig) => {
  const real = await orig<typeof import("@/lib/agent/triage")>();
  return {
    ...real,
    triageClaim: async (...args: Parameters<typeof real.triageClaim>) => {
      if (real.emergencyHit(args[0]) || !modelTriage.value) return real.triageClaim(...args);
      modelTriage.entered?.();
      if (modelTriage.wait) await modelTriage.wait;
      return { triage: real.decide(modelTriage.value), latency_ms: 1 };
    },
  };
});

vi.mock("next/server", async (orig) => ({
  ...await orig<typeof import("next/server")>(),
  connection: async () => {},
}));

const flow = await import("@/lib/flow");
const store = await import("@/lib/store");
const { POST: changeCostType } = await import("@/app/api/tickets/[id]/cost-type/route");

beforeEach(async () => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.KV_REST_API_URL;
  delete process.env.ELEVENLABS_AGENT_ID;
  delete process.env.N8N_WEBHOOK_URL;
  modelTriage.value = null;
  modelTriage.wait = null;
  modelTriage.entered = null;
  await store.reset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const now = Date.parse("2026-11-23T15:00:00Z");
const developer = { developer: "Nordbau Development" };
const recent = { handover_date: "2024-10-19T15:00:00Z" };
const amount = 125;

function triageFor(trade: Trade): Triage {
  return { trade, urgency: "normal", confidence: 0.94, summary: "A repair is needed.", source: "model", needs_human: false, reason: "" };
}

const { suggestCostType } = await import("@/lib/cost-type");

describe("cost type suggestions", () => {
  it.each(["plumbing", "electrical", "windows_doors", "roofing", "heating"] as const)(
    "suggests warranty for a recent handover with a developer and trade %s",
    (trade) => {
      expect(suggestCostType({ triage: triageFor(trade) }, recent, developer, null, now)).toBe("warranty");
    },
  );

  it("suggests running costs when the handover was more than five years ago", () => {
    const older = { handover_date: "2020-10-19T15:00:00Z" };
    expect(suggestCostType({ triage: triageFor("plumbing") }, older, developer, null, now)).toBe("running");
  });

  it("suggests running costs when there is no developer", () => {
    expect(suggestCostType({ triage: triageFor("plumbing") }, recent, {}, null, now)).toBe("running");
  });

  it.each(["appliances", "pest_control", "locksmith", "general"] as const)(
    "suggests running costs for a non-building trade (%s)",
    (trade) => {
      expect(suggestCostType({ triage: triageFor(trade) }, recent, developer, null, now)).toBe("running");
    },
  );

  it("suggests insurance for a water emergency even when the unit is under warranty", () => {
    expect(suggestCostType({ triage: triageFor("plumbing") }, recent, developer, "water emergency", now)).toBe("insurance");
  });

  it("never suggests charging the tenant across the available trades and property conditions", () => {
    const trades: Trade[] = ["heating", "plumbing", "electrical", "locksmith", "appliances", "windows_doors", "pest_control", "roofing", "general"];
    const reports = [null, ...trades.map(triageFor)];
    const units = [recent, { handover_date: "2020-10-19T15:00:00Z" }, {}];
    const properties = [developer, { developer: null }, {}];

    for (const triage of reports) {
      for (const unit of units) {
        for (const property of properties) {
          expect(["running", "warranty"]).toContain(suggestCostType({ triage }, unit, property, null, now));
          expect(suggestCostType({ triage }, unit, property, "water emergency", now)).toBe("insurance");
        }
      }
    }
  });
});

async function reportAndBookPlumbing() {
  modelTriage.value = { trade: "plumbing", urgency: "normal", confidence: 0.94, summary: "The kitchen tap is dripping.", source: "model" };
  const report = await flow.createTicket({
    tenant_id: "p_kasia", unit_id: "unit_w4", claim: "The kitchen tap keeps dripping.",
  });
  expect(report).toMatchObject({ cost_type: "warranty", company_id: "c_hauswerk", partner_type: "contracted" });
  return flow.bookSlot(report.id, report.proposed_slots[0], []);
}

const setRunning = (id: string) => changeCostType(new Request(`http://localhost/api/tickets/${id}/cost-type`, {
  method: "POST",
  body: JSON.stringify({ cost_type: "running", actor: "owner" }),
}), { params: Promise.resolve({ id }) });

describe("repair billing", () => {
  it("invoices a warranty repair to the developer without recording a wallet payment", async () => {
    const booked = await reportAndBookPlumbing();
    const { ticket, invoice } = await flow.completeTicket(booked.id, amount);
    expect(ticket).toMatchObject({ status: "invoiced", cost_type: "warranty", invoice_id: invoice.id });
    expect(invoice).toMatchObject({ payer: "developer", status: "not_paid", paid_at: null, amount_eur: amount });
    expect(ticket.events).toContainEqual(expect.objectContaining({ type: "billed_to_developer", message: expect.stringContaining(developer.developer) }));
    expect(ticket.events.map(({ type }) => type)).not.toContain("paid_from_wallet");
  });

  it("pays from the owner wallet if setCostType changes the repair to running before completion", async () => {
    const booked = await reportAndBookPlumbing();
    const changed = await setRunning(booked.id);
    expect(changed.status).toBe(200);
    expect(await changed.json()).toMatchObject({ cost_type: "running" });

    const { ticket, invoice } = await flow.completeTicket(booked.id, amount);
    expect(ticket).toMatchObject({ status: "paid", cost_type: "running", invoice_id: invoice.id });
    expect(invoice).toMatchObject({ payer: "owner", status: "paid", paid_at: expect.any(String), amount_eur: amount });
    expect(ticket.events).toContainEqual(expect.objectContaining({ type: "paid_from_wallet" }));
  });

  it("rejects cost type changes after invoicing", async () => {
    const booked = await reportAndBookPlumbing();
    const { invoice } = await flow.completeTicket(booked.id, amount);
    const response = await setRunning(booked.id);
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: "The invoice is already issued; the cost type can't change now" });
    expect(flow.findTicket(await store.getState(), booked.id)).toMatchObject({ cost_type: "warranty", invoice_id: invoice.id });
  });

  it("marks the developer invoice and ticket paid without a wallet payment", async () => {
    const booked = await reportAndBookPlumbing();
    const { invoice } = await flow.completeTicket(booked.id, amount);
    const paid = await flow.payInvoice(invoice.id);
    expect(paid).toMatchObject({ id: invoice.id, payer: "developer", status: "paid", paid_at: expect.any(String) });
    const ticket = flow.findTicket(await store.getState(), booked.id);
    expect(ticket.status).toBe("paid");
    expect(ticket.events).toContainEqual(expect.objectContaining({ type: "invoice_paid", actor: "admin" }));
    expect(ticket.events.map(({ type }) => type)).not.toContain("paid_from_wallet");
  });
});
