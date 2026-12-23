// Runs one whole sale on a throwaway local fork of BSC testnet: `npm run demo:fork`.
// Real there: Flap's Portal and router, our contracts, the Semaphore proofs, the relayer code, the trade tax.
// Keys are generated for this run and hold no value anywhere else. Needs Foundry; sends nothing to the public testnet.
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import {
  createTestClient,
  encodeAbiParameters,
  formatEther,
  http,
  parseAbi,
  parseAbiParameters,
  parseEther,
  parseEventLogs,
  publicActions,
  walletActions,
  type Abi,
  type Address,
  type Hex,
  type PrivateKeyAccount,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import handler from "../api/veto.ts";
import { launcherAbi } from "../src/abi.ts";
import { identityMessage, ticketIdentity } from "../src/identity.ts";
import { encodeProof, proveVeto } from "../src/proof.ts";
import { mineSalt } from "../src/salt.ts";

const UPSTREAM = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-rpc.publicnode.com";
const RPC = "http://127.0.0.1:8622";
const PORTAL: Address = "0x000042108465206185A077Edc3F3fd2b49060000";
const TOKEN_IMPL: Address = "0x7777c57ff7dc441c1715b2e36fa581c48B782222";
const WBNB: Address = "0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd";
const ROUTER: Address = "0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3";
const PRICE = parseEther("0.25");
const TICKETS = 10;
const VETOERS = [1, 4, 8];
const WINDOW = 600;

const configType = parseAbiParameters([
  "Config config",
  "struct Config { string name; string symbol; string meta; bytes32 salt; uint256 ticketPrice; uint32 ticketCount; uint8 vetoPercent; uint32 saleDuration; uint32 vetoWindow; }",
]);
const portalAbi = parseAbi([
  "event FlapNewLauncherCreated(address launcher, address launcherFactory, address creator, string description)",
  "function SALT_LOCK_FEE() view returns (uint256)",
  "function newLauncher(address factory, bytes data) payable returns (address)",
]);
const marketAbi = parseAbi([
  "function swapExactETHForTokensSupportingFeeOnTransferTokens(uint256, address[], address, uint256) payable",
  "function swapExactTokensForETHSupportingFeeOnTransferTokens(uint256, uint256, address[], address, uint256)",
  "function approve(address, uint256) returns (bool)",
  "function balanceOf(address) view returns (uint256)",
  "function taxProcessor() view returns (address)",
  "function marketQuoteBalance() view returns (uint256)",
  "function dispatch()",
]);

const anvil = spawn("anvil", ["--fork-url", UPSTREAM, "--chain-id", "97", "--port", "8622", "--silent"], { stdio: "inherit" });
const chain = createTestClient({ mode: "anvil", chain: bscTestnet, transport: http(RPC, { timeout: 60_000 }) })
  .extend(publicActions)
  .extend(walletActions);

const newWallet = async (balance: string) => {
  const account = privateKeyToAccount(generatePrivateKey());
  await chain.setBalance({ address: account.address, value: parseEther(balance) });
  return account;
};
const log = (step: string, detail: string) => console.log(`${step.padEnd(18)} ${detail}`);
function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Check failed: ${message}`);
}

async function send(account: PrivateKeyAccount, address: Address, abi: Abi, functionName: string, args: unknown[] = [], value = 0n) {
  const { request } = await chain.simulateContract({ account, address, abi, functionName, args, value });
  const receipt = await chain.waitForTransactionReceipt({ hash: await chain.writeContract(request) });
  check(receipt.status === "success", functionName);
  return receipt;
}

async function deploy(): Promise<Address> {
  const key = generatePrivateKey();
  await chain.setBalance({ address: privateKeyToAccount(key).address, value: parseEther("10") });
  const run = spawnSync(
    "forge",
    ["script", "script/Deploy.s.sol", "--rpc-url", RPC, "--broadcast", "--private-key", key],
    { cwd: new URL("../../contracts", import.meta.url), env: { ...process.env, MIN_VETO_WINDOW: String(WINDOW) }, encoding: "utf8" },
  );
  const factory = /BlackballLauncherFactory (0x[0-9a-fA-F]{40})/.exec(run.stdout)?.[1];
  if (run.status !== 0 || !factory) throw new Error(run.stderr || run.stdout);
  return factory as Address;
}

async function earnTax(token: Address) {
  await chain.increaseTime({ seconds: 2 * 86_400 }); // past Flap's anti-farmer window
  await chain.mine({ blocks: 1 });
  const trader = await newWallet("1000");
  const processor = await chain.readContract({ address: token, abi: marketAbi, functionName: "taxProcessor" });
  const deadline = 2n ** 255n;
  await send(trader, token, marketAbi, "approve", [ROUTER, 2n ** 256n - 1n]);
  let trades = 0;
  while ((await chain.readContract({ address: processor, abi: marketAbi, functionName: "marketQuoteBalance" })) === 0n) {
    check(trades < 80, "tax arrives within 80 trades");
    await send(trader, ROUTER, marketAbi, "swapExactETHForTokensSupportingFeeOnTransferTokens", [0n, [WBNB, token], trader.address, deadline], parseEther("2"));
    const held = await chain.readContract({ address: token, abi: marketAbi, functionName: "balanceOf", args: [trader.address] });
    await send(trader, ROUTER, marketAbi, "swapExactTokensForETHSupportingFeeOnTransferTokens", [held, 0n, [token, WBNB], trader.address, deadline]);
    trades += 2;
  }
  await send(trader, processor, marketAbi, "dispatch");
  return trades;
}

async function main() {
  for (let i = 0; ; i++) {
    if (await chain.getChainId().catch(() => 0)) break;
    check(i < 60, "anvil starts");
    await new Promise((done) => setTimeout(done, 500));
  }
  const factory = await deploy();
  log("Deploy", `factory ${factory}`);

  const creator = await newWallet("1");
  const fee = await chain.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
  const config = encodeAbiParameters(configType, [
    { name: "Quiet Ledger", symbol: "LEDGER", meta: "", salt: await mineSalt(PORTAL, TOKEN_IMPL), ticketPrice: PRICE, ticketCount: TICKETS, vetoPercent: 30, saleDuration: 172_800, vetoWindow: WINDOW },
  ]);
  const created = await send(creator, PORTAL, portalAbi, "newLauncher", [factory, config], fee);
  const [event] = parseEventLogs({ abi: portalAbi, logs: created.logs, eventName: "FlapNewLauncherCreated" });
  check(event !== undefined, "the Portal created the sale");
  const sale = event.args.launcher;
  log("Open the sale", `${sale} for ${creator.address}`);

  const backers = await Promise.all(Array.from({ length: TICKETS }, () => newWallet("1")));
  const identities = await Promise.all(
    backers.map(async (b) => ticketIdentity(await b.signMessage({ message: identityMessage(bscTestnet.id, sale) }), 0)),
  );
  let last: Hex = "0x";
  for (const [i, backer] of backers.entries()) {
    last = (await send(backer, sale, launcherAbi, "buyTicket", [identities[i].commitment], PRICE)).transactionHash;
  }
  const read = { address: sale, abi: launcherAbi } as const;
  check(await chain.readContract({ ...read, functionName: "launched" }), "the last ticket launches the token");
  const token = await chain.readContract({ ...read, functionName: "token" });
  log("Launch on Flap", `token ${token} in the last buyer's transaction ${last}`);

  const trades = await earnTax(token);
  await send(creator, sale, launcherAbi, "requestPayout");
  const [amount] = await chain.readContract({ ...read, functionName: "payouts", args: [1n] });
  check(amount > 0n, "trade tax reached the sale");
  log("Ask for the tax", `${formatEther(amount)} tBNB after ${trades} router trades`);

  const relayer = generatePrivateKey();
  await chain.setBalance({ address: privateKeyToAccount(relayer).address, value: parseEther("1") });
  Object.assign(process.env, { FACTORY: factory, RELAYER_KEY: relayer, RPC_URL: RPC });
  const server = createServer((req, res) => void handler(req, res));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const relay = async (proof: string) => {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ launcher: sale, id: "1", proof }) });
    return { ok: res.ok, ...((await res.json()) as { hash?: Hex; error?: string }) };
  };
  const commitments = await chain.readContract({ ...read, functionName: "getCommitments" });
  const scope = await chain.readContract({ ...read, functionName: "scopeOf", args: [1n] });
  const wallets = new Set([creator, ...backers].map((a) => a.address.toLowerCase()));
  let proof = "";
  for (const i of VETOERS) {
    proof = encodeProof(await proveVeto(identities[i], commitments, scope));
    const { ok, hash, error } = await relay(proof);
    check(ok && hash !== undefined, `the relayer sends a veto: ${error}`);
    const { from } = await chain.getTransaction({ hash });
    check(!wallets.has(from.toLowerCase()), "no backer's wallet signs a veto");
    log("Black ball", `${hash} sent by the relayer`);
  }
  check(!(await relay(proof)).ok, "a second veto from the same ticket is refused");
  server.close();
  log("Same ball again", "refused");

  await chain.increaseTime({ seconds: WINDOW });
  await chain.mine({ blocks: 1 });
  await send(backers[0], sale, launcherAbi, "settle", [1n]);
  check((await chain.readContract({ ...read, functionName: "creatorOwed" })) === 0n, "the creator gets nothing");
  const before = await chain.getBalance({ address: backers[2].address });
  const claim = await send(backers[2], sale, launcherAbi, "claimVetoShare");
  const share = (await chain.getBalance({ address: backers[2].address })) - before + claim.gasUsed * claim.effectiveGasPrice;
  check(share === amount / BigInt(TICKETS), "each ticket gets a tenth");
  log("Blocked", `each ticket claims ${formatEther(share)} tBNB, the creator gets 0`);
  console.log("\nEvery check passed. This ran on a local fork; nothing reached the public testnet.");
}

let failed = false;
try {
  await main();
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
} finally {
  anvil.kill();
}
// snarkjs keeps worker threads open after proving.
process.exit(failed ? 1 : 0);
