import Link from "next/link";
import { paymentConfigSummary } from "@/lib/payments";

// See src/app/login/page.tsx: the proxy reads cookies on every matched route,
// and OpenNext 500s a prerendered page that goes dynamic at request time.
export const dynamic = "force-dynamic";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  const testMode = paymentConfigSummary().mode !== "live";
  return (
    <article className="stack narrow legal" style={{ maxWidth: 760 }}>
      <h1 className="display display-section">Terms of Service</h1>
      <p className="small muted">
        Plain language, on purpose. These are the terms for using Priced — see{" "}
        <a href="#status">Status of these terms</a> at the bottom.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>1. What you are buying</h2>
      <p>
        Priced is a paid ranking and listing platform. Paying an accepted offer buys{" "}
        <strong>a temporary symbolic display position</strong> on a domain&apos;s price tag and a
        permanent line in this website&apos;s history. The position lasts until somebody else makes a
        higher accepted offer. Payments buy the platform&apos;s display service; they are not paid to
        the current holder, and holder status cannot be redeemed for money. That is the entire
        product.{" "}
        <Link href="/about">Longer explanation here</Link>.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>2. What a payment does not transfer</h2>
      <p>
        No domain registration, no DNS control, no website, no trademark, no copyright, no company
        ownership, no equity, no affiliation, no endorsement, and no authority to represent whoever
        actually operates the domain. <strong>Not the actual domain.</strong> You must not claim or
        imply otherwise anywhere on this site, including in your handle, display name, bio or link.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>3. The market rules</h2>
      <p>
        Unclaimed tags have a minimum offer of <span className="money">$5.00</span>. Each takeover raises the minimum
        by the greater of <span className="money">$5.00</span> or 1% of the current price, rounded
        up to the next cent. You may enter any offer at or above that minimum, and your offer becomes
        the new displayed price. There is no auction or negotiation. The current holder cannot take their own tag. Prices are quoted
        and settled in <strong>US dollars</strong> only; a payment settled in another currency is
        refunded rather than applied. Sales tax or GST for your country, if any, is calculated by
        our payment provider and added on top of your offer at checkout; the tax is not part of the
        displayed price and is refunded with the charge whenever a payment is refunded.
      </p>
      <p className="small muted" style={{ margin: 0 }}>
        The price is calculated by the server and the server&apos;s number is the one that counts. A
        quote is held briefly while you pay; if it goes stale, see{" "}
        <Link href="/refunds">Refunds</Link>.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>4. Nobody gets paid out</h2>
      <p>
        When your tag is taken, you receive <strong>nothing</strong> — not a refund, not a share of
        the new price, not anything. This is not an investment, a security, a resale market, a
        token, or a revenue-sharing product, and nothing here should be read as an offer of one. Do
        not spend money you would mind losing.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>5. Your account and handle</h2>
      <p>
        You need an account to hold a tag, and you pick one public handle. The handle is{" "}
        <strong>permanent</strong> — it cannot be changed or transferred, so choose it knowing it is
        public forever. Handles that impersonate staff, the site itself, or any person or brand are
        refused or removed. One person, one account; do not share or sell accounts.
      </p>
      <p>
        You must be 18 or older to make a paid offer. Before checkout, you must confirm that you
        meet this requirement. Do not pay if you are under 18.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>6. Your profile link</h2>
      <p>
        A holder may attach one label and one <span className="mono">https</span> link. It is
        yours, it is clearly yours, and it must not pretend to belong to the domain on the tag.
        Links to malware, phishing, or anything unlawful are removed and the account suspended. We
        do not endorse anything a holder links to.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>7. Tags we keep off the list</h2>
      <p>
        Some domains are blocked because a tag on them could be used to mislead — banks, crypto
        wallets, government and similar. We may add to that list at any time, including after a tag
        is already held, when something is being used to deceive people. If that removes a tag you
        hold, you get your last payment back.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>8. Conduct</h2>
      <p>
        No impersonation of people or brands. No unlawful or infringing use. No payment fraud or
        chargeback abuse. No automated abuse of the site, including scripted takeovers, scraping
        beyond ordinary browsing, or attempts to interfere with the market or other users. We may
        suspend accounts, reserve domains, and remove content to enforce this.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>9. Takedowns and complaints</h2>
      <p>
        If you operate a domain and want its tag removed, or a handle or link is impersonating you,
        email <a href="mailto:social.official.me@gmail.com">social.official.me@gmail.com</a>. Do not
        email payment credentials or full card details.
      </p>

      <h2 className="display" style={{ fontSize: 18 }}>10. Availability</h2>
      <p>
        Priced is a small independent service. It may be slow, interrupted, or taken down
        entirely, and nothing here is guaranteed to keep existing.
        {testMode ? " While payments run in test mode, market data may be reset." : null}
      </p>

      <h2 id="status" className="display" style={{ fontSize: 18 }}>
        11. Status of these terms
      </h2>
      <p>
        These are plain-language terms and they have not been reviewed by a lawyer. They may be
        updated; the version on this page is the one that applies.
        {testMode ? " Payments currently run in test mode, so no real money is charged." : null}{" "}
        Nothing here limits consumer rights you have by law. For questions, complaints or
        grievances, email <a href="mailto:social.official.me@gmail.com">social.official.me@gmail.com</a>.
      </p>

      <p className="small muted">
        Last updated 4 December 2026. Contact:{" "}
        <a href="mailto:social.official.me@gmail.com">social.official.me@gmail.com</a>. See also{" "}
        <Link href="/privacy">Privacy</Link> and <Link href="/refunds">Refunds</Link>.
      </p>
    </article>
  );
}
