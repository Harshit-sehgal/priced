// Live-cutover hazards that Test Mode trials cannot show:
// - a DODO_PAYMENTS_MODE value pasted with whitespace or a typo must never
//   silently route a Live key to the test host (or vice versa);
// - the active mode must be observable without reading secrets;
// - a refund POST answered with a gateway 5xx may already have been executed,
//   so it must park in manual review instead of being retried as "failed".
// Network is stubbed; no Dodo calls.
import assert from "node:assert/strict";
import test from "node:test";
import { DodoPaymentsProvider, dodoPaymentMode, isPaymentConfigConsistent } from "../../src/lib/payments.ts";

const KEYS = [
  "DODO_PAYMENTS_API_KEY",
  "DODO_PAYMENTS_MODE",
  "DODO_PAYMENTS_PRODUCT_ID",
  "DODO_PAYMENTS_WEBHOOK_KEY",
  "DODO_PAYMENTS_BASE_URL",
  "STRIPE_SECRET_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

async function withEnv(env: Partial<Record<(typeof KEYS)[number], string>>, fn: () => Promise<void> | void) {
  const snap: Record<string, string | undefined> = {};
  for (const k of KEYS) snap[k] = process.env[k];
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, env);
  try {
    await fn();
  } finally {
    for (const k of KEYS) {
      if (snap[k] === undefined) delete process.env[k];
      else process.env[k] = snap[k];
    }
  }
}

async function withFetch(respond: (url: string) => Response, fn: (urls: string[]) => Promise<void>) {
  const real = globalThis.fetch;
  const urls: string[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    urls.push(url);
    return respond(url);
  }) as typeof fetch;
  try {
    await fn(urls);
  } finally {
    globalThis.fetch = real;
  }
}

const dodo = { DODO_PAYMENTS_API_KEY: "k", DODO_PAYMENTS_PRODUCT_ID: "pdt_1", DODO_PAYMENTS_WEBHOOK_KEY: "whsec_x" };

test("mode parsing: unset means test, whitespace and case are tolerated, anything else is invalid", async () => {
  const cases: Array<[string | undefined, string]> = [
    [undefined, "test"],
    ["test", "test"],
    ["live", "live"],
    [" LIVE\n", "live"],
    ["Test ", "test"],
    ["production", "invalid"],
    ["livee", "invalid"],
    ["", "test"],
  ];
  for (const [raw, expected] of cases) {
    await withEnv(raw === undefined ? {} : { DODO_PAYMENTS_MODE: raw }, () => {
      assert.equal(dodoPaymentMode(), expected, `mode for ${JSON.stringify(raw)}`);
    });
  }
});

test("a live mode with stray whitespace calls the live host, not the test host", async () => {
  await withEnv({ ...dodo, DODO_PAYMENTS_MODE: "live\n" }, async () => {
    await withFetch(
      () => Response.json({ status: "succeeded", refund_id: "r1" }),
      async (urls) => {
        await new DodoPaymentsProvider().refundPayment({ paymentId: "pay_1", reason: "t", idempotencyKey: "i" });
        assert.equal(urls.length, 1);
        assert.match(urls[0], /^https:\/\/live\.dodopayments\.com\//);
      },
    );
  });
});

test("an unrecognised mode fails closed: no provider call, and config is reported inconsistent", async () => {
  await withEnv(
    { ...dodo, DODO_PAYMENTS_MODE: "production", NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "s" },
    async () => {
      assert.equal(isPaymentConfigConsistent(), false);
      await withFetch(
        () => Response.json({ status: "succeeded" }),
        async (urls) => {
          await assert.rejects(
            new DodoPaymentsProvider().refundPayment({ paymentId: "pay_1", reason: "t", idempotencyKey: "i" }),
          );
          assert.equal(urls.length, 0, "must not call either Dodo host");
        },
      );
    },
  );
});

test("a refund answered with a gateway 5xx is indeterminate (it may have executed)", async () => {
  for (const status of [500, 502, 503, 504, 520, 524]) {
    await withEnv({ ...dodo, DODO_PAYMENTS_MODE: "live" }, async () => {
      await withFetch(
        () => new Response("upstream", { status }),
        async () => {
          const res = await new DodoPaymentsProvider().refundPayment({ paymentId: "p", reason: "t", idempotencyKey: "i" });
          assert.equal(res.ok, false);
          assert.equal(res.indeterminate, true, `HTTP ${status} must be indeterminate`);
        },
      );
    });
  }
});

test("a refund answered with a 4xx was rejected, so it stays a definite (retryable) failure", async () => {
  for (const status of [400, 401, 404, 409, 422, 429]) {
    await withEnv({ ...dodo, DODO_PAYMENTS_MODE: "live" }, async () => {
      await withFetch(
        () => new Response("nope", { status }),
        async () => {
          const res = await new DodoPaymentsProvider().refundPayment({ paymentId: "p", reason: "t", idempotencyKey: "i" });
          assert.equal(res.ok, false);
          assert.notEqual(res.indeterminate, true, `HTTP ${status} must not be indeterminate`);
        },
      );
    });
  }
});

test("/api/health reports the payment provider and mode, never a secret", async () => {
  await withEnv({ ...dodo, DODO_PAYMENTS_MODE: " live " }, async () => {
    const { GET } = await import("../../src/app/api/health/route.ts");
    const res = await GET(new Request("http://localhost/api/health"));
    const body = (await res.json()) as Record<string, unknown>;
    assert.deepEqual(body.payments, { provider: "dodo", mode: "live" });
    const text = JSON.stringify(body);
    for (const secret of ["whsec_x", "pdt_1", '"k"']) assert.ok(!text.includes(secret), `leaked ${secret}`);
  });
});

test("end to end: a refund that gets a 5xx is parked for manual review, not retried", async () => {
  await withEnv({ ...dodo, DODO_PAYMENTS_MODE: "live" }, async () => {
    const { processSucceededPayment } = await import("../../src/lib/takeover.ts");
    await withFetch(
      () => new Response("bad gateway", { status: 502 }),
      async (urls) => {
        const result = await processSucceededPayment({
          provider: "dodo",
          eventId: "evt-live-502",
          paymentId: "pay-live-502",
          quoteId: null,
          paidCents: 500,
        });
        assert.equal(result.refunded, false);
        assert.equal((result as { manualReview?: boolean }).manualReview, true);
        assert.equal(urls.filter((u) => u.endsWith("/refunds")).length, 1, "exactly one refund attempt");
      },
    );
  });
});

test("/api/health fails when the payment mode is invalid, so the uptime probe alerts", async () => {
  await withEnv({ ...dodo, DODO_PAYMENTS_MODE: "production" }, async () => {
    const { GET } = await import("../../src/app/api/health/route.ts");
    const res = await GET(new Request("http://localhost/api/health"));
    assert.equal(res.status, 503);
    const body = (await res.json()) as Record<string, unknown>;
    assert.equal(body.ok, false);
    assert.deepEqual(body.payments, { provider: "dodo", mode: "invalid" });
  });
});

test("a Stripe restricted live key reports live mode", async () => {
  const { paymentConfigSummary } = await import("../../src/lib/payments.ts");
  await withEnv({ STRIPE_SECRET_KEY: "rk_live_abc" }, () => {
    assert.deepEqual(paymentConfigSummary(), { provider: "stripe", mode: "live" });
  });
});
