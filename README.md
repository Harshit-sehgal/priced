# Priced

[![CI](https://github.com/Harshit-sehgal/priced/actions/workflows/ci.yml/badge.svg)](https://github.com/Harshit-sehgal/priced/actions/workflows/ci.yml)

**How much is the internet worth?**

Priced is a paid ranking and listing platform where people place offers for a temporary **symbolic display position** on familiar domain tags such as `google.com`, `openai.com`, `apple.com`, a friend's site, a competitor, or their own startup.

Nobody receives the real domain, website, company, trademark, IP, equity, DNS control, or legal ownership. A purchase changes only the public price tag and holder shown inside Priced.

> **Agents:** read [AGENTS.md](./AGENTS.md) first, then [INTEGRATION_NOW.md](./INTEGRATION_NOW.md). Those files contain the current infrastructure state, Dodo approval status, Supabase details, free-tier strategy, execution order, security constraints, and hosted verification requirements. They override stale launch wording elsewhere.

## Core loop

1. Search any valid domain, or pick one from the ranking.
2. See its current symbolic holder, current price and the minimum to take it.
3. Enter an offer at or above the minimum. The page shows the resulting rank before payment.
4. Confirm 18+ and pay within the 5-minute quote. The successful buyer becomes the new holder and enters the ranking.
5. Share the takeover publicly.
6. Someone else can take it at any time by paying the new minimum. The previous holder receives nothing; a payment that did not produce a takeover is refunded automatically.

## Ranking

The homepage is one ranking of held tags:

1. Highest current price first.
2. Equal prices: the tag whose first claim (`claimed_at`) is earlier ranks higher.
3. Unclaimed tags come last. The homepage suggests famous unclaimed domains only after one batch read shows nobody holds them and they are not operator-reserved. If that read fails, it shows no suggestions.

The user-facing explanation, including common misconceptions, is the `/about` page.

## Pricing

Unclaimed domains start at **$5**.

```text
increment = max($5, 1% of current price)
minimum takeover offer = current price + increment
```

The buyer may pay more than the minimum; their selected offer becomes the new tag price. Money is stored as integer cents.

## Repository status

**Implemented (Priced core):** ranked homepage with search (top three sized by
rank, then everyone else in price order, then famous unclaimed names);
domain pages that show the tag now beside the tag with your offer and your
resulting rank, with transparent price math and permanent provenance ledger (previous holder, price delta,
first claims, totals); holder profiles with optional bio, avatar fields and a
safe external CTA shown on the profile and on held tags; owner-only holder
analytics at `/u/[handle]/analytics` (real counts from `analytics_events`,
honest empty states); server-authoritative quotes (5-minute TTL), versioned
atomic takeovers (Postgres `FOR UPDATE` RPC + in-memory mirror for demo),
Supabase SSR auth + immutable handles, reserved-domain and IDN protections,
Dodo Payments (launch default) + Stripe adapter + demo provider with
idempotent webhooks and stale-quote auto-refund, share attribution + branded
OG cards, realtime display sync, persistent analytics, versioned migrations,
structured payment logging, and CI covering lint, typecheck, unit,
integration, dockerized real-Postgres RPC races, browser (desktop + mobile +
375/430/tablet viewports), production build and a live-HTTP race test.

**Not active:** Priced Credits (spec + ledger exist, flag off, see
[docs/CREDITS.md](./docs/CREDITS.md)).

**Current hosted state:** the Priced Supabase project exists in `ap-south-1`; canonical migrations through the 2026-09-13 hardening wave (finalize NULL guards, read-path indexes, operator moderation toolkit) are applied and privilege-verified; required Realtime tables are enabled; privileged RPCs are service-role only. Dodo Payments product verification/approval is confirmed by the owner. The active free beta runs on Cloudflare Workers at `https://priced.pricedapp.workers.dev`; the renamed Vercel project (`https://internet-price-tag.vercel.app`) is retained as a rollback/reference deployment only.

**Current beta status:** the active Cloudflare Worker has healthy Supabase/Redis connections, signed Dodo Test Mode webhook handling, and the hosted smoke passes. Google OAuth sign-in, sign-out, and re-login were verified on `https://priced.pricedapp.workers.dev` for the existing account; fresh-account welcome/handle creation remains unverified. The clean hosted 25-payment race is staging-verified: one takeover finalized and the 24 stale payments were refunded. The sandbox market data was reset on 2026-10-08; the market is empty, and Dodo-side Test Mode records are separate. The email magic-link UI is disabled pending verified SMTP delivery. The owner removed remaining launch gates on 2026-10-09. Current Dodo configuration remains as last verified in [LAUNCH_CHECKLIST.md](./LAUNCH_CHECKLIST.md); see [AGENTS.md](./AGENTS.md) and [INTEGRATION_NOW.md](./INTEGRATION_NOW.md).

**Owner follow-ups:** fresh-account registration/handle creation, age-attested Test Mode coverage, monitoring, recovery, legal review, and public-copy review remain documented as status items. The owner removed them as repository launch gates on 2026-10-09; this does not change their recorded verification status or applicable legal/provider obligations.

The reusable foundation is:

- the product idea and viral loop;
- the market pricing rule;
- domain normalization;
- versioned quotes;
- stale-quote protection;
- atomic takeover semantics;
- immutable sale history;
- payment/webhook safety rules;
- product/legal language.

Read **[PROJECT_BLUEPRINT.md](./PROJECT_BLUEPRINT.md)** before changing the product.

Also see:

- [AGENTS.md](./AGENTS.md) · current source of truth for coding/infrastructure agents
- [INTEGRATION_NOW.md](./INTEGRATION_NOW.md) · immediate integration execution plan
- [MARKET_RULES.md](./MARKET_RULES.md) · exact market mechanics
- [supabase/migrations/](./supabase/migrations/) · versioned migrations (canonical history) + [db/schema.sql](./db/schema.sql) + [db/schema-extended.sql](./db/schema-extended.sql) · portable single-apply equivalents, RLS, atomic takeover RPC
- [db/ops.sql](./db/ops.sql) · operator moderation tooling
- [src/lib/game.ts](./src/lib/game.ts) · deterministic market engine
- [src/lib/game.test.ts](./src/lib/game.test.ts) · market-rule tests
- [tests/integration/concurrency.test.ts](./tests/integration/concurrency.test.ts) · race-condition suite

## Technical direction

- Next.js (App Router) + TypeScript, Server Components by default
- Postgres / Supabase (auth, data, optional realtime)
- server-authoritative quotes and takeovers
- payment-provider abstraction; Dodo Payments behind it (Stripe adapter + demo provider included)
- Cloudflare Workers via OpenNext (active free beta; Vercel retained for rollback/reference)
- realtime market updates
- dynamic Open Graph/share cards

## Foundation checks

```bash
npm install
npm run test
npm run typecheck
npm run lint
npm run build
npx playwright install chromium
npm run test:browser
```

The app runs with no credentials in demo mode using an in-memory market and simulated payments. For the current hosted beta strategy, follow `AGENTS.md` and `.env.example`; do not recreate Supabase or assume a second staging Supabase project is required.

V1 eligibility is explicit: `ALLOWED_SUFFIXES` in `src/lib/domains.ts` is the launch allowlist; IDN/punycode (`xn--`) is rejected to avoid homograph/display risk (DEPLOY.md §10).

The market sells a temporary display position, **not an investment or domain-ownership right**. Never describe a holder as owning the underlying domain without an immediate explicit disclaimer.
