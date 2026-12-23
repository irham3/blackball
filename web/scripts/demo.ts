// Deploys Blackball and runs one whole sale, with the same steps on a local fork and on public BSC testnet.
//   npm run demo:fork        rehearsal on a throwaway fork; the deployer gets the same budget as on testnet
//   npm run deploy:testnet   the real thing; needs DEPLOYER_KEY in contracts/.env and about 0.1 tBNB
// Tickets are paid in the test USD that Flap's testnet Portal accepts and anyone can mint, so tBNB only pays gas.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createTestClient,
  encodeAbiParameters,
  formatEther,
  http,
  isHex,
  maxUint256,
  parseAbi,
  parseEther,
  parseEventLogs,
  publicActions,
  walletActions,
  type Abi,
  type Address,
  type Hex,
  type PrivateKeyAccount,
} from "viem";
import { generatePrivateKey, nonceManager, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";
import handler from "../api/veto.ts";
import { launcherAbi } from "../src/abi.ts";
import { configTypes, PORTAL, portalAbi, taxAbi, TEST_USD, TOKEN_IMPL, usdAbi } from "../src/flap.ts";
import { identityMessage, ticketIdentity } from "../src/identity.ts";
import { encodeProof, proveVeto } from "../src/proof.ts";
import { mineSalt } from "../src/salt.ts";

const fork = process.argv[2] !== "testnet";
const UPSTREAM = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-rpc.publicnode.com";
const RPC = fork ? "http://127.0.0.1:8622" : UPSTREAM;
const ROUTER: Address = "0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3";
const BUDGET = parseEther("0.1");
const PRICE = parseEther("150"); // ten tickets raise 1,500 test USD, the Portal's launch floor
const TICKETS = 10;
const VETOERS = [1, 4, 8];
const WINDOW = 600;

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
// The rehearsal writes the same files, but to a temporary folder.
const outDir = fork ? mkdtempSync(join(tmpdir(), "blackball-")) : undefined;
const files = {
  deployment: outDir ? join(outDir, "bsc-testnet.json") : path("../../contracts/deployments/bsc-testnet.json"),
  evidence: outDir ? join(outDir, "testnet-run.md") : path("../../docs/testnet-run.md"),
  env: outDir ? join(outDir, ".env.testnet.local") : path("../.env.testnet.local"),
};

const routerAbi = parseAbi([
  "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256, uint256, address[], address, uint256)",
]);

const chain = createTestClient({ mode: "anvil", chain: bscTestnet, transport: http(RPC, { timeout: 60_000, retryCount: 6 }) })
  .extend(publicActions)
  .extend(walletActions);

const steps: { step: string; detail: string; hash?: Hex }[] = [];
function log(step: string, detail: string, hash?: Hex) {
  steps.push({ step, detail, hash });
  console.log(`${step.padEnd(18)} ${detail}${hash ? `\n${" ".repeat(19)}${hash}` : ""}`);
}
function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Check failed: ${message}`);
}
const wallet = (key: Hex = generatePrivateKey()) => privateKeyToAccount(key, { nonceManager });
const usd = (value: bigint) => `${Number(formatEther(value)).toLocaleString("en", { maximumFractionDigits: 4 })} test USD`;
// Public RPC nodes sit behind a load balancer: two blocks let the others catch up before the next read.
const mined = async (hash: Hex) => {
  const receipt = await chain.waitForTransactionReceipt({ hash, confirmations: fork ? 1 : 2, timeout: 180_000 });
  check(receipt.status === "success", `transaction ${hash}`);
  return receipt;
};

async function send(account: PrivateKeyAccount, address: Address, abi: Abi, functionName: string, args: unknown[] = [], value = 0n) {
  const { request } = await chain.simulateContract({ account, address, abi, functionName, args, value });
  return mined(await chain.writeContract(request));
}

async function fund(from: PrivateKeyAccount, to: Address, amount: string) {
  await mined(await chain.sendTransaction({ account: from, to, value: parseEther(amount) }));
}

async function wait(seconds: number) {
  if (fork) {
    await chain.increaseTime({ seconds });
    await chain.mine({ blocks: 1 });
    return;
  }
  console.log(`Waiting ${Math.ceil(seconds / 60)} minutes for the veto window to close`);
  await new Promise((done) => setTimeout(done, seconds * 1000));
}

function forge(args: string[], key: Hex) {
  return spawnSync("forge", ["script", "script/Deploy.s.sol", "--rpc-url", RPC, "--broadcast", "--slow", ...args], {
    cwd: path("../../contracts"),
    env: { ...process.env, DEPLOYER_KEY: key, MIN_VETO_WINDOW: String(WINDOW) },
    encoding: "utf8",
  });
}

/** Deploys once. A second run after a failure reuses the factory it already paid for. */
async function deploy(key: Hex): Promise<Address> {
  if (existsSync(files.deployment)) {
    const { factory } = JSON.parse(readFileSync(files.deployment, "utf8")) as { factory: Address };
    check((await chain.getCode({ address: factory })) !== undefined, `the saved factory ${factory} exists`);
    log("Deploy", `reusing factory ${factory}`);
    return factory;
  }
  const run = forge([], key);
  const factory = /BlackballLauncherFactory (0x[0-9a-fA-F]{40})/.exec(run.stdout)?.[1] as Address | undefined;
  if (run.status !== 0 || !factory) throw new Error(run.stderr || run.stdout);
  mkdirSync(path("../../contracts/deployments"), { recursive: true });
  writeFileSync(files.deployment, `${JSON.stringify({ chainId: 97, factory, minVetoWindow: WINDOW }, null, 2)}\n`);
  log("Deploy", `factory ${factory}`);
  if (!fork) {
    const verified = forge(["--resume", "--verify", "--verifier", "sourcify"], key).status === 0;
    console.log(verified ? "Source verified on Sourcify" : "Source not verified; the deployment itself is fine");
  }
  return factory;
}

async function openSale(creator: PrivateKeyAccount, factory: Address, name: string, symbol: string, saleDuration: number) {
  const fee = await chain.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });
  const config = encodeAbiParameters(configTypes, [
    { name, symbol, meta: "", salt: await mineSalt(PORTAL, TOKEN_IMPL), quoteToken: TEST_USD, ticketPrice: PRICE, ticketCount: TICKETS, vetoPercent: 30, saleDuration, vetoWindow: WINDOW },
  ]);
  const receipt = await send(creator, PORTAL, portalAbi, "newLauncher", [factory, config], fee);
  const [event] = parseEventLogs({ abi: portalAbi, logs: receipt.logs, eventName: "FlapNewLauncherCreated" });
  check(event !== undefined, "the Portal created the sale");
  return { sale: event.args.launcher, hash: receipt.transactionHash };
}

async function earnTax(trader: PrivateKeyAccount, token: Address) {
  const processor = await chain.readContract({ address: token, abi: taxAbi, functionName: "taxProcessor" });
  await send(trader, TEST_USD, usdAbi, "mint", [trader.address, parseEther("100000")]);
  for (const asset of [TEST_USD, token]) await send(trader, asset, usdAbi, "approve", [ROUTER, maxUint256]);
  const swap = (amount: bigint, route: Address[]) =>
    send(trader, ROUTER, routerAbi, "swapExactTokensForTokensSupportingFeeOnTransferTokens", [amount, 0n, route, trader.address, 2n ** 255n]);
  let trades = 0;
  while ((await chain.readContract({ address: processor, abi: taxAbi, functionName: "marketQuoteBalance" })) === 0n) {
    check(trades < 40, "tax arrives within 40 trades");
    await swap(parseEther("1200"), [TEST_USD, token]);
    await swap(await chain.readContract({ address: token, abi: usdAbi, functionName: "balanceOf", args: [trader.address] }), [token, TEST_USD]);
    trades += 2;
  }
  const { transactionHash } = await send(trader, processor, taxAbi, "dispatch");
  log("Trade tax", `sent to the sale after ${trades} router trades`, transactionHash);
}

async function relayVetoes(sale: Address, identities: Awaited<ReturnType<typeof ticketIdentity>>[], participants: Address[]) {
  const server = createServer((req, res) => void handler(req, res));
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const relay = async (proof: string) => {
    const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ launcher: sale, id: "1", proof }) });
    return { ok: res.ok, ...((await res.json()) as { hash?: Hex; error?: string }) };
  };
  const read = { address: sale, abi: launcherAbi } as const;
  const commitments = await chain.readContract({ ...read, functionName: "getCommitments" });
  const scope = await chain.readContract({ ...read, functionName: "scopeOf", args: [1n] });
  let proof = "";
  for (const i of VETOERS) {
    proof = encodeProof(await proveVeto(identities[i], commitments, scope));
    const { ok, hash, error } = await relay(proof);
    check(ok && hash !== undefined, `the relayer sends a veto: ${error}`);
    await mined(hash);
    const { from } = await chain.getTransaction({ hash });
    check(!participants.some((address) => address.toLowerCase() === from.toLowerCase()), "no participant's wallet signs a veto");
    log("Black ball", "sent by the relayer", hash);
  }
  check(!(await relay(proof)).ok, "a second veto from the same ticket is refused");
  log("Same ball again", "refused");
  server.close();
}

async function runSale(deployer: PrivateKeyAccount, factory: Address) {
  const [creator, trader] = [wallet(), wallet()];
  await fund(deployer, creator.address, "0.01");
  await fund(deployer, trader.address, "0.005");
  const { sale, hash: opened } = await openSale(creator, factory, "Quiet Ledger", "LEDGER", 172_800);
  log("Open the sale", sale, opened);

  const backers = Array.from({ length: TICKETS }, () => wallet());
  const identities = await Promise.all(
    backers.map(async (b) => ticketIdentity(await b.signMessage({ message: identityMessage(bscTestnet.id, sale) }), 0)),
  );
  const read = { address: sale, abi: launcherAbi } as const;
  for (const [i, backer] of backers.entries()) {
    // The last buyer also pays the gas for the launch.
    await fund(deployer, backer.address, i + 1 === TICKETS ? "0.015" : "0.002");
    await send(backer, TEST_USD, usdAbi, "mint", [backer.address, PRICE]);
    await send(backer, TEST_USD, usdAbi, "approve", [sale, PRICE]);
    const { transactionHash } = await send(backer, sale, launcherAbi, "buyTicket", [identities[i].commitment]);
    log(`Ticket ${i + 1}`, i + 1 === TICKETS ? "the last one, which launches the token on Flap" : "sold", transactionHash);
  }
  check(await chain.readContract({ ...read, functionName: "launched" }), "the last ticket launches the token");
  const token = await chain.readContract({ ...read, functionName: "token" });
  log("Token", token);

  await earnTax(trader, token);
  const { transactionHash: asked } = await send(creator, sale, launcherAbi, "requestPayout");
  const [amount] = await chain.readContract({ ...read, functionName: "payouts", args: [1n] });
  check(amount > 0n, "trade tax reached the sale");
  log("Creator asks", usd(amount), asked);
  await relayVetoes(sale, identities, [creator, trader, ...backers].map((account) => account.address));

  await wait(WINDOW + 15);
  const { transactionHash: settled } = await send(backers[0], sale, launcherAbi, "settle", [1n]);
  check((await chain.readContract({ ...read, functionName: "creatorOwed" })) === 0n, "the creator gets nothing");
  log("Settle", "blocked; the creator gets nothing", settled);
  const { transactionHash: claimed } = await send(backers[2], sale, launcherAbi, "claimVetoShare");
  const share = await chain.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [backers[2].address] });
  check(share === amount / BigInt(TICKETS), "each ticket gets a tenth");
  log("Backer claims", usd(share), claimed);
}

function saveEvidence(factory: Address, judgeSale: Address) {
  const link = (kind: string, value: string) => `[${value.slice(0, 10)}…](https://testnet.bscscan.com/${kind}/${value})`;
  const rows = steps.map(({ step, detail, hash }) => `| ${step} | ${detail} | ${hash ? link("tx", hash) : ""} |`);
  writeFileSync(
    files.evidence,
    `# Public testnet run\n\nBSC testnet, chain 97. Factory ${link("address", factory)}. One operator ran every wallet by script. Tickets were paid in the test USD that Flap's testnet Portal accepts; it has no value.\n\nOpen sale to try: ${link("address", judgeSale)}\n\n| Step | Result | Transaction |\n|---|---|---|\n${rows.join("\n")}\n`,
  );
}

async function main() {
  if (fork) {
    for (let i = 0; !(await chain.getChainId().catch(() => 0)); i++) {
      check(i < 60, "anvil starts");
      await new Promise((done) => setTimeout(done, 500));
    }
  }
  const key = fork ? generatePrivateKey() : process.env.DEPLOYER_KEY;
  check(isHex(key) && key.length === 66, "DEPLOYER_KEY in contracts/.env is a 0x private key");
  const deployer = wallet(key);
  if (fork) await chain.setBalance({ address: deployer.address, value: BUDGET });
  check((await chain.getChainId()) === bscTestnet.id, "the RPC serves BSC testnet, chain 97");
  const before = await chain.getBalance({ address: deployer.address });
  check(before >= BUDGET, `${deployer.address} needs ${formatEther(BUDGET)} tBNB and holds ${formatEther(before)}. Nothing was sent`);

  const factory = await deploy(key);
  const relayer = generatePrivateKey();
  Object.assign(process.env, { FACTORY: factory, RELAYER_KEY: relayer, RPC_URL: RPC });
  await fund(deployer, wallet(relayer).address, "0.02");
  writeFileSync(files.env, `VITE_FACTORY=${factory}\nFACTORY=${factory}\nRPC_URL=${UPSTREAM}\nRELAYER_KEY=${relayer}\n`, { mode: 0o600 });

  await runSale(deployer, factory);
  const { sale, hash } = await openSale(deployer, factory, "Open Ledger", "OPEN", 45 * 86_400);
  log("Sale for visitors", `${sale}, open for 45 days`, hash);
  saveEvidence(factory, sale);
  const spent = before - (await chain.getBalance({ address: deployer.address }));
  console.log(`\nEvery check passed. The deployer spent ${formatEther(spent)} tBNB.`);
  console.log(fork ? "This ran on a local fork; nothing reached the public testnet." : `Wrote ${Object.values(files).join(", ")}`);
}

const anvil = fork
  ? spawn("anvil", ["--fork-url", UPSTREAM, "--chain-id", "97", "--port", "8622", "--silent"], { stdio: "inherit" })
  : undefined;
let failed = false;
try {
  await main();
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
} finally {
  anvil?.kill();
}
// snarkjs keeps worker threads open after proving.
process.exit(failed ? 1 : 0);
