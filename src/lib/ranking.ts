/**
 * Page numbers for /ranking. The page reads every row above it (see
 * collectRankedPage), so the deepest page is capped to bound one request.
 */
export const MAX_RANKING_PAGE = 1000;

/**
 * Parse the `page` query value. A missing value is page 1. Only a plain
 * decimal integer from 1 to MAX_RANKING_PAGE is accepted ("2", not "02",
 * "2.0", "-1" or "1e3"); anything else returns null so the route can 404
 * instead of rendering a duplicate of page 1 under another URL.
 */
export function parseRankingPage(raw: string | string[] | undefined): number | null {
  if (raw === undefined) return 1;
  if (Array.isArray(raw)) return null;
  if (!/^[1-9][0-9]{0,3}$/.test(raw)) return null;
  const page = Number(raw);
  return page <= MAX_RANKING_PAGE ? page : null;
}

/** Link to a ranking page. Page 1 has no query string, so it has one URL. */
export function rankingHref(page: number): string {
  return page <= 1 ? "/ranking" : `/ranking?page=${page}`;
}
