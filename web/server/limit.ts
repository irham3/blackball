import type { Address, PublicClient } from "viem";

const PER_VISITOR = 5;
const WINDOW_MS = 60_000;
const BLOCKS = 100n; // about 45 seconds on BSC testnet
const PER_WINDOW = 10;

const seen = new Map<string, number[]>();

/** Five requests a minute from one address. Held in memory for that minute and never written anywhere. */
export function allowVisitor(visitor: string, now = Date.now()) {
  for (const [key, times] of seen) if (now - times.at(-1)! >= WINDOW_MS) seen.delete(key);
  const times = (seen.get(visitor) ?? []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= PER_VISITOR) return false;
  seen.set(visitor, [...times, now]);
  return true;
}

/**
 * Ten votes in a hundred blocks for everyone together. Cloudflare runs many copies of this code and they share no
 * memory, so the count comes from the relayer's own transactions on the chain.
 */
export async function allowAnotherVote(client: PublicClient, relayer: Address) {
  const blockNumber = await client.getBlockNumber({ cacheTime: 0 });
  const [now, before] = await Promise.all([
    client.getTransactionCount({ address: relayer, blockTag: "pending" }),
    client.getTransactionCount({ address: relayer, blockNumber: blockNumber - BLOCKS }),
  ]);
  return now - before < PER_WINDOW;
}
