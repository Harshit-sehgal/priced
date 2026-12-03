import { ImageResponse } from "next/og";
import { money, quoteFor } from "@/lib/game.ts";
import { getSale, getDomainForDisplay, isDomainReserved } from "@/lib/repo";
import { OG, OG_SIZE, OgFrame, OgLabel, ogDomainLine } from "@/lib/og-card";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "BidMore receipt";

// [saleId] is unbounded and every miss costs two Supabase reads plus a
// Satori/resvg render, so an attacker could mint infinite cache keys for free.
// The underlying sale row is immutable; only the "next challenge" line moves,
// which an hour-long ISR window tracks closely enough for a share card.
// No headers()/cookies() here on purpose — a request-scoped rate limit would
// force dynamic rendering and throw away this cache.
export const revalidate = 3600;

const CACHE_CONTROL = "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

export default async function SaleOgImage({ params }: { params: Promise<{ saleId: string }> }) {
  const { saleId } = await params;
  const sale = await getSale(saleId);
  // Display read, not the strict money read: a domain reserved AFTER the sale
  // made getDomain() throw, so every unfurl of that receipt 500'd its card.
  // Reserved must consult the operator table too, or a DB-reserved tag's card
  // would advertise a challenge that /domain/<tag> refuses.
  const available = sale ? !(await isDomainReserved(sale.domain)) : false;
  const current = sale && available ? await getDomainForDisplay(sale.domain) : null;
  // Next challenge price only when the buyer still holds the tag.
  const stillHolds = !!(sale && current && current.holderUserId === sale.buyerUserId);
  const next = current ? quoteFor({
    domain: sale!.domain,
    holder: current.holderHandle,
    priceCents: current.priceCents,
    version: current.version,
    history: [],
  }) : null;

  const status = sale
    ? !available
      ? "Operator-reserved. The receipt stays in the ledger."
      : stillHolds
        ? `Next person needs ${money(next!.nextPriceCents)} to take it.`
        : `Since taken by @${current?.holderHandle ?? "nobody"}.`
    : "";

  return new ImageResponse(
    (
      <OgFrame action={stillHolds ? `Take it for ${money(next!.nextPriceCents)}` : "Search any domain on BidMore"}>
        <OgLabel>{sale && !sale.previousHolderHandle ? "FIRST CLAIM" : "TAG TAKEN"}</OgLabel>
        <div style={{ display: "flex", fontSize: 72, fontWeight: 800, letterSpacing: -3, lineHeight: 1.05 }}>
          {sale ? `@${sale.buyerHandle}` : "Receipt not found"}
        </div>
        <div style={{ display: "flex", color: OG.soft, ...ogDomainLine(sale ? `took ${sale.domain} from @${sale.previousHolderHandle ?? ""}` : "") }}>
          {sale ? (sale.previousHolderHandle ? `took ${sale.domain} from @${sale.previousHolderHandle}` : `claimed ${sale.domain}`) : ""}
        </div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginTop: 6 }}>
          <span style={{ fontSize: 104, fontWeight: 800, letterSpacing: -4, lineHeight: 1 }}>{sale ? money(sale.priceCents) : "—"}</span>
          <span style={{ fontSize: 28, color: OG.soft }}>{status}</span>
        </div>
      </OgFrame>
    ),
    { ...size, headers: { "cache-control": CACHE_CONTROL } },
  );
}
