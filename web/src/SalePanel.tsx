import { useState } from "react";
import { BallotBox } from "./BallotBox.tsx";
import { formatEther, zeroAddress, type Address } from "viem";
import { launcherAbi } from "./abi.ts";
import { chain, checked, publicClient, signMessage, wallet } from "./chain.ts";
import { taxAbi } from "./flap.ts";
import { identityMessage, ticketIdentity } from "./identity.ts";
import { mintUsd, spendable } from "./money.ts";
import { nextStep, type StepKey } from "./next-step.ts";
import { DESK } from "./route.ts";
import { StatusLine } from "./StatusLine.tsx";
import { Trade } from "./Trade.tsx";
import { useAction, type Step } from "./useAction.ts";
import { PayoutSlip } from "./PayoutSlip.tsx";
import { short, useCopy } from "./shared.tsx";
import { useRelayer } from "./useRelayer.ts";
import type { Sale } from "./useSale.ts";
import { Vote } from "./Vote.tsx";

const plain = (value: bigint) => Number(formatEther(value)).toLocaleString("en", { maximumFractionDigits: 4 });
const amountIn = (unit: string) => (value: bigint) => `${plain(value)} ${unit}`;
const when = (seconds: bigint) =>
  new Date(Number(seconds) * 1000).toLocaleString("en", { dateStyle: "medium", timeStyle: "short" });
const duration = (seconds: number) =>
  seconds >= 3600 ? `${+(seconds / 3600).toFixed(1)} hours` : `${Math.round(seconds / 60)} minutes`;
const balls = (count: number) => `${count} black ${count === 1 ? "ball" : "balls"}`;
const explorer = (address: Address) => `${chain.blockExplorers.default.url}/address/${address}`;

type SimpleStep = "refund" | "claimTokens" | "requestPayout" | "withdrawCreator" | "claimVetoShare";

interface Props {
  sale: Sale;
  account: Address | undefined;
  connect: () => void;
  refresh: () => Promise<void>;
}

export function SalePanel({ sale, account, connect, refresh }: Props) {
  const { status, run } = useAction(`${sale.address}.${account ?? "none"}.sale`, refresh);
  const full = sale.sold === sale.ticketCount;
  const expired = !full && sale.now >= sale.saleDeadline;
  const isCreator = account?.toLowerCase() === sale.creator.toLowerCase();
  const open = sale.payout && !sale.payout.settled ? sale.payout : undefined;
  const votingOpen = open && sale.now < open.deadline;
  const last = sale.payout?.settled ? sale.payout : undefined;
  const held = sale.mine?.tickets ?? 0;
  const native = sale.quoteToken === zeroAddress;
  const money = amountIn(sale.unit);
  const left = sale.ticketCount - sale.sold;
  const [wanted, setWanted] = useState(1);
  const buying = Math.min(Math.max(1, wanted), left);
  const [relayer, setRelayer] = useRelayer();
  const [linkCopied, copyLink] = useCopy();
  const step = nextStep(sale, isCreator);
  // One bright button at a time: the one the next step names.
  const look = (...keys: StepKey[]) => (keys.includes(step.key) ? "btn" : "btn line");

  // Asking the contract first lets a step that cannot work say why, before the wallet opens.
  const contract = { account: account!, address: sale.address, abi: launcherAbi } as const;
  const simple = (functionName: SimpleStep) => async ({ send }: Step) => {
    await send(async () => {
      const { request } = await checked(() => publicClient.simulateContract({ ...contract, functionName }));
      return (await wallet()).writeContract(request);
    });
  };
  const settle = (id: bigint) => async ({ send }: Step) => {
    await send(async () => {
      const { request } = await checked(() => publicClient.simulateContract({ ...contract, functionName: "settle", args: [id] }));
      return (await wallet()).writeContract(request);
    });
  };

  async function buy({ report, send }: Step) {
    report("Sign the message in your wallet. It costs nothing and makes the secret your ticket votes with.");
    const signature = await signMessage(account!, identityMessage(chain.id, sale.address));
    report("Preparing your ticket…");
    // Anyone can copy a pending commitment and register it first, so take the next ones nobody has used.
    const taken = await publicClient.readContract({ ...contract, functionName: "getCommitments" });
    const commitments: bigint[] = [];
    for (let index = 0; commitments.length < buying; index++) {
      const { commitment } = await ticketIdentity(signature, index);
      if (!taken.includes(commitment)) commitments.push(commitment);
    }
    const total = sale.ticketPrice * BigInt(buying);
    if (!native) {
      await mintUsd(send, account!, total);
      await spendable(send, sale.quoteToken, account!, sale.address, total);
    }
    for (const [index, commitment] of commitments.entries()) {
      const name = `Ticket ${index + 1} of ${buying}`;
      await send(
        async () => {
          const order = { ...contract, functionName: "buyTicket", args: [commitment], value: native ? sale.ticketPrice : 0n } as const;
          const { request } = await checked(() => publicClient.simulateContract(order));
          return (await wallet()).writeContract(request);
        },
        `Confirm ticket ${index + 1} of ${buying} in your wallet.`,
        name,
      );
    }
    setWanted(1);
    return buying === 1 ? "You bought a ticket." : `You bought ${buying} tickets.`;
  }

  async function collectTax({ send }: Step) {
    const order = { account: account!, address: sale.waitingTax!.processor, abi: taxAbi, functionName: "dispatch" } as const;
    await send(async () => {
      const { request } = await checked(() => publicClient.simulateContract(order));
      return (await wallet()).writeContract(request);
    });
  }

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

      <p className="next-step" aria-live="polite">
        <b>Next</b> {step.text}
      </p>

      <BallotBox
        total={sale.ticketCount}
        sold={sale.sold}
        vetoes={(open ?? last)?.vetoes ?? 0}
        needed={sale.vetoesNeeded}
        caption={`${sale.sold} of ${sale.ticketCount} tickets sold${open ? `, ${balls(open.vetoes)}. Each is a vote to block` : ""}`}
      />

      {open && (
        <PayoutSlip id={open.id.toString()} amount={plain(open.amount)} unit={sale.unit} state="open">
          <p>
            {open.vetoes >= sale.vetoesNeeded
              ? `Blocked, with ${open.vetoes} of ${sale.vetoesNeeded} votes needed.`
              : `${open.vetoes} of ${sale.vetoesNeeded} votes to block so far.`}{" "}
            {votingOpen ? `Voting closes ${when(open.deadline)}.` : `Voting closed ${when(open.deadline)}. Anyone can settle it.`}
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
          {votingOpen && <Vote key={open.id.toString()} sale={sale} id={open.id} account={account} connect={connect} refresh={refresh} relayer={relayer} setRelayer={setRelayer} enough={open.vetoes >= sale.vetoesNeeded} />}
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
              ? `${last.vetoes} of ${sale.vetoesNeeded} votes needed. Each ticket holder can claim a part of this money.`
              : `${last.vetoes} of ${sale.vetoesNeeded} votes needed, so it went to the creator.`}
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
          <dt>{sale.launched ? "Tax to ask for" : expired ? "Sale closed" : "Sale closes"}</dt>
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
      {account && !sale.launched && !expired && (
        <div className="actions">
          <label className="how-many">
            How many
            <input
              type="number"
              min={1}
              max={left}
              value={wanted}
              onChange={(event) => setWanted(Math.floor(Number(event.target.value)))}
            />
          </label>
          <button className={look("buy")} disabled={status.busy} onClick={() => run("Buying", buy)}>
            Buy {buying} {buying === 1 ? "ticket" : "tickets"} for {money(sale.ticketPrice * BigInt(buying))}
          </button>
          <button className={look("share")} onClick={() => copyLink(`${location.origin}${DESK}?sale=${sale.address}`)}>
            {linkCopied ? "Link copied" : "Copy the link to this sale"}
          </button>
          <p className="muted">
            Your wallet asks you to sign once, which is free, then to confirm each ticket.
            {!native && " Test USD is free too: the app gets what you need, with up to two more confirmations."}
          </p>
          {relayer === "off" && (
            <p className="muted">
              Good to know: the relayer, our server that sends votes for you, is off right now. Until it is back, a secret
              vote needs a second account in your wallet, with a little tBNB and no ticket.
            </p>
          )}
        </div>
      )}

      {expired && (
        <div className="actions">
          {held > 0 && (
            <button className="btn" disabled={status.busy} onClick={() => run("Refunding", simple("refund"))}>
              Refund my {held === 1 ? "ticket" : `${held} tickets`}
            </button>
          )}
          {!account && sale.sold > 0 && (
            <button className="btn" onClick={connect}>
              Connect a wallet to get a refund
            </button>
          )}
          <p className="muted">
            No token was launched. Everyone who bought a ticket gets the full price back.
          </p>
        </div>
      )}

      {account && sale.launched && (
        <div className="actions">
          {(sale.mine?.tickets ?? 0) > 0 && !sale.mine?.tokensClaimed && (
            <button
              className={look("claim")}
              disabled={status.busy}
              onClick={() => run("Claiming tokens", simple("claimTokens"))}
            >
              Claim my tokens
            </button>
          )}
          {(sale.mine?.vetoShare ?? 0n) > 0n && (
            <button className={look("share-out")} disabled={status.busy} onClick={() => run(`Claiming ${money(sale.mine!.vetoShare)}`, simple("claimVetoShare"))}>
              Claim my {money(sale.mine!.vetoShare)} of the blocked payout
            </button>
          )}
          {sale.waitingTax && sale.waitingTax.amount > 0n && (
            <button className={look("collect")} disabled={status.busy} onClick={() => run("Bringing in the tax", collectTax)}>
              Bring in {money(sale.waitingTax.amount)} of trade tax
            </button>
          )}
          {isCreator && !open && sale.available > 0n && (
            <button
              className={look("ask")}
              disabled={status.busy}
              onClick={() => run("Asking for the tax", simple("requestPayout"))}
            >
              Ask for {money(sale.available)}
            </button>
          )}
          {isCreator && sale.creatorOwed > 0n && (
            <button className={look("withdraw")} disabled={status.busy} onClick={() => run("Withdrawing", simple("withdrawCreator"))}>
              Withdraw {money(sale.creatorOwed)}
            </button>
          )}
        </div>
      )}

      <StatusLine status={status} />
      {account && sale.launched && <Trade sale={sale} account={account} main={step.key === "trade"} refresh={refresh} />}
      {!account && sale.launched && !open && (
        <div className="actions">
          <button className="btn" onClick={connect}>
            Connect a wallet to trade or claim
          </button>
        </div>
      )}
      <p className="read-at muted">
        Read from BSC testnet at {new Date(sale.readAt).toLocaleTimeString("en", { hour12: false })}. It updates every 8
        seconds.
      </p>
    </section>
  );
}
