import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmountCents, rankForOffer } from "./offer.ts";

test("parses what people type into integer cents", () => {
  assert.equal(parseAmountCents("$5"), 500);
  assert.equal(parseAmountCents("4,322.80"), 432280);
  assert.equal(parseAmountCents(" 10 "), 1000);
  assert.equal(parseAmountCents("12.5"), 1250);
  assert.equal(parseAmountCents("abc"), null);
  assert.equal(parseAmountCents("0"), null);
  assert.equal(parseAmountCents("1.234"), null);
});

test("an equal price ranks below the tag already on the board", () => {
  assert.equal(rankForOffer(500, [1500, 500], false), "#3 of 3");
  assert.equal(rankForOffer(2000, [500], false), "#1 of 2");
});

test("a full window never states a rank it cannot know", () => {
  const others = Array.from({ length: 99 }, (_, i) => 100_000 - i * 100); // the tag itself was #100
  assert.equal(rankForOffer(1, others, true), "below #99");
  assert.equal(rankForOffer(100_000, others, true), "#2");
});
