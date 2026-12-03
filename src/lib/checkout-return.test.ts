import assert from "node:assert/strict";
import { test } from "node:test";
import { checkoutReturnView } from "./checkout-return.ts";

test("a consumed quote wins over any redirect status", () => {
  for (const p of [null, "succeeded", "failed", "cancelled"]) {
    assert.equal(checkoutReturnView("consumed", p).heading, "You hold the tag.");
  }
});

test("a terminal quote says refunded if charged, whatever the redirect says", () => {
  for (const q of ["stale", "expired", "cancelled"]) {
    for (const p of [null, "succeeded", "failed"]) {
      const v = checkoutReturnView(q, p);
      assert.equal(v.heading, "This quote is no longer valid.");
      assert.match(v.copy, new RegExp(`ended as ${q}`));
    }
  }
});

test("an open quote with a failed or cancelled redirect says the payment did not go through", () => {
  for (const p of ["failed", "cancelled"]) {
    const v = checkoutReturnView("checkout_created", p);
    assert.equal(v.heading, "Your payment did not go through.");
    assert.doesNotMatch(v.copy, /finalizes your takeover/);
  }
});

test("an open quote with a success or missing redirect status still waits for the webhook", () => {
  for (const p of [null, "succeeded", "processing", "anything"]) {
    assert.equal(checkoutReturnView("checkout_created", p).heading, "Finalizing…");
  }
});

test("an unknown or missing quote never waits forever on Finalizing", () => {
  for (const p of [null, "succeeded", "processing"]) {
    const v = checkoutReturnView(null, p);
    assert.equal(v.heading, "We can't find this checkout.");
    assert.doesNotMatch(v.copy, /finalizes your takeover/);
  }
  // A provider failure redirect is still answered plainly without a quote.
  assert.equal(checkoutReturnView(null, "failed").heading, "Your payment did not go through.");
});
