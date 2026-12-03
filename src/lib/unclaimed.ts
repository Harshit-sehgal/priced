/**
 * Famous domains the homepage offers for a $5 first claim.
 *
 * The ranking the page loads is truncated, so absence from it does not prove
 * a domain is unclaimed. A candidate is offered only when the datastore read
 * shows it has no holder, and it is not on the operator's reserved list. When
 * the read itself failed (`holders` is null), nothing is offered: offering a
 * held or reserved tag for $5 is worse than offering no suggestion.
 */
export function unclaimedSuggestions(
  candidates: readonly string[],
  input: {
    ranked: ReadonlySet<string>;
    reserved: ReadonlySet<string>;
    /** domain → holder id (null when unheld) for every candidate the datastore knows; null when the read failed. */
    holders: ReadonlyMap<string, string | null> | null;
  },
  limit: number,
): string[] {
  if (!input.holders) return [];
  const holders = input.holders;
  return candidates
    .filter((d) => !input.ranked.has(d) && !input.reserved.has(d) && !holders.get(d))
    .slice(0, limit);
}
