import { useState } from "react";
import { BallotBox } from "./BallotBox.tsx";
import { formatEther, type Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { chain, publicClient, signMessage, wallet } from "./chain.ts";
import { identityMessage, ticketIdentity } from "./identity.ts";
import { decodeProof, encodeProof, proveVeto, type VetoProof } from "./proof.ts";
import { useAction, type Status } from "./useAction.ts";
import type { Sale } from "./useSale.ts";

const bnb = (value: bigint) => `${Number(formatEther(value)).toLocaleString("en", { maximumFractionDigits: 5 })} tBNB`;
const short = (address: Address) => `${address.slice(0, 6)}…${address.slice(-4)}`;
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

interface Props {
  sale: Sale;
  account: Address | undefined;
  refresh: () => Promise<void>;
}

export function SalePanel({ sale, account, refresh }: Props) {
  const { status, run } = useAction(refresh);
  const full = sale.sold === sale.ticketCount;
  const expired = !full && sale.now >= sale.saleDeadline;
  const isCreator = account?.toLowerCase() === sale.creator.toLowerCase();
  const open = sale.payout && !sale.payout.settled ? sale.payout : undefined;
  const votingOpen = open && sale.now < open.deadline;
  const last = sale.payout?.settled ? sale.payout : undefined;
  const held = sale.mine?.tickets ?? 0;

  const send = (functionName: "refund" | "claimTokens" | "requestPayout" | "withdrawCreator" | "claimVetoShare") => () =>
    wallet().writeContract({ account: account!, address: sale.address, abi: launcherAbi, functionName });

  async function buy() {
    const signature = await signMessage(account!, identityMessage(chain.id, sale.address));
    // Anyone can copy a pending commitment and register it first, so take the next one nobody has used.
    const taken = await publicClient.readContract({ address: sale.address, abi: launcherAbi, functionName: "getCommitments" });
    let index = 0;
    let identity = await ticketIdentity(signature, index);
    while (taken.includes(identity.commitment)) identity = await ticketIdentity(signature, ++index);
    return wallet().writeContract({
      account: account!,
      address: sale.address,
      abi: launcherAbi,
      functionName: "buyTicket",
      args: [identity.commitment],
      value: sale.ticketPrice,
    });
  }

  return (
    <section className="sale" aria-labelledby="sale-title">
      <header>
        <h3 id="sale-title">
          {sale.name} <span className="muted">{sale.symbol}</span>
        </h3>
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
        vetoes={open?.vetoes ?? 0}
        needed={sale.vetoesNeeded}
        caption={`${sale.sold} of ${sale.ticketCount} tickets sold${open ? `, ${balls(open.vetoes)} of ${sale.vetoesNeeded} needed` : ""}.`}
      />

      <dl className="facts">
        <div>
          <dt>Ticket</dt>
          <dd>{bnb(sale.ticketPrice)}</dd>
        </div>
        <div>
          <dt>Sold</dt>
          <dd>
            {sale.sold} of {sale.ticketCount}
          </dd>
        </div>
        <div>
          <dt>Vetoes that block</dt>
          <dd>{sale.vetoesNeeded}</dd>
        </div>
        <div>
          <dt>Veto window</dt>
          <dd>{duration(sale.vetoWindow)}</dd>
        </div>
        <div>
          <dt>{sale.launched ? "Tax waiting" : "Sale closes"}</dt>
          <dd>{sale.launched ? bnb(sale.available) : when(sale.saleDeadline)}</dd>
        </div>
      </dl>

      {!account && <p className="muted">Connect a wallet to take part.</p>}
      {sale.launched && !open && !last && sale.available === 0n && (
        <p className="muted">The token has launched. Its trade tax collects here, and the creator has to ask for it.</p>
      )}
      {last && (
        <p className="result">
          Payout {last.id.toString()}, {bnb(last.amount)}:{" "}
          {last.vetoes >= sale.vetoesNeeded
            ? `blocked by ${balls(last.vetoes)}. It was split between the ticket holders.`
            : `passed with ${balls(last.vetoes)}. It went to the creator.`}
        </p>
      )}

      {account && !sale.launched && !expired && !full && (
        <div className="actions">
          <button disabled={status.busy} onClick={() => run("Buying a ticket", buy)}>
            Buy a ticket for {bnb(sale.ticketPrice)}
          </button>
          <p className="muted">
            You sign a message first. It creates the secret this ticket vetoes with, and stays in your browser. The last
            ticket launches the token.
          </p>
        </div>
      )}

      {account && expired && (sale.mine?.tickets ?? 0) > 0 && (
        <div className="actions">
          <button disabled={status.busy} onClick={() => run("Refunding", send("refund"))}>
            Refund my tickets
          </button>
          <p className="muted">The sale did not fill in time.</p>
        </div>
      )}

      {account && sale.launched && (
        <div className="actions">
          {(sale.mine?.tickets ?? 0) > 0 && !sale.mine?.tokensClaimed && (
            <button className="quiet" disabled={status.busy} onClick={() => run("Claiming tokens", send("claimTokens"))}>
              Claim my tokens
            </button>
          )}
          {(sale.mine?.vetoShare ?? 0n) > 0n && (
            <button disabled={status.busy} onClick={() => run("Claiming", send("claimVetoShare"))}>
              Claim {bnb(sale.mine!.vetoShare)} from vetoed payouts
            </button>
          )}
          {isCreator && !open && sale.available > 0n && (
            <button disabled={status.busy} onClick={() => run("Requesting payout", send("requestPayout"))}>
              Request {bnb(sale.available)}
            </button>
          )}
          {isCreator && sale.creatorOwed > 0n && (
            <button disabled={status.busy} onClick={() => run("Withdrawing", send("withdrawCreator"))}>
              Withdraw {bnb(sale.creatorOwed)}
            </button>
          )}
        </div>
      )}

      {open && (
        <div className="payout">
          <h4>
            Payout {open.id.toString()}: {bnb(open.amount)}
          </h4>
          <p>
            {open.vetoes >= sale.vetoesNeeded
              ? `${balls(open.vetoes)}: enough to block this payout.`
              : `${open.vetoes} of ${sale.vetoesNeeded} black balls so far.`}{" "}
            {votingOpen ? `Voting closes ${when(open.deadline)}.` : "Voting is closed. Anyone can settle it."}
          </p>
          {!votingOpen && account && (
            <button
              disabled={status.busy}
              onClick={() =>
                run("Settling", () =>
                  wallet().writeContract({
                    account,
                    address: sale.address,
                    abi: launcherAbi,
                    functionName: "settle",
                    args: [open.id],
                  }),
                )
              }
            >
              Settle payout
            </button>
          )}
          {votingOpen && <Veto sale={sale} id={open.id} account={account} refresh={refresh} />}
        </div>
      )}

      <StatusLine status={status} />
    </section>
  );
}

function Veto({ sale, id, account, refresh }: { sale: Sale; id: bigint; account: Address | undefined; refresh: () => Promise<void> }) {
  const { status, run } = useAction(refresh);
  const [proof, setProof] = useState("");
  const holds = (sale.mine?.tickets ?? 0) > 0;

  async function prove() {
    const c = { address: sale.address, abi: launcherAbi } as const;
    const signature = await signMessage(account!, identityMessage(chain.id, sale.address));
    const [commitments, scope, spent] = await Promise.all([
      publicClient.readContract({ ...c, functionName: "getCommitments" }),
      publicClient.readContract({ ...c, functionName: "scopeOf", args: [id] }),
      publicClient.readContract({ ...c, functionName: "getSpentNullifiers", args: [id] }),
    ]);
    for (let index = 0; index < commitments.length; index++) {
      const identity = await ticketIdentity(signature, index);
      if (!commitments.includes(identity.commitment)) continue;
      const veto = await proveVeto(identity, commitments, scope);
      if (spent.includes(veto.nullifier)) continue;
      setProof(encodeProof(veto));
      return "Proof ready. It does not say which ticket or wallet made it.";
    }
    throw new Error("None of your tickets can veto this payout again.");
  }

  async function viaRelayer() {
    const response = await fetch("/api/veto", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ launcher: sale.address, id: id.toString(), proof }),
    });
    const data = (await response.json().catch(() => ({}))) as { hash?: string; error?: string };
    if (!response.ok || !data.hash) throw new Error(data.error ?? "The relayer is not reachable. Use another wallet.");
    setProof("");
    return data.hash;
  }

  async function fromWallet() {
    const decoded: VetoProof = decodeProof(proof);
    const hash = await wallet().writeContract({
      account: account!,
      address: sale.address,
      abi: launcherAbi,
      functionName: "veto",
      args: [id, decoded],
    });
    setProof("");
    return hash;
  }

  return (
    <div className="veto">
      {holds && (
        <button disabled={status.busy} onClick={() => run("Building your proof", prove)}>
          Make a veto proof
        </button>
      )}
      <details>
        <summary>{proof ? "Show the proof to copy it" : "Paste a proof made on another device"}</summary>
        <textarea
          aria-label="Veto proof"
          rows={3}
          value={proof}
          onChange={(event) => setProof(event.target.value)}
          spellCheck={false}
        />
      </details>
      <div className="actions">
        <button disabled={status.busy || !proof} onClick={() => run("Sending through the relayer", viaRelayer)}>
          Send through the relayer
        </button>
        <button className="quiet" disabled={status.busy || !proof || !account} onClick={() => run("Vetoing", fromWallet)}>
          Send from this wallet
        </button>
      </div>
      {holds && (
        <p className="warning">
          This wallet holds tickets. If it sends the veto itself, everyone can see it was you. Use the relayer, or copy
          the proof and submit it from a wallet with no link to this one.
        </p>
      )}
      <StatusLine status={status} />
    </div>
  );
}
