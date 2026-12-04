import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Triage } from "@/types";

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
const { GET: getJob } = await import("@/app/api/job/[token]/route");
const { POST: acceptJob } = await import("@/app/api/job/[token]/accept/route");
const { POST: addJobPhotos } = await import("@/app/api/job/[token]/photos/route");
const { POST: completeJob } = await import("@/app/api/job/[token]/complete/route");
const { POST: uploadPhotos } = await import("@/app/api/photos/route");
const { GET: getPhoto } = await import("@/app/api/photos/[id]/route");
const { POST: confirmFixed } = await import("@/app/api/tickets/[id]/confirm/route");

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

const pngBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==";
const png = `data:image/png;base64,${pngBase64}`;

function post(path: string, body?: unknown) {
  return new Request(`http://localhost/api/${path}`, { method: "POST", body: JSON.stringify(body) });
}

const tokenContext = (token: string) => ({ params: Promise.resolve({ token }) });
const idContext = (id: string) => ({ params: Promise.resolve({ id }) });
const readJob = (token: string) => getJob(new Request(`http://localhost/api/job/${token}`), tokenContext(token));
const readPhoto = (id: string) => getPhoto(new Request(`http://localhost/api/photos/${id}`), idContext(id));

async function reportHeating() {
  modelTriage.value = { trade: "heating", urgency: "urgent", confidence: 0.93, summary: "All radiators cold.", source: "model" };
  return flow.createTicket({ tenant_id: "p_lena", unit_id: "unit_2l", claim: "All the radiators are cold." });
}

async function bookHeating(consent: string[] = []) {
  const ticket = await reportHeating();
  return flow.bookSlot(ticket.id, ticket.proposed_slots[0], consent);
}

describe("job links", () => {
  it("issues a 24-character token for a contracted assignment and invalidates it on reassignment", async () => {
    await store.mutate((state) => {
      const company = state.companies.find(({ id }) => id === "c_warmhaus")!;
      company.calendar_slots = [];
    });
    const assigned = await reportHeating();
    expect(assigned).toMatchObject({ company_id: "c_warmhaus", partner_type: "contracted", status: "needs_human" });
    expect(assigned.job_token).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect((await readJob(assigned.job_token!)).status).toBe(200);

    const reassigned = await flow.assignTicket(assigned.id, "c_aquafix");
    expect(reassigned.company_id).toBe("c_aquafix");
    expect(reassigned.job_token).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(reassigned.job_token).not.toBe(assigned.job_token);
    const oldLink = await readJob(assigned.job_token!);
    expect(oldLink.status).toBe(404);
    expect(await oldLink.json()).toMatchObject({ error: "This link is no longer valid" });
    const newLink = await readJob(reassigned.job_token!);
    expect(newLink.status).toBe(200);
    expect(await newLink.json()).toMatchObject({ ticket_id: assigned.id, company_name: "AquaFix Sanitär" });
  });

  it.each(["too-short", "abcdefghijklmnopqrstuvw!"])("returns 400 for malformed token %s", async (token) => {
    const response = await readJob(token);
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: "This link is not valid" });
  });

  const hiddenContact = { address: null, access_notes: null, tenant_name: null, tenant_phone: null };

  it("hides contact and access details until consent is recorded", async () => {
    const ticket = await reportHeating();
    expect(ticket.consent).toBeNull();
    const response = await readJob(ticket.job_token!);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject(hiddenContact);

    const booked = await flow.bookSlot(ticket.id, ticket.proposed_slots[0], []);
    const bookedView = await readJob(booked.job_token!);
    expect(bookedView.status).toBe(200);
    expect(await bookedView.json()).toMatchObject(hiddenContact);
  });

  it.each([
    { consent: "address", field: "address", value: "Lindenweg 8, 52062 Aachen" },
    { consent: "access_notes", field: "access_notes", value: "Key with caretaker, Mr. Weber" },
    { consent: "name", field: "tenant_name", value: "Sophie Brandt" },
    { consent: "phone", field: "tenant_phone", value: "+49 151 0000 1201" },
  ])("shares only the individually consented field $consent", async ({ consent, field, value }) => {
    const ticket = await bookHeating([consent]);
    const response = await readJob(ticket.job_token!);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ...hiddenContact, [field]: value });
  });

  it("accepts a booked job through the link and records an accepted event", async () => {
    const ticket = await bookHeating();
    const token = ticket.job_token!;
    const response = await acceptJob(post(`job/${token}/accept`), tokenContext(token));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ticket_id: ticket.id, accepted: true });
    const saved = flow.findTicket(await store.getState(), ticket.id);
    expect(saved.events).toContainEqual(expect.objectContaining({ type: "accepted", actor: "company" }));
  });

  it("requires an after photo before completing a job and issuing its invoice", async () => {
    const ticket = await bookHeating();
    const token = ticket.job_token!;
    const upload = (stage: "before" | "after") => addJobPhotos(post(`job/${token}/photos`, { stage, images: [png] }), tokenContext(token));
    const complete = () => completeJob(post(`job/${token}/complete`, { amount_eur: 190 }), tokenContext(token));

    const before = await upload("before");
    expect(before.status).toBe(200);
    const beforeView = await before.json();
    expect(beforeView.work_photos.before).toHaveLength(1);
    expect(beforeView.work_photos.after).toEqual([]);

    const blocked = await complete();
    expect(blocked.status).toBe(409);
    expect(await blocked.json()).toMatchObject({ error: "Add at least one photo of the finished repair first" });
    const pending = await store.getState();
    expect(flow.findTicket(pending, ticket.id)).toMatchObject({ status: "scheduled", invoice_id: null });
    expect(pending.invoices.some(({ ticket_id }) => ticket_id === ticket.id)).toBe(false);

    const after = await upload("after");
    expect(after.status).toBe(200);
    const afterView = await after.json();
    expect(afterView.work_photos.after).toHaveLength(1);
    const done = await complete();
    expect(done.status).toBe(200);
    expect(await done.json()).toMatchObject({ ticket_id: ticket.id, status: "paid", amount_eur: 190, work_photos: afterView.work_photos });
    const saved = await store.getState();
    const completed = flow.findTicket(saved, ticket.id);
    expect(saved.invoices).toContainEqual(expect.objectContaining({ id: completed.invoice_id, ticket_id: ticket.id, amount_eur: 190 }));
  });
});

describe("photo routes", () => {
  it.each([
    { label: "a non-image URL", images: ["data:text/plain;base64,SGVsbG8="] },
    { label: "more than three images", images: [png, png, png, png] },
  ])("rejects $label on both upload routes", async ({ images }) => {
    const ticket = await bookHeating();
    const token = ticket.job_token!;
    const tenantResponse = await uploadPhotos(post("photos", { images }));
    const jobResponse = await addJobPhotos(post(`job/${token}/photos`, { images, stage: "after" }), tokenContext(token));
    expect(tenantResponse.status).toBe(400);
    expect(jobResponse.status).toBe(400);
    expect(flow.findTicket(await store.getState(), ticket.id).work_photos).toEqual({ before: [], after: [] });
  });

  it("serves the uploaded bytes with their image content type", async () => {
    const uploaded = await uploadPhotos(post("photos", { images: [png] }));
    expect(uploaded.status).toBe(200);
    const { ids } = await uploaded.json();
    expect(ids).toHaveLength(1);
    const response = await readPhoto(ids[0]);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(Buffer.from(await response.arrayBuffer())).toEqual(Buffer.from(pngBase64, "base64"));
  });

  it("returns 404 for an unknown photo ID", async () => {
    const response = await readPhoto("ph_00000000-0000-0000-0000-000000000000");
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: "Photo not found" });
  });
});

describe("tenant confirmation", () => {
  const confirm = (id: string, fixed: boolean) => confirmFixed(post(`tickets/${id}/confirm`, { fixed }), idContext(id));

  it("rejects confirmation before the repair is completed", async () => {
    const ticket = await bookHeating();
    expect((await confirm(ticket.id, true)).status).toBe(409);
  });

  it.each([
    { fixed: true, event: "confirmed_fixed" },
    { fixed: false, event: "not_fixed" },
  ])("records $event and prevents a second confirmation", async ({ fixed, event }) => {
    const ticket = await bookHeating();
    await flow.completeTicket(ticket.id, 190);
    const response = await confirm(ticket.id, fixed);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ tenant_confirmed: fixed });
    expect((await confirm(ticket.id, !fixed)).status).toBe(409);
    const saved = flow.findTicket(await store.getState(), ticket.id);
    expect(saved.tenant_confirmed).toBe(fixed);
    expect(saved.events.filter(({ type }) => type === "confirmed_fixed" || type === "not_fixed"))
      .toEqual([expect.objectContaining({ type: event, actor: "tenant" })]);
  });
});
