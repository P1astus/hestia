import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import type { Property, Trade, Triage, Unit } from "../../types";
import { TRADES, tradeSchema } from "../schemas";
import { en, pl, type Text } from "../text";
import { wholeHomePowerOutage } from "./power-outage";

export const CONFIDENCE_THRESHOLD = 0.7;
const MODEL_TIMEOUT_MS = 10_000;
const DEFAULT_MODEL = "gpt-5.5";

// ---------------------------------------------------------------------------
// 1. Safety rules: run before any model. A model must never be the only thing
//    between a gas leak and a person.
// ---------------------------------------------------------------------------
// English, German and Polish. Polish stems avoid \b next to letters like ą/ę/ł, which JS doesn't treat as word characters.
const EMERGENCY_RULES = [
  { label: "gas", pattern: /\bgas\b|gasgeruch|riecht nach gas|smell(?:s)? of gas|gas smell|gas leak|\bgaz(?:u|em)?\b|czuć gaz|zapach gazu|wyciek gazu|ulatnia się gaz/i },
  { label: "water emergency", pattern: /\bflood(?:ed|ing)?\b|wasserrohrbruch|water everywhere|ceiling (?:is )?dripping|überschwemm|burst pipe|pipe burst|zalan|zalewa|zalało|pękła rur|pęknięta rur|woda wszędzie|leje się woda|(?:cieknie|kapie|leci) (?:woda )?z sufitu|powódź/i },
  { label: "fire or smoke", pattern: /\bfire\b|\bsmoke\b(?! (?:detector|alarm))|smoking socket|\bfeuer\b|\brauch\b|\bbrennt\b|pożar|\bpali się|\bdym\b|\bdymi|\bogień|płonie/i },
  { label: "sparks or burning smell", pattern: /\bsparks?\b|sparking|burning smell|smell(?:s)? (?:of )?burning|funken|verbrannt|brandgeruch|schmorgeruch|\biskr|swąd|spalenizn|nadpalon/i },
] as const;

const OUTAGE = "no power in the whole flat";

type EmergencyLabel = typeof EMERGENCY_RULES[number]["label"] | typeof OUTAGE;
const EMERGENCY_LABEL_PL = {
  gas: "gaz",
  "water emergency": "zalanie",
  "fire or smoke": "pożar lub dym",
  "sparks or burning smell": "iskrzenie lub zapach spalenizny",
  [OUTAGE]: "brak prądu w całym mieszkaniu",
} satisfies Record<EmergencyLabel, string>;

export function emergencyHit(claim: string): EmergencyLabel | null {
  const hit = EMERGENCY_RULES.find((r) => r.pattern.test(claim));
  if (hit) return hit.label;
  return wholeHomePowerOutage(claim) ? OUTAGE : null;
}

export const TRADE_LABEL_PL = {
  heating: "ogrzewanie",
  plumbing: "hydraulika",
  electrical: "elektryka",
  locksmith: "ślusarz",
  appliances: "AGD",
  windows_doors: "okna i drzwi",
  pest_control: "dezynsekcja",
  roofing: "dach",
  general: "ogólne",
} satisfies Record<Trade, string>;

// Fallback trade guess when the model is unavailable. Order matters: first hit wins.
const TRADE_KEYWORDS: [Trade, RegExp][] = [
  ["heating", /heat|heizung|radiator|heizkörper|boiler|therme|warm water|hot water|warmwasser|ogrzewani|grzejnik|kaloryfer|\bpiec|ciepłej wody|ciepła woda|termostat/i],
  ["plumbing", /\btap\b|faucet|leak|drip|drain|toilet|\bklo\b|abfluss|wasserhahn|rohr|pipe|sink|shower|dusche|\bkran|ciekn|przeciek|kapie|odpływ|zatkan|toalet|sedes|spłuczk|umywalk|zlew|prysznic/i],
  ["electrical", /electric|socket|outlet|fuse|\bstrom|steckdose|sicherung|light switch|lichtschalter|gniazdk|bezpiecznik|\bprąd|włącznik|oświetleni/i],
  ["locksmith", /\block|locked|\bkey\b|schloss|schlüssel|ausgesperrt|\bzam(?:ek|ka|ku)\b|klucz|zatrzaśnięt/i],
  ["appliances", /washing machine|dishwasher|fridge|oven|stove|waschmaschine|spülmaschine|geschirrspüler|kühlschrank|herd|pralk|zmywark|lodówk|piekarnik|kuchenk/i],
  ["windows_doors", /window|door|fenster|\btür|rollladen|shutter|\bokn|\bokien|drzwi|rolet|balkon/i],
  ["pest_control", /\bpest|mice|\bmouse|rats?\b|wasps?|cockroach|bedbug|mäuse|ratten|wespen|schaben|\bmysz|\bszczur|karalu|\bosy\b|pluskw/i],
  ["roofing", /\broof|\bdach/i],
];

export function keywordTrade(claim: string): Trade | null {
  return TRADE_KEYWORDS.find(([, re]) => re.test(claim))?.[0] ?? null;
}

// ---------------------------------------------------------------------------
// 2. Model call with structured outputs.
// ---------------------------------------------------------------------------
const modelOutput = z.object({
  trade: tradeSchema.nullable().describe("Exactly one trade, or null if unclear, mixed or not a repair."),
  urgency: z.enum(["emergency", "urgent", "normal"]),
  confidence: z.number().min(0).max(1).describe("How sure you are about the trade, 0..1. Be honest."),
  summary: z.string().max(200).describe("One neutral sentence for the company and owner. No names or contact details."),
  summary_pl: z.string().max(200).describe("The same summary as one natural Polish sentence."),
  is_repair: z.boolean().describe("False if the report is not a repair request at all."),
});
// Older responses, including the local video fixture, may omit the translation.
const modelResponse = modelOutput.partial({ summary_pl: true });
export type ModelOutput = z.infer<typeof modelOutput>;

const SYSTEM_PROMPT = `You triage repair reports from tenants for a property manager in Germany.
Tenants write in Polish, English or German. For each report decide:
- trade: exactly one of ${TRADES.join(", ")}, or null when the report is vague, mixes several unrelated problems, or is not a repair.
- urgency: "emergency" for danger to people or the building (gas, flooding, fire, sparks); "urgent" when the flat is barely usable (no heating in winter, no hot water, toilet unusable, locked out, front door won't lock); otherwise "normal". It is winter now.
- confidence: your honest probability that the trade is right. Use below 0.5 when you are guessing.
- summary: one neutral sentence in English describing the problem for the repair company, whatever language the report is in. Never include names, phone numbers, emails or flat numbers.
- summary_pl: the same summary as one natural Polish sentence.
- is_repair: false for complaints that are not repairs (noise, neighbours, rent, cleaning).
Do not invent details that are not in the report.`;

const FEW_SHOTS: { claim: string; out: ModelOutput }[] = [
  { claim: "Die Heizung im Wohnzimmer bleibt kalt, obwohl das Thermostat auf 5 steht.", out: { trade: "heating", urgency: "urgent", confidence: 0.95, summary: "Living room radiator stays cold although the thermostat is on its highest setting.", summary_pl: "Grzejnik w salonie pozostaje zimny mimo ustawienia termostatu na maksimum.", is_repair: true } },
  { claim: "No hot water since this morning, the boiler shows error F28.", out: { trade: "heating", urgency: "urgent", confidence: 0.9, summary: "No hot water; the boiler displays error F28.", summary_pl: "Brakuje ciepłej wody, a kocioł wyświetla błąd F28.", is_repair: true } },
  { claim: "The toilet keeps running and won't stop filling.", out: { trade: "plumbing", urgency: "normal", confidence: 0.93, summary: "Toilet cistern keeps running and does not stop filling.", summary_pl: "Woda w spłuczce płynie bez przerwy.", is_repair: true } },
  { claim: "I locked myself out, the key broke off in the lock.", out: { trade: "locksmith", urgency: "urgent", confidence: 0.95, summary: "Key broke off in the front door lock; tenant is locked out.", summary_pl: "Klucz złamał się w zamku drzwi wejściowych i najemca nie może wejść do mieszkania.", is_repair: true } },
  { claim: "Half of the sockets in the kitchen stopped working after the fuse tripped.", out: { trade: "electrical", urgency: "normal", confidence: 0.9, summary: "Several kitchen sockets dead after a tripped fuse.", summary_pl: "Kilka gniazdek w kuchni przestało działać po zadziałaniu bezpiecznika.", is_repair: true } },
  { claim: "Strange smell coming from the wall in the bedroom.", out: { trade: null, urgency: "normal", confidence: 0.3, summary: "Unidentified smell from a bedroom wall.", summary_pl: "Ze ściany w sypialni wydobywa się zapach o nieustalonym pochodzeniu.", is_repair: true } },
  { claim: "Kran w kuchni cieknie, nawet gdy jest mocno zakręcony.", out: { trade: "plumbing", urgency: "normal", confidence: 0.93, summary: "Kitchen tap leaks even when fully closed.", summary_pl: "Kran w kuchni cieknie nawet po całkowitym zakręceniu.", is_repair: true } },
  { claim: "Grzejniki w całym mieszkaniu są zimne od rana.", out: { trade: "heating", urgency: "urgent", confidence: 0.94, summary: "Radiators throughout the flat have been cold since the morning.", summary_pl: "Grzejniki w całym mieszkaniu są zimne od rana.", is_repair: true } },
  { claim: "My neighbour is really loud every night.", out: { trade: null, urgency: "normal", confidence: 0.9, summary: "Noise complaint about a neighbour, not a repair.", summary_pl: "Zgłoszenie dotyczy hałasu ze strony sąsiada, a nie usterki.", is_repair: false } },
  { claim: "The window in the bathroom doesn't close anymore and the tap drips too.", out: { trade: null, urgency: "normal", confidence: 0.4, summary: "Bathroom window does not close and a tap drips: two separate problems.", summary_pl: "Okno w łazience się nie domyka, a z kranu kapie woda.", is_repair: true } },
];

let openai: OpenAI | null | undefined;
function client(): OpenAI | null {
  if (openai !== undefined) return openai;
  openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: MODEL_TIMEOUT_MS, maxRetries: 0 })
    : null;
  return openai;
}

export type TriageContext = {
  unit?: Pick<Unit, "floor" | "label">; property?: Pick<Property, "heating" | "building_year">;
  photos?: string[];       // data URLs of the tenant's photos (sent to the model as images)
};

/** Images go to the model only when it's OpenAI itself; local fixtures (OPENAI_BASE_URL) get text only. */
const sendImages = () => !process.env.OPENAI_BASE_URL;

function userContent(text: string, photos: string[] = []) {
  if (!photos.length || !sendImages()) return text;
  return [
    { type: "input_text" as const, text },
    ...photos.slice(0, 3).map((image_url) => ({ type: "input_image" as const, image_url, detail: "low" as const })),
  ];
}

async function callModel(claim: string, ctx: TriageContext): Promise<z.infer<typeof modelResponse>> {
  const c = client();
  if (!c) throw new Error("OPENAI_API_KEY not set");
  const context = [
    ctx.property && `Building: built ${ctx.property.building_year}, heating: ${ctx.property.heating}.`,
    ctx.unit && `Flat on floor ${ctx.unit.floor}.`,
  ].filter(Boolean).join(" ");

  // The SDK parser would apply the strict request schema to older responses too.
  const response = await c.responses.create({
    model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
    instructions: SYSTEM_PROMPT,
    input: [
      ...FEW_SHOTS.flatMap(({ claim: q, out }) => [
        { role: "user" as const, content: `Report: ${q}` },
        { role: "assistant" as const, content: JSON.stringify(out) },
      ]),
      { role: "user" as const, content: userContent(`${context ? `${context}\n` : ""}Report: ${claim}`, ctx.photos) },
    ],
    text: { format: zodTextFormat(modelOutput, "triage") },
  }, { signal: AbortSignal.timeout(MODEL_TIMEOUT_MS) });

  return modelResponse.parse(JSON.parse(response.output_text));
}

// ---------------------------------------------------------------------------
// 3 + 4. Decide in code, not in the prompt.
// ---------------------------------------------------------------------------
const confidencePl = new Intl.NumberFormat("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const thresholdPl = new Intl.NumberFormat("pl-PL").format(CONFIDENCE_THRESHOLD);

export function decide(t: Omit<Triage, "needs_human" | "reason" | "reason_pl">, extra?: Text): Triage {
  const reasons: Text[] = [];
  if (t.urgency === "emergency") reasons.push({
    en: "Possible emergency: the property manager must handle this.",
    pl: "Możliwa awaria. Zgłoszenie musi obsłużyć zarządca.",
  });
  if (t.trade === null) reasons.push(extra ?? {
    en: "Couldn't tell which trade this needs.",
    pl: "Nie udało się ustalić, jakiego wykonawcy potrzeba.",
  });
  else if (t.confidence < CONFIDENCE_THRESHOLD) reasons.push({
    en: `Not sure about the trade (confidence ${t.confidence.toFixed(2)} < ${CONFIDENCE_THRESHOLD}).`,
    pl: `Nie udało się wiarygodnie ustalić rodzaju usterki (pewność ${confidencePl.format(t.confidence)} < ${thresholdPl}).`,
  });
  return { ...t, needs_human: reasons.length > 0, reason: reasons.map(en).join(" "), reason_pl: reasons.map(pl).filter(Boolean).join(" ") };
}

export type TriageResult = { triage: Triage; latency_ms: number; error?: string };

export async function triageClaim(claim: string, ctx: TriageContext = {}, clarification?: string): Promise<TriageResult> {
  const started = Date.now();
  const done = (triage: Triage, error?: string): TriageResult => {
    const latency_ms = Date.now() - started;
    // Never log the claim text or any key at info level.
    console.info(JSON.stringify({ at: "triage", claim_length: claim.length, trade: triage.trade, confidence: triage.confidence, urgency: triage.urgency, source: triage.source, latency_ms, error }));
    return { triage, latency_ms, error };
  };

  const hit = emergencyHit(claim) ?? (clarification ? emergencyHit(clarification) : null);
  if (hit) {
    return done(decide({
      trade: hit === OUTAGE ? "electrical" : keywordTrade(claim), urgency: "emergency", confidence: 1, source: "rules",
      summary: `Possible emergency (${hit}) reported by the tenant.`,
      summary_pl: `Zgłoszono możliwą awarię (${EMERGENCY_LABEL_PL[hit]}).`,
    }));
  }

  try {
    const out = await callModel(claim, ctx);
    return done(decide(
      { trade: out.is_repair ? out.trade : null, urgency: out.urgency, confidence: out.confidence, summary: out.summary, summary_pl: out.summary_pl, source: "model" },
      out.is_repair ? undefined : { en: "This doesn't look like a repair request.", pl: "Zgłoszenie prawdopodobnie nie dotyczy usterki." },
    ));
  } catch {
    // A human clarification can supply a trade the original report lacked.
    const clarifiedTrades = clarification ? TRADE_KEYWORDS.filter(([, re]) => re.test(clarification)) : [];
    if (clarifiedTrades.length === 1) {
      const [trade] = clarifiedTrades[0];
      return done(decide({
        trade, urgency: "normal", confidence: CONFIDENCE_THRESHOLD, source: "rules",
        summary: `Clarification identifies a ${trade.replaceAll("_", " ")} problem (keyword match).`,
        summary_pl: `Na podstawie słów kluczowych w uzupełnieniu ustalono kategorię usterki: ${TRADE_LABEL_PL[trade]}.`,
      }), "AI triage unavailable");
    }
    const trade = keywordTrade(claim);
    const triage = decide({
      trade, urgency: "normal", confidence: 0.4, source: "rules",
      summary: trade ? `Reported ${trade.replaceAll("_", " ")} problem (automatic keyword guess).` : "Repair details are unclear.",
      summary_pl: trade ? `Wstępna kategoria usterki na podstawie słów kluczowych: ${TRADE_LABEL_PL[trade]}.` : "Opis usterki jest niejasny.",
    });
    // Rules fallback always goes to a human, and says why.
    triage.needs_human = true;
    triage.reason = `AI triage unavailable, keyword guess only. ${triage.reason}`.trim();
    triage.reason_pl = `Analiza AI jest niedostępna. Wstępną ocenę oparto na słowach kluczowych. ${triage.reason_pl ?? ""}`.trim();
    return done(triage, "AI triage unavailable");
  }
}

// ---------------------------------------------------------------------------
// 5. Follow-up questions before the report is sent. Optional: any failure means "no questions".
// ---------------------------------------------------------------------------
const MAX_QUESTIONS = 3;
const questionsOutput = z.object({
  questions: z.array(z.object({
    question: z.string().max(120).describe("One short question a tenant can answer without tools."),
    options: z.array(z.string().max(40)).max(4).describe("2–4 short tap-able answers; may be empty for free text."),
  })).max(MAX_QUESTIONS),
});
export type FollowUpQuestion = z.infer<typeof questionsOutput>["questions"][number];

const QUESTIONS_PROMPT = `A tenant is reporting a repair. Decide if a repair company would need more detail to send the right person with the right parts.
Ask at most ${MAX_QUESTIONS} short questions, only about things the tenant can see or check safely: where exactly, what it looks like, whether it is still happening, appliance brand or error code, since when.
Never ask the tenant to open, dismantle or touch anything dangerous. Never ask about names, contact details or money.
If the report is already clear, return an empty list. Write the questions and answers in LANGUAGE.`;

export async function followUpQuestions(claim: string, ctx: TriageContext = {}, language: "en" | "pl" = "en"): Promise<FollowUpQuestion[]> {
  // Emergencies never wait for questions.
  if (emergencyHit(claim)) return [];
  const c = client();
  if (!c) return [];
  try {
    const response = await c.responses.parse({
      model: process.env.OPENAI_MODEL || DEFAULT_MODEL,
      instructions: QUESTIONS_PROMPT.replace("LANGUAGE", language === "pl" ? "Polish" : "English"),
      input: [{ role: "user" as const, content: userContent(`Report: ${claim}`, ctx.photos) }],
      text: { format: zodTextFormat(questionsOutput, "questions") },
    }, { signal: AbortSignal.timeout(MODEL_TIMEOUT_MS) });
    return questionsOutput.parse(response.output_parsed).questions.slice(0, MAX_QUESTIONS);
  } catch {
    return [];
  }
}

/** The text triage reads: the tenant's sentence plus their answers. */
export function claimWithAnswers(claim: string, answers: { q: string; a: string }[] = []): string {
  const lines = answers.filter(({ a }) => a.trim()).map(({ q, a }) => `- ${q} ${a.trim()}`);
  return lines.length ? `${claim}\nTenant's answers:\n${lines.join("\n")}` : claim;
}
