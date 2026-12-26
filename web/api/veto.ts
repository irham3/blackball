// Veto relayer: submits a backer's proof from its own wallet, so the veto is not tied to theirs.
// It keeps no logs. It still sees the sender's IP address while the request is open.
import type { IncomingMessage, ServerResponse } from "node:http";
import { createPublicClient, createWalletClient, http, isAddress, type Hex } from "viem";
import { nonceManager, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import { factoryAbi, launcherAbi } from "../src/abi.ts";
import { BLACKBALL_FACTORY } from "../src/flap.ts";
import { decodeProof } from "../src/proof.ts";

const MAX_BODY = 4096;
/**
 * Proofs being sent right now, so parallel copies do not all simulate fine and burn gas. It only covers one
 * instance: across several, a copy reverts early in `veto` and costs a little testnet gas, so fund the key thinly.
 */
const inFlight = new Set<bigint>();

async function readBody(req: IncomingMessage): Promise<string> {
  let body = "";
  for await (const chunk of req) {
    body += String(chunk);
    if (body.length > MAX_BODY) throw new Error("Request too large.");
  }
  return body;
}

async function relay(body: string): Promise<Hex> {
  const { FACTORY = BLACKBALL_FACTORY, RELAYER_KEY, RPC_URL } = process.env;
  if (!isAddress(FACTORY) || !/^0x[0-9a-fA-F]{64}$/.test(RELAYER_KEY ?? "")) {
    throw new Error("Relayer is not configured.");
  }

  const { launcher, id, proof } = JSON.parse(body) as { launcher?: unknown; id?: unknown; proof?: unknown };
  if (typeof launcher !== "string" || !isAddress(launcher) || typeof id !== "string" || typeof proof !== "string") {
    throw new Error("Expected launcher, id and proof.");
  }
  const transport = http(RPC_URL);
  const client = createPublicClient({ chain: bscTestnet, transport });
  // Gas is only spent on sales made by our own factory.
  const known = await client.readContract({
    address: FACTORY,
    abi: factoryAbi,
    functionName: "isLauncher",
    args: [launcher],
  });
  if (!known) throw new Error("Unknown sale.");

  const decoded = decodeProof(proof);
  if (inFlight.has(decoded.nullifier)) throw new Error("This veto is already being sent.");
  inFlight.add(decoded.nullifier);
  try {
    const account = privateKeyToAccount(RELAYER_KEY as Hex, { nonceManager });
    // Simulation rejects invalid and repeated proofs before any gas is paid.
    const call = { account, address: launcher, abi: launcherAbi, functionName: "veto", args: [BigInt(id), decoded] } as const;
    await client.simulateContract(call);
    // BSC has no base fee, so one plain gas price is the whole cost. The simulation goes without it, because
    // some nodes would then ask for a balance that covers 50 million gas.
    const gasPrice = await client.getGasPrice();
    const hash = await createWalletClient({ account, chain: bscTestnet, transport }).writeContract({ ...call, gasPrice });
    // Held until mined, so a later copy fails in simulation.
    await client.waitForTransactionReceipt({ hash });
    return hash;
  } finally {
    inFlight.delete(decoded.nullifier);
  }
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const reply = (status: number, data: object) => {
    res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
    res.end(JSON.stringify(data));
  };
  if (req.method !== "POST") return reply(405, { error: "POST only." });
  if (!req.headers["content-type"]?.startsWith("application/json")) return reply(415, { error: "JSON only." });
  try {
    reply(200, { hash: await relay(await readBody(req)) });
  } catch (error) {
    reply(400, { error: error instanceof Error ? error.message.split("\n")[0] : "Failed." });
  }
}
