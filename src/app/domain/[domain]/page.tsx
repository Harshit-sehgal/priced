import type { Metadata } from "next";
import Link from "next/link";
import { money, quoteFor } from "@/lib/game.ts";
import { getDomain, getDomainForDisplay, getProfileByHandle, getSale, isDomainReserved, listMarket, listSalesForDomain, type RepoDomain } from "@/lib/repo";
import { OfferBox } from "@/components/OfferBox";
import { NowTile } from "@/components/NowTile";
import { PriceRule } from "@/components/PriceRule";
import { nowMs } from "@/lib/time.ts";
import { ShareButtons } from "@/components/ShareButtons";
import { HistoryLedger } from "@/components/HistoryLedger";
import { SearchBar } from "@/components/SearchBar";
import { LiveRefresh } from "@/components/LiveRefresh";
import { HolderCta } from "@/components/HolderCta";
import { holderCtaVisible } from "@/lib/cta";
import { persistViewEvent } from "@/lib/view-events";
import { safeDecodeURIComponent } from "@/lib/navigation";
import { demoViewer, getSessionUser, isAuthConfigured } from "@/lib/auth";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ domain: string }> };

// Show where a holder CTA really goes, since its label is free text.
function ctaHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return "an external site";
  }
}

// Visitor-facing wording for evaluateDomain() rejection codes.
const REJECTION_COPY: Record<string, string> = {
  empty: "There's nothing to price there.",
  too_long: "That's longer than any real domain can be.",
  idn_not_supported: "Non-Latin (internationalized) domains aren't supported yet.",
  ip_address: "IP addresses don't get price tags. Only domain names do.",
  localhost: "Local and private hostnames can't be priced.",
  malformed: "That doesn't look like a domain. Try something like google.com.",
  unsupported_suffix: "That ending isn't a public domain suffix we can price.",
};

// Provenance ledger page size. The ledger is labelled truncated when the slice
// is full, so its totals and "oldest" line are never presented as all-time.
const LEDGER_PAGE_SIZE = 30;

// How much of the ranking the page loads to place this tag and a new offer.
// Same window as the homepage ranking; beyond it the page says "below #N"
// instead of reading the whole market on every view and live refresh.
const RANK_WINDOW = 100;

async function loadDomain(raw: string): Promise<{ canonical: string | null; reason: string; row: RepoDomain | null; sales: Awaited<ReturnType<typeof listSalesForDomain>> }> {
  const { evaluateDomain } = await import("@/lib/domains.ts");
  const evalResult = evaluateDomain(safeDecodeURIComponent(raw));
  if (!evalResult.eligible || !evalResult.canonicalDomain) {
    // Reserved domains have a canonical form but are ineligible — surface them
    // as a dedicated "unavailable" state instead of the generic error page.
    // Display reads are tolerant, so a domain reserved AFTER it had sales still
    // shows its immutable ledger (strict reads throw for reserved tags).
    if (evalResult.reason === "reserved" && evalResult.canonicalDomain) {
      const canonical = evalResult.canonicalDomain;
      const [row, sales] = await Promise.all([
        getDomainForDisplay(canonical),
        listSalesForDomain(canonical, LEDGER_PAGE_SIZE),
      ]);
      return { canonical, reason: "reserved", row, sales };
    }
    return { canonical: null, reason: evalResult.reason, row: null, sales: [] };
  }
  const canonical = evalResult.canonicalDomain;
  // DB-backed reserved check: domains in reserved_domains must surface as
  // unavailable (no CTA, noindex). Keep holder/history visible when the
  // domain was reserved after sales existed, so the ledger stays honest.
  const [reservedInDb, row, sales] = await Promise.all([
    isDomainReserved(canonical),
    getDomain(canonical),
    listSalesForDomain(canonical, LEDGER_PAGE_SIZE),
  ]);
  if (reservedInDb) {
    return { canonical, reason: "reserved", row, sales };
  }
  return { canonical, reason: evalResult.reason, row, sales };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { domain } = await params;
  const { canonical, reason, row } = await loadDomain(domain);
  if (!canonical) return { title: "Unknown domain", robots: { index: false, follow: true } };
  if (reason === "reserved") {
    return {
      title: `${canonical} is reserved`,
      description: `${canonical} is reserved by the operator and cannot be claimed on BidMore.`,
      robots: { index: false, follow: true },
    };
  }
  if (!row || !row.holderUserId) {
    return {
      title: `${canonical} is unclaimed · $5 first claim`,
      description: `Nobody holds ${canonical}'s tag on BidMore yet. First claim costs $5.`,
      // Empty generated pages stay out of the index (§38).
      robots: { index: false, follow: true },
    };
  }
  return {
    title: `${canonical} is ${money(row.priceCents)} · held by @${row.holderHandle}`,
    description: `@${row.holderHandle} currently holds the ${canonical} tag on BidMore for ${money(row.priceCents)}. Not the actual domain.`,
    alternates: { canonical: `/domain/${canonical}` },
  };
}

export default async function DomainPage({ params, searchParams }: Params & { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { domain } = await params;
  const { canonical, reason, row, sales } = await loadDomain(domain);

  if (!canonical) {
    return (
      <div className="stack">
        <h1 className="display display-section">That&apos;s not a domain we can price.</h1>
        <p className="muted" style={{ margin: 0, overflowWrap: "anywhere" }}>
          <span className="mono">&ldquo;{safeDecodeURIComponent(domain).slice(0, 80)}&rdquo;</span>{" "}
          {REJECTION_COPY[reason] ?? REJECTION_COPY.malformed}
        </p>
        <SearchBar />
        <Link href="/" className="btn" style={{ alignSelf: "flex-start" }}>Back to the market</Link>
      </div>
    );
  }

  const unclaimed = !row || !row.holderUserId;
  const reserved = reason === "reserved";
  const latestSale = sales[0];
  const shareSaleId = !unclaimed && !reserved && latestSale &&
    latestSale.buyerUserId === row?.holderUserId && latestSale.domainVersion === row?.version
    ? latestSale.id
    : null;
  if (!reserved && searchParams) {
    const sp = await searchParams;
    if (sp.via === "share" || sp.via === "x") {
      const sourceSaleId = typeof sp.shareSaleId === "string" ? sp.shareSaleId : null;
      const sourceSale = sourceSaleId ? await getSale(sourceSaleId).catch(() => null) : null;
      if (!sourceSaleId || sourceSale?.domain === canonical) {
        const attributedSale = sourceSale?.domain === canonical ? sourceSale : null;
        await persistViewEvent({
          event: "share_visit",
          resource: `domain:${canonical}${attributedSale ? `:sale:${attributedSale.id}` : ""}`,
          domain: canonical,
          handle: attributedSale?.buyerHandle ?? null,
          props: { via: String(sp.via), ...(attributedSale ? { saleId: attributedSale.id } : {}) },
        });
      }
    }
  }
  // Holder analytics input: a claimed, non-reserved tag render counts as a
  // tag view (best-effort, never blocks render). persistViewEvent drops bot
  // traffic and collapses repeat (IP, domain) renders — including every
  // LiveRefresh-driven re-render — into one row per dedup window.
  if (!unclaimed && !reserved) {
    await persistViewEvent({
      event: "tag_viewed",
      resource: `domain:${canonical}`,
      domain: canonical,
      handle: row?.holderHandle ?? null,
    });
  }
  // Holder's public CTA (bio/CTA live on the profile; shown here so a
  // holding actually generates exposure for its holder). Suspension hides the
  // profile page, so holderCtaVisible() hides the profile's outbound CTA here
  // too. The handle itself stays visible: holdings are ledger truth.
  const [holderProfile, viewer, market] = await Promise.all([
    !unclaimed && row?.holderHandle
      ? getProfileByHandle(row.holderHandle).catch(() => null)
      : Promise.resolve(null),
    !unclaimed && !reserved
      ? (isAuthConfigured ? getSessionUser().catch(() => null) : Promise.resolve(demoViewer().user))
      : Promise.resolve(null),
    reserved ? Promise.resolve(null) : listMarket(RANK_WINDOW).catch(() => null),
  ]);
  const youHold = !!viewer && !unclaimed && viewer.id === row?.holderUserId;
  const canShare = !!shareSaleId && youHold;
  const quote = quoteFor({
    domain: canonical,
    holder: row?.holderHandle ?? null,
    priceCents: row?.priceCents ?? 0,
    version: row?.version ?? 0,
    history: [],
  });

  // Rank is said once, as "#n of N", in listMarket's order: highest price
  // first, equal prices by the tag's first claim. Beyond the loaded window the exact place
  // is unknown, so the page says so instead of guessing.
  // A failed ranking read shows no rank at all, never a wrong one.
  const windowFull = !!market && market.length >= RANK_WINDOW;
  const place = market ? market.findIndex((m) => m.domain === canonical) : -1;
  const currentRankLabel = unclaimed || !market
    ? null
    : place >= 0
      ? `#${place + 1}${windowFull ? "" : ` of ${market.length}`}`
      : `below #${RANK_WINDOW}`;
  const otherPricesCents = market ? market.filter((m) => m.domain !== canonical).map((m) => m.priceCents) : null;
  // claimed_at is the tag's first-ever claim, so time held comes from the
  // sale that made the current holder the holder.
  const holderSince = !unclaimed && latestSale && latestSale.buyerUserId === row?.holderUserId ? latestSale.createdAt : null;
  const heldDays = holderSince ? Math.max(0, Math.floor((nowMs() - Date.parse(holderSince)) / 86_400_000)) : null;
  const salesLabel = `${sales.length}${sales.length >= LEDGER_PAGE_SIZE ? "+" : ""} ${sales.length === 1 ? "sale" : "sales"}`;

  return (
    <div className="stack-lg">
      <LiveRefresh />
      <section className="stack-md">
        <div className="page-head">
          <h1 className="display display-domain">{canonical}</h1>
          {reserved ? null : (
            <div className="tag-meta">
              {unclaimed ? (
                <><span className="key">Unranked</span><span>Never held</span></>
              ) : (
                <>
                  {currentRankLabel ? <span className="key">{currentRankLabel}</span> : null}
                  {heldDays != null ? <span>{heldDays === 0 ? "Held since today" : `Held for ${heldDays} ${heldDays === 1 ? "day" : "days"}`}</span> : null}
                  <span>{salesLabel}</span>
                </>
              )}
            </div>
          )}
          {!reserved && unclaimed ? (
            <p className="muted" style={{ margin: 0 }}>Nobody holds this tag yet. The first offer sets its price.</p>
          ) : null}
        </div>

        {reserved ? (
          <div className="panel">
            <div className="panel-header">
              <span className="eyebrow">Unavailable</span>
              <span className="small muted">operator-reserved</span>
            </div>
            <div className="panel-body stack">
              <p className="muted" style={{ margin: 0 }}>
                This tag has been reserved by the operator and cannot be claimed. Impersonation and sensitive
                identity domains are permanently held off-market.
              </p>
            </div>
          </div>
        ) : (
          <>
            {youHold ? (
              <>
                <NowTile
                  domain={canonical}
                  holderHandle={row!.holderHandle}
                  priceCents={row!.priceCents}
                  minimumClaimCents={quote.nextPriceCents}
                />
                <div className="you-hold">
                  <p>
                    <strong>You hold this tag.</strong>{" "}
                    <span className="muted">
                      Anyone who wants it now has to pay at least {money(quote.nextPriceCents)}. You can&apos;t outbid yourself.
                    </span>
                  </p>
                  {canShare ? (
                    <ShareButtons
                      domain={canonical}
                      priceCents={row!.priceCents}
                      handle={row!.holderHandle}
                      shareSaleId={shareSaleId}
                    />
                  ) : null}
                </div>
              </>
            ) : (
              <OfferBox
                domain={canonical}
                kind={unclaimed ? "claim" : "takeover"}
                minimumCents={quote.nextPriceCents}
                holderHandle={unclaimed ? null : row!.holderHandle}
                priceCents={unclaimed ? 0 : row!.priceCents}
                otherPricesCents={otherPricesCents}
                windowFull={windowFull}
              />
            )}

            {!unclaimed && holderCtaVisible(holderProfile) && holderProfile?.ctaLabel && holderProfile?.ctaUrl ? (
              <div className="stack" style={{ gap: "var(--space-1)" }}>
                <HolderCta label={holderProfile.ctaLabel} url={holderProfile.ctaUrl} handle={holderProfile.handle} />
                <span className="small muted" style={{ overflowWrap: "anywhere" }}>
                  goes to <span className="mono">{ctaHost(holderProfile.ctaUrl)}</span> · the
                  holder&apos;s link, not {canonical}&apos;s
                </span>
              </div>
            ) : null}

            {unclaimed ? null : (
              <PriceRule
                currentCents={quote.currentPriceCents}
                floorCents={quote.minimumIncrementCents}
                percentCents={quote.percentIncrementCents}
                nextCents={quote.nextPriceCents}
              />
            )}
          </>
        )}
      </section>

      {reserved && sales.length === 0 ? null : (
        <section className="stack">
          <h2 className="display display-section">Tag history</h2>
          <HistoryLedger sales={sales} truncated={sales.length >= LEDGER_PAGE_SIZE} />
        </section>
      )}

      {reserved ? null : <section className="notice">
        <strong>What is this?</strong> A paid ranking platform. Paying an accepted offer makes this
        website show your handle on{` ${canonical}'s`} price tag until someone pays a higher offer.
        You are not buying the domain, the website, or anything it represents.
      </section>}
    </div>
  );
}
