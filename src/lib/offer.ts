// Pure helpers for the offer box on the tag page. The server still decides
// the minimum and re-checks every offer; these only shape what the page shows.

/** Accept what people naturally type: "$5", "4,322.80", " 10 ". Returns integer cents or null. */
export function parseAmountCents(input: string): number | null {
  const value = input.trim().replace(/^\$\s*/, "").replace(/,/g, "");
  if (!/^\d+(?:\.\d{0,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

/**
 * The rank an offer would reach, as a label. Equal prices rank by the tag's
 * first claim, and the tags already on the board were claimed earlier, so they
 * keep their place above an equal offer: for a takeover of an older tag this
 * is conservative (the real place can be higher, never lower).
 *
 * `otherPricesCents` holds every other ranked tag in the loaded window. When
 * the window was full, tags below it are unknown, so an offer below every
 * loaded price can only be described as "below #N".
 */
export function rankForOffer(offerCents: number, otherPricesCents: readonly number[], windowFull: boolean): string {
  const above = otherPricesCents.filter((p) => p >= offerCents).length;
  if (windowFull && above >= otherPricesCents.length) return `below #${otherPricesCents.length}`;
  return windowFull ? `#${above + 1}` : `#${above + 1} of ${otherPricesCents.length + 1}`;
}

/**
 * Text for a quote request that failed with no specific error code.
 *
 * WHY status-based: before this, the box showed the raw server or platform
 * string (for example "quote failed (503)" when the hosting platform rejected
 * the request), which tells a buyer nothing about what to do next.
 */
export function quoteErrorMessage(status: number): string {
  if (status === 429) return "Too many attempts. Wait a minute, then try again.";
  if (status >= 500) return "The site is busy right now. Wait a moment, then try again.";
  return "We could not prepare your offer. Reload the page, then try again.";
}

/**
 * The message shown for a failed client request. A thrown TypeError from
 * fetch means the request never got an answer (offline, DNS, blocked), and
 * its browser text ("Failed to fetch", "Load failed") means nothing to a buyer.
 */
export function userFacingError(e: unknown, fallback: string): string {
  if (e instanceof TypeError) return "We couldn't reach Priced. Check your connection, then try again.";
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}
