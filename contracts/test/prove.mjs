// Test helper (forge ffi): builds a real Semaphore proof and prints it ABI encoded.
// usage: node test/prove.mjs <secret> <scope> <commitment,commitment,...>
import { Group } from "@semaphore-protocol/group";
import { Identity } from "@semaphore-protocol/identity";
import { generateProof } from "@semaphore-protocol/proof";
import { AbiCoder } from "ethers";

const [secret, scope, list] = process.argv.slice(2);

if (scope === undefined) {
  process.stdout.write(AbiCoder.defaultAbiCoder().encode(["uint256"], [new Identity(secret).commitment]));
  process.exit(0);
}

const group = new Group(list.split(",").map(BigInt));
const proof = await generateProof(new Identity(secret), group, 1n, BigInt(scope));
process.stdout.write(
  AbiCoder.defaultAbiCoder().encode(
    ["tuple(uint256,uint256,uint256,uint256,uint256,uint256[8])"],
    [[proof.merkleTreeDepth, proof.merkleTreeRoot, proof.nullifier, proof.message, proof.scope, proof.points]]
  )
);
process.exit(0);
