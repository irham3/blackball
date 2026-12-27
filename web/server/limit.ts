import type { Address, PublicClient } from "viem";
import { PlainError } from "../src/errors.ts";

/** The relayer cannot send this vote now, whatever the vote is. Another way to send it still works. */
export class Unavailable extends PlainError {}

const PER_VISITOR = 5;
const WINDOW_MS = 60_000;
const BLOCKS = 100n; // about 45 seconds on BSC testnet
const PER_WINDOW = 10;

/** One network, one visitor: an IPv6 customer usually owns a whole /64 and could use a new address each time. */
function network(address: string) {
  const mapped = address.replace(/^::ffff:/i, "");
  if (!mapped.includes(":")) return mapped;
  const [head, tail] = address.split("%")[0].split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array<string>(zeros).fill("0"), ...right];
  return groups.slice(0, 4).map((group) => parseInt(group, 16)).join(":");
}

const seen = new Map<string, number[]>();

/** Five requests a minute from one address. Held in memory for that minute and never written anywhere. */
export function allowVisitor(address: string, now = Date.now()) {
  const visitor = network(address);
  for (const [key, times] of seen) if (now - times.at(-1)! >= WINDOW_MS) seen.delete(key);
  const times = (seen.get(visitor) ?? []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= PER_VISITOR) return false;
  seen.set(visitor, [...times, now]);
  return true;
}

/** Votes this copy of the code is about to send. Once a node has one, it counts as pending on the chain. */
let sending = 0;

/**
 * Runs `send` unless ten votes went out in the last hundred blocks, for everyone together. Cloudflare runs many copies
 * of this code and they share no memory, so the count comes from the relayer's own transactions on the chain. Copies
 * that send in the same moment can go a little over.
 */
export async function withinBudget<T>(client: PublicClient, relayer: Address, send: () => Promise<T>): Promise<T> {
  const recent = await votesSent(client, relayer);
  if (recent + sending >= PER_WINDOW) throw new Unavailable("The relayer is busy. Try again in a minute, or send your vote from a wallet.");
  sending++;
  try {
    return await send();
  } finally {
    sending--;
  }
}

async function votesSent(client: PublicClient, relayer: Address) {
  const blockNumber = await client.getBlockNumber({ cacheTime: 0 });
  const [now, before] = await Promise.all([
    client.getTransactionCount({ address: relayer, blockTag: "pending" }),
    client.getTransactionCount({ address: relayer, blockNumber: blockNumber - BLOCKS }),
  ]);
  return now - before;
}
