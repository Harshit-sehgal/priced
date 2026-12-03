// /api/market/pulse is unauthenticated and polled every few seconds by every
// open tab. Its Redis limiter shares ONE free-tier Upstash database with the
// quote/checkout/handle limiters, which fail CLOSED, so every command it spends
// needlessly brings the money path closer to a quota-exhaustion 429.
//
// Two properties are pinned here with Upstash "configured" and fetch counted:
//  1. A cache hit costs zero Redis commands (the cache used to be read AFTER
//     the limiter, so every hit still spent one).
//  2. Once the in-process telemetry budget is gone, the route sheds locally
//     and spends no Redis command at all.
import assert from "node:assert/strict";
import test from "node:test";

delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY; // in-memory market adapter

const { resetTelemetryBudgetForTests, TELEMETRY_LOCAL_LIMIT, withinLocalTelemetryBudget } = await import(
  "../../src/lib/view-events.ts"
);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { GET: pulseGET } = (await import("../../src/app/api/market/pulse/route.ts")) as any;

const UPSTASH = "https://pulse-quota.upstash.io";
let redisCalls = 0;
const realFetch = globalThis.fetch;

test.beforeEach(() => {
  resetTelemetryBudgetForTests();
  (globalThis as { __pricedPulse?: unknown }).__pricedPulse = undefined;
  redisCalls = 0;
  process.env.UPSTASH_REDIS_REST_URL = UPSTASH;
  process.env.UPSTASH_REDIS_REST_TOKEN = "pulse-quota-token";
  globalThis.fetch = (async (input: unknown) => {
    if (String(input).startsWith(UPSTASH)) redisCalls += 1;
    return new Response(JSON.stringify({ result: 1 }), { status: 200 });
  }) as typeof globalThis.fetch;
});

test.afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
});

const req = (ip: string) =>
  new Request("http://localhost/api/market/pulse", { headers: { "cf-connecting-ip": ip } });

test("a cached pulse is served without spending a Redis command", async () => {
  const first = (await pulseGET(req("198.51.100.10"))) as Response;
  assert.equal(first.status, 200);
  const spentToFill = redisCalls;

  const second = (await pulseGET(req("198.51.100.11"))) as Response;
  assert.equal(second.status, 200);
  assert.equal(redisCalls, spentToFill, "a cache hit must not touch the shared limiter");
});

test("an exhausted local telemetry budget sheds before Redis", async () => {
  const ip = "198.51.100.12";
  for (let i = 0; i < TELEMETRY_LOCAL_LIMIT; i++) withinLocalTelemetryBudget("pulse", ip);

  const res = (await pulseGET(req(ip))) as Response;
  assert.equal(res.status, 429);
  assert.equal(redisCalls, 0, "the local gate must run before any Redis command");
});
