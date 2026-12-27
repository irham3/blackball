import assert from "node:assert/strict";
import { test } from "node:test";
import { getContractAddress, keccak256 } from "viem";
import { decodeProof, encodeProof } from "../src/proof-format.ts";
import { cloneInitCode, mineSalt } from "../src/salt.ts";

test("mined salt gives a token address ending in 7777", async () => {
  const portal = "0x000042108465206185A077Edc3F3fd2b49060000";
  const impl = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
  const salt = await mineSalt(portal, impl);
  const token = getContractAddress({ opcode: "CREATE2", from: portal, salt, bytecodeHash: keccak256(cloneInitCode(impl)) });
  assert.ok(token.endsWith("7777"));
});

test("a proof survives the trip to the relayer and junk is rejected", () => {
  const proof = decodeProof(
    JSON.stringify({ merkleTreeDepth: 3, merkleTreeRoot: "5", nullifier: "6", message: "1", scope: "7", points: Array(8).fill("9") }),
  );
  assert.deepEqual(decodeProof(encodeProof(proof)), proof);
  for (const junk of ['{"points":[]}', "garbage", "null", encodeProof(proof).replace('"6"', '"x"')]) {
    assert.throws(() => decodeProof(junk), /not a whole vote/);
  };
});
