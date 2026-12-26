import type { Identity } from "@semaphore-protocol/identity";
import { decodeProof, encodeProof, type VetoProof } from "./proof-format.ts";

export const VETO_MESSAGE = 1n;

/** The prover is large, so it is only downloaded when someone actually vetoes. */
export async function proveVeto(identity: Identity, commitments: readonly bigint[], scope: bigint): Promise<VetoProof> {
  const [{ Group }, { generateProof }] = await Promise.all([
    import("@semaphore-protocol/group"),
    import("@semaphore-protocol/proof"),
  ]);
  const group = new Group([...commitments]);
  // Late tickets have a shorter path to the root. Without the full depth, the proof would show it.
  const depth = Math.max(1, group.depth);
  const proof = await generateProof(identity, group, VETO_MESSAGE, scope, depth);
  return decodeProof(JSON.stringify(proof));
}

/** Checks a proof in the browser, against the same verification key the contract uses. */
export async function verifyVeto(proof: VetoProof): Promise<boolean> {
  const { verifyProof } = await import("@semaphore-protocol/proof");
  const json = JSON.parse(encodeProof(proof)) as Parameters<typeof verifyProof>[0];
  return verifyProof({ ...json, merkleTreeDepth: Number(proof.merkleTreeDepth) });
}
