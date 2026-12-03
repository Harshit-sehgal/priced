"use client";

import Link from "next/link";

// Last-resort boundary for errors in the root layout itself. It replaces the
// whole document, so it carries its own <html>/<body> and plain styles.
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", maxWidth: 560, margin: "15vh auto", padding: "0 1.5rem", lineHeight: 1.5 }}>
        <h1>Priced is having trouble right now.</h1>
        <p>
          No payment is taken on this page, and a payment that already went through is still finalized by
          the signed webhook. Try again in a moment.
        </p>
        <p>
          <button type="button" onClick={() => reset()}>
            Try again
          </button>{" "}
          <Link href="/">Back to the market</Link>
        </p>
        <p>
          Still broken? Email <a href="mailto:social.official.me@gmail.com">social.official.me@gmail.com</a>.
        </p>
      </body>
    </html>
  );
}
