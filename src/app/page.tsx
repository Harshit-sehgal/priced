import type { Metadata } from "next";
import Link from "next/link";
import { getDomains, listMarket, listReservedDomains, seedDemoMarket, type RepoDomain } from "@/lib/repo";
import { money, quoteFor } from "@/lib/game.ts";
import { SearchBar } from "@/components/SearchBar";
import { LiveRefresh } from "@/components/LiveRefresh";
import { evaluateDomain } from "@/lib/domains.ts";
import { unclaimedSuggestions } from "@/lib/unclaimed.ts";

export const metadata: Metadata = { alternates: { canonical: "/" } };

// Demo seed only runs when no production datastore is configured (§41).
seedDemoMarket([
  { domain: "google.com", holderHandle: "@indexfund", priceCents: 428000 },
  { domain: "x.com", holderHandle: "@timeline", priceCents: 231000 },
  { domain: "openai.com", holderHandle: "@latentspace", priceCents: 94000 },
  { domain: "apple.com", holderHandle: "@onebutton", priceCents: 72000 },
  { domain: "reddit.com", holderHandle: "@upvote", priceCents: 43000 },
  { domain: "linear.app", holderHandle: "@shipfast", priceCents: 10500 },
]);

export const dynamic = "force-dynamic";

// The homepage is one ranking. listMarket already orders it the way the
// product defines rank: highest price first, and on equal prices whoever
// claimed first. Unclaimed tags have no price paid, so they come last.
const RANKING_SIZE = 100;
const FAMOUS_UNCLAIMED = ["google.com", "openai.com", "apple.com", "x.com", "github.com", "netflix.com", "reddit.com", "wikipedia.org"];

function nextPriceCents(row: RepoDomain): number {
  return quoteFor({ domain: row.domain, holder: row.holderHandle, priceCents: row.priceCents, version: row.version, history: [] }).nextPriceCents;
}

function TopTile({ row, place }: { row: RepoDomain | undefined; place: 1 | 2 | 3 }) {
  if (!row) {
    return (
      <div className={`p${place}`} role="listitem">
        <div className="pt open">
          <div className="who">
            <div className="holder">Open</div>
            <div className="holds">Claim any tag to stand here.</div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={`p${place}`} role="listitem">
      <div className="pt">
        <div className="who">
          {/* The podium shows rank by size only; screen readers get it as text. */}
          <span className="sr-only">Rank {place}: </span>
          <div className="holder cell-holder">@{row.holderHandle}</div>
          <div className="holds">holds <Link href={`/domain/${row.domain}`}>{row.domain}</Link></div>
        </div>
        <div className="price">{money(row.priceCents)}</div>
        <Link href={`/domain/${row.domain}`} className="btn">Take it for {money(nextPriceCents(row))}</Link>
      </div>
    </div>
  );
}

export default async function Home() {
  const rows = await listMarket(RANKING_SIZE);
  const [first, second, third] = rows;
  const rest = rows.slice(3);
  const ranked = new Set(rows.map((r) => r.domain));
  // One batch read for the suggestions, plus the cached reserved list.
  const candidates = FAMOUS_UNCLAIMED.filter((d) => !ranked.has(d) && evaluateDomain(d).eligible);
  const [known, reserved] = candidates.length
    ? await Promise.all([getDomains(candidates).catch(() => null), listReservedDomains().catch(() => null)])
    : [[], new Set<string>()];
  const unclaimed = unclaimedSuggestions(
    candidates,
    {
      ranked,
      reserved: reserved ?? new Set<string>(),
      holders: known && reserved ? new Map(known.map((row) => [row.domain, row.holderUserId])) : null,
    },
    6,
  );

  return (
    <div className="stack-lg">
      <LiveRefresh />
      <section className="hero">
        <h1 className="display display-hero">How much is the internet worth?</h1>
        <p className="hero-sub">
          {first ? (
            <>
              <b>@{first.holderHandle}</b> paid <b>{money(first.priceCents)}</b> to sit at the top with{" "}
              <b>{first.domain}</b>. {money(nextPriceCents(first))} takes the spot. Not the actual domain, just the tag.
            </>
          ) : (
            <>Nobody has paid yet. The first $5 takes the top spot. Not the actual domain, just the tag.</>
          )}
        </p>
        <SearchBar />
      </section>

      <section className="stack" aria-labelledby="top-three">
        <h2 id="top-three" className="display display-section">Top three</h2>
        {/* Rank shows through size and height only: #2 · #1 · #3 on one baseline. */}
        <div className="podium" role="list" aria-label="Top three by price">
          <TopTile row={first} place={1} />
          <TopTile row={second} place={2} />
          <TopTile row={third} place={3} />
        </div>
      </section>

      {rest.length > 0 ? (
        <section className="stack" aria-labelledby="everyone-else">
          <h2 id="everyone-else" className="display display-section">Everyone else</h2>
          {/* list-style: none drops list semantics in Safari, so the role is explicit. */}
          <ol className="ranks" start={4} role="list">
            {rest.map((row, i) => (
              <li key={row.domain} className="rank-line">
                <span className="num"><span className="sr-only">Rank </span>{i + 4}</span>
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
          {rows.length === RANKING_SIZE ? (
            <p className="small muted" style={{ margin: 0 }}>Showing the top {RANKING_SIZE}. Search any domain to see its tag.</p>
          ) : null}
        </section>
      ) : null}

      {unclaimed.length > 0 ? (
        <section className="stack" aria-labelledby="unclaimed">
          <div className="row-split">
            <h2 id="unclaimed" className="display display-section">Unclaimed</h2>
            <span className="small muted">Nobody has paid yet · $5 to claim each</span>
          </div>
          <ul className="unclaimed-grid">
            {unclaimed.map((d) => (
              <li key={d} className="un">
                <Link href={`/domain/${d}`} className="dom">{d}</Link>
                <span className="nobody">Nobody yet</span>
                <Link href={`/domain/${d}`} className="btn btn-sm" aria-label={`Claim ${d} for $5`}>Claim for $5</Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="stack" aria-labelledby="how-it-works">
        <div className="row-split">
          <h2 id="how-it-works" className="display display-section">How it works</h2>
          <Link href="/about" className="small">Read the full explanation</Link>
        </div>
        <ol className="howto row">
          <li><strong>Find a tag.</strong><span>Search any domain. Unclaimed tags start at $5.</span></li>
          <li><strong>Pay the price.</strong><span>The minimum or more. You see your new rank before you pay.</span></li>
          <li><strong>Your name goes on it.</strong><span>On the tag and in the ranking, highest price first.</span></li>
          <li><strong>Until someone pays more.</strong><span>Then their name replaces yours. You get nothing back.</span></li>
        </ol>
      </section>

      <section className="notice">
        <strong>What am I buying?</strong> The right for this website to publicly show your handle
        on a domain&apos;s price tag until somebody pays more and takes it. No domain registration,
        no DNS, no equity, no affiliation. Previous holders get nothing.
      </section>
    </div>
  );
}
