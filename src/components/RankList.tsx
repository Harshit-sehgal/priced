import Link from "next/link";
import type { RepoDomain } from "@/lib/repo";
import { money, quoteFor } from "@/lib/game.ts";

/** The price that takes this tag now: current price plus max($5, 1%). */
export function nextPriceCents(row: RepoDomain): number {
  return quoteFor({ domain: row.domain, holder: row.holderHandle, priceCents: row.priceCents, version: row.version, history: [] }).nextPriceCents;
}

/**
 * Ranked rows below the podium. The home page and /ranking both use this list,
 * so a row looks and reads the same on each. `firstRank` is the rank of the
 * first row; the numbers run on from it.
 */
export function RankList({ rows, firstRank }: { rows: RepoDomain[]; firstRank: number }) {
  return (
    // list-style: none drops list semantics in Safari, so the role is explicit.
    <ol className="ranks" start={firstRank} role="list">
      {rows.map((row, i) => (
        <li key={row.domain} className="rank-line">
          <span className="num"><span className="sr-only">Rank </span>{firstRank + i}</span>
          <div>
            <div className="holder cell-holder">@{row.holderHandle}</div>
            <div className="holds">holds <Link href={`/domain/${row.domain}`}>{row.domain}</Link></div>
          </div>
          <div className="end">
            <span className="price">{money(row.priceCents)}</span>
            <Link href={`/domain/${row.domain}`} className="btn btn-sm">Take it for {money(nextPriceCents(row))}</Link>
          </div>
        </li>
      ))}
    </ol>
  );
}
