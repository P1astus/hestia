# Hestia: project guide

Context for Claude Code. Read fully before changing anything.

**What it is:** Hestia handles repairs for landlords and property managers. A tenant writes one sentence about what's broken, and Hestia gets a company booked, the job paid from the owner's wallet, and the company rated. The tenant fills in no forms.

**Status (Dec 2026):** solo project, owned and run by Antoni Potrykowski (GitHub: P1astus). It started as "centrix Fix" at the MAIN Maastricht hackathon in Nov 2026 (reltix track, 3rd place). It has since been renamed Hestia, given a new design, and decoupled from reltix's brand and data.

**Goal:** pitch it to large rental companies in Poland and Germany. The next area is move-in setup: internet, energy, insurance and registration handled before the tenant arrives. See [docs/business-ideas.md](docs/business-ideas.md).

Repo: https://github.com/P1astus/hestia · Live: https://hestia-repairs.vercel.app (the old https://centrix-fix.vercel.app still works and is where the ElevenLabs voice webhook points)

## 1. Product rules
These hold everywhere and are part of the pitch:
- **The formula picks the company, not the AI.** The AI only reads the report. A deterministic score chooses the company: 50% reviews, 30% price and 20% distance, with partners first.
- **Consent before sharing.** The tenant's contact details and address go to a company only after the tenant agrees.
- **"I can't tell" instead of guessing.** Unclear reports go to a person (the owner or operations), not to a guessed trade.
- **Numbers come from code.** Money, scores, hours and distances are never taken from model text.
- **People stay in control.** Repairs over €300 need the owner's approval, and bad ratings drop a company from matching.

Users: tenant (phone), owner or landlord, repair partner, Hestia operations. Product context is in [PRODUCT.md](PRODUCT.md), and the look is in [DESIGN.md](DESIGN.md).

## 2. How we work (solo)
- **No pull requests or reviews.** Antoni works alone, so the old team rules (file owners, one reviewer per PR) no longer apply.
- **Work on a branch.** Use `feat/<area>` or `fix/<area>` with small commits, and merge into `main` when the change is done and checked.
- **Deploys are manual.** The Vercel project (`centrix-fix`) is not connected to GitHub. Production is deployed with `npx vercel --prod` from a clean checkout of `main` (a git worktree, so uncommitted files and `.env.local` never upload). Claude asks Antoni before every push, merge into `main` and deploy.
- **Commit only when asked.** Never force-push or rewrite pushed history.
- **Look before building.** Show a rendered mock or screenshot (and open it in a browser window) before any big visual change.
- **Before every merge**, these must pass: `npm run typecheck && npm run lint && npm test && npm run build`.

## 3. Engineering and security
- **Secrets stay on the server.** Put them in environment variables only, never prefix keys with `NEXT_PUBLIC_`, never log or print key values, and never commit `.env.local`. Check `git status` before every commit.
- **Validate everything from outside:** model output, request bodies and webhook payloads.
- **Every external call gets a timeout and a fallback**, so one failing service (OpenAI, ElevenLabs, Twilio, Redis) can't break the app.
- **Keep it simple:** seed data in JSON/TS files, Upstash Redis for shared state on Vercel, no database server and no login yet.
- **Next.js 16 is recent.** Check its bundled or official docs before using an unfamiliar API.
- **Never POST to the live site from scripts or tests.** A balcony or phone-partner ticket there places a real phone call.
- **Run locally without live keys:**
  - set the `ELEVENLABS_*`, `KV_*`, `UPSTASH_*` and `VOICE_*` variables to empty strings
  - point `OPENAI_BASE_URL` at the local fixture `scripts/video/dry-triage.mjs` (port 3156)
  - run `npm run build && npx next start -p 3155`
  - use `localhost`, not `127.0.0.1`

## 4. Current code
- **Stack:** Next.js 16 App Router, TypeScript, Tailwind v4, shadcn/ui and SWR polling. Vitest covers the main workflow and parsing.
- **Screens:**
  - `app/tenant` (liquid-glass phone app)
  - `app/owner`
  - `app/partner`
  - `app/admin` (Hestia Operations)
  - `/demo` (all four side by side)
  - `/` (home page)
- **Shared UI** lives in `components/`. The brand name lives only in `lib/brand.ts`.
- **Logic** (`app/api/` and `lib/`):
  - triage with OpenAI
  - partner-first matching
  - consent and booking
  - simulated wallet payment
  - rating
  - `parseAmount` for invoice amounts
- **Phone booking:** ElevenLabs Agents and Twilio call partners without an online calendar. See [docs/voice-agent.md](docs/voice-agent.md). The agent prompt lives in the ElevenLabs dashboard and may still say "centrix".
- **Docs:**
  - [System design](docs/system-design.md)
  - [API contract](docs/contract.md)
  - [Connector spec](docs/connector-spec.md) (what any partner must provide)
  - [Business ideas](docs/business-ideas.md)

**Still on the old name:** the Vercel project id `centrix-fix`, the old URL (kept as an alias for the voice webhook) and the ElevenLabs agent prompt. Redis keys are `hestia:state` / `hestia:lock`.

**Hackathon history:** [docs/task-split.md](docs/task-split.md), [docs/prompts/](docs/prompts/), [docs/pitch-video.md](docs/pitch-video.md) and [docs/ui-plan.md](docs/ui-plan.md) record the hackathon and are not current plans. The old starter app is in git history (commits `4652e83` and `1fdf803`).
