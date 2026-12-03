import { listMarket, listRecentSales } from "@/lib/repo";
import { rateLimit } from "@/lib/ratelimit";
import { logEvent } from "@/lib/logger";
import { clientIp } from "@/lib/client-ip";
import { withinLocalTelemetryBudget } from "@/lib/view-events";

export const dynamic = "force-dynamic";

// Deliberately excluded from the proxy matcher (no session needed), which also
// made it the cheapest request for an attacker and the most expensive one for
// the backend: two Supabase queries returning up to 200 rows, uncached and
// unlimited. Three guards now stand in front of that.

// 1. NEVER short-circuit on server-side Realtime configuration. The client
//    decides Realtime-vs-polling from NEXT_PUBLIC_SUPABASE_* INLINED AT BUILD
//    TIME; this route reads the Worker's RUNTIME env. Those two can disagree
//    (Cloudflare Workers/OpenNext ship runtime secrets, a CI-built artifact
//    has no build-time public vars), and when they did, polling clients got
//    the constant below: `lastVersion` froze on its first tick and no market
//    update ever reached the page. A client that calls this endpoint needs a
//    real fingerprint, so always compute one. Realtime clients never call it.

// 2. Short shared cache. The demo poller ticks every 5s, so a 4s window keeps
//    a single viewer's updates effectively live while collapsing every
//    additional concurrent viewer onto one pair of queries.
const PULSE_TTL_MS = 4_000;
const g = globalThis as unknown as { __pricedPulse?: { v: string; expiresAt: number } };

// 3. Per-IP ceiling. One polling tab costs 12 requests/minute; 60 leaves room
//    for several tabs behind one NAT and still bounds a scripted flood.
const PULSE_IP_LIMIT = 60;
const PULSE_WINDOW_MS = 60_000;

const CACHE_HEADER = `public, max-age=0, s-maxage=${Math.floor(PULSE_TTL_MS / 1000)}, stale-while-revalidate=10`;

/**
 * Cheap market-state fingerprint for the polling fallback.
 * Realtime clients never call this; polling clients depend on it.
 */
export async function GET(req: Request) {
  // A cache hit costs nothing, so it is served before any limiter. The Redis
  // limiter shares one free-tier Upstash database with the money-path
  // limiters, which fail CLOSED: every command spent here on a request we
  // could answer from memory brings checkout closer to a quota 429.
  const now = Date.now();
  const cached = g.__pricedPulse;
  if (cached && cached.expiresAt > now) {
    return Response.json({ v: cached.v }, { headers: { "cache-control": CACHE_HEADER } });
  }

  const ip = clientIp(req.headers);
  const limited = () =>
    Response.json({ error: "rate_limited" }, { status: 429, headers: { "cache-control": "no-store" } });
  // In-process budget before any network call (same gate as /api/analytics).
  if (!withinLocalTelemetryBudget("pulse", ip)) return limited();
  if (!(await rateLimit(`pulse:ip:${ip}`, PULSE_IP_LIMIT, PULSE_WINDOW_MS))) return limited();

  try {
    const [rows, latest] = await Promise.all([listMarket(200), listRecentSales(1)]);
    const maxUpdated = rows.reduce((acc, r) => (r.updatedAt && r.updatedAt > acc ? r.updatedAt : acc), "");
    const v = `${maxUpdated}|${rows.length}|${latest[0]?.id ?? ""}|${latest[0]?.priceCents ?? ""}`;
    g.__pricedPulse = { v, expiresAt: now + PULSE_TTL_MS };
    return Response.json({ v }, { headers: { "cache-control": CACHE_HEADER } });
  } catch (err) {
    // Rare enough to log: the display fallback is blind while this fails.
    logEvent("market_pulse_failed", "error", { reason: err instanceof Error ? err.name : "unknown" });
    return Response.json({ v: "unavailable" }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
