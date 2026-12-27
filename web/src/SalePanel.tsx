import { useEffect, useState } from "react";
import { BallotBox } from "./BallotBox.tsx";
import { formatEther, zeroAddress, type Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { chain, publicClient, signMessage, wallet } from "./chain.ts";
import { taxAbi, TEST_USD, usdAbi } from "./flap.ts";
import { identityMessage, ticketIdentity } from "./identity.ts";
import { proveVeto } from "./proof.ts";
import { decodeProof, encodeProof } from "./proof-format.ts";
import { confirmed, useAction, type Status } from "./useAction.ts";
import { PayoutSlip } from "./PayoutSlip.tsx";
import { short, useCopy } from "./shared.tsx";
import type { Sale } from "./useSale.ts";

const plain = (value: bigint) => Number(formatEther(value)).toLocaleString("en", { maximumFractionDigits: 4 });
const amountIn = (unit: string) => (value: bigint) => `${plain(value)} ${unit}`;
const when = (seconds: bigint) =>
  new Date(Number(seconds) * 1000).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
const duration = (seconds: number) =>
  seconds >= 3600 ? `${+(seconds / 3600).toFixed(1)} hours` : `${Math.round(seconds / 60)} minutes`;
const balls = (count: number) => `${count} black ${count === 1 ? "ball" : "balls"}`;
const explorer = (address: Address) => `${chain.blockExplorers.default.url}/address/${address}`;

export function StatusLine({ status }: { status: Status }) {
  return (
    <p className={status.failed ? "status failed" : "status"} role="status">
      {status.message}
    </p>
  );
}

type SimpleStep = "refund" | "claimTokens" | "requestPayout" | "withdrawCreator" | "claimVetoShare";

interface Props {
  sale: Sale;
  account: Address | undefined;
  connect: () => void;
  refresh: () => Promise<void>;
}

export function SalePanel({ sale, account, connect, refresh }: Props) {
  const { status, run } = useAction(refresh);
  const full = sale.sold === sale.ticketCount;
  const expired = !full && sale.now >= sale.saleDeadline;
  const isCreator = account?.toLowerCase() === sale.creator.toLowerCase();
  const open = sale.payout && !sale.payout.settled ? sale.payout : undefined;
  const votingOpen = open && sale.now < open.deadline;
  const last = sale.payout?.settled ? sale.payout : undefined;
  const held = sale.mine?.tickets ?? 0;
  const native = sale.quoteToken === zeroAddress;
  const money = amountIn(sale.unit);

  // Asking the contract first lets a step that cannot work say why, before the wallet opens.
  const contract = { account: account!, address: sale.address, abi: launcherAbi } as const;
  const send = (functionName: SimpleStep) => async () => {
    const { request } = await publicClient.simulateContract({ ...contract, functionName });
    return (await wallet()).writeContract(request);
  };
  const settle = (id: bigint) => async () => {
    const { request } = await publicClient.simulateContract({ ...contract, functionName: "settle", args: [id] });
    return (await wallet()).writeContract(request);
  };

  /** Test USD is free on testnet, so the app mints what the ticket costs and approves exactly that. */
  async function prepareUsd(price: bigint) {
    const usd = { address: sale.quoteToken, abi: usdAbi } as const;
    const [balance, allowance] = await Promise.all([
      publicClient.readContract({ ...usd, functionName: "balanceOf", args: [account!] }),
      publicClient.readContract({ ...usd, functionName: "allowance", args: [account!, sale.address] }),
    ]);
    const client = await wallet();
    if (balance < price && sale.quoteToken === TEST_USD) {
      await confirmed(
        await client.writeContract({ ...usd, account: account!, functionName: "mint", args: [account!, price] }),
      );
    }
    if (allowance < price) {
      await confirmed(
        await client.writeContract({ ...usd, account: account!, functionName: "approve", args: [sale.address, price] }),
      );
    }
  }

  async function buy() {
    const signature = await signMessage(account!, identityMessage(chain.id, sale.address));
    // Anyone can copy a pending commitment and register it first, so take the next one nobody has used.
    const taken = await publicClient.readContract({
      address: sale.address,
      abi: launcherAbi,
      functionName: "getCommitments",
    });
    let index = 0;
    let identity = await ticketIdentity(signature, index);
    while (taken.includes(identity.commitment)) identity = await ticketIdentity(signature, ++index);
    if (!native) await prepareUsd(sale.ticketPrice);
    return (await wallet()).writeContract({
      account: account!,
      address: sale.address,
      abi: launcherAbi,
      functionName: "buyTicket",
      args: [identity.commitment],
      value: native ? sale.ticketPrice : 0n,
    });
  }

  const collectTax = async () =>
    (await wallet()).writeContract({
      account: account!,
      address: sale.waitingTax!.processor,
      abi: taxAbi,
      functionName: "dispatch",
    });

  return (
    <section className="panel sale" aria-labelledby="sale-title">
      <header>
        <h2 id="sale-title">
          {sale.name} <span className="muted">{sale.symbol}</span>
        </h2>
        <p className="muted">
          Sale <a href={explorer(sale.address)}>{short(sale.address)}</a> by {short(sale.creator)}
          {sale.launched && (
            <>
              , token <a href={explorer(sale.token)}>{short(sale.token)}</a>
            </>
          )}
        </p>
        {account && (held > 0 || isCreator) && (
          <p className="role">
            {held > 0 && `You hold ${held} of ${sale.ticketCount} tickets.`} {isCreator && "You opened this sale."}
          </p>
        )}
      </header>

      <BallotBox
        total={sale.ticketCount}
        sold={sale.sold}
        vetoes={(open ?? last)?.vetoes ?? 0}
        needed={sale.vetoesNeeded}
        caption={`${sale.sold} of ${sale.ticketCount} tickets sold${open ? `, ${balls(open.vetoes)} of ${sale.vetoesNeeded} needed` : ""}`}
      />

      {open && (
        <PayoutSlip id={open.id.toString()} amount={plain(open.amount)} unit={sale.unit} state="open">
          <p>
            {open.vetoes >= sale.vetoesNeeded
              ? `${balls(open.vetoes)}: enough to block this payout.`
              : `${open.vetoes} of ${sale.vetoesNeeded} black balls so far.`}{" "}
            {votingOpen ? `Voting closes ${when(open.deadline)}.` : "Voting is closed. Anyone can settle it."}
          </p>
          {!votingOpen && account && (
            <button
              className="btn ink"
              disabled={status.busy}
              onClick={() => run("Settling", settle(open.id))}
            >
              Settle payout
            </button>
          )}
          {!votingOpen && !account && (
            <button className="btn ink" onClick={connect}>
              Connect a wallet to settle it
            </button>
          )}
          {votingOpen && <Veto sale={sale} id={open.id} account={account} connect={connect} refresh={refresh} />}
        </PayoutSlip>
      )}
      {last && (
        <PayoutSlip
          id={last.id.toString()}
          amount={plain(last.amount)}
          unit={sale.unit}
          state={last.vetoes >= sale.vetoesNeeded ? "blocked" : "paid"}
        >
          <p>
            {last.vetoes >= sale.vetoesNeeded
              ? `${balls(last.vetoes)}, and ${sale.vetoesNeeded} block a payout. The money was split between the ticket holders.`
              : `${balls(last.vetoes)}, and it takes ${sale.vetoesNeeded} to block a payout.`}
          </p>
        </PayoutSlip>
      )}

      <dl className="facts">
        <div>
          <dt>Ticket</dt>
          <dd>{money(sale.ticketPrice)}</dd>
        </div>
        <div>
          <dt>Sold</dt>
          <dd>
            {sale.sold} of {sale.ticketCount}
          </dd>
        </div>
        <div>
          <dt>Votes to block</dt>
          <dd>{sale.vetoesNeeded}</dd>
        </div>
        <div>
          <dt>Time to vote</dt>
          <dd>{duration(sale.vetoWindow)}</dd>
        </div>
        <div>
          <dt>{sale.launched ? "Tax waiting" : expired ? "Sale closed" : "Sale closes"}</dt>
          <dd>{sale.launched ? money(sale.available) : when(sale.saleDeadline)}</dd>
        </div>
      </dl>

      {!account && !sale.launched && !expired && (
        <div className="actions">
          <button className="btn" onClick={connect}>
            Connect a wallet to buy a ticket
          </button>
        </div>
      )}
      {sale.launched && !open && !last && sale.available === 0n && (
        <p className="muted">The token has launched. Its trade tax collects here, and the creator has to ask for it.</p>
      )}
      {account && !sale.launched && !expired && !full && (
        <div className="actions">
          <button className="btn" disabled={status.busy} onClick={() => run("Buying a ticket", buy)}>
            Buy a ticket for {money(sale.ticketPrice)}
          </button>
          <p className="muted">
            You sign a message first. It creates the secret this ticket votes with, and stays in your browser. The last
            ticket launches the token.
            {!native &&
              " Test USD is free: the app mints what you need, then your wallet asks you to approve it and buy."}
          </p>
        </div>
      )}

      {expired && (
        <div className="actions">
          {held > 0 && (
            <button className="btn" disabled={status.busy} onClick={() => run("Refunding", send("refund"))}>
              Refund my {held === 1 ? "ticket" : `${held} tickets`}
            </button>
          )}
          {!account && sale.sold > 0 && (
            <button className="btn" onClick={connect}>
              Connect a wallet to get a refund
            </button>
          )}
          <p className="muted">
            This sale did not fill in time, so no token was launched. Everyone who bought a ticket gets the full price back.
          </p>
        </div>
      )}

      {account && sale.launched && (
        <div className="actions">
          {(sale.mine?.tickets ?? 0) > 0 && !sale.mine?.tokensClaimed && (
            <button
              className="btn line"
              disabled={status.busy}
              onClick={() => run("Claiming tokens", send("claimTokens"))}
            >
              Claim my tokens
            </button>
          )}
          {(sale.mine?.vetoShare ?? 0n) > 0n && (
            <button className="btn" disabled={status.busy} onClick={() => run("Claiming", send("claimVetoShare"))}>
              Claim {money(sale.mine!.vetoShare)} from vetoed payouts
            </button>
          )}
          {sale.waitingTax && sale.waitingTax.amount > 0n && (
            <button className="btn line" disabled={status.busy} onClick={() => run("Bringing in the tax", collectTax)}>
              Bring in {money(sale.waitingTax.amount)} of trade tax
            </button>
          )}
          {isCreator && !open && sale.available > 0n && (
            <button
              className="btn"
              disabled={status.busy}
              onClick={() => run("Requesting payout", send("requestPayout"))}
            >
              Request {money(sale.available)}
            </button>
          )}
          {isCreator && sale.creatorOwed > 0n && (
            <button className="btn" disabled={status.busy} onClick={() => run("Withdrawing", send("withdrawCreator"))}>
              Withdraw {money(sale.creatorOwed)}
            </button>
          )}
        </div>
      )}

      <StatusLine status={status} />
    </section>
  );
}

function Veto({
  sale,
  id,
  account,
  connect,
  refresh,
}: {
  sale: Sale;
  id: bigint;
  account: Address | undefined;
  connect: () => void;
  refresh: () => Promise<void>;
}) {
  const { status, run } = useAction(refresh);
  const [proof, setProof] = useState("");
  const [copied, copy] = useCopy();
  const [relayer, setRelayer] = useRelayer();
  const holds = (sale.mine?.tickets ?? 0) > 0;

  async function prove() {
    const c = { address: sale.address, abi: launcherAbi } as const;
    const signature = await signMessage(account!, identityMessage(chain.id, sale.address));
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
    throw new Error(
      found
        ? "Every ticket you hold has voted on this payout."
        : "This signature opens none of the tickets. Sign with the wallet that bought them.",
    );
  }

  async function viaRelayer() {
    const body = JSON.stringify({ launcher: sale.address, id: id.toString(), proof });
    let response: Response;
    try {
      response = await fetch("/api/veto", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      setRelayer("off");
      throw new Error("The relayer did not answer. If the count does not go up in a minute, send the vote another way.");
    }
    const data = (await response.json().catch(() => ({}))) as { hash?: string; error?: string };
    if (!response.ok || !data.hash) throw new Error(data.error ?? "The relayer is not working. Send the vote another way.");
    setProof("");
    return data.hash;
  }

  async function fromWallet() {
    const { request } = await publicClient.simulateContract({
      account: account!,
      address: sale.address,
      abi: launcherAbi,
      functionName: "veto",
      args: [id, decodeProof(proof)],
    });
    const hash = await (await wallet()).writeContract(request);
    setProof("");
    return hash;
  }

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
        <button
          className="btn ink"
          disabled={status.busy}
          onClick={() => run("Sending through the relayer", viaRelayer)}
        >
          Send my secret vote
        </button>
      )}
      {proof && relayer === "off" && (
        <p>
          The relayer is off right now, so a wallet has to send this vote. Everyone can see which wallet does. Copy the
          vote and send it from one that has nothing to do with this sale.
        </p>
      )}
      <details open={proof !== "" && relayer === "off"}>
        <summary>{proof ? "Send it from another wallet" : "I have a vote made on another device"}</summary>
        <textarea
          aria-label="Your vote as text"
          rows={3}
          value={proof}
          onChange={(event) => setProof(event.target.value)}
          spellCheck={false}
        />
        {proof && (
          <div className="actions">
            <button className="btn inkline" onClick={() => copy(proof)}>
              {copied ? "Copied" : "Copy my vote"}
            </button>
            <button
              className="btn inkline"
              disabled={status.busy}
              onClick={account ? () => run("Sending the vote", fromWallet) : connect}
            >
              {account ? `Send from ${short(account)}` : "Connect a wallet to send it"}
            </button>
          </div>
        )}
        {proof && holds && (
          <p className="warning">
            {short(account!)} holds tickets in this sale. If it sends the vote, everyone can see that you objected.
          </p>
        )}
      </details>
      <StatusLine status={status} />
    </div>
  );
}

type Relayer = "asking" | "on" | "off";

/** Whether the site's relayer has a key and gas. No answer counts as off, so the other way to vote appears. */
function useRelayer() {
  const [state, setState] = useState<Relayer>("asking");
  useEffect(() => {
    fetch("/api/veto", { signal: AbortSignal.timeout(10_000) })
      .then((response) => response.json() as Promise<{ ready?: boolean }>)
      .then(({ ready }) => setState(ready ? "on" : "off"))
      .catch(() => setState("off"));
  }, []);
  return [state, setState] as const;
}
