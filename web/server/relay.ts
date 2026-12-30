// Veto relayer: submits a backer's proof from its own wallet, so the veto is not tied to theirs.
// It keeps no logs. It sees the sender's IP address, and counts requests per address in memory for a minute.
// Shared by the Cloudflare function in functions/api and the Node handler in api.
import { createPublicClient, createWalletClient, fallback, http, isAddress, type Hex } from "viem";
import { nonceManager, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { factoryAbi, launcherAbi } from "../src/abi.ts";
import { BLACKBALL_FACTORY, PUBLIC_RPCS } from "../src/flap.ts";
import { contractError, known, PlainError } from "../src/errors.ts";
import { decodeProof } from "../src/proof-format.ts";
import { allowVisitor, Unavailable, withinBudget } from "./limit.ts";

export interface RelayEnv {
  FACTORY?: string;
  RELAYER_KEY?: string;
  RPC_URL?: string;
}

const MAX_BODY = 4096;
const VETO_GAS = 370_000n;
const nodes = (url: string | undefined) => (url ? http(url) : fallback(PUBLIC_RPCS.map((rpc) => http(rpc))));
const isKey = (key: string | undefined): key is Hex => /^0x[0-9a-fA-F]{64}$/.test(key ?? "");
/**
 * Proofs being sent right now, so parallel copies do not all simulate fine and burn gas. It only covers one
 * instance, and Cloudflare runs many. Across instances the chain decides: a copy either reuses the nonce and is
 * refused, or reverts early in `veto` and costs a little testnet gas, so fund the key thinly.
 */
const inFlight = new Set<bigint>();

async function readBody(chunks: AsyncIterable<Uint8Array>): Promise<string> {
  const decoder = new TextDecoder();
  let body = "";
  for await (const chunk of chunks) {
    body += decoder.decode(chunk, { stream: true });
    if (body.length > MAX_BODY) throw new PlainError("Request too large.");
  }
  return body;
}

/** What the visitor asked for. Anything malformed is refused before a node is asked. */
function readVote(body: string) {
  const expected = new PlainError("Expected launcher, id and proof.");
  let vote: unknown;
  try {
    vote = JSON.parse(body);
  } catch {
    throw expected;
  }
  if (typeof vote !== "object" || vote === null || !("launcher" in vote && "id" in vote && "proof" in vote)) throw expected;
  const { launcher, id, proof } = vote;
  if (typeof launcher !== "string" || !isAddress(launcher) || typeof proof !== "string") throw expected;
  if (typeof id !== "string" || !/^\d{1,20}$/.test(id)) throw expected;
  return { launcher, id: BigInt(id), proof: decodeProof(proof) };
}

/** Sends one vote. `counted` is false while the network has not confirmed it yet. */
async function relay(body: string, env: RelayEnv): Promise<{ hash: Hex; counted: boolean }> {
  const { FACTORY = BLACKBALL_FACTORY, RELAYER_KEY, RPC_URL } = env;
  if (!isAddress(FACTORY) || !isKey(RELAYER_KEY)) throw new Unavailable("The relayer is off.");

  const { launcher, id, proof } = readVote(body);
  const transport = nodes(RPC_URL);
  const client = createPublicClient({ chain: bscTestnet, transport });
  // Gas is only spent on sales made by our own factory.
  const known = await client.readContract({
    address: FACTORY,
    abi: factoryAbi,
    functionName: "isLauncher",
    args: [launcher],
  });
  if (!known) throw new PlainError("Unknown sale.");

  if (inFlight.has(proof.nullifier)) throw new PlainError("This vote is already being sent.");
  inFlight.add(proof.nullifier);
  try {
    const account = privateKeyToAccount(RELAYER_KEY, { nonceManager });
    // Simulation rejects invalid and repeated proofs before any gas is paid.
    const call = { account, address: launcher, abi: launcherAbi, functionName: "veto", args: [id, proof] } as const;
    await client.simulateContract(call);
    const sale = { address: launcher, abi: launcherAbi } as const;
    const [needed, [, , votes]] = await Promise.all([
      client.readContract({ ...sale, functionName: "vetoesNeeded" }),
      client.readContract({ ...sale, functionName: "payouts", args: [id] }),
    ]);
    if (votes >= needed) throw new PlainError("This payout already has enough votes to be blocked, so yours is not needed.");
    const hash = await withinBudget(client, account.address, async () => {
      // BSC has no base fee, so one plain gas price is the whole cost. The simulation goes without it, because
      // some nodes would then ask for a balance that covers 50 million gas.
      const gasPrice = await client.getGasPrice();
      return createWalletClient({ account, chain: bscTestnet, transport }).writeContract({ ...call, gasPrice });
    });
    // Held until mined, so a later copy fails in simulation.
    // Without a result in time the vote is still on its way, so the visitor gets the hash either way.
    const receipt = await client.waitForTransactionReceipt({ hash, timeout: 40_000 }).catch(() => undefined);
    if (receipt?.status === "reverted") throw new Unavailable("The vote did not go through. Try again, or send it from a wallet.");
    return { hash, counted: receipt !== undefined };
  } finally {
    inFlight.delete(proof.nullifier);
  }
}

const READY_FOR_MS = 10_000;
let lastReady: { at: number; value: boolean } | undefined;

/** Kept for ten seconds, so a flood of these free questions does not use up the nodes that votes need. */
async function recentlyReady(env: RelayEnv): Promise<boolean> {
  if (!lastReady || Date.now() - lastReady.at >= READY_FOR_MS) {
    // Marked fresh before asking, so requests that arrive meanwhile get the last answer instead of asking too.
    // The promise itself cannot be shared: Cloudflare ties it to the request that made it.
    if (lastReady) lastReady.at = Date.now();
    const value = await ready(env).catch(() => false);
    lastReady = { at: Date.now(), value };
  }
  return lastReady.value;
}

/** Whether a vote sent now would go through: there is a key, and it holds enough for the gas. */
async function ready({ RELAYER_KEY, RPC_URL }: RelayEnv): Promise<boolean> {
  if (!isKey(RELAYER_KEY)) return false;
  const client = createPublicClient({ chain: bscTestnet, transport: nodes(RPC_URL) });
  const [balance, gasPrice] = await Promise.all([
    client.getBalance({ address: privateKeyToAccount(RELAYER_KEY).address }),
    client.getGasPrice(),
  ]);
  return balance >= VETO_GAS * gasPrice;
}

/** 400 when the vote itself is the problem, 503 when the relayer is, so the page can offer the other way to send it. */
function refusal(error: unknown) {
  const aboutVote = error instanceof PlainError ? !(error instanceof Unavailable) : contractError(error) !== undefined;
  const message = aboutVote || error instanceof Unavailable ? known(error) : undefined;
  return {
    status: aboutVote ? 400 : 503,
    data: { error: message ?? "The relayer could not send your vote. Try again, or send it from a wallet." },
  };
}

type Data = { hash: Hex; counted: boolean } | { ready: boolean } | { error: string };

/** Answers one request, whichever server it came through. `visitor` is the address it came from. */
export async function answer(
  method: string | undefined,
  visitor: string,
  contentType: string | null | undefined,
  chunks: AsyncIterable<Uint8Array>,
  env: RelayEnv,
): Promise<{ status: number; data: Data }> {
  if (method === "GET") return { status: 200, data: { ready: await recentlyReady(env) } };
  if (method !== "POST") return { status: 405, data: { error: "GET or POST only." } };
  if (!contentType?.startsWith("application/json")) return { status: 415, data: { error: "JSON only." } };
  if (!allowVisitor(visitor)) return { status: 429, data: { error: "Too many tries. Wait a minute." } };
  try {
    return { status: 200, data: await relay(await readBody(chunks), env) };
  } catch (error) {
    return refusal(error);
  }
}

export const RESPONSE_HEADERS = {
  "content-type": "application/json",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};
