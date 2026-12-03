import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAmountCents, quoteErrorMessage, rankForOffer, userFacingError } from "./offer.ts";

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

test("quote errors never show a raw status code", () => {
  assert.match(quoteErrorMessage(429), /Too many attempts/);
  assert.match(quoteErrorMessage(500), /busy/);
  assert.match(quoteErrorMessage(503), /busy/);
  assert.match(quoteErrorMessage(400), /could not prepare/);
  for (const s of [400, 413, 415, 429, 500, 502, 503]) assert.doesNotMatch(quoteErrorMessage(s), /\d{3}/);
});

test("a network failure is explained in plain words, not as 'Failed to fetch'", () => {
  for (const e of [new TypeError("Failed to fetch"), new TypeError("NetworkError when attempting to fetch resource."), new TypeError("Load failed")]) {
    const msg = userFacingError(e, "fallback");
    assert.doesNotMatch(msg, /fetch|Load failed/i);
    assert.match(msg, /connection/i);
  }
  assert.equal(userFacingError(new Error("Your offer must be at least $5.00."), "fallback"), "Your offer must be at least $5.00.");
  assert.equal(userFacingError("weird", "fallback"), "fallback");
});
