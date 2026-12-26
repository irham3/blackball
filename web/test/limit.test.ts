import assert from "node:assert/strict";
import { test } from "node:test";
import { allowVisitor } from "../server/limit.ts";

test("a visitor gets five requests a minute, and others are not affected", () => {
  for (let i = 0; i < 5; i++) assert.equal(allowVisitor("a", i), true);
  assert.equal(allowVisitor("a", 1000), false);
  assert.equal(allowVisitor("b", 1000), true);
  assert.equal(allowVisitor("a", 60_005), true);
});
