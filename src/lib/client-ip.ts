/**
 * The client IP used as a rate-limit dimension.
 *
 * WHY THIS EXISTS: every route used to read
 * `x-forwarded-for.split(",")[0]` directly. That is safe ONLY on a host that
 * overwrites the header, which Vercel does. This deployment is moving to
 * Cloudflare Workers (see `open-next.config.ts` / `wrangler.jsonc`), and
 * Cloudflare does NOT sanitize `X-Forwarded-For` — a client may send whatever
 * it likes, and the left-most entry is therefore ATTACKER-CONTROLLED.
 *
 * Left unchanged, every IP-dimension limit (`quote:ip`, `checkout:ip`,
 * `handle:ip`, `analytics:ip`, `view:ip`, `pulse:ip`, `demo-sign:ip`) would be
 * bypassed by sending a fresh random `X-Forwarded-For` per request — which
 * re-opens the unauthenticated write-amplifier and abuse paths those limits
 * exist to close.
 *
 * Precedence is therefore "most trustworthy first", and only platform-set
 * headers are trusted:
 *   1. `cf-connecting-ip`   — set by Cloudflare, stripped from client input.
 *   2. `x-vercel-forwarded-for` — set by Vercel's edge, not client-settable.
 * On Vercel (`process.env.VERCEL`) `cf-connecting-ip` is NOT trusted: nothing
 * there strips it from client input, so only the Vercel header counts.
 *
 * The returned value is a rate-limit KEY: IPv6 is collapsed to its /64 (see
 * `rateLimitBucket`). Use `exactClientIp` where the literal address is needed
 * (Turnstile remoteip).
 *
 * `x-real-ip` is deliberately NOT trusted: it is client-sendable on any path
 * where the edge does not overwrite it (direct-to-origin bypass, non-Vercel
 * hosting), so trusting it re-opens the exact bucket-rotation bypass this
 * module was written to close.
 * `x-forwarded-for` is LAST, and only as a best-effort fallback for local
 * dev, where there is no edge at all.
 *
 * Values are validated as literal IPv4/IPv6 before use: a garbage string
 * must not become a limiter bucket (or poison Turnstile remoteip).
 *
 * Returns "unknown" when nothing is available. Callers bucket on that string,
 * which is deliberate: an unidentifiable client shares one strict bucket
 * rather than escaping the limiter entirely.
 */
export function clientIp(headers: Headers): string {
  return rateLimitBucket(exactClientIp(headers));
}

/**
 * The client's literal address, for Turnstile `remoteip` only. Rate-limit and
 * dedupe keys must use {@link clientIp}, which collapses IPv6 to its /64.
 */
export function exactClientIp(headers: Headers): string {
  // On Vercel nothing strips a client-sent cf-connecting-ip, so it is
  // attacker-controlled there; only Vercel's own header is trusted. Read at
  // call time so the rollback deployment needs no rebuild-time switch.
  const platform = process.env.VERCEL
    ? headers.get("x-vercel-forwarded-for")
    : (headers.get("cf-connecting-ip") ?? headers.get("x-vercel-forwarded-for"));
  if (platform) {
    const value = platform.split(",")[0]?.trim();
    if (value && isLiteralIp(value)) return value;
  }
  // Fallback only. Behind a real edge one of the headers above is always
  // present, so this branch is local dev — where spoofing is not a threat.
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (forwarded && isLiteralIp(forwarded)) return forwarded;
  return "unknown";
}

const IPV4_RE = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
// IPv6 hex form (compressed or full). The previous charset check accepted
// garbage like "1:2:3" or "abc:def", which defeats the validation's purpose on
// any deployment where a forgeable forwarded header is the fallback source.
const IPV6_RE =
  /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
/**
 * Rewrite a dotted IPv4 tail ("::ffff:1.2.3.4", "64:ff9b::1.2.3.4",
 * "0:0:0:0:0:ffff:1.2.3.4") as two hex groups so one IPv6 grammar validates
 * every spelling. Returns null for a malformed dotted tail.
 */
function hexifyV4Tail(address: string): string | null {
  const m = address.match(/^(.*:)([^:]*\.[^:]*)$/);
  if (!m) return address;
  if (!IPV4_RE.test(m[2]!)) return null;
  const [a, b, c, d] = m[2]!.split(".").map(Number) as [number, number, number, number];
  return `${m[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
}

/** Eight numeric groups of a validated IPv6 address (zone id already removed). */
function ipv6Groups(address: string): number[] | null {
  const hex = hexifyV4Tail(address.toLowerCase());
  if (!hex || !IPV6_RE.test(hex)) return null;
  const [head = "", tail] = hex.split("::");
  const headGroups = head ? head.split(":") : [];
  const tailGroups = tail ? tail.split(":") : [];
  const fill = tail === undefined ? [] : Array(8 - headGroups.length - tailGroups.length).fill("0");
  return [...headGroups, ...fill, ...tailGroups].map((g) => parseInt(g, 16));
}

/**
 * Rate-limit key for a validated address. An IPv6 subscriber is typically
 * handed a whole /64 and may use any address in it per request, so a
 * per-address bucket would let one client rotate through 2^64 fresh buckets.
 * Addresses that embed an IPv4 (IPv4-mapped ::ffff:0:0/96, the dotted
 * compatible form, NAT64 64:ff9b::/96) are keyed by that IPv4: their top 64
 * bits are shared by every such client, so a /64 would merge them all.
 */
function rateLimitBucket(ip: string): string {
  if (!ip.includes(":")) return ip; // IPv4 or "unknown"
  const address = ip.split("%")[0] ?? ip;
  const g = ipv6Groups(address);
  if (!g) return "unknown";
  const zeroTop = g.slice(0, 5).every((x) => x === 0);
  const mapped = zeroTop && g[5] === 0xffff;
  const nat64 = g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((x) => x === 0);
  const dottedCompat = zeroTop && g[5] === 0 && address.includes(".");
  if (mapped || nat64 || dottedCompat) {
    return [g[6]! >> 8, g[6]! & 0xff, g[7]! >> 8, g[7]! & 0xff].join(".");
  }
  return `${g.slice(0, 4).map((x) => x.toString(16)).join(":")}::/64`;
}

/** Literal IP only: bucket cardinality and Turnstile remoteip stay clean. */
function isLiteralIp(value: string): boolean {
  if (value.length > 45) return false;
  if (IPV4_RE.test(value)) return true;
  if (!value.includes(":")) return false;
  // Zone ids (fe80::1%eth0) are transport-local; validate the address part.
  const address = value.split("%")[0] ?? value;
  return ipv6Groups(address) !== null;
}
