// Deploys Blackball and runs one whole sale, with the same steps on a local fork and on public BSC testnet.
//   npm run demo:fork        rehearsal on a throwaway fork; the deployer gets the same budget as on testnet
//   npm run deploy:testnet   the real thing; needs DEPLOYER_KEY in contracts/.env and 0.009 tBNB at 0.1 gwei
// Tickets are paid in the test USD that Flap's testnet Portal accepts and anyone can mint, so tBNB only pays gas
// and the Portal's 0.005 tBNB fee per sale. Finished steps are saved: after a failure or a top-up, run it again.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createTestClient,
  decodeFunctionData,
  encodeAbiParameters,
  encodePacked,
  formatEther,
  formatGwei,
  getAbiItem,
  http,
  isHex,
  keccak256,
  maxUint256,
  parseAbi,
  parseEther,
  parseEventLogs,
  parseGwei,
  publicActions,
  size,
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
import { proveVeto } from "../src/proof.ts";
import { encodeProof } from "../src/proof-format.ts";
import { mineSalt } from "../src/salt.ts";

const fork = process.argv[2] !== "testnet";
const UPSTREAM = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-rpc.publicnode.com";
const RPC = fork ? "http://127.0.0.1:8622" : UPSTREAM;
const ROUTER: Address = "0xc9D63ddCB9549578057EAB6A83a543DdFEE2b8c3";
// Gas each part needs, measured on the fork and rounded up. Whatever the sale wallets do not use goes back.
const GAS = { transfer: 21_000n, veto: 370_000n, openSale: 600_000n, creator: 800_000n, trader: 2_500_000n, backer: 400_000n, lastBacker: 5_800_000n, small: 130_000n };
/** Flap's token hides a tax conversion that ran out of gas, so an estimate can be too low to bring in any tax. */
const SWAP_GAS = 900_000n;
const VISITOR_VETOES = 20n;
const GAS_PRICE = parseGwei("0.1"); // What testnet asks; the fork is held at it.
const RUN_GAS = 40_000_000n;
const PRICE = parseEther("150"); // ten tickets raise 1,500 test USD, the Portal's launch floor
const TICKETS = 10;
// The last ticket has the shortest path in the Merkle tree, so it is the one a careless proof would give away.
const VETOERS = [1, 4, TICKETS - 1];
const WINDOW = 600;

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
// The rehearsal writes the same files, but to a temporary folder.
const outDir = fork ? mkdtempSync(join(tmpdir(), "blackball-")) : undefined;
const files = {
  deployment: outDir ? join(outDir, "bsc-testnet.json") : path("../../contracts/deployments/bsc-testnet.json"),
  evidence: outDir ? join(outDir, "testnet-run.md") : path("../../docs/testnet-run.md"),
  state: outDir ? join(outDir, "run.json") : path("../.env.testnet-run.json"),
  env: outDir ? join(outDir, ".env.testnet.local") : path("../.env.testnet.local"),
};

const routerAbi = parseAbi([
  "function swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256, uint256, address[], address, uint256)",
]);

const vetoAbi = [getAbiItem({ abi: launcherAbi, name: "veto" })];

const chain = createTestClient({ mode: "anvil", chain: bscTestnet, transport: http(RPC, { timeout: 60_000, retryCount: 6 }) })
  .extend(publicActions)
  .extend(walletActions);

type Step = { step: string; detail: string; hash?: Hex };
const state: { seed: Hex; steps: Step[] } = existsSync(files.state)
  ? (JSON.parse(readFileSync(files.state, "utf8")) as { seed: Hex; steps: Step[] })
  : { seed: generatePrivateKey(), steps: [] };
function log({ step, detail, hash }: Step) {
  console.log(`${step.padEnd(18)} ${detail}${hash ? `\n${" ".repeat(19)}${hash}` : ""}`);
}
/** Runs a step and saves its result, or returns the saved result of an earlier run. */
async function once(step: string, run: () => Promise<Omit<Step, "step">>): Promise<Step> {
  const saved = state.steps.find((s) => s.step === step);
  if (saved) return saved;
  const done = { step, ...(await run()) };
  state.steps.push(done);
  writeFileSync(files.state, JSON.stringify(state, null, 2), { mode: 0o600 });
  log(done);
  return done;
}
function check(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(`Check failed: ${message}`);
}
const wallet = (key: Hex) => privateKeyToAccount(key, { nonceManager });
/** The run's own wallets come from one saved seed, so a second run finds them and their tBNB again. */
const keyOf = (name: string) => keccak256(encodePacked(["bytes32", "string"], [state.seed, name]));
const usd = (value: bigint) => `${Number(formatEther(value)).toLocaleString("en", { maximumFractionDigits: 4 })} test USD`;
/** Anvil lowers its base fee with every quiet block, which would make the rehearsal cheaper than testnet. */
async function holdForkPrice() {
  if (fork) await chain.setNextBlockBaseFeePerGas({ baseFeePerGas: GAS_PRICE });
}
// Public RPC nodes sit behind a load balancer: two blocks let the others catch up before the next read.
const mined = async (hash: Hex) => {
  const receipt = await chain.waitForTransactionReceipt({ hash, confirmations: fork ? 1 : 2, timeout: 180_000 });
  check(receipt.status === "success", `transaction ${hash}`);
  await holdForkPrice();
  return receipt;
};

async function send(account: PrivateKeyAccount, address: Address, abi: Abi, functionName: string, args: unknown[] = [], value = 0n, gas?: bigint) {
  // Simulated without a gas price: some nodes would ask for a balance that covers 50 million gas.
  const call = { account, address, abi, functionName, args, value };
  await chain.simulateContract(call);
  return mined(await chain.writeContract({ ...call, gas, gasPrice: await chain.getGasPrice() }));
}

/** Tops a wallet up to the gas it needs, plus a fifth in case the gas price moves. */
async function fund(from: PrivateKeyAccount, to: Address, gas: bigint, extra = 0n) {
  const gasPrice = await chain.getGasPrice();
  const target = (gas * gasPrice * 12n) / 10n + extra;
  const held = await chain.getBalance({ address: to });
  if (held < target) await mined(await chain.sendTransaction({ account: from, to, value: target - held, gasPrice }));
}

async function sweep(from: PrivateKeyAccount, to: Address) {
  const gasPrice = await chain.getGasPrice();
  const value = (await chain.getBalance({ address: from.address })) - GAS.transfer * gasPrice;
  if (value > 0n) await mined(await chain.sendTransaction({ account: from, to, value, gas: GAS.transfer, gasPrice }));
}

async function waitUntil(deadline: bigint) {
  const seconds = Number(deadline - (await chain.getBlock()).timestamp);
  if (seconds <= 0) return;
  if (fork) {
    await chain.increaseTime({ seconds });
    await chain.mine({ blocks: 1 });
    await holdForkPrice();
    return;
  }
  console.log(`Waiting ${Math.ceil(seconds / 60)} minutes for the veto window to close`);
  await new Promise((done) => setTimeout(done, seconds * 1000));
}

function forge(args: string[], key: Hex, gasPrice: bigint) {
  return spawnSync("forge", ["script", "script/Deploy.s.sol", "--rpc-url", RPC, "--broadcast", "--slow", "--legacy", "--with-gas-price", String(gasPrice), ...args], {
    cwd: path("../../contracts"),
    env: { ...process.env, DEPLOYER_KEY: key, MIN_VETO_WINDOW: String(WINDOW) },
    encoding: "utf8",
  });
}

/** Deploys once. A second run after a failure reuses the factory it already paid for. */
async function deploy(key: Hex) {
  if (existsSync(files.deployment)) {
    const { factory } = JSON.parse(readFileSync(files.deployment, "utf8")) as { factory: Address };
    check((await chain.getCode({ address: factory })) !== undefined, `the saved factory ${factory} exists`);
    return { detail: factory };
  }
  const gasPrice = await chain.getGasPrice();
  const run = forge([], key, gasPrice);
  const factory = /BlackballLauncherFactory (0x[0-9a-fA-F]{40})/.exec(run.stdout)?.[1] as Address | undefined;
  if (run.status !== 0 || !factory) throw new Error(run.stderr || run.stdout);
  await holdForkPrice();
  mkdirSync(path("../../contracts/deployments"), { recursive: true });
  writeFileSync(files.deployment, `${JSON.stringify({ chainId: 97, factory, minVetoWindow: WINDOW }, null, 2)}\n`);
  if (!fork) {
    const verified = forge(["--resume", "--verify", "--verifier", "sourcify"], key, gasPrice).status === 0;
    console.log(verified ? "Source verified on Sourcify" : "Source not verified; the deployment itself is fine");
  }
  return { detail: factory };
}

const lockFee = () => chain.readContract({ address: PORTAL, abi: portalAbi, functionName: "SALT_LOCK_FEE" });

async function openSale(creator: PrivateKeyAccount, factory: Address, name: string, symbol: string, saleDuration: number) {
  const config = encodeAbiParameters(configTypes, [
    { name, symbol, meta: "", salt: await mineSalt(PORTAL, TOKEN_IMPL), quoteToken: TEST_USD, ticketPrice: PRICE, ticketCount: TICKETS, vetoPercent: 30, saleDuration, vetoWindow: WINDOW },
  ]);
  const receipt = await send(creator, PORTAL, portalAbi, "newLauncher", [factory, config], await lockFee());
  const [event] = parseEventLogs({ abi: portalAbi, logs: receipt.logs, eventName: "FlapNewLauncherCreated" });
  check(event !== undefined, "the Portal created the sale");
  return { detail: event.args.launcher, hash: receipt.transactionHash };
}

async function earnTax(trader: PrivateKeyAccount, token: Address) {
  const processor = await chain.readContract({ address: token, abi: taxAbi, functionName: "taxProcessor" });
  await send(trader, TEST_USD, usdAbi, "mint", [trader.address, parseEther("100000")]);
  for (const asset of [TEST_USD, token]) await send(trader, asset, usdAbi, "approve", [ROUTER, maxUint256]);
  const swap = (amount: bigint, route: Address[]) =>
    send(trader, ROUTER, routerAbi, "swapExactTokensForTokensSupportingFeeOnTransferTokens", [amount, 0n, route, trader.address, 2n ** 255n], 0n, SWAP_GAS);
  let trades = 0;
  while ((await chain.readContract({ address: processor, abi: taxAbi, functionName: "marketQuoteBalance" })) === 0n) {
    check(trades < 40, "tax arrives within 40 trades");
    await swap(parseEther("1200"), [TEST_USD, token]);
    await swap(await chain.readContract({ address: token, abi: usdAbi, functionName: "balanceOf", args: [trader.address] }), [token, TEST_USD]);
    trades += 2;
  }
  const { transactionHash } = await send(trader, processor, taxAbi, "dispatch");
  return { detail: `sent to the sale after ${trades} router trades`, hash: transactionHash };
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
  const inputs: Hex[] = [];
  for (const [n, i] of VETOERS.entries()) {
    proof = encodeProof(await proveVeto(identities[i], commitments, scope));
    const ball = await once(`Black ball ${n + 1}`, async () => {
      const { ok, hash, error } = await relay(proof);
      check(ok && hash !== undefined, `the relayer sends a veto: ${error}`);
      await mined(hash);
      const { from } = await chain.getTransaction({ hash });
      check(!participants.some((address) => address.toLowerCase() === from.toLowerCase()), "no participant's wallet signs a veto");
      return { detail: "sent by the relayer", hash };
    });
    check(ball.hash !== undefined, "a sent veto has a hash");
    inputs.push((await chain.getTransaction({ hash: ball.hash })).input);
  }
  await once("Same shape", async () => {
    const shapes = inputs.map((data) => {
      const { args } = decodeFunctionData({ abi: vetoAbi, data });
      return `${args[1].merkleTreeDepth} levels, ${size(data)} bytes`;
    });
    check(new Set(shapes).size === 1, `every vote looks the same: ${shapes.join("; ")}`);
    return { detail: `all three votes are ${shapes[0]}` };
  });
  await once("Same ball again", async () => {
    check(!(await relay(proof)).ok, "a second veto from the same ticket is refused");
    return { detail: "refused" };
  });
  server.close();
}

async function runSale(deployer: PrivateKeyAccount, factory: Address) {
  const [creator, trader] = [wallet(keyOf("creator")), wallet(keyOf("trader"))];
  const opened = await once("Open the sale", async () => {
    await fund(deployer, creator.address, GAS.creator, await lockFee());
    return openSale(creator, factory, "Quiet Ledger", "LEDGER", 172_800);
  });
  const sale = opened.detail as Address;

  const backers = Array.from({ length: TICKETS }, (_, i) => wallet(keyOf(`backer ${i}`)));
  const identities = await Promise.all(
    backers.map(async (b) => ticketIdentity(await b.signMessage({ message: identityMessage(bscTestnet.id, sale) }), 0)),
  );
  const read = { address: sale, abi: launcherAbi } as const;
  for (const [i, backer] of backers.entries()) {
    const last = i + 1 === TICKETS;
    await once(`Ticket ${i + 1}`, async () => {
      // The last buyer also pays the gas for the launch.
      await fund(deployer, backer.address, last ? GAS.lastBacker : GAS.backer);
      await send(backer, TEST_USD, usdAbi, "mint", [backer.address, PRICE]);
      await send(backer, TEST_USD, usdAbi, "approve", [sale, PRICE]);
      const { transactionHash } = await send(backer, sale, launcherAbi, "buyTicket", [identities[i].commitment]);
      return { detail: last ? "the last one, which launches the token on Flap" : "sold", hash: transactionHash };
    });
  }
  check(await chain.readContract({ ...read, functionName: "launched" }), "the last ticket launches the token");
  const token = await chain.readContract({ ...read, functionName: "token" });
  await once("Token", async () => ({ detail: token }));

  await once("Trade tax", async () => {
    await fund(deployer, trader.address, GAS.trader);
    return earnTax(trader, token);
  });
  const payout = () => chain.readContract({ ...read, functionName: "payouts", args: [1n] });
  await once("Creator asks", async () => {
    await fund(deployer, creator.address, GAS.small);
    const { transactionHash } = await send(creator, sale, launcherAbi, "requestPayout");
    const [amount] = await payout();
    check(amount > 0n, "trade tax reached the sale");
    return { detail: usd(amount), hash: transactionHash };
  });
  await relayVetoes(sale, identities, [creator, trader, ...backers].map((account) => account.address));

  const [amount, deadline] = await payout();
  await once("Settle", async () => {
    await waitUntil(BigInt(deadline) + 15n);
    await fund(deployer, backers[0].address, GAS.small);
    const { transactionHash } = await send(backers[0], sale, launcherAbi, "settle", [1n]);
    check((await chain.readContract({ ...read, functionName: "creatorOwed" })) === 0n, "the creator gets nothing");
    return { detail: "blocked; the creator gets nothing", hash: transactionHash };
  });
  await once("Backer claims", async () => {
    await fund(deployer, backers[2].address, GAS.small);
    const held = () => chain.readContract({ address: TEST_USD, abi: usdAbi, functionName: "balanceOf", args: [backers[2].address] });
    const before = await held(); // The same wallet may have claimed in an earlier run.
    const { transactionHash } = await send(backers[2], sale, launcherAbi, "claimVetoShare");
    const share = (await held()) - before;
    check(share === amount / BigInt(TICKETS), "each ticket gets a tenth");
    return { detail: usd(share), hash: transactionHash };
  });
  for (const account of [creator, trader, ...backers]) await sweep(account, deployer.address);
}

/** An open sale to try costs a second Portal fee, so it only opens when the deployer can pay for it. */
async function openForVisitors(deployer: PrivateKeyAccount, factory: Address): Promise<Address | undefined> {
  const need = (await lockFee()) + (GAS.openSale * (await chain.getGasPrice()) * 12n) / 10n;
  const held = await chain.getBalance({ address: deployer.address });
  if (!state.steps.some(({ step }) => step === "Sale for visitors") && held < need) {
    console.log(`No sale for visitors yet. Add ${formatEther(need - held)} tBNB and run this again to open it.`);
    return undefined;
  }
  return (await once("Sale for visitors", () => openSale(deployer, factory, "Open Ledger", "OPEN", 45 * 86_400))).detail as Address;
}

function saveEvidence(factory: Address, visitorSale?: Address) {
  const link = (kind: string, value: string) => `[${value.slice(0, 10)}…](https://testnet.bscscan.com/${kind}/${value})`;
  const rows = state.steps.map(({ step, detail, hash }) => `| ${step} | ${detail} | ${hash ? link("tx", hash) : ""} |`);
  writeFileSync(
    files.evidence,
    `# Public testnet run\n\nBSC testnet, chain 97. Factory ${link("address", factory)}. One operator ran every wallet by script. Tickets were paid in the test USD that Flap's testnet Portal accepts; it has no value.\n\n${visitorSale ? `Open sale to try: ${link("address", visitorSale)}\n\n` : ""}| Step | Result | Transaction |\n|---|---|---|\n${rows.join("\n")}\n`,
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
  check((await chain.getChainId()) === bscTestnet.id, "the RPC serves BSC testnet, chain 97");
  const gasPrice = await chain.getGasPrice();
  const budget = (await lockFee()) + RUN_GAS * gasPrice;
  if (fork) await chain.setBalance({ address: deployer.address, value: budget });
  const before = await chain.getBalance({ address: deployer.address });
  check(
    state.steps.length > 0 || before >= budget,
    `${deployer.address} needs ${formatEther(budget)} tBNB and holds ${formatEther(before)}. Nothing was sent`,
  );
  console.log(`Budget ${formatEther(budget)} tBNB at ${formatGwei(gasPrice)} gwei`);

  const factory = (await once("Deploy", () => deploy(key))).detail as Address;
  const relayer = keyOf("relayer");
  Object.assign(process.env, { FACTORY: factory, RELAYER_KEY: relayer, RPC_URL: RPC });
  writeFileSync(files.env, `VITE_FACTORY=${factory}\nFACTORY=${factory}\nRPC_URL=${UPSTREAM}\nRELAYER_KEY=${relayer}\n`, { mode: 0o600 });
  const { address: relayerAddress } = wallet(relayer);
  await once("Relayer", async () => {
    await fund(deployer, relayerAddress, GAS.veto * (VISITOR_VETOES + BigInt(VETOERS.length)));
    return { detail: `${relayerAddress}, holds the gas for the secret votes` };
  });

  await runSale(deployer, factory);
  const after = await chain.getBalance({ address: deployer.address });
  if (fork) await chain.setBalance({ address: deployer.address, value: (await lockFee()) + GAS.openSale * gasPrice * 2n });
  saveEvidence(factory, await openForVisitors(deployer, factory));
  const vetoesLeft = (await chain.getBalance({ address: relayerAddress })) / (GAS.veto * gasPrice);
  console.log(`\nEvery check passed. The deployer went from ${formatEther(before)} to ${formatEther(after)} tBNB before the sale for visitors. The relayer can send ${vetoesLeft} more vetoes.`);
  console.log(fork ? "This ran on a local fork; nothing reached the public testnet." : `Wrote ${Object.values(files).join(", ")}`);
}

const anvil = fork
  ? spawn("anvil", ["--fork-url", UPSTREAM, "--chain-id", "97", "--port", "8622", "--silent", "--base-fee", String(GAS_PRICE), "--no-priority-fee"], { stdio: "inherit" })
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
