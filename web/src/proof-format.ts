// The proof as text. Kept apart from the prover, so the relayer does not carry it.
export interface VetoProof {
  merkleTreeDepth: bigint;
  merkleTreeRoot: bigint;
  nullifier: bigint;
  message: bigint;
  scope: bigint;
  points: readonly [bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint];
}

/** Reads a proof from its JSON form, as sent to the relayer or pasted from another device. */
export function decodeProof(json: string): VetoProof {
  const invalid = "This is not a whole vote. Paste all of its text, from { to }.";
  let raw: Record<string, unknown> | null;
  try {
    raw = JSON.parse(json) as Record<string, unknown> | null;
  } catch {
    throw new Error(invalid);
  }
  const points = raw?.points;
  if (!raw || !Array.isArray(points) || points.length !== 8) throw new Error(invalid);
  const big = (value: unknown) => {
    if ((typeof value !== "string" && typeof value !== "number") || !/^\d+$/.test(`${value}`)) throw new Error(invalid);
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
