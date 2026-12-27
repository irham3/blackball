import { useState } from "react";
import type { Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { chain, checked, publicClient, signMessage, wallet } from "./chain.ts";
import { COUNTED, isCounted, PlainError } from "./errors.ts";
import { identityMessage, ticketIdentity } from "./identity.ts";
import { tabMemory } from "./memory.ts";
import { decodeProof, encodeProof } from "./proof-format.ts";
import { proveVeto } from "./proof.ts";
import { FAUCET_BOT, short, useCopy } from "./shared.tsx";
import { StatusLine } from "./StatusLine.tsx";
import { useAction, type Step } from "./useAction.ts";
import type { Relayer } from "./useRelayer.ts";
import type { Sale } from "./useSale.ts";

/** One vote: made in this browser, then sent by the relayer or by a wallet. */
export function Vote({
  sale,
  id,
  account,
  connect,
  refresh,
  relayer,
  setRelayer,
  enough,
}: {
  sale: Sale;
  id: bigint;
  account: Address | undefined;
  connect: () => void;
  refresh: () => Promise<void>;
  relayer: Relayer;
  setRelayer: (state: Relayer) => void;
  /** The payout is already blocked, so one more vote changes nothing. */
  enough: boolean;
}) {
  const [proof, setProof] = useVote(sale.address, id);
  const { status, run } = useAction(`${sale.address}.${id}.vote`, async (receipt) => {
    if (receipt) setProof("");
    await refresh();
  });
  const [copied, copy] = useCopy();
  const holds = (sale.mine?.tickets ?? 0) > 0;

  async function prove({ report }: Step) {
    report("Sign the message in your wallet. It costs nothing and opens your ticket.");
    const c = { address: sale.address, abi: launcherAbi } as const;
    const signature = await signMessage(account!, identityMessage(chain.id, sale.address));
    report("Making your vote in this browser. The first one downloads a few MB…");
    const [commitments, scope, spent] = await Promise.all([
      publicClient.readContract({ ...c, functionName: "getCommitments" }),
      publicClient.readContract({ ...c, functionName: "scopeOf", args: [id] }),
      publicClient.readContract({ ...c, functionName: "getSpentNullifiers", args: [id] }),
    ]);
    let found = false;
    for (let index = 0; index < commitments.length; index++) {
      const identity = await ticketIdentity(signature, index);
      if (!commitments.includes(identity.commitment)) continue;
      found = true;
      const veto = await proveVeto(identity, commitments, scope);
      if (spent.includes(veto.nullifier)) continue;
      setProof(encodeProof(veto));
      return "Your vote is ready. It does not say which ticket or wallet made it.";
    }
    throw new PlainError(
      found
        ? "Every ticket you hold has voted on this payout."
        : "This signature opens none of the tickets. Sign with the wallet that bought them.",
    );
  }

  /** After a reload the page may offer a vote that had arrived already. That is good news, not a failure. */
  const once = (send: (step: Step) => Promise<string>) => async (step: Step) => {
    try {
      return await send(step);
    } catch (error) {
      if (!isCounted(error)) throw error;
      setProof("");
      return COUNTED;
    }
  };

  /**
   * Looks for the vote among all counted ones. Asking the node about this one transaction would tell it which vote came
   * from this browser, and it also knows the wallet.
   */
  async function counted(nullifier: bigint) {
    const until = Date.now() + 60_000;
    while (Date.now() < until) {
      const spent = await publicClient.readContract({ address: sale.address, abi: launcherAbi, functionName: "getSpentNullifiers", args: [id] });
      if (spent.includes(nullifier)) return;
      await new Promise((resolve) => setTimeout(resolve, 4_000));
    }
    throw new PlainError("The relayer sent your vote, but BSC testnet has not counted it yet. Sending it again is safe: it can only count once.");
  }

  async function viaRelayer({ report }: Step) {
    const { nullifier } = decodeProof(proof);
    report("Your vote: sending it through the relayer…");
    const done = await askRelayer(JSON.stringify({ launcher: sale.address, id: id.toString(), proof }), () => setRelayer("off"));
    if (!done) {
      report("Your vote: sent. Waiting for BSC testnet to count it.");
      await counted(nullifier);
    }
    setProof("");
    return "Your vote is counted, and nobody can see that it was yours.";
  }

  async function fromWallet({ send }: Step) {
    const order = { account: account!, address: sale.address, abi: launcherAbi, functionName: "veto", args: [id, decodeProof(proof)] } as const;
    await send(async () => {
      const { request } = await checked(() => publicClient.simulateContract(order));
      return (await wallet()).writeContract(request);
    });
    setProof("");
    return "Your vote is counted.";
  }

  if (enough && !proof) return <StatusLine status={status} />;
  return (
    <div className="veto">
      {!account && !proof && (
        <button className="btn ink" onClick={connect}>
          Connect the wallet that holds your ticket
        </button>
      )}
      {holds && !proof && (
        <button className="btn ink" disabled={status.busy} onClick={() => run("Making your vote", prove)}>
          Make my secret vote
        </button>
      )}
      {account && !holds && !proof && (
        <p>{short(account)} holds no ticket in this sale, so it has no vote of its own.</p>
      )}
      {proof && relayer === "on" && (
        <button className="btn ink" disabled={status.busy} onClick={() => run("Your vote", once(viaRelayer))}>
          Send my secret vote
        </button>
      )}
      {proof && relayer === "off" && holds && (
        <>
          <p>The relayer, our server that sends votes for you, is off or busy. To stay secret, send this vote from an account that holds no ticket:</p>
          <ol>
            <li>Add a new account in your wallet.</li>
            <li>
              Ask <a href={FAUCET_BOT}>BNB Chain&rsquo;s Telegram bot</a> for free tBNB for it. Do not pass on tBNB from
              this account.
            </li>
            <li>Switch to it. Your vote waits on this page.</li>
          </ol>
        </>
      )}
      {proof && relayer === "off" && !holds && (
        <p>{account ? `${short(account)} holds no ticket here, so sending from it does not give you away.` : "The relayer is off or busy, so a wallet has to send this vote."}</p>
      )}
      {proof && relayer === "off" && (
        <div className="actions">
          <button className={holds ? "btn inkline" : "btn ink"} disabled={status.busy} onClick={account ? () => run("Your vote", once(fromWallet)) : connect}>
            {!account ? "Connect a wallet to send it" : holds ? "Send from this account, not secret" : `Send from ${short(account)}`}
          </button>
          <button className="btn inkline" onClick={() => copy(proof)}>
            {copied ? "Copied" : "Copy my vote"}
          </button>
        </div>
      )}
      <StatusLine status={status} />
      <details>
        <summary>{proof ? "Show the vote as text" : "Paste a vote made in another browser"}</summary>
        <textarea
          aria-label="Your vote as text"
          rows={3}
          value={proof}
          onChange={(event) => setProof(event.target.value)}
          spellCheck={false}
        />
      </details>
    </div>
  );
}

/** A finished vote stays in this tab until it is counted, so a reload or another account does not lose it. */
function useVote(sale: Address, id: bigint) {
  const key = `blackball.vote.${sale}.${id}`;
  const [proof, setProof] = useState(() => tabMemory.get(key) ?? "");
  const keep = (next: string) => {
    setProof(next);
    if (next) tabMemory.set(key, next);
    else tabMemory.remove(key);
  };
  return [proof, keep] as const;
}

/** Sends a vote through the relayer. True once the chain has counted it, false while it is on its way. */
async function askRelayer(body: string, gone: () => void): Promise<boolean> {
  let response: Response;
  try {
    response = await fetch("/api/veto", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      signal: AbortSignal.timeout(60_000),
    });
  } catch (error) {
    gone();
    throw new PlainError("The relayer did not answer. Your vote is still here. Send it from a wallet; it can only count once.", { cause: error });
  }
  const answer: unknown = await response.json().catch(() => undefined);
  const field = (name: string) => {
    if (typeof answer !== "object" || answer === null) return undefined;
    return Reflect.get(answer, name) as unknown;
  };
  if (response.ok) return field("counted") === true;
  if (response.status >= 500) gone();
  const reason = field("error");
  throw new PlainError(typeof reason === "string" ? reason : "The relayer is not working. Your vote is still here. Send it from a wallet.");
}
