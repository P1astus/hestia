# Hestia

**Repairs, done for you.** When something breaks in a rented apartment, the tenant writes one sentence. Hestia uses AI to understand it, lets the tenant book the best-matched repair company in one tap once they pick a time, records payment from the owner’s wallet, and asks the tenant to rate the company. Built for landlords and property managers.

**Live:** https://hestia-repairs.vercel.app · **Demo (all four views side by side):** https://hestia-repairs.vercel.app/demo

## Try the demo

Open `/demo` at 1200 px wide or more to follow each action across the four views.

1. **Report a cold apartment in `/tenant`.** As Sophie, tap **+** (report a problem) and enter “The heating is cold in every room.”
   AI triages the report as heating, and the matching code picks WarmHaus Heizungstechnik.
   Pick a time and select **Confirm booking** to agree to share the listed repair details.
2. **Approve the €420 pump repair in `/owner`.** Open the separate pump-fault ticket already waiting for Thomas.
   Repairs estimated above €300 need owner approval. Approve it, have Sophie pick and confirm a time in `/tenant`,
   then select **Accept** in `/partner`.
3. **Try the phone-partner call in `/tenant`.** As Sophie, enter “The balcony door doesn't close properly anymore, the handle is loose.”
   The best match is Hauswerk Aachen, a partner that takes bookings by phone instead of an online calendar, so the AI voice agent calls it.
   In the demo, the call goes to a test phone with someone playing the company. The agreed times appear for Sophie to choose.
4. **Finish a repair and rate it.** In `/partner`, use WarmHaus’s orange **Mark as done** on the seeded past radiator appointment
   to see the invoice flow. For Sophie’s newly booked job, use **Mark done**.
   Confirm the amount with **Send invoice** and see the payment recorded against Thomas’s wallet in `/owner`.
   You can use **Charge to tenant** to forward the cost. Back in `/tenant`, send a 1–10 rating for Sophie’s completed repair and watch WarmHaus’s score update.
5. **Clarify an unclear request in `/owner` or `/admin`.** Open the seeded “Something in the hallway seems wrong” ticket.
   Call or email the tenant from the ticket. Enter “The hallway radiator is cold” under **What’s the actual problem?** and select **Find the right company**.
   The app re-triages the report and matches it again. While a ticket needs a person, the owner or admin can assign any active company from the list grouped by trade. If the trade and location are known, **Search online** provides unverified suggestions.
6. **Warranty repair in a new build, as a Polish tenant.** Open `/tenant?as=p_kasia` (Katarzyna Nowak, Wiesenstraße 3). The flat is in a 2024 new build by the invented developer Nordbau Development, so warranty applies.
   Report a plumbing problem, such as a dripping kitchen tap, and attach up to three photos. The app may ask up to three short questions with tap-able answers.
   The building's contracted company, Hauswerk Aachen, covers plumbing, so it is tried first. It books by phone, so the voice agent calls it, as in step 3. The cost type is suggested as **Warranty**. In `/owner?as=p_marta` (Marta Zielińska, the owner), you can see or change it before the invoice is issued. Once the job is done, the invoice goes to the developer, not the wallet.
7. **Use the job link.** In `/partner`, select **Copy job link** on an assigned job, or use the job link in the operations ticket sheet in `/admin`, and open it in a new tab. No login is needed.
   On that page the company can accept the job, add before and after photos, and mark it done with an amount. Marking done needs at least one "after" photo. The address and contact details show only if the tenant agreed to share them.

Use **Reset demo** in `/demo` or `/admin` to restore the seed data.

## The four views

| Route | Who | What they do |
|---|---|---|
| `/` | Visitors | What Hestia does and links into each view. |
| `/tenant` | Tenant, phone-first | Report a problem, track progress, book with consent, rate repairs, and pay forwarded invoices. |
| `/partner` | Repair company | Accept booked jobs, mark work done, send an invoice, and see company ratings. |
| `/owner` | Property owner | Approve estimates, clarify reports, see wallet-paid invoices, and forward charges to tenants. |
| `/admin` | Hestia Operations | Review emergencies and unclear reports, assign companies, and inspect tickets, invoices, and company ratings. |
| `/demo` | Presenters | Follow the same tickets across all four views in one place. |
| `/job/[token]` | Repair company, no login | Open one assigned job from its link: accept it, add photos, and mark it done. |

## How it works

```text
Tenant report → triage → match → tenant books → company marks done → wallet payment recorded → tenant rates

Triage → human review for an emergency, unclear trade, or low confidence
Match → owner approval if the estimate is over €300
Availability → partner calendar, or a voice-agent call to a partner that books by phone → tenant picks a time
```

- **AI triage.** OpenAI returns validated structured output for trade, urgency, confidence, and a short summary.
  Safety rules catch terms such as “gas” before any model call. Emergencies, unclear trades, and confidence below 0.7
  go to a human. If the model fails, a labelled keyword guess sends new reports to a property manager.
  A human clarification that identifies a single trade can still proceed. Reports can be in Polish, English or German,
  and the safety rules also catch Polish terms such as “gaz”, “zalało” and “pożar”.
- **Follow-up questions.** Before a report is sent, the tenant can be asked up to three short questions with tap-able answers.
  Emergencies skip them, and any failure means no questions.
- **Photos.** Tenants attach up to three photos to a report, and companies add photos of the work. The browser shrinks
  each photo before upload. On Vercel, photos expire after 30 days.
- **Matching.** Code ranks active companies that cover the trade and address using
  `0.5 × reviews + 0.3 × price + 0.2 × distance`, with each input scaled to 0–1.
  A building’s contracted companies come first, then partners, then everyone else. An estimate over €300 requires owner approval before the app offers times.
- **Repair deadlines.** A visit should be booked within 2 hours (emergency), 24 hours (urgent) or 72 hours (normal),
  and the repair finished within 24 hours, 72 hours or 14 days. The screens show when a repair is late. These are our own defaults.
- **Who pays.** Each repair has a cost type. Running costs are paid at once from the owner’s wallet. Warranty repairs go to the
  developer, water emergencies go to the building insurance, and charging the tenant is always a human choice.
  Code suggests the cost type, and the owner or admin can change it until the invoice is issued.
- **Is it fixed?** Once the invoice exists, the tenant can confirm the repair. A “no” goes to a person, and the ticket status does not change.
- **Voice.** ElevenLabs Agents calls partners that book by phone (and, as a fallback, non-partners) through Twilio. Agreed times come back through a
  shared-secret-authenticated webhook. The call context includes a repair summary and building location. The app omits the structured tenant contact fields, unit details, and access notes from the call payload.
- **Ratings.** A 1–10 review maps to a score from −1 to 1 (1 → −1, 5 → 0, 7 → 0.5, 10 → 1).
  From five reviews onward, the company score is the average of its converted reviews.
  Companies scoring below −0.3 are removed from matching. A non-partner becomes a potential partner when its score is
  above 0.4, at least three reviews are above 6, and good reviews (above 5) are at least as numerous as bad ones (below 5).
- **Consent.** The partner view and the job link show tenant contact details, the full address, and access notes only after the tenant
  confirms the booking and agrees to share those fields. The app records what was shared, when, and through which channel.
- **Business model.** Owners pay a subscription. Hestia takes no commission from repair companies. Payment terms, such as 30 days, and accounting stay with the owner’s own finance process. The app shows invoice payment status.
- **Numbers.** Code computes estimates, distances, match scores, and company ratings from stored data and user input.
  AI confidence comes from a validated numeric field and is formatted by code. Model prose supplies none of those figures.

## Connector for the next partner

- **Phone only.** Provide a staffed dispatch number that can offer and confirm appointment times.
- **Calendar.** Provide availability and job endpoints backed by the company’s calendar so Hestia can offer times and book the selected slot.
- **Full API.** Add signed status webhooks and invoice data so Hestia can update the ticket and link the invoice to the unit.

The [connector spec](docs/connector-spec.md) defines the three levels and the data each partner provides.

## Tech

Next.js 16 App Router, TypeScript, Tailwind CSS v4, and shadcn/ui. SWR polls every two seconds so changes appear
across views. OpenAI handles triage and web search. ElevenLabs Agents and Twilio handle voice calls.
The app is deployed through the Vercel CLI. Upstash Redis shares state on Vercel, and local development defaults to in-memory state.
Vitest covers the repair flow, triage, matching, ratings, and web search parsing.

| Folder | Contents |
|---|---|
| `app/` | Tenant, partner, owner, operations, demo, and job-link pages |
| `app/api/` | Ticket, company, invoice, photo, job-link, triage question, reset, and voice callback routes |
| `components/` | Shared UI, repair clarification, and rating displays |
| `lib/` | Ticket workflow, matching, ratings, seed data, and state |
| `lib/agent/` | OpenAI triage and web search, plus outbound voice calls |
| `docs/` | Design, contracts, and integration guides |
| `tests/` | Vitest suites |

## Run locally

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000 or http://localhost:3000/demo.

```bash
npm run typecheck && npm run lint && npm test && npm run build
```

| Environment variable | What happens when unset |
|---|---|
| `OPENAI_API_KEY` | New reports go to human review through the safety rules or a labelled keyword fallback. Web search is unavailable. |
| `OPENAI_MODEL` | Triage and web search fall back to `gpt-5.5`. The example file sets a model override. |
| `ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`, `ELEVENLABS_PHONE_NUMBER_ID` | If any is unset, calls are simulated and labelled in the ticket timeline. |
| `VOICE_TEST_TO_NUMBER` | When voice is configured, the call uses the matched company’s stored number. |
| `VOICE_WEBHOOK_SECRET` | The voice callback rejects requests. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | The app checks the alternate Vercel variable names and uses memory if Redis credentials are unavailable. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Alternate Redis settings. Leave the corresponding `UPSTASH_REDIS_REST_*` variables unset when using these aliases. A blank primary value takes precedence. |
| `N8N_WEBHOOK_URL` | Optional status webhooks for booking and invoicing are skipped. |
| `NEXT_PUBLIC_USE_MOCKS` | The UI uses the app API by default. Set `NEXT_PUBLIC_USE_MOCKS=1` for a UI-only mock backend. |

## Honest limits

- Partner calendars are simulated. Wallet payments are recorded as invoice status changes in the demo.
- Demo calls route to a test phone. The voice agent speaks English, with German planned for production.
- The OpenAI SDK also supports `OPENAI_BASE_URL` for the local recording fixture. See the [recording guide](scripts/video/README.md).
- The demo uses synthetic data: two properties, two owners and three tenants.
- The tenant screen is English only. Polish works in triage and in the seed data, and the follow-up question language is set by the API, not yet by the screen.
- Web search returns unverified local company suggestions for human review.
- The `?as=` query parameter selects the demo viewer. The demo has no authentication, and booking consent controls field visibility in the partner UI.

## Docs

- [System design](docs/system-design.md)
- [API contract](docs/contract.md)
- [Connector spec](docs/connector-spec.md)
- [Voice agent](docs/voice-agent.md)
- [Design system](DESIGN.md) and [product context](PRODUCT.md)
- [Business ideas](docs/business-ideas.md)

## Origin

Hestia started as a prototype at the MAIN Summit & AI Hackathon 2026 in Maastricht (3rd place). It is now developed by Antoni Potrykowski (P1astus) as a solo project.
