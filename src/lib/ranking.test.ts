import assert from "node:assert/strict";
import test from "node:test";
import { MAX_RANKING_PAGE, parseRankingPage, rankingHref } from "./ranking.ts";

test("a missing page is page 1", () => {
  assert.equal(parseRankingPage(undefined), 1);
});

test("plain page numbers are accepted up to the cap", () => {
  assert.equal(parseRankingPage("1"), 1);
  assert.equal(parseRankingPage("2"), 2);
  assert.equal(parseRankingPage(String(MAX_RANKING_PAGE)), MAX_RANKING_PAGE);
});

test("anything that is not one plain page number is rejected", () => {
  for (const raw of ["0", "-1", "02", "2.0", "1e3", " 2", "two", "", String(MAX_RANKING_PAGE + 1), "99999"]) {
    assert.equal(parseRankingPage(raw), null, `page=${JSON.stringify(raw)} must be rejected`);
  }
  assert.equal(parseRankingPage(["1", "2"]), null, "a repeated page parameter is rejected");
});

test("page 1 links without a query string", () => {
  assert.equal(rankingHref(1), "/ranking");
  assert.equal(rankingHref(3), "/ranking?page=3");
});
