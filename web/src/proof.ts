import type { Identity } from "@semaphore-protocol/identity";

export const VETO_MESSAGE = 1n;

export interface VetoProof {
  merkleTreeDepth: bigint;
  merkleTreeRoot: bigint;
  nullifier: bigint;
  message: bigint;
  scope: bigint;
  points: readonly [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint];
}

/** The prover is large, so it is only downloaded when someone actually vetoes. */
export async function proveVeto(identity: Identity, commitments: readonly bigint[], scope: bigint): Promise<VetoProof> {
  const [{ Group }, { generateProof }] = await Promise.all([
    import("@semaphore-protocol/group"),
    import("@semaphore-protocol/proof"),
  ]);
  const proof = await generateProof(identity, new Group([...commitments]), VETO_MESSAGE, scope);
  return decodeProof(JSON.stringify(proof));
}

/** Checks a proof in the browser, against the same verification key the contract uses. */
export async function verifyVeto(proof: VetoProof): Promise<boolean> {
  const { verifyProof } = await import("@semaphore-protocol/proof");
  const json = JSON.parse(encodeProof(proof)) as Parameters<typeof verifyProof>[0];
  return verifyProof({ ...json, merkleTreeDepth: Number(proof.merkleTreeDepth) });
}

/** Reads a proof from its JSON form, as sent to the relayer or pasted from another device. */
export function decodeProof(json: string): VetoProof {
  const invalid = "This is not a veto proof. Paste the whole text, from { to }.";
  let raw: Record<string, unknown> | null;
  try {
    raw = JSON.parse(json) as Record<string, unknown> | null;
  } catch {
    throw new Error(invalid);
  }
  const points = raw?.points;
  if (!raw || !Array.isArray(points) || points.length !== 8) throw new Error(invalid);
  const big = (value: unknown) => {
    if (typeof value !== "string" && typeof value !== "number") throw new Error(invalid);
    return BigInt(value);
  };
  const [a, b, c, d, e, f, g, h] = points.map(big);
  return {
    merkleTreeDepth: big(raw.merkleTreeDepth),
    merkleTreeRoot: big(raw.merkleTreeRoot),
    nullifier: big(raw.nullifier),
    message: big(raw.message),
    scope: big(raw.scope),
    points: [a, b, c, d, e, f, g, h],
  };
}

export const encodeProof = (proof: VetoProof) =>
  JSON.stringify(proof, (_, value: unknown) => (typeof value === "bigint" ? value.toString() : value));
