// What the checkout return page tells the buyer. Pure, so every combination of
// quote state and provider redirect status is unit-tested.

export type ReturnView = { heading: string; copy: string };

const TERMINAL = new Set(["stale", "expired", "cancelled"]);

/**
 * Decide the return-page message.
 *
 * `quoteStatus` comes from our database and is authoritative. `providerStatus`
 * is the `status` query parameter the payment provider appends to the redirect
 * URL. Anyone can edit a URL, so the parameter never decides money: it only
 * replaces the "Finalizing…" wait message when the quote is still open and the
 * provider said the payment failed. Before this, a declined card showed
 * "Finalizing… The signed webhook finalizes your takeover", which told the
 * buyer to wait for a takeover that could never happen.
 */
export function checkoutReturnView(quoteStatus: string | null, providerStatus: string | null): ReturnView {
  if (quoteStatus === "consumed") {
    return { heading: "You hold the tag.", copy: "Your payment settled and the takeover is recorded." };
  }
  if (quoteStatus && TERMINAL.has(quoteStatus)) {
    return {
      heading: "This quote is no longer valid.",
      copy: `This quote ended as ${quoteStatus}. If you were charged, the payment is refunded automatically. Get a fresh price on the domain page.`,
    };
  }
  if (providerStatus === "failed" || providerStatus === "cancelled") {
    return {
      heading: "Your payment did not go through.",
      copy: "The payment provider reported that this payment did not complete, so nothing changed on the tag. You can try again from the domain page while your quote is still valid.",
    };
  }
  if (quoteStatus === null) {
    // No quote id, or one that does not exist: nothing will ever finalize, so
    // do not tell the buyer to wait.
    return {
      heading: "We can't find this checkout.",
      copy: "This link doesn't match a quote. If you were charged for a quote that no longer exists, the payment is refunded automatically. Start again from the domain page, or contact support if a charge doesn't come back.",
    };
  }
  return {
    heading: "Finalizing…",
    copy: "We never treat this redirect as proof of payment. The signed webhook finalizes your takeover. Give it a few seconds, then check the domain page.",
  };
}
