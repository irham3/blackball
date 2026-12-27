// Test helper (forge ffi): builds a real Semaphore proof and prints it ABI encoded.
// usage: node test/prove.mjs <secret> <scope> <commitment,commitment,...> [short]
// `short` keeps the ticket's own path length, as Semaphore does by default. The sale must refuse it.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Group } from "@semaphore-protocol/group";
import { Identity } from "@semaphore-protocol/identity";
import { generateProof } from "@semaphore-protocol/proof";
import { AbiCoder } from "ethers";

const [secret, scope, list, short] = process.argv.slice(2);

if (scope === undefined) {
  process.stdout.write(AbiCoder.defaultAbiCoder().encode(["uint256"], [new Identity(secret).commitment]));
  process.exit(0);
}

// Semaphore downloads its circuit to the temporary folder. Forge runs tests side by side, and one process would read
// the file another is still writing, so each gets a folder of its own.
const folder = mkdtempSync(join(tmpdir(), "blackball-proof-"));
process.env.TMPDIR = process.env.TEMP = folder;
process.on("exit", () => rmSync(folder, { recursive: true, force: true }));

const group = new Group(list.split(",").map(BigInt));
const proof = await generateProof(new Identity(secret), group, 1n, BigInt(scope), short ? undefined : group.depth);
process.stdout.write(
  AbiCoder.defaultAbiCoder().encode(
    ["tuple(uint256,uint256,uint256,uint256,uint256,uint256[8])"],
    [[proof.merkleTreeDepth, proof.merkleTreeRoot, proof.nullifier, proof.message, proof.scope, proof.points]]
  )
);
process.exit(0);
