// The client IP is a rate-limit dimension, so its trust model is a security
// boundary. On Cloudflare Workers `X-Forwarded-For` is NOT sanitized, so a
// client can forge it; only platform-set headers may be trusted above it.
import assert from "node:assert/strict";
import test from "node:test";
import { clientIp, exactClientIp } from "../../src/lib/client-ip.ts";

const h = (o: Record<string, string>) => new Headers(o);

function onVercel(fn: () => void): void {
  const previous = process.env.VERCEL;
  process.env.VERCEL = "1";
  try {
    fn();
  } finally {
    if (previous === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previous;
  }
}

test("platform headers win over a forged x-forwarded-for", () => {
  // The attack: a client sends its own XFF to get a fresh limiter bucket.
  assert.equal(
    clientIp(h({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" })),
    "203.0.113.7",
  );
  assert.equal(
    clientIp(h({ "x-vercel-forwarded-for": "203.0.113.8", "x-forwarded-for": "1.2.3.4" })),
    "203.0.113.8",
  );
  // x-real-ip is NOT trusted even when present: it is client-sendable on any
  // path where the edge does not overwrite it, so it must never outrank the
  // dev-only x-forwarded-for fallback — both are untrusted, and the first
  // untrusted value seen wins the "unknown vs fallback" decision below.
  assert.equal(
    clientIp(h({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "1.2.3.4" })),
    "1.2.3.4",
  );
});

// On the Vercel rollback deployment nothing strips a client-sent
// cf-connecting-ip, so trusting it there hands every caller a fresh bucket.
test("on Vercel a client-sent cf-connecting-ip is ignored", () => {
  onVercel(() => {
    assert.equal(
      clientIp(h({ "cf-connecting-ip": "203.0.113.66", "x-vercel-forwarded-for": "198.51.100.1" })),
      "198.51.100.1",
    );
    // Forged header alone: fall through to Vercel's own x-forwarded-for.
    assert.equal(clientIp(h({ "cf-connecting-ip": "203.0.113.66", "x-forwarded-for": "198.51.100.9" })), "198.51.100.9");
    assert.equal(clientIp(h({ "cf-connecting-ip": "203.0.113.66" })), "unknown");
  });
});

test("cloudflare takes precedence over every other source (off Vercel)", () => {
  assert.equal(process.env.VERCEL, undefined);
  assert.equal(
    clientIp(h({
      "cf-connecting-ip": "203.0.113.1",
      "x-vercel-forwarded-for": "198.51.100.1",
      "x-real-ip": "198.51.100.2",
      "x-forwarded-for": "1.2.3.4",
    })),
    "203.0.113.1",
  );
});

test("x-forwarded-for is still honoured when it is the only source (local dev)", () => {
  assert.equal(clientIp(h({ "x-forwarded-for": "198.51.100.5" })), "198.51.100.5");
  assert.equal(clientIp(h({ "x-forwarded-for": "198.51.100.5, 10.0.0.1" })), "198.51.100.5");
});

test("an unidentifiable client shares one strict bucket, never escapes the limiter", () => {
  assert.equal(clientIp(h({})), "unknown");
  assert.equal(clientIp(h({ "x-forwarded-for": "" })), "unknown");
  assert.equal(clientIp(h({ "x-forwarded-for": "   " })), "unknown");
  assert.equal(clientIp(h({ "cf-connecting-ip": "  " })), "unknown");
});

test("a proxy chain uses the left-most entry of the trusted header", () => {
  assert.equal(clientIp(h({ "x-vercel-forwarded-for": "203.0.113.2, 70.41.3.18" })), "203.0.113.2");
});

test("garbage header values collapse to the shared unknown bucket", () => {
  assert.equal(clientIp(h({ "cf-connecting-ip": "not-an-ip" })), "unknown");
  assert.equal(clientIp(h({ "x-forwarded-for": "evil-bucket-1" })), "unknown");
  assert.equal(clientIp(h({ "x-forwarded-for": "1.2.3.4, evil" })), "1.2.3.4");
  assert.equal(clientIp(h({ "cf-connecting-ip": "2001:db8::1" })), "2001:db8:0:0::/64");
});

// One IPv6 subscriber is routinely handed a whole /64 and can pick any of its
// 2^64 addresses per request, so a per-address bucket is no limit at all.
test("IPv6 clients are bucketed by their /64 prefix", () => {
  const key = (ip: string) => clientIp(h({ "cf-connecting-ip": ip }));
  assert.equal(key("2001:db8::1"), key("2001:db8::2"));
  assert.equal(key("2001:db8::1"), key("2001:0DB8:0000:0000:ffff:1:2:3"));
  assert.equal(key("fe80::1%eth0"), "fe80:0:0:0::/64");
  assert.notEqual(key("2001:db8:0:1::1"), key("2001:db8::1"));
  assert.equal(key("2606:4700:4700::1111"), "2606:4700:4700:0::/64");
  assert.equal(key("::1"), "0:0:0:0::/64");
  // IPv4-mapped addresses all share a zero top /64; bucket them by the IPv4.
  assert.equal(key("::ffff:192.0.2.1"), "192.0.2.1");
  assert.notEqual(key("::ffff:192.0.2.1"), key("::ffff:192.0.2.2"));
  // IPv4 is unchanged.
  assert.equal(key("203.0.113.7"), "203.0.113.7");
});

// Turnstile's remoteip wants the real address, not a bucket.
test("exactClientIp keeps the full address for Turnstile", () => {
  assert.equal(exactClientIp(h({ "cf-connecting-ip": "2001:db8::1" })), "2001:db8::1");
  assert.equal(exactClientIp(h({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" })), "203.0.113.7");
  assert.equal(exactClientIp(h({ "cf-connecting-ip": "nope" })), "unknown");
});

// A colon-containing string is not automatically an IPv6 address. The old
// charset check accepted these as literal IPs, which would have let a client
// rotate limiter buckets with arbitrary colon strings on any path where a
// forwarded header is the source.
test("colon-garbage is rejected, real IPv6 forms are accepted", () => {
  for (const bad of ["1:2:3", "abc:def", "1.2.3.4:", ":::", "2001:db8::1::1", "gggg::1", ":"]) {
    assert.equal(clientIp(h({ "cf-connecting-ip": bad })), "unknown", `${bad} must not be a bucket`);
  }
  for (const good of [
    "2001:db8::1",
    "::1",
    "::",
    "fe80::1",
    "2606:4700:4700::1111",
    "2001:0db8:85a3:0000:0000:8a2e:0370:7334",
    "::ffff:192.0.2.1",
    "fe80::1%eth0",
  ]) {
    assert.equal(exactClientIp(h({ "cf-connecting-ip": good })), good, `${good} is a literal IP`);
    assert.notEqual(clientIp(h({ "cf-connecting-ip": good })), "unknown", `${good} gets a real bucket`);
  }
});

// Review follow-up: every spelling of an IPv4-embedded address keys on the
// IPv4, and NAT64 clients (64:ff9b::/96) are not merged into one /64 bucket.
test("IPv4-embedded IPv6 in every spelling is accepted and keyed by the IPv4", () => {
  const key = (ip: string) => clientIp(h({ "cf-connecting-ip": ip }));
  for (const ip of ["::ffff:1.2.3.4", "::ffff:102:304", "0:0:0:0:0:ffff:1.2.3.4", "0:0:0:0:0:FFFF:0102:0304", "64:ff9b::1.2.3.4", "64:ff9b::102:304"]) {
    assert.equal(key(ip), "1.2.3.4", ip);
  }
  assert.notEqual(key("::ffff:102:304"), key("::1"));
  assert.notEqual(key("64:ff9b::1.2.3.4"), key("64:ff9b::1.2.3.5"));
  // A dotted tail on an otherwise invalid address is still rejected.
  assert.equal(key("zz::1.2.3.4"), "unknown");
  assert.equal(key("1:2:3:4:5:6:7:1.2.3.4"), "unknown");
});
