// Turns on the relayer of the hosted site: `npm run relayer:setup`, run by whoever owns the Cloudflare project.
// It takes the key left by `npm run deploy:testnet`, or makes a new one, and hands it to Cloudflare through a pipe.
// The key is never printed. The copy on this machine stays in a file git ignores.
import { spawnSync, type StdioOptions } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, formatEther, http, parseEther, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { bscTestnet } from "viem/chains";

const PROJECT = "blackball-app";
const SITE = `https://${PROJECT}.pages.dev`;
const NEW_KEY_FILE = ".env.relayer";
const ENOUGH = parseEther("0.0005");

function savedKey(): Hex | undefined {
  for (const file of [NEW_KEY_FILE, ".env.testnet.local"]) {
    const key = existsSync(file) && /^RELAYER_KEY=(0x[0-9a-fA-F]{64})\s*$/m.exec(readFileSync(file, "utf8"))?.[1];
    if (key) return key as Hex;
  }
}

function newKey(): Hex {
  const key = generatePrivateKey();
  writeFileSync(NEW_KEY_FILE, `RELAYER_KEY=${key}\n`, { mode: 0o600 });
  return key;
}

function run(command: string, args: string[], input?: string) {
  const stdio: StdioOptions = [input === undefined ? "inherit" : "pipe", "inherit", "inherit"];
  if (spawnSync(command, args, { stdio, input }).status !== 0) throw new Error(`${command} ${args.join(" ")} failed.`);
}
const wrangler = (args: string[], input?: string) => run("npx", ["--yes", "wrangler@4", ...args], input);

const key = savedKey() ?? newKey();
const { address } = privateKeyToAccount(key);
const client = createPublicClient({ chain: bscTestnet, transport: http("https://bsc-testnet-rpc.publicnode.com") });
const balance = await client.getBalance({ address });
console.log(`Relayer ${address} holds ${formatEther(balance)} tBNB.`);

const account = spawnSync("npx", ["--yes", "wrangler@4", "whoami"], { encoding: "utf8" });
if (/not authenticated/i.test(`${account.stdout}${account.stderr}`)) wrangler(["login"]);
run("npm", ["run", "build"]);
wrangler(["pages", "secret", "put", "RELAYER_KEY", "--project-name", PROJECT], key);
// Cloudflare gives a secret only to deployments made after it was set.
wrangler(["pages", "deploy", "--project-name", PROJECT, "--branch", "main"]);

if (balance < ENOUGH) {
  console.log(`\nSend 0.005 tBNB to ${address}. The site turns the relayer on by itself once it arrives.`);
  console.log("Free tBNB: https://www.bnbchain.org/en/testnet-faucet");
} else {
  const status = (await (await fetch(`${SITE}/api/veto`)).json()) as { ready?: boolean };
  console.log(status.ready ? `\nThe relayer on ${SITE} is on.` : `\n${SITE} does not report a relayer yet. Open it in a minute.`);
}
