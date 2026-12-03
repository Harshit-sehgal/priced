import assert from "node:assert/strict";
import { test } from "node:test";
import { unclaimedSuggestions } from "./unclaimed.ts";

const famous = ["google.com", "openai.com", "github.com", "netflix.com", "x.com"];
const none = new Set<string>();

test("a held domain outside the loaded ranking is not offered as unclaimed", () => {
  // google.com is held but ranks below the truncated top N, so it is not in `ranked`.
  const holders = new Map([["google.com", "user-1"], ["github.com", null]]);
  const out = unclaimedSuggestions(famous, { ranked: new Set(["openai.com"]), reserved: none, holders }, 6);
  assert.deepEqual(out, ["github.com", "netflix.com", "x.com"]);
});

test("an operator-reserved domain is never offered", () => {
  const out = unclaimedSuggestions(famous, { ranked: none, reserved: new Set(["x.com", "openai.com"]), holders: new Map() }, 6);
  assert.deepEqual(out, ["google.com", "github.com", "netflix.com"]);
});

test("a failed ownership read offers nothing instead of guessing", () => {
  assert.deepEqual(unclaimedSuggestions(famous, { ranked: none, reserved: none, holders: null }, 6), []);
});

test("the limit applies after every check", () => {
  const holders = new Map([["google.com", "user-1"]]);
  assert.deepEqual(unclaimedSuggestions(famous, { ranked: none, reserved: none, holders }, 2), ["openai.com", "github.com"]);
});
