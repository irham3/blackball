import { Identity } from "@semaphore-protocol/identity";
import { motion } from "motion/react";
import { useState } from "react";
import { proveVeto, verifyVeto, type VetoProof } from "./proof.ts";

const CROWD = 10;

const NEEDED = 3;

interface Round {
  identities: Identity[];
  /** Slots of the tray in random order: the first is yours, the rest are the others'. */
  order: number[];
  scope: bigint;
}

const randomInts = (length: number) => crypto.getRandomValues(new Uint32Array(length));

function newRound(): Round {
  const keys = randomInts(CROWD);
  return {
    identities: Array.from({ length: CROWD }, () => new Identity()),
    order: [...keys.keys()].sort((a, b) => keys[a]! - keys[b]!),
    scope: BigInt(randomInts(1)[0]!),
  };
}

function outcome(black: number, mine: boolean): string {
  if (black === CROWD) return "Every ticket vetoed, so everyone knows you did. Secrecy needs somebody who did not.";
  if (black >= NEEDED) return "Blocked. The 0.6 tBNB splits into ten shares of 0.06, one for every ticket.";
  const short = NEEDED - black;
  return `${mine ? "Not enough yet" : "Open"}: ${short} more black ball${short > 1 ? "s" : ""} would stop the payout.`;
}

const short = (value: bigint) => {
  const hex = value.toString(16).padStart(64, "0");
  return `0x${hex.slice(0, 6)}…${hex.slice(-4)}`;
};

type State =
  | { step: "ready" }
  | { step: "proving" }
  | { step: "done"; proof: VetoProof; repeated: boolean }
  | { step: "failed"; message: string };

/** A practice veto with a real Semaphore proof. Nothing leaves the browser and no wallet is needed. */
export function TryVeto() {
  const [round, setRound] = useState(newRound);
  const [others, setOthers] = useState(1);
  const [view, setView] = useState<"you" | "creator">("you");
  const [state, setState] = useState<State>({ step: "ready" });
  const [vetoed, setVetoed] = useState(false);
  const busy = state.step === "proving";

  const mine = round.order[0]!;
  const black = new Set(round.order.slice(1, 1 + others));
  if (vetoed) black.add(mine);

  async function veto() {
    if (busy) return;
    const previous = state.step === "done" ? state.proof : undefined;
    setState({ step: "proving" });
    try {
      const commitments = round.identities.map((identity) => identity.commitment);
      const proof = await proveVeto(round.identities[mine]!, commitments, round.scope);
      if (!(await verifyVeto(proof))) throw new Error("The proof did not verify.");
      setVetoed(true);
      setState({ step: "done", proof, repeated: previous?.nullifier === proof.nullifier });
    } catch {
      setState({ step: "failed", message: "Could not build the proof. It needs a download of a few MB; try again." });
    }
  }

  function reset() {
    setRound(newRound());
    setVetoed(false);
    setState({ step: "ready" });
  }

  return (
    <section id="try" className="try" aria-labelledby="try-title">
      <div className="try-ballot">
        <h2 id="try-title">Practice round</h2>
        <p className="muted">Ten tickets, and one of them is yours. No wallet needed; nothing is sent to a chain.</p>
        <div className="tray ten" role="img" aria-label={`${black.size} black balls and ${CROWD - black.size} ivory balls`}>
          {Array.from({ length: CROWD }, (_, slot) => {
            const kind = black.has(slot) ? "black" : "ivory";
            return (
              <motion.span
                key={`${slot}-${kind}`}
                className={`ball ${kind}`}
                data-mine={(view === "you" && slot === mine) || undefined}
                initial={kind === "black" ? { opacity: 0, y: -40 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 24 }}
              />
            );
          })}
        </div>
        <label className="others">
          <span>
            Other tickets that also veto: <output>{others}</output>
          </span>
          <input aria-label="Other tickets that also veto" type="range" min={0} max={CROWD - 1} value={others} onChange={(event) => setOthers(Number(event.target.value))} />
        </label>
        <p className="outcome" aria-live="polite">
          {outcome(black.size, vetoed)}
        </p>
        <div className="actions">
          <button aria-disabled={busy} onClick={() => void veto()}>
            {busy ? "Proving…" : state.step === "done" ? "Try to veto twice" : "Drop my black ball"}
          </button>
          {state.step === "done" && (
            <button className="quiet" onClick={reset}>
              Start again
            </button>
          )}
        </div>
      </div>

      <div className="observer">
        <div className="switch" role="group" aria-label="Whose view">
          <button aria-pressed={view === "you"} onClick={() => setView("you")}>
            What you know
          </button>
          <button aria-pressed={view === "creator"} onClick={() => setView("creator")}>
            What the creator sees
          </button>
        </div>
        <dl className="seen">
          <div>
            <dt>Black balls</dt>
            <dd>{black.size} of ten</dd>
          </div>
          <div>
            <dt>Your ticket</dt>
            <dd>{view === "you" ? "The ringed ball" : "Cannot be picked out"}</dd>
          </div>
          {state.step === "done" && (
            <>
              <div>
                <dt>Proof</dt>
                <dd>Valid: a ticket holder vetoed</dd>
              </div>
              <div>
                <dt>Nullifier</dt>
                <dd className="hex">{short(state.proof.nullifier)}</dd>
              </div>
            </>
          )}
        </dl>
        <div aria-live="polite">
          {state.step === "proving" && <p>Building a zero-knowledge proof on your device…</p>}
          {state.step === "failed" && <p className="warning">{state.message}</p>}
          {state.step === "done" && state.repeated && (
            <p className="warning">Same nullifier as before, so the contract would refuse it. One ticket, one veto per payout.</p>
          )}
        </div>
      </div>
    </section>
  );
}
