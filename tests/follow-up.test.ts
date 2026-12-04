import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const model = vi.hoisted(() => ({ construct: vi.fn(), parse: vi.fn() }));

vi.mock("openai", () => ({
  default: class {
    responses = { parse: model.parse };

    constructor() {
      model.construct();
    }
  },
}));

vi.mock("next/server", async (orig) => ({
  ...await orig<typeof import("next/server")>(),
  connection: async () => {},
}));

beforeEach(async () => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.KV_REST_API_URL;
  delete process.env.ELEVENLABS_AGENT_ID;
  delete process.env.N8N_WEBHOOK_URL;
  // Triage caches its API client, so start with a fresh module for each key configuration.
  vi.resetModules();
  model.construct.mockClear();
  model.parse.mockReset().mockRejectedValue(new Error("Model unavailable"));
  const store = await import("@/lib/store");
  await store.reset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const claim = "The kitchen tap keeps dripping.";
const questionRequest = (body: unknown) => new Request("http://localhost/api/triage/questions", {
  method: "POST",
  body: JSON.stringify(body),
});

describe("follow-up questions", () => {
  it.each([
    { claim: "I smell gas in the kitchen", language: "en" },
    { claim: "Czuć gaz w kuchni", language: "pl" },
  ] as const)("skips the model for an emergency in $language", async ({ claim, language }) => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const { followUpQuestions } = await import("@/lib/agent/triage");
    expect(await followUpQuestions(claim, {}, language)).toEqual([]);
    expect(model.construct).not.toHaveBeenCalled();
    expect(model.parse).not.toHaveBeenCalled();
  });

  it("returns no follow-up questions without an API key", async () => {
    const { followUpQuestions } = await import("@/lib/agent/triage");
    expect(await followUpQuestions(claim)).toEqual([]);
    expect(model.construct).not.toHaveBeenCalled();
    expect(model.parse).not.toHaveBeenCalled();
  });

  it.each([
    { label: "missing claim", body: {} },
    { label: "too-short claim", body: { claim: " a " } },
    { label: "unsupported language", body: { claim, language: "de" } },
    { label: "invalid photo ID", body: { claim, photo_ids: ["invalid"] } },
  ])("returns 400 for a $label", async ({ body }) => {
    const { POST: questions } = await import("@/app/api/triage/questions/route");
    const response = await questions(questionRequest(body));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });

  it("returns an empty questions array for a valid request with no API key", async () => {
    const { POST: questions } = await import("@/app/api/triage/questions/route");
    const response = await questions(questionRequest({ claim, language: "en" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ questions: [] });
    expect(model.parse).not.toHaveBeenCalled();
  });

  it("returns an empty questions array when the configured model fails", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-key");
    const { POST: questions } = await import("@/app/api/triage/questions/route");
    const response = await questions(questionRequest({ claim }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ questions: [] });
    expect(model.parse).toHaveBeenCalledTimes(1);
  });
});

describe("report answers and photos", () => {
  it("appends trimmed non-empty answers and ignores whitespace-only answers", async () => {
    const { claimWithAnswers } = await import("@/lib/agent/triage");
    expect(claimWithAnswers(claim, [
      { q: "Which tap?", a: " Kitchen tap " },
      { q: "What brand?", a: " \t " },
      { q: "Since when?", a: "Yesterday" },
    ])).toBe(`${claim}\nTenant's answers:\n- Which tap? Kitchen tap\n- Since when? Yesterday`);
    expect(claimWithAnswers(claim, [{ q: "What brand?", a: "" }])).toBe(claim);
  });

  it("persists submitted photo IDs and answers alongside the original claim", async () => {
    const flow = await import("@/lib/flow");
    const store = await import("@/lib/store");
    const { savePhotos } = await import("@/lib/photos");
    const photo_ids = await savePhotos(["data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg=="]);
    const answers = [{ q: "Since when?", a: "Yesterday" }];
    const ticket = await flow.createTicket({ tenant_id: "p_lena", unit_id: "unit_2l", claim, photo_ids, answers });
    expect(ticket).toMatchObject({ claim, photos: photo_ids, answers });
    expect(flow.findTicket(await store.getState(), ticket.id)).toMatchObject({ claim, photos: photo_ids, answers });
  });
});
