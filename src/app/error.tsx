"use client";

import Link from "next/link";

// Rendered inside the root layout when a page throws (for example when the
// database is unreachable), so the header, footer and legal links stay
// visible instead of a bare platform 500.
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="stack narrow" style={{ maxWidth: 560 }}>
      <h1 className="display display-section">Something went wrong on our side.</h1>
      <p className="muted">
        The page couldn&apos;t load. No payment is taken on this page, and a payment that already went
        through is still finalized by the signed webhook. Try again in a moment.
      </p>
      <div className="row-split">
        <button type="button" className="btn" onClick={() => reset()}>
          Try again
        </button>
        <Link href="/" className="btn">
          Back to the market
        </Link>
      </div>
      <p className="small muted">
        Still broken? Email <a href="mailto:social.official.me@gmail.com">social.official.me@gmail.com</a>.
      </p>
    </div>
  );
}
