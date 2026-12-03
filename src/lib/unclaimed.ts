/**
 * Famous domains the homepage offers for a $5 first claim. The ranking it is
 * given is truncated, so absence from the ranking does not prove a domain is
 * unclaimed: each remaining candidate's real holder is looked up first. A
 * failed lookup drops the candidate, because offering a held tag for $5 is
 * worse than offering one suggestion fewer.
 */
export async function unclaimedSuggestions(
  candidates: readonly string[],
  ranked: ReadonlySet<string>,
  holderOf: (domain: string) => Promise<string | null>,
  limit: number,
): Promise<string[]> {
  const pending = candidates.filter((d) => !ranked.has(d));
  const checked = await Promise.all(
    pending.map((d) => holderOf(d).then((holder) => (holder ? null : d)).catch(() => null)),
  );
  return checked.filter((d): d is string => d !== null).slice(0, limit);
}
