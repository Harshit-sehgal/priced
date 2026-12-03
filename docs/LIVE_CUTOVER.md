# Live cutover checklist

Written 2026-12-04 after a launch-readiness audit (money path, security, launch copy and
live GET probes). The code-side fixes are in the `work/launch-hardening` pull request.
Everything below needs the owner: credentials, provider dashboards, legal text,
destructive data changes, or money. Do the steps in order. Each step says how to check it.

Status words follow `AGENTS.md`. Nothing here is `Production verified` until step 9 runs.

## 0. Merge and deploy the code first

1. Merge the open pull requests to `main` (trial fixes, then launch hardening) with CI green.
2. Deploy **from `main` only**, with the public variables exported at build time
   (`DEPLOY.md` §3): `npm run cf:build && npm run cf:deploy`.
3. Check: `curl -s https://priced.pricedapp.workers.dev/api/health` returns
   `"payments":{"provider":"dodo","mode":"test"}` before the switch.

Why: the beta Worker was once deployed from an unpushed branch. A deploy from `main` must
never undo live fixes.

## 1. Decide what happens to the Test-mode market data (destructive)

The one Supabase project holds Test-money takeovers that a Live buyer would have to outbid
with real money: `pricedtrial-one.com` … `pricedtrial-five.com` (`pricedtrial-four.com`
at $200), `claude.dev` ($15) and `claude.com` ($5), all held by `@harshit`.

- Recommended: purge `domains`, `sales`, `quotes`, `payment_events`, `refunds`,
  `payment_disputes` and `analytics_events` market rows **before** switching to Live, as on
  2026-10-08. Keep `auth.users` and `profiles`. There is no backup on the Free plan, so
  this cannot be undone.
- At minimum, no `refunds` row may stay in `failed` or `manual_review` with a Test payment
  id. After the switch it would be retried against the Live API and fail.
- Optional, before the purge: re-run the hosted RPC harness against the current schema
  (`RUN_POSTGRES_TESTS=1 npm run test:postgres` with the service-role env). It last ran on
  2026-09-11, before the pay-what-you-want and async-refund migrations. It writes test rows,
  so run it before the purge.
- Check: `/ranking` and `/sitemap.xml` show no trial tags.

## 2. Legal pages and business identity

The site currently says it is a beta on test payments. These statements become false at
Live:

- `src/app/terms/page.tsx` intro: the terms "get replaced by professionally reviewed
  documents before real money is accepted". §11 promises the operating entity and address,
  a grievance contact, governing law and dispute resolution before Live.
- `src/app/about/page.tsx` (~line 217): "runs on free infrastructure with test payments".
- `src/app/privacy/page.tsx` and `src/app/refunds/page.tsx`: "Plain-language beta policy,
  not a lawyer-reviewed document".
- Privacy does not name processors (Dodo Payments, Supabase, Cloudflare, Upstash, and
  Cloudflare Turnstile if enabled). Supabase Auth keeps session metadata that can include
  IP addresses.
- The only contact is a personal Gmail address. Payment providers usually expect a
  business name and a support address on every page (the footer now has a Contact link).

Owner action: supply the entity name, address, governing law, grievance contact and support
email, and decide on legal review (`LEGAL_REVIEW_BRIEF.md`). An agent can then update the
pages. Do not invent these details.

## 3. Dodo Live credentials (Worker secrets, owner only)

1. Revoke the staged key `priced-cloudflare-live-20261009` (`INTEGRATION_NOW.md` says it
   must be replaced before use) and create a new restricted Live key with Checkout Sessions write and
   Refunds write.
2. In the Dodo **Live** dashboard, check the product `pdt_0NnJBiDoKwxHCue0tPoZP`:
   - one-time payment, Pay What You Want, minimum `$5.00`;
   - price in USD, **tax added on top** (not tax-inclusive). The webhook compares
     `total_amount - tax` with the offer. A tax-inclusive product would make every taxed
     sale an `amount_mismatch` refund;
   - adaptive or local-currency pricing **off**. A non-USD settlement is refunded, never
     applied.
3. Set the Worker secrets in Cloudflare (Production), typed directly, never sent via chat:
   - `DODO_PAYMENTS_API_KEY` = the new Live key
   - `DODO_PAYMENTS_PRODUCT_ID` = `pdt_0NnJBiDoKwxHCue0tPoZP`
   - `DODO_PAYMENTS_WEBHOOK_KEY` = the signing secret of Live endpoint
     `ep_3J8wf8S8h51KeKjYCRWKiCoge3U`
   - `DODO_PAYMENTS_MODE` = `live` (only `test` or `live` are accepted; anything else
     now fails closed with a 503)
4. Check: `/api/health` returns `"payments":{"provider":"dodo","mode":"live"}`.

## 4. Webhooks

- The Live endpoint already points at `https://priced.pricedapp.workers.dev/api/webhooks/payments`
  with all 13 payment, refund and dispute events (2026-10-09). Re-check that list.
- Disable the **Test** endpoint that targets this Worker. Its deliveries would now fail
  signature checks and, since this change, raise error-level alerts.
- Check: if the Live dashboard can send a test event, send one and confirm HTTP 200 in its
  delivery log. A 400 `invalid_signature` means the signing key in step 3 is wrong. Every
  real payment would then be charged with no tag and no refund until it is fixed.

## 5. Payment-method and timing decisions

- `allowed_payment_method_types` is `["credit","debit"]` (`src/lib/payments.ts`), set
  because test checkouts had no regional methods. This leaves out UPI and other local
  methods at Live. Keep it unless those methods settle in USD; a non-USD settlement is
  refunded.
- Quotes last 5 minutes and `QUOTE_LATE_PAYMENT_GRACE_MS` defaults to 0. Slow 3-D Secure
  or bank flows that finish after 5 minutes are charged, then refunded automatically, and
  the provider fee is lost. Raise the grace only if Live data shows many such refunds. Do
  not change the TTL.

## 6. Sign-in

- Google Cloud OAuth consent screen: set publishing status to **In production**. In
  "Testing" only listed test users can sign in, so new buyers would be locked out.
- Supabase Auth: disable the Email provider. The UI no longer offers magic links and the
  callback no longer accepts `token_hash` (security fix), but turning the provider off
  removes the path at the source.
- Check: sign in with a Google account that has never used Priced, pick a handle on
  `/welcome`, sign out and back in. This fresh-account path has never been run on the
  hosted origin.

## 7. Alerts and monitoring

- Set the Worker secret `ALERT_WEBHOOK_URL` (a Slack or Discord incoming webhook, or
  similar). Without it, error-level events (refund failures, invalid Live signatures,
  disputes, refund-after-sale) only reach `wrangler tail`.
- The money-alert workflow (every 30 min) now also opens an issue for disputes from the
  last 14 days. Its repository secrets `SUPABASE_PROJECT_URL` and
  `SUPABASE_SERVICE_ROLE_KEY` already exist.
- Check the Upstash console: free-tier command quota and usage. The rate limiter fails
  closed, so a used-up quota blocks quotes and checkout for everyone.
- Cloudflare Billing → Spend Management: confirm the Workers spending limit.

## 8. The Vercel rollback deployment

`internet-price-tag.vercel.app` is kept for rollback. If its Production environment still
holds the Supabase service-role key, Dodo or Upstash credentials, remove them or disable
the deployment. A second origin serving the same database and payment keys is an extra
attack surface, and the Dodo return URLs point only at Cloudflare.

## 9. First Live payment (owner, real money)

1. Buy one unclaimed tag for $5 with a real card.
2. Check in Supabase: one `sales` row, the quote `consumed`, a `payment_events` row
   `processed`, and the tag on `/ranking`.
3. From a second account, outbid it. Then pay a quote that is no longer current and check
   that it is refunded in full (including tax) and a `refund.succeeded` event arrives.
4. Record the result in `INTEGRATION_NOW.md` as `Production verified` with the date and
   the payment ids.

## Operator rules after launch

- Never issue a **partial** refund from the Dodo dashboard. The ledger treats any
  `refund.succeeded` as a full refund and would hide the shortfall.
- A dispute does not change the holder. Respond in the Dodo dashboard before the evidence
  deadline; the money-alert issue lists open disputes.
- Reserving a held tag (`ops_reserve_domain`) does not refund automatically. Refund the
  last payment in the Dodo dashboard, as `/refunds` promises.
- Refunds in `manual_review` need a person: check the payment in Dodo and settle it. A 5xx
  from the refund API now lands here because the refund may already have gone through.
