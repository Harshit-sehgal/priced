import assert from "node:assert/strict";
import { test } from "node:test";
import { unclaimedSuggestions } from "./unclaimed.ts";

const famous = ["google.com", "openai.com", "github.com", "netflix.com"];

test("a held domain outside the loaded ranking is not offered as unclaimed", async () => {
  // google.com is held but ranks below the truncated top N, so it is not in `ranked`.
  const holders: Record<string, string | null> = { "google.com": "user-1", "openai.com": null, "github.com": null, "netflix.com": null };
  const out = await unclaimedSuggestions(famous, new Set(["openai.com"]), async (d) => holders[d] ?? null, 6);
  assert.deepEqual(out, ["github.com", "netflix.com"]);
});

test("a failed lookup drops the candidate instead of advertising it", async () => {
  const out = await unclaimedSuggestions(famous, new Set(), async (d) => {
    if (d === "github.com") throw new Error("datastore down");
    return null;
  }, 6);
  assert.deepEqual(out, ["google.com", "openai.com", "netflix.com"]);
});

test("the limit applies after the ownership check", async () => {
  const out = await unclaimedSuggestions(famous, new Set(), async (d) => (d === "google.com" ? "user-1" : null), 2);
  assert.deepEqual(out, ["openai.com", "github.com"]);
});
