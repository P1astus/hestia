# Contract v1: data shapes and API

The one agreement the app and its docs build against. Change a shape here and in `types.ts` together. Never change a shape silently.

Product rules live in [system-design.md](./system-design.md). This file only says *how data looks and moves*.

## Conventions
- IDs are strings with a prefix: `prop_`, `unit_`, `p_` (person), `c_` (company), `t_` (ticket), `inv_`.
- Generated timestamps use UTC ISO 8601. Booking and voice-result inputs also accept explicit offsets. Money is a number in euros, with calculated estimates and invoice amounts rounded to cents.
- The app’s route handlers respond with JSON. Errors: HTTP 4xx/5xx with `{ "error": "human readable message" }`.
- We take no commission: invoices go from the company to the owner (or tenant) at the company's price. Revenue is the owners' subscription only, which isn't modelled in the demo data.
- Estimates, distance, match scores and company ratings come from server code. OpenAI provides triage confidence in a validated field.

## Types (`types.ts`)

The client's finance team handles payment terms. The API retains legacy `due_at` and `overdue` fields, while the UI shows payment status.

```ts
export type Trade =
  | "heating" | "plumbing" | "electrical" | "locksmith" | "appliances"
  | "windows_doors" | "pest_control" | "roofing" | "general";

export type Property = {
  id: string; address: string; postcode: string; city: string;
  lat: number; lng: number; building_year: number; heating: string;
  contracted_company_ids?: string[];                     // framework contracts for this building: matched first
  developer?: string | null;                             // who built it; warranty repairs go to them
};

export type Unit = {
  id: string; property_id: string; label: string;      // "2nd floor left"
  floor: number; size_sqm: number; owner_id: string; tenant_id: string | null;
  access_notes: string;                                  // "key with caretaker, Mr. Weber"
  handover_date?: string | null;                         // handover from the developer; the 5-year warranty counts from here
};

export type Person = {
  id: string; role: "tenant" | "owner"; name: string; email: string; phone: string;
  language?: "en" | "pl";                                // stored preference; English if missing. The tenant screen does not read it yet
};

export type Review = { ticket_id: string; rating: number; created_at: string };  // rating 1–10

export type Company = {
  id: string; name: string; is_partner: boolean; trades: Trade[];
  lat: number; lng: number; service_radius_km: number;
  hourly_rate_eur: number; callout_fee_eur: number;
  phone: string; email: string;
  booking: "calendar" | "website" | "phone";            // e.g. "calendar" for WarmHaus, "phone" for Hauswerk
  calendar_slots: string[];                              // free slots (ISO), used for calendar partners
  reviews: Review[];
  status: "active" | "blacklisted";
};

export type RatingLabel = "new" | "good" | "neutral" | "bad";

export type CompanyRating = {
  score: number | null;      // -1..1, null while "new" (<5 reviews)
  label: RatingLabel;
  review_count: number;
  good_count: number;        // reviews > 5
  bad_count: number;         // reviews < 5
  above6_count: number;      // reviews > 6
  potential_partner: boolean;
};

export type TicketStatus =
  | "reported" | "needs_human" | "emergency" | "matched" | "awaiting_owner"
  | "scheduled" | "done" | "invoiced" | "paid";

export type Triage = {
  trade: Trade | null;
  urgency: "emergency" | "urgent" | "normal";
  confidence: number;        // 0..1
  summary: string;           // one line, for the company and the owner
  needs_human: boolean;
  reason: string;            // why it went to a human, or ""
  source: "model" | "rules"; // "rules" = model failed or emergency keyword hit
};

export type Consent = {
  data_shared: string[];     // permitted: name, phone, email, address, access_notes
  given_at: string;
  channel: "portal" | "voice" | "email";
};

export type TicketEvent = {
  at: string;
  actor: "tenant" | "owner" | "company" | "agent" | "admin";
  type: string;              // "reported", "triaged", "matched", "slots_proposed", "booked", ...
  message: string;           // shown in timelines
};

export type MatchCandidate = {
  company_id: string; match: number;                     // 0..1
  parts: { reviews: number; price: number; distance: number };
  distance_km: number; est_cost_eur: number;
};

export type Ticket = {
  id: string; unit_id: string; tenant_id: string; created_at: string;
  claim: string;                                         // tenant's own words
  triage: Triage | null;
  candidates: MatchCandidate[];                          // ranked, for the admin panel
  company_id: string | null;
  partner_type: "contracted" | "partner" | "non_partner" | null;   // "contracted": the building's framework company
  est_cost_eur: number | null;
  owner_approval: "not_needed" | "pending" | "approved" | "rejected";
  proposed_slots: string[];
  appointment_at: string | null;
  consent: Consent | null;
  invoice_id: string | null;
  rating: number | null;                                 // tenant's 1–10 after the job
  status: TicketStatus;
  events: TicketEvent[];
  job_token?: string | null;                             // no-login link for the assigned company; new on every assignment
  work_photos?: { before: string[]; after: string[] };   // photo ids the company added to the job
  tenant_confirmed?: boolean | null;                     // answer to "Is it fixed?"; null until asked
  cost_type?: CostType;                                  // who pays; suggested by code, changed by owner or admin
  photos?: string[];                                     // photo ids the tenant attached to the report (max 3)
  answers?: { q: string; a: string }[];                  // answers to the follow-up questions (max 3)
};

export type CostType = "running" | "warranty" | "tenant" | "insurance";

export type Invoice = {
  id: string; ticket_id: string; company_id: string; unit_id: string; property_id: string;
  amount_eur: number;
  issued_at: string; due_at: string;                     // due = issued + 14 days
  payer: "owner" | "tenant" | "developer" | "insurance";  // from the cost type: running → owner
  forwarded_at: string | null;
  status: "not_paid" | "paid";
  paid_at: string | null;
};
// "Overdue" is not stored: status === "not_paid" && now > due_at. The API adds `overdue: boolean` on reads.
```

### Job view (returned by the `/api/job/:token` routes)

Not stored. Built from the ticket for the company that holds the link. Contact fields are `null` unless the tenant agreed to share them at booking.

```ts
export type JobView = {
  token: string; ticket_id: string; status: TicketStatus; company_name: string;
  summary: string; claim: string; urgency: "emergency" | "urgent" | "normal" | null; trade: Trade | null;
  appointment_at: string | null; proposed_slots: string[]; accepted: boolean;
  est_cost_eur: number | null; unit_label: string;
  address: string | null; access_notes: string | null; tenant_name: string | null; tenant_phone: string | null;  // consent-filtered
  work_photos: { before: string[]; after: string[] }; amount_eur: number | null;
  tenant_photos: string[]; answers: { q: string; a: string }[];
  deadline: { stage: "book" | "fix" | "met"; due_at: string; late: boolean; late_by_ms: number };
};
```

## Ticket lifecycle

```
reported ──triage──► emergency / needs_human ──manual assignment──► matched
needs_human ──clear non-emergency clarification──► matching again
reported ──triage──► matched
matched ──est. cost > €300──► awaiting_owner ──owner approves──► (slots)
matched ──≤ €300──► (slots)
(slots) calendar partner: proposed_slots filled from calendar_slots
        phone-booking partner or non-partner fallback: proposed_slots filled by the voice result
proposed_slots set ──tenant books + consent──► scheduled
scheduled ──company marks done + amount──► paid       (cost type running: paid from the owner's wallet)
scheduled ──company marks done + amount──► invoiced   (cost type warranty, tenant or insurance: the payer must pay)
paid ──owner forwards a wallet-paid invoice + wallet refund──► invoiced   (tenant pays)
invoiced ──payer pays (POST /api/invoices/:id/pay)──► paid
invoiced or paid ──tenant answers "Is it fixed?"──► tenant_confirmed (once)
rating can be posted from "invoiced" or "paid"
```
Every transition appends a `TicketEvent`. A request in the wrong state returns 409.
Completing a job appends `invoiced`, then `paid_from_wallet` for running costs, or `billed_to_tenant`, `billed_to_developer` or `billed_to_insurance`. Forwarding appends `forwarded_to_tenant`. Wallet charges and refunds are simulated with invoice and timeline updates.

## API routes

The callers below describe the intended UI. The voice callback checks a shared secret. The other demo routes have no role authentication.

| Method + path | Who calls it | Body | Returns |
|---|---|---|---|
| `GET /api/bootstrap?company_id=` | all screens (company ID optional) | – | `{ properties, units, people }` for lookups |
| `GET /api/tickets?tenant_id=&owner_id=&company_id=&status=` | all screens | – | `Ticket[]` newest first |
| `GET /api/tickets/:id` | tenant, owner, admin | – | `Ticket` |
| `POST /api/tickets` | tenant | `{ tenant_id, unit_id, claim, photo_ids?, answers? }` (claim 3–2000 characters after trimming; up to 3 `photo_ids` from `POST /api/photos`; up to 3 `answers` as `{ q ≤200, a ≤300 }`) | `Ticket` after triage and any matching and call-start work. 400 if the tenant doesn't live in the unit |
| `POST /api/triage/questions` | tenant | `{ claim, photo_ids?, language?: "en" \| "pl" }` (language defaults to `en`; claim 3–2000 characters) | `{ questions: [{ question, options: string[] }] }`, 0–3 questions. Never fails: no questions instead of an error |
| `POST /api/tickets/:id/clarify` | owner, admin | `{ note, actor: "owner" \| "admin" }` (5–1000 characters after trimming) | `Ticket` after re-triage + matching |
| `POST /api/tickets/:id/assign` | owner, admin | `{ company_id, actor?: "owner" \| "admin" }` | `Ticket` (from `needs_human`, `emergency`, or `matched` with no slots or appointment) |
| `POST /api/tickets/:id/approve` | owner | `{ approved: boolean }` | `Ticket` |
| `POST /api/tickets/:id/book` | tenant | `{ slot, consent: { data_shared } }` | `Ticket` (scheduled) |
| `POST /api/tickets/:id/accept` | company | – | `Ticket` (event only) |
| `POST /api/tickets/:id/complete` | company | `{ amount_eur }` | `{ ticket, invoice }`. `payer` follows the cost type: `owner` (running costs, wallet payment, `paid_at: now`), otherwise `developer`, `insurance` or `tenant` with `status: "not_paid"` |
| `POST /api/tickets/:id/confirm` | tenant | `{ fixed: boolean }` | `Ticket` (`tenant_confirmed` set). 409 unless the repair is `invoiced` or `paid` and not yet answered |
| `POST /api/tickets/:id/cost-type` | owner (screen); the route also accepts `admin` | `{ cost_type: "running" \| "warranty" \| "tenant" \| "insurance", actor: "owner" \| "admin" }` | `Ticket`. 409 once an invoice exists |
| `POST /api/photos` | tenant | `{ images: string[] }` (1–3 data URLs, JPEG, PNG or WebP, each under 2 MB) | `{ ids: string[] }` (`ph_<uuid>`). 503 if photo storage fails |
| `GET /api/photos/:id` | all screens | – | Image bytes with the stored content type. 404 if unknown or expired |
| `GET /api/job/:token` | company (job link) | – | `JobView` |
| `POST /api/job/:token/accept` | company (job link) | – | `JobView`. 409 unless the job is scheduled and not yet accepted |
| `POST /api/job/:token/photos` | company (job link) | `{ stage: "before" \| "after", images: string[] }` (1–3 data URLs) | `JobView`. 409 unless the job is scheduled; at most 6 photos per stage per job |
| `POST /api/job/:token/complete` | company (job link) | `{ amount_eur }` (same rules as `complete`) | `JobView`. 409 unless at least one `after` photo exists |
| `POST /api/tickets/:id/rate` | tenant | `{ rating }` (integer 1–10) | `{ ticket, company_rating }` |
| `GET /api/invoices?owner_id=&tenant_id=&company_id=` | all | – | `(Invoice & { overdue })[]` |
| `POST /api/invoices/:id/forward` | owner | – | `Invoice` (wallet-paid owner invoices only, wallet refunded, `payer: "tenant"`, `forwarded_at: now`, `status: "not_paid"`, `paid_at: null`) |
| `POST /api/invoices/:id/pay` | tenant (screen); developer and insurance invoices have no screen yet | – | `Invoice` (`status: "paid"`, `paid_at: now`). Only unpaid tenant, developer or insurance invoices are eligible. Owner invoices return 409. |
| `GET /api/companies` | all screens | – | `(Company & { rating: CompanyRating })[]` |
| `POST /api/companies/search-web` | owner, admin | `{ trade: Trade, postcode: string, city: string }` | `{ results: [{ name, phone, website, address, source_url }], note? }` |
| `POST /api/agent/voice-result` | ElevenLabs webhook | `{ ticket_id, company_id, attempt_id?, slots: string[], summary? }` + header `x-webhook-secret` | `{ ok: true }` |
| `POST /api/reset` | demo operator | – | `{ ok: true, source: "data" \| "builtin" }` |

## Behaviour notes
- `POST /api/tickets` returns 400 if the tenant doesn't live in the unit. Triage runs first (safety keywords → `emergency`, no model). Code sends unclear trades, confidence below 0.7 and emergencies to a human. Model failure also sends new reports for review. When the ticket goes to a human, `candidates` holds suggestions for the admin (every active company for the trade, radius ignored).
- `clarify` accepts `needs_human` and `emergency` tickets, and returns 409 in other states. It appends `clarified` and `triaged` events, then runs normal matching for a clear non-emergency trade. A rejected estimate with an unchanged trade keeps the ticket in `needs_human` for manual assignment. When AI triage is unavailable, a single trade identified by keywords in the clarification can proceed. If the issue stays unclear, candidates include all active companies regardless of radius. Emergencies always require manual assignment.
- `assign` records the actor (defaults to `admin`), clears the triage review flag, records the manual assignment reason, and adds the chosen company to the candidate list if it is absent.
- `search-web` returns up to three sourced suggestions, with empty strings for missing contact details. Suggestions can be viewed and contacted manually. They are never stored or automatically called. Missing configuration, errors and the 20-second timeout return HTTP 200 with `{ results: [], note: "Web search unavailable" }`.
- Calendar partners offer up to three free slots strictly more than two hours ahead. Phone partners and non-partners use ElevenLabs when configured with `VOICE_WEBHOOK_SECRET`, and otherwise use a labeled simulation. Failed calls or empty results go to `needs_human`. Ticket reads and mutations also send an unbooked phone match with no slots to `needs_human` more than four minutes after the latest call event. Owners and managers can reassign it while it waits.
- `book` requires a future, offered slot and records portal consent for `name`, `phone`, `email`, `address` and `access_notes`. A slot already booked with the same company returns 409. Booking removes that slot from other open offers for that company and refills affected calendar offers from free times, sending them to `needs_human` if none remain. The tenant UI submits name, phone, address and access notes on confirmation.
- `complete` requires a scheduled ticket and an invoice amount from €0.01 to €100,000 with at most two decimal places. If an estimate exists and the amount exceeds both €300 and 125% of the estimate, completion returns 409 and asks the company to contact the owner. `accept` records the company’s confirmation as an event.
- `GET /api/bootstrap?company_id=…` limits properties and units to that company’s tickets, blanks access notes without consent for that unit, and includes only tenants with consent on those tickets and their shared contact fields. Omitting the parameter returns all lookups.
- `approve` with `approved: false` → `owner_approval: "rejected"`, status `needs_human` (the property manager decides).
- `rate` appends `company_removed` or `potential_partner` events when that changes. Blacklisting moves the company’s open, unbooked assignments to `needs_human`. Approval and booking recheck active status and send unavailable matches for review, with booking returning 409.
- Event types: `reported`, `clarified`, `triaged`, `needs_human`, `emergency`, `no_partner`, `matched`, `owner_approval_requested`, `approved`, `rejected`, `calling_company`, `call_started`, `slots_proposed`, `booked`, `accepted`, `invoiced`, `paid_from_wallet`, `billed_to_tenant`, `billed_to_developer`, `billed_to_insurance`, `forwarded_to_tenant`, `invoice_paid`, `rated`, `company_removed`, `potential_partner`, `cost_type_suggested`, `cost_type_changed`, `before_photos`, `after_photos`, `confirmed_fixed`, `not_fixed`.
- `voice-result` requires a valid `x-webhook-secret` (401 otherwise) and the latest pending call in the current reset generation (409 otherwise). The attempt ID may be omitted for an unambiguous ticket/company pair. A reset also invalidates pending triage and call-start outcomes, and saved slots take precedence over a later call-start failure.
- **Contracted companies.** Matching tries the building's `contracted_company_ids` first, then partners, then everyone else. A contracted company gets `partner_type: "contracted"` even when it is not a partner. The same score ranks candidates inside each pool.
- **Job link.** `/job/<token>` is a page for the assigned company, with no login. The token is 24 URL-safe characters and is created on every assignment. Reassigning the ticket replaces it, so the old link returns 404 `This link is no longer valid`. A malformed token returns 400 `This link is not valid`. Accept appends `accepted`. Photos append `before_photos` or `after_photos`. Errors: 409 `Photos can only be added to a booked job`, 409 `At most 6 before photos per job` (or `after`).
- **Consent in the job view.** `address`, `access_notes`, `tenant_name` and `tenant_phone` are returned only when `consent.data_shared` lists the matching field. The `email` consent is recorded but the job view does not return it.
- **Completing through the link.** `POST /api/job/:token/complete` needs at least one `after` photo (409 `Add at least one photo of the finished repair first`). After that it follows the same rules as `complete`: scheduled jobs only, and the €300 / 125% limit.
- **Photos.** `POST /api/photos` takes JPEG, PNG or WebP data URLs, at most 3 per request and about 2 MB each (`PHOTO_MAX_CHARS`). The browser downscales them to 1280 px JPEG before sending. Errors: 400 `Add at most 3 photos`, 400 `Each photo must be under 2 MB`, 400 `Photos must be JPEG, PNG or WebP images`, 503 `Photos can't be saved right now. Please try again.` Photos are stored apart from the ticket (see Where the data lives). Up to 3 of a report's photos go to the triage model as images, but only when `OPENAI_BASE_URL` is not set.
- **Follow-up questions.** `POST /api/triage/questions` returns 0–3 questions, each with 0–4 options (questions up to 120 characters, options up to 40). It returns none for an emergency (safety rules run first), when `OPENAI_API_KEY` is missing, on timeout, or on any model or validation failure. The tenant's answers arrive as `answers` on `POST /api/tickets`. They are added to the text triage reads (`claimWithAnswers`) and stored on the ticket.
- **Confirmation.** After an invoice exists, the tenant can answer once with `fixed`. `true` appends `confirmed_fixed`. `false` appends `not_fixed` and changes no status, so a person must follow up.
- **Cost type.** The suggestion is `insurance` for a water emergency, `warranty` for heating, plumbing, electrical, windows/doors or roofing when the building has a `developer` and the unit is within 5 years of `handover_date`, and `running` otherwise. It is never `tenant`. Owner or admin changes it with `POST /api/tickets/:id/cost-type` (event `cost_type_changed`). The same value changes nothing. Once `invoice_id` is set, the change returns 409 `The invoice is already issued; the cost type can't change now`.
- **Who pays.** `running` → owner, paid from the wallet at once. `warranty` → developer, `insurance` → insurance and `tenant` → tenant are invoiced as `not_paid` with a 14-day due date, and are marked paid through `POST /api/invoices/:id/pay`.
- **Repair deadlines.** `deadline` in the job view (and on each ticket screen) is computed on read from `urgency`, `created_at`, the appointment and the invoice. It is never stored, and it does not change the ticket status. Hours are in `lib/deadlines.ts`.

## Where the data lives
- Seed: this checkout uses [the built-in demo seed](../lib/seed.ts). The loader also supports six optional JSON arrays in `data/`, named for properties, units, people, companies, tickets and invoices. It uses them when all six exist and pass the schema checks. On seed load, calendar partners with fewer than six upcoming slots get a top-up of weekday times at 09:00, 11:00 and 14:00 Berlin time. `npm run check:data` validates JSON seed files: partners book by `calendar` or `phone`, and only calendar partners carry `calendar_slots`.
- Live state: Upstash Redis (one key holding the whole state) when a Redis REST URL and token are configured. It uses memory otherwise. Each value prefers the `UPSTASH_REDIS_REST_*` name, even if blank. Leave the primary variables unset to use the `KV_REST_API_*` aliases. `POST /api/reset` copies the seed back in.
- Photos: each image is stored under its own Redis key, `hestia:photo:<id>`, with a 30-day expiry. Locally, photos are kept in memory (the latest 200). The ticket and the state hold only the photo ids.

## Environment variables (server only, never `NEXT_PUBLIC_`)
`OPENAI_API_KEY`, `OPENAI_MODEL`, `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`, `ELEVENLABS_PHONE_NUMBER_ID`, `VOICE_TEST_TO_NUMBER` (demo: call the teammate instead of the company), `VOICE_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (alternates `KV_REST_API_URL` and `KV_REST_API_TOKEN`), and `N8N_WEBHOOK_URL`. See [`.env.example`](../.env.example) for what happens when each one is missing.
