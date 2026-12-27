import NumberFlow from "@number-flow/react";
import { ArrowCounterClockwise } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { Identity } from "@semaphore-protocol/identity";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { BallotBox } from "./BallotBox.tsx";
import type { VetoProof } from "./proof-format.ts";
import { PayoutSlip } from "./PayoutSlip.tsx";
import { proveVeto, verifyVeto } from "./proof.ts";

type Phase = "open" | "launched" | "voting" | "counted" | "settled" | "claimed";
const TICKETS = 10;
const NEEDED = 3;
const PRICE = 0.25;
const TAX = 0.6;
const SOLD_BEFORE = 7;
const START = { phase: "open" as Phase, sold: SOLD_BEFORE, vetoes: 2 };
const TITLE: Record<Phase, string> = {
  open: "The sale is open",
  launched: "The token is live",
  voting: "The creator asked for the tax",
  counted: "Voting has closed",
  settled: "Payout 1 is settled",
  claimed: "Your share is in your wallet",
};
const UNIT: Record<Phase, string> = {
  open: "tBNB raised",
  launched: "tBNB of tax",
  voting: "tBNB of tax",
  counted: "tBNB of tax",
  settled: "tBNB of tax",
  claimed: "tBNB claimed",
};

const SLIP_NOTE = {
  open: `${NEEDED} of ${TICKETS} tickets can block it.`,
  blocked: "The ten tickets share the money.",
  paid: "Two objections were not enough.",
};

type Vote = { step: "ready" | "proving" | "failed" } | { step: "done"; proof: VetoProof; refused: boolean };

const newRound = () => ({
  identities: Array.from({ length: TICKETS }, () => new Identity()),
  scope: BigInt(crypto.getRandomValues(new Uint32Array(1))[0]!),
});

function shortNumber(value: bigint) {
  const hex = value.toString(16).padStart(64, "0");
  return `0x${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

/** The whole life of one sale with made-up numbers. The vote in it is a real proof, built and checked here. */
export default function ExampleSale() {
  const [sale, setSale] = useState(START);
  const [round, setRound] = useState(newRound);
  const [vote, setVote] = useState<Vote>({ step: "ready" });
  const { phase, sold, vetoes } = sale;
  const mine = sold - SOLD_BEFORE;
  const voting = phase !== "open" && phase !== "launched";
  const blocked = vetoes >= NEEDED;
  const settled = phase === "settled" || phase === "claimed";
  const slip = !settled ? "open" : blocked ? "blocked" : "paid";
  const busy = vote.step === "proving";
  const share = mine * (TAX / TICKETS);
  const money = phase === "open" ? sold * PRICE : phase === "claimed" ? share : TAX;
  const to = (patch: Partial<typeof START>) => setSale((now) => ({ ...now, ...patch }));

  function buy() {
    const next = sold + 1;
    to({ sold: next, phase: next === TICKETS ? "launched" : "open" });
  }

  /** The last ticket votes: the one whose proof would stand out if every proof did not have the same depth. */
  async function drop() {
    const before = vote.step === "done" ? vote.proof.nullifier : undefined;
    setVote({ step: "proving" });
    try {
      const commitments = round.identities.map((identity) => identity.commitment);
      const proof = await proveVeto(round.identities[TICKETS - 1]!, commitments, round.scope);
      if (!(await verifyVeto(proof))) throw new Error("The proof did not verify.");
      setVote({ step: "done", proof, refused: before === proof.nullifier });
      if (before === undefined) to({ vetoes: NEEDED, phase: "counted" });
    } catch (error) {
      console.error(error);
      setVote({ step: "failed" });
    }
  }

  function restart() {
    setSale(START);
    setRound(newRound());
    setVote({ step: "ready" });
  }

  const again = (
    <div className="pair">
      <a className="btn big" href="/app">
        Do it in a live sale
      </a>
      <button className="btn big line" onClick={restart}>
        <ArrowCounterClockwise size={18} weight="bold" />
        Start again
      </button>
    </div>
  );
  const body: Record<Phase, ReactNode> = {
    open: (
      <>
        <p>{TICKETS - sold} left. The last ticket launches the token, and an unsold sale refunds everyone.</p>
        <button className="btn big" onClick={buy}>
          Buy a ticket for {PRICE} tBNB
        </button>
      </>
    ),
    launched: (
      <>
        <p>
          You hold {mine} tickets and opened this sale. Trades have paid {TAX} tBNB of tax into the contract.
        </p>
        <button className="btn big" onClick={() => to({ phase: "voting" })}>
          Ask for {TAX} tBNB
        </button>
      </>
    ),
    voting: (
      <>
        <p>
          Two buyers dropped black, and three block the payout. Your browser builds the same proof the contract checks.
          The first one downloads a few MB.
        </p>
        <div className="pair">
          <button className="btn big" disabled={busy} onClick={() => void drop()}>
            {busy ? "Building the proof…" : "Drop black"}
          </button>
          <button className="btn big line" disabled={busy} onClick={() => to({ phase: "counted" })}>
            Let it pass
          </button>
        </div>
        {vote.step === "failed" && (
          <p className="failed" role="alert">
            Could not build the proof. Check your connection and try again.
          </p>
        )}
      </>
    ),
    counted: (
      <>
        <p>
          {blocked
            ? "Three black balls, enough to block. Anyone can settle it."
            : "Two black balls, one short of a block. Anyone can settle it."}
        </p>
        <button className="btn big" disabled={busy} onClick={() => to({ phase: "settled" })}>
          Settle payout 1
        </button>
      </>
    ),
    settled: blocked ? (
      <>
        <p>
          Blocked. Each ticket gets {TAX / TICKETS} tBNB, and you hold {mine}.
        </p>
        <button className="btn big" onClick={() => to({ phase: "claimed" })}>
          Claim {share.toFixed(2)} tBNB
        </button>
      </>
    ) : (
      <>
        <p>Paid. The creator received {TAX} tBNB, and two vetoes stay on the record without names.</p>
        {again}
      </>
    ),
    claimed: (
      <>
        <p>The next time the creator asks, every ticket can vote again.</p>
        {again}
      </>
    ),
  };

  return (
    <section className="desk" id="sales">
      <div className="title">
        <h1>Example sale</h1>
        <div className="wallet">
          <p>Quiet Ledger, sold in ten tickets of {PRICE} tBNB. The numbers are made up and nothing is sent.</p>
          <a className="btn line" href="/app">
            See the live sales
          </a>
        </div>
      </div>
      <div className="live">
        <BallotBox
          total={TICKETS}
          sold={sold}
          vetoes={voting ? vetoes : 0}
          needed={NEEDED}
          yours={voting ? undefined : (i) => i >= SOLD_BEFORE && i < sold}
          caption={voting ? `${vetoes} black of ${TICKETS}, no names kept` : `${sold} of ${TICKETS} tickets sold`}
        />
        {voting && (
          <PayoutSlip id="1" amount={TAX.toFixed(2)} unit="tBNB" state={slip}>
            <p>{SLIP_NOTE[slip]}</p>
          </PayoutSlip>
        )}
        <AnimatePresence>
          {vote.step === "done" && (
            <motion.div
              className="panel receipt"
              role="status"
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <h2>{vote.refused ? "Refused" : "Your browser checked the proof"}</h2>
              <p>
                {vote.refused
                  ? "The second proof carries the same one-time number, so the contract would reject it."
                  : "It says that one of the ten ticket holders votes to block, and nothing about which one."}
              </p>
              <dl className="facts">
                <div>
                  <dt>One-time number</dt>
                  <dd>{shortNumber(vote.proof.nullifier)}</dd>
                </div>
                <div>
                  <dt>Depth, the same for every ticket</dt>
                  <dd>{vote.proof.merkleTreeDepth.toString()}</dd>
                </div>
              </dl>
              {!vote.refused && (
                <button className="btn line" onClick={() => void drop()}>
                  Try to vote twice
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <aside className="panel">
        <p className="money">
          <NumberFlow value={money} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} />{" "}
          <small>{UNIT[phase]}</small>
        </p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={phase}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            aria-live="polite"
          >
            <h2>{TITLE[phase]}</h2>
            {body[phase]}
          </motion.div>
        </AnimatePresence>
      </aside>
    </section>
  );
}
