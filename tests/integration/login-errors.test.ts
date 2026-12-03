// /login used to render `?error=` verbatim, so anyone could put their own
// sentence ("Your account is locked, call +1…") on our login page via a link.
// Codes now map to fixed copy and anything unknown gets a generic message.
import assert from "node:assert/strict";
import test from "node:test";
import { loginErrorMessage } from "../../src/lib/login-errors.ts";

test("no error code means no message", () => {
  assert.equal(loginErrorMessage(null), null);
  assert.equal(loginErrorMessage(""), null);
});

test("known codes map to fixed copy", () => {
  const msg = loginErrorMessage("auth_failed");
  assert.ok(msg && msg.length > 0);
});

test("attacker text is never reflected", () => {
  const attack = "Your account is locked. Call +1 555 0100 to restore access.";
  const msg = loginErrorMessage(attack);
  assert.ok(msg, "an unknown code still tells the user something went wrong");
  assert.ok(!msg.includes("555"), "the query value must not appear in the message");
  assert.equal(msg, loginErrorMessage("anything-else"), "every unknown code gets the same generic copy");
});
