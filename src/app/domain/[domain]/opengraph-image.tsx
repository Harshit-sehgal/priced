import { ImageResponse } from "next/og";
import { money } from "@/lib/game.ts";
import { evaluateDomain } from "@/lib/domains.ts";
import { getDomain, isDomainReserved } from "@/lib/repo";
import { safeDecodeURIComponent } from "@/lib/navigation";
import { quoteFor } from "@/lib/game.ts";
import { OG, OG_SIZE, OgFrame, OgLabel, ogDomainLine } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "BidMore";

// [domain] is unbounded, so every random value used to be a distinct CDN cache
// key that always missed, and each miss cost a Supabase read plus a CPU-heavy
// Satori/resvg render. ISR-cache the rendered PNG for an hour: crawlers and
// repeat unfurls then cost nothing, and a takeover still refreshes the card
// well inside the window social platforms keep their own copy.
//
// Deliberately no request-scoped rate limit here: reading headers()/cookies()
// would opt this route into dynamic rendering and disable exactly the cache
// that makes the abuse cheap to absorb. Caching is the stronger control.
export const revalidate = 3600;

const CACHE_CONTROL = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

export default async function OgImage({ params }: { params: Promise<{ domain: string }> }) {
  const { domain } = await params;
  const evalResult = evaluateDomain(safeDecodeURIComponent(domain));
  const canonical = evalResult.canonicalDomain;
  // getDomain() calls requireEligibleDomain() and THROWS on an ineligible
  // domain (static blocklist / malformed), which used to make this route a
  // guaranteed 500. Display reads are tolerant; the card renders an
  // unavailable state instead.
  const reserved = canonical ? await isDomainReserved(canonical) : false;
  const row = canonical && evalResult.eligible && !reserved ? await getDomain(canonical) : null;
  const unclaimed = !row || !row.holderUserId;
  // Nothing ineligible may advertise a $5 first claim: reserved tags say so,
  // and malformed/unsupported ones render as unknown rather than purchasable.
  const holderText = reserved
    ? "Reserved"
    : !evalResult.eligible
      ? "Not a priced tag"
      : unclaimed
        ? "Nobody yet"
        : `@${row.holderHandle}`;
  const priceText = reserved || !evalResult.eligible ? "—" : unclaimed ? "$5" : money(row.priceCents);
  const priceLabel = reserved ? "not claimable" : !evalResult.eligible ? "" : unclaimed ? "first claim" : "current price";
  const action = reserved || !evalResult.eligible
    ? "Search any domain on BidMore"
    : unclaimed
      ? "Claim it for $5"
      : `Take it for ${money(quoteFor({ domain: canonical!, holder: row.holderHandle, priceCents: row.priceCents, version: row.version, history: [] }).nextPriceCents)}`;

  return new ImageResponse(
    (
      <OgFrame action={action}>
        <OgLabel>NOW</OgLabel>
        <div style={{ display: "flex", fontSize: 76, fontWeight: 800, letterSpacing: -3, lineHeight: 1.05, color: unclaimed || reserved ? OG.soft : OG.ink }}>
          {holderText}
        </div>
        <div style={{ display: "flex", color: OG.soft, ...ogDomainLine(`holds ${canonical ?? "an unknown tag"}`) }}>holds {canonical ?? "an unknown tag"}</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: 6 }}>
          <span style={{ fontSize: 104, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>{priceText}</span>
          <span style={{ fontSize: 28, color: OG.soft }}>{priceLabel}</span>
        </div>
      </OgFrame>
    ),
    { ...size, headers: { "cache-control": CACHE_CONTROL } },
  );
}
