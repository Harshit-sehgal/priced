import Link from "next/link";
import { money } from "@/lib/game.ts";

/**
 * The tag as it is now: who holds it and for how much. The current rank is
 * shown once, in the page's meta chips, not again here. Unclaimed tags show the
 * minimum first claim instead of a price, because nobody has paid anything yet.
 */
export function NowTile({
  domain,
  holderHandle,
  priceCents,
  minimumClaimCents,
}: {
  domain: string;
  holderHandle: string | null;
  priceCents: number;
  minimumClaimCents: number;
}) {
  return (
    <div className="na-tile">
      <span className="lab">Now</span>
      {holderHandle ? (
        <Link href={`/u/${holderHandle}`} className="holder holder-chip">@{holderHandle}</Link>
      ) : (
        <span className="holder none">Nobody yet</span>
      )}
      <span className="holds">holds {domain}</span>
      {holderHandle ? (
        <span className="price">{money(priceCents)}</span>
      ) : (
        <>
          <span className="lab">Minimum first claim</span>
          <span className="price">{money(minimumClaimCents)}</span>
        </>
      )}
    </div>
  );
}
