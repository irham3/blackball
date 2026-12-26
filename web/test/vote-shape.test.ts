import assert from "node:assert/strict";
import { after, test } from "node:test";
import { Identity } from "@semaphore-protocol/identity";
import { encodeFunctionData, size } from "viem";
import { launcherAbi } from "../src/abi.ts";
import { proveVeto, verifyVeto } from "../src/proof.ts";

// snarkjs keeps worker threads open after proving.
after(() => setImmediate(() => process.exit()));

for (const tickets of [10, 25]) {
  test(`with ${tickets} tickets, a vote looks the same from the first ticket to the last`, async () => {
    const identities = Array.from({ length: tickets }, (_, i) => new Identity(`ticket ${i}`));
    const commitments = identities.map((identity) => identity.commitment);
    const shapes = [];
    for (const i of [0, tickets - 2, tickets - 1]) {
      const proof = await proveVeto(identities[i], commitments, 7n);
      assert.ok(await verifyVeto(proof));
      const { merkleTreeDepth, merkleTreeRoot, message, scope } = proof;
      const bytes = size(encodeFunctionData({ abi: launcherAbi, functionName: "veto", args: [1n, proof] }));
      shapes.push({ merkleTreeDepth, merkleTreeRoot, message, scope, bytes });
    }
    assert.equal(shapes[0].merkleTreeDepth, BigInt(Math.ceil(Math.log2(tickets))));
    for (const shape of shapes) assert.deepEqual(shape, shapes[0]);
  });
}
