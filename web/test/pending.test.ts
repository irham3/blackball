import assert from "node:assert/strict";
import { test } from "node:test";
import { readPending } from "../src/pending.ts";

const sent = { hash: `0x${"ab".repeat(32)}`, label: "Your tickets", sentAt: 1 };

test("a sent transaction is read back, and anything else in storage is ignored", () => {
  assert.deepEqual(readPending(JSON.stringify(sent)), sent);
  for (const text of [undefined, "{broken", "null", "[]", JSON.stringify({ ...sent, hash: "0x12" }), JSON.stringify({ ...sent, sentAt: "1" })]) {
    assert.equal(readPending(text), undefined);
  }
});
