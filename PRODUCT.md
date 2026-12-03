# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Property manager / owner (primary, the paying customer).** Rental companies and landlords who look after many flats. They want repairs handled without phone tag, approve costs above a limit, pay invoices and step in when the AI can't tell what's wrong. When there's a design trade-off, their experience wins.
- **Tenant.** A resident on their phone who reports a problem in one sentence, picks a time, agrees to share their contact details, and rates the repair afterwards. They never fill in a form.
- **Repair partner.** A trades company (heating, plumbing, electrics, carpentry) that receives a job with context, accepts it, marks it done and sends an invoice. Some partners use a calendar. Others only take bookings by phone, and Hestia's voice agent calls them.
- **Hestia operations.** Our own team, who oversee every ticket, company, invoice and rating.

## Product Purpose
Hestia gets repairs in rented homes done for you. A tenant writes one sentence. Hestia understands the problem, picks the right company, books it, pays it from the owner's wallet and gets it rated. Success means the problem is fixed without a single form for the tenant and without phone tag for the property manager.

One-line positioning: **"Tenants write one sentence; Hestia gets it repaired, paid and rated."** Move-in setup (internet, energy, registration) is a later area, not part of today's product (see `docs/business-ideas.md`).

## Positioning
- **A formula picks the company, not the AI.** The score is 0.5 reviews + 0.3 price + 0.2 distance, with partners first. The AI only reads and classifies the request.
- **A voice agent reaches partners that only work by phone**, so a company doesn't need software to join.
- **Companies pay no commission.** Owners pay a subscription.

## Operating Context
- Four live views on one shared state: tenant (phone), owner, partner, operations. A `/demo` stage shows all four side by side for pitches.
- **Flow:** report → AI triage → match → owner approval above €300 → tenant consent and booking (calendar slots, or times collected by a phone call) → partner accepts, completes and invoices → wallet payment → rating.
- When the AI can't tell what's wrong, the ticket goes to the owner, who clarifies in one sentence, and the system re-matches.
- Markets: Germany and Poland. Prices are in EUR.

## Capabilities and Constraints
- Next.js 16 App Router, TypeScript, Tailwind v4, shadcn/ui. SWR polls every 2 seconds. Upstash Redis on Vercel.
- The interface is in English only for now. Polish and German come later.
- Money rules:
  - owner approval above €300
  - an invoice is blocked when it exceeds both €300 and 125% of the estimate
  - a company is removed from matching when its rating falls below −0.3
- Ratings go from 1 to 10 and map to a score from −1 to 1, labelled Good / Neutral / Bad / New.
- Data lives in seed JSON with no real database. The demo has no login: the viewer is chosen with `?as=`.
- Partner calendars are simulated. Phone calls are real (ElevenLabs + Twilio).

## Brand Commitments
- The name is **Hestia**, after the Greek goddess of the hearth and home. It replaces "centrix Fix". The names "centrix" and "reltix" must not appear in the product.
- The voice is plain, calm and honest. Say "I can't tell" rather than guess.

## Evidence on Hand
- A working prototype with seeded demo data. All people, flats and companies in it are fictional.
- 3rd place in the reltix track at the MAIN AI Hackathon 2026 (Maastricht).
- There are no real customers, testimonials, pilots or published pricing yet. Do not invent them.

## Product Principles
1. **Done for you, not more homework.** Each screen moves a repair forward. It never hands the user a form or a list of links.
2. **Numbers come from code.** Money, hours and scores shown to users are calculated deterministically, never written by a model.
3. **Consent first.** Tenant contact details reach a company only after the tenant agrees.
4. **Honest when unsure.** The system flags what it can't tell and hands control to a person.
5. **The property manager stays in control.** They approve costs, can override the match, and see why each company was chosen.
