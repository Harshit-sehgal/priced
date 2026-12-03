// Login CSRF: the callback used to accept `token_hash` + `type` and hand them
// straight to verifyOtp. An attacker could mint a magic-link token for THEIR
// account and send a victim to /auth/callback?token_hash=…, silently signing
// the victim into the attacker's session (anything the victim then buys or
// sets lands on the attacker's account). Email sign-in is disabled product
// wide (Google OAuth only), so the branch is removed: only the PKCE `code`
// exchange remains, and PKCE binds the code to the browser that started it.
//
// Auth must look CONFIGURED for this to mean anything: in demo mode the route
// redirects before it would ever reach verifyOtp.
import assert from "node:assert/strict";
import test from "node:test";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://callback-test.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-callback-test";
delete process.env.SUPABASE_SERVICE_ROLE_KEY; // in-memory repo, no analytics sink

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const { GET } = (await import("../../src/app/auth/callback/route.ts")) as any;

const authCalls: string[] = [];
const realFetch = globalThis.fetch;
test.beforeEach(() => {
  authCalls.length = 0;
  globalThis.fetch = (async (input: unknown) => {
    authCalls.push(String(input instanceof Request ? input.url : input));
    return new Response(JSON.stringify({ error: "invalid", error_description: "attacker <b>text</b>" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }) as typeof globalThis.fetch;
});
test.afterEach(() => {
  globalThis.fetch = realFetch;
});

test("a token_hash link never reaches verifyOtp and lands on /login with an error code", async () => {
  const res = (await GET(
    new Request("http://localhost/auth/callback?token_hash=attacker-token&type=magiclink&next=/me"),
  )) as Response;
  assert.equal(
    authCalls.filter((u) => u.includes("/auth/v1/verify")).length,
    0,
    "verifyOtp must not be called",
  );
  assert.equal(authCalls.length, 0, "no session may be created from a token_hash");
  const location = new URL(res.headers.get("location") ?? "", "http://localhost");
  assert.equal(location.pathname, "/login");
  assert.equal(location.searchParams.get("error"), "auth_failed");
});

test("a failed code exchange redirects with a fixed code, never the provider's message", async () => {
  const res = (await GET(new Request("http://localhost/auth/callback?code=bad-code"))) as Response;
  const location = new URL(res.headers.get("location") ?? "", "http://localhost");
  assert.equal(location.pathname, "/login");
  assert.equal(location.searchParams.get("error"), "auth_failed");
});
