// /api/analytics is anonymous. holder_analytics() counts tag_viewed,
// profile_viewed, share_visit and cta_clicked rows BY HANDLE, so a client that
// could post those events with a handle of its choosing could inflate any
// holder's numbers with a curl loop.
//
// - The three view events are emitted server-side only (persistViewEvent in
//   the u/, domain/ and success/ pages, behind bot filtering and a per-IP
//   dedupe). The client route must refuse them outright.
// - cta_clicked genuinely comes from the browser (HolderCta). Its handle is
//   only accepted when it names a live profile that actually has a CTA, and
//   only once per (handle, IP) per dedupe window.
import assert from "node:assert/strict";
import test from "node:test";

delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY; // in-memory repo
delete process.env.UPSTASH_REDIS_REST_URL;

const { resetRateLimitForTests } = await import("../../src/lib/ratelimit.ts");
const { resetTelemetryBudgetForTests } = await import("../../src/lib/view-events.ts");
const { upsertProfile, updateProfileExtras } = await import("../../src/lib/repo.ts");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { POST } = (await import("../../src/app/api/analytics/route.ts")) as any;

type Res = { status: number; body: Record<string, unknown> };

function post(body: unknown, ip = "198.51.100.40"): Promise<Res> {
  return POST(
    new Request("http://localhost/api/analytics", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "cf-connecting-ip": ip,
        "user-agent": "Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36",
      },
      body: JSON.stringify(body),
    }),
  );
}

await upsertProfile("holder-with-cta", "ctaholder", null, null);
await updateProfileExtras({ id: "holder-with-cta", bio: null, ctaLabel: "Visit", ctaUrl: "https://example.com/" });
await upsertProfile("holder-no-cta", "nocta", null, null);

test.beforeEach(() => {
  resetRateLimitForTests();
  resetTelemetryBudgetForTests();
});

test("server-only view events are refused from the client route", async () => {
  for (const event of ["tag_viewed", "profile_viewed", "share_visit"]) {
    const res = await post({ event, props: { handle: "ctaholder", domain: "example.com" } });
    assert.equal(res.status, 422, `${event} must not be client-postable`);
    assert.deepEqual(res.body, { error: "server_only_event" });
  }
});

test("client funnel events still go through", async () => {
  const res = await post({ event: "homepage_viewed", props: {} });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});

test("cta_clicked for a real holder with a CTA is accepted", async () => {
  const res = await post({ event: "cta_clicked", props: { handle: "ctaholder", url: "https://example.com/" } });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
});

test("cta_clicked is deduped per (handle, IP)", async () => {
  const first = await post({ event: "cta_clicked", props: { handle: "ctaholder" } }, "198.51.100.41");
  assert.deepEqual(first.body, { ok: true });
  const again = await post({ event: "cta_clicked", props: { handle: "ctaholder" } }, "198.51.100.41");
  assert.equal(again.body.dropped, "cta_not_countable", "a click loop must count once");
  // A different visitor still counts.
  const other = await post({ event: "cta_clicked", props: { handle: "ctaholder" } }, "198.51.100.42");
  assert.deepEqual(other.body, { ok: true });
});

test("cta_clicked naming a handle with no CTA, or no such handle, is dropped", async () => {
  for (const handle of ["nocta", "does-not-exist", ""]) {
    const res = await post({ event: "cta_clicked", props: { handle } });
    assert.equal(res.body.dropped, "cta_not_countable", `handle "${handle}" must not be attributed`);
  }
});
