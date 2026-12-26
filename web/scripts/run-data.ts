// Writes src/run.json, the payout the first page shows, from the transactions listed in docs/testnet-run.md.
import { readFileSync, writeFileSync } from "node:fs";
import { createPublicClient, formatEther, getAddress, http, parseEventLogs, slice, type Hex } from "viem";
import { bscTestnet } from "viem/chains";
import { launcherAbi } from "../src/abi.ts";

const client = createPublicClient({
  chain: bscTestnet,
  transport: http(process.env.BSC_TESTNET_RPC_URL ?? "https://data-seed-prebsc-1-s1.bnbchain.org:8545"),
});
const log = readFileSync(new URL("../../docs/testnet-run.md", import.meta.url), "utf8");
const row = (step: string) => {
  const line = log.split("\n").find((text) => text.startsWith(`| ${step} |`));
  if (!line) throw new Error(`docs/testnet-run.md has no row "${step}"`);
  return line;
};
const hashOf = (step: string) => row(step).match(/\/tx\/(0x[0-9a-f]{64})\)/)![1] as Hex;
const clock = (seconds: bigint) => new Date(Number(seconds) * 1000).toISOString().slice(11, 19);
const amount = (wei: bigint) =>
  Number(formatEther(wei)).toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function read(step: string) {
  const hash = hashOf(step);
  const [tx, receipt] = await Promise.all([client.getTransaction({ hash }), client.getTransactionReceipt({ hash })]);
  const { timestamp } = await client.getBlock({ blockNumber: receipt.blockNumber });
  const events = parseEventLogs({ abi: launcherAbi, logs: receipt.logs });
  return { tx, events, timestamp, link: { h: hash, t: clock(timestamp) } };
}

const tickets = await Promise.all(Array.from({ length: 10 }, (_, i) => read(`Ticket ${i + 1}`)));
const votes = await Promise.all([1, 2, 3].map((n) => read(`Black ball ${n}`)));
const [tax, ask, settle, claim] = await Promise.all(["Trade tax", "Creator asks", "Settle", "Backer claims"].map(read));
const requested = ask!.events.find((event) => event.eventName === "PayoutRequested")!.args;
const shared = claim!.events.find((event) => event.eventName === "VetoShareClaimed")!.args;
const buyers = tickets.map(({ tx }) => getAddress(tx.from));

const run = {
  date: new Date(Number(ask!.timestamp) * 1000).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" }),
  amount: amount(requested.amount),
  amountValue: Number(formatEther(requested.amount)),
  share: amount(shared.amount),
  trades: row("Trade tax").match(/after (\d+) router trades/)![1],
  launchedAt: clock(tickets[9]!.timestamp).slice(0, 5),
  windowMinutes: Number(requested.deadline - ask!.timestamp) / 60,
  deadline: clock(requested.deadline),
  creator: getAddress(ask!.tx.from),
  sale: getAddress(ask!.tx.to!),
  relayer: getAddress(votes[0]!.tx.from),
  buyers,
  claimer: buyers.indexOf(getAddress(claim!.tx.from)),
  tx: { tax: tax!.link, ask: ask!.link, settle: settle!.link, claim: claim!.link },
  votes: votes.map(({ tx, link }) => ({
    ...link,
    w: Array.from({ length: 14 }, (_, i) => slice(tx.input, 4 + i * 32, 36 + i * 32).slice(2)),
  })),
};
writeFileSync(new URL("../src/run.json", import.meta.url), `${JSON.stringify(run, null, 2)}\n`);
console.log(`${run.amount} test USD, vote depths ${run.votes.map((vote) => Number(`0x${vote.w[1]}`)).join(", ")}`);
