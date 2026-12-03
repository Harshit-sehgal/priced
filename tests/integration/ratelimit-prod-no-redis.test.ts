// If the Upstash env vars go missing on a deployment that IS wired to the real
// datastore, the limiter used to fall back silently to per-isolate memory:
// every Worker isolate got its own fresh counters, so the quote / checkout /
// handle limits multiplied by the isolate count without anyone noticing.
// The money path must fail CLOSED there and say so loudly (once). Telemetry
// keeps the memory fallback, and demo mode (no datastore) is untouched — see
// ratelimit.test.ts / ratelimit-batch.test.ts, which run without Supabase.
import assert from "node:assert/strict";
import test from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ratelimit-prod.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-ratelimit-test";
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

const { rateLimit, rateLimitAll, resetRateLimitForTests } = await import("../../src/lib/ratelimit.ts");

const errors: string[] = [];
const realError = console.error;
test.before(() => {
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(" "));
  };
});
test.after(() => {
  console.error = realError;
});
test.beforeEach(() => resetRateLimitForTests());

test("money-path limits fail closed without a shared limiter on the real datastore", async () => {
  assert.equal(await rateLimitAll([{ key: "quote:user:u1", limit: 60, windowMs: 60_000 }]), false);
  assert.equal(
    await rateLimitAll([
      { key: "checkout:user:u1", limit: 10, windowMs: 60_000 },
      { key: "checkout:ip:203.0.113.1", limit: 30, windowMs: 60_000 },
    ]),
    false,
  );
});

test("the misconfiguration is logged at error level, once", async () => {
  await rateLimitAll([{ key: "quote:user:u2", limit: 60, windowMs: 60_000 }]);
  await rateLimitAll([{ key: "quote:user:u3", limit: 60, windowMs: 60_000 }]);
  const hits = errors.filter((l) => l.includes("ratelimit_shared_store_missing"));
  assert.equal(hits.length, 1, `expected one error log, got ${hits.length}`);
  assert.match(hits[0]!, /"level":"error"/);
});

// The handle route is money-adjacent (a handle is required before purchase),
// so it uses the fail-closed limiter too. Without the anon key auth is "not
// configured", so the route falls back to the demo viewer and reaches the
// limiter without touching the datastore.
test("the handle route fails closed too", async () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { POST } = (await import("../../src/app/api/handle/route.ts")) as any;
  const res = (await POST(
    new Request("http://localhost/api/handle", {
      method: "POST",
      headers: { "content-type": "application/json", "cf-connecting-ip": "203.0.113.3" },
      body: JSON.stringify({ handle: "newholder" }),
    }),
  )) as { status: number; body: unknown };
  assert.equal(res.status, 429);
  assert.deepEqual(res.body, { error: "rate_limited" });
});

test("telemetry limits keep the per-isolate memory fallback", async () => {
  assert.equal(await rateLimit("analytics:ip:203.0.113.2", 2, 60_000), true);
  assert.equal(await rateLimit("analytics:ip:203.0.113.2", 2, 60_000), true);
  assert.equal(await rateLimit("analytics:ip:203.0.113.2", 2, 60_000), false);
});
