import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listMarketPage, RANKING_PAGE_SIZE } from "@/lib/repo";
import { RankList } from "@/components/RankList";
import { parseRankingPage, rankingHref } from "@/lib/ranking.ts";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = parseRankingPage((await searchParams).page) ?? 1;
  return {
    title: page > 1 ? `Full ranking, page ${page}` : "Full ranking",
    description: "Every held tag on BidMore, highest price first.",
    alternates: { canonical: rankingHref(page) },
  };
}

/**
 * Every held tag, in the same order as the home page: highest price first,
 * and on equal prices whoever claimed first. 100 rows per page; rank numbers
 * run on from page to page.
 */
export default async function RankingPage({ searchParams }: Props) {
  const page = parseRankingPage((await searchParams).page);
  if (page === null) notFound();
  const offset = (page - 1) * RANKING_PAGE_SIZE;
  const { rows, hasMore } = await listMarketPage(offset, RANKING_PAGE_SIZE);
  // Past the last row there is nothing to show; a 404 keeps empty pages out of
  // the index. Page 1 always renders, even for an empty market.
  if (rows.length === 0 && page > 1) notFound();

  const firstRank = offset + 1;
  const lastRank = offset + rows.length;

  return (
    <div className="stack-lg">
      <section className="page-head">
        <h1 className="display display-section">Full ranking</h1>
        <p className="muted" style={{ margin: 0 }}>
          Every held tag, highest price first. On equal prices, the tag claimed first ranks higher.
        </p>
      </section>

      {rows.length === 0 ? (
        <section className="card stack">
          <p style={{ margin: 0 }}>Nobody has paid yet. The first $5 takes the top spot.</p>
          <Link href="/" className="btn">Back to the market</Link>
        </section>
      ) : (
        <section className="stack" aria-labelledby="ranking-range">
          <h2 id="ranking-range" className="small muted" style={{ margin: 0 }}>
            Ranks {firstRank} to {lastRank}
          </h2>
          <RankList rows={rows} firstRank={firstRank} />
        </section>
      )}

      {page > 1 || hasMore ? (
        <nav className="pager" aria-label="Ranking pages">
          {page > 1 ? (
            <Link href={rankingHref(page - 1)} className="btn" rel="prev">Previous {RANKING_PAGE_SIZE}</Link>
          ) : <span />}
          <span className="small muted">Page {page}</span>
          {hasMore ? (
            <Link href={rankingHref(page + 1)} className="btn" rel="next">Next {RANKING_PAGE_SIZE}</Link>
          ) : <span />}
        </nav>
      ) : null}
    </div>
  );
}
