import { Identity } from "@semaphore-protocol/identity";
import { motion } from "motion/react";
import { useState } from "react";
import { proveVeto, verifyVeto, type VetoProof } from "./proof.ts";

const CROWD = 10;

interface Round {
  identities: Identity[];
  mine: number;
  scope: bigint;
}

function newRound(): Round {
  const random = crypto.getRandomValues(new Uint32Array(2));
  return {
    identities: Array.from({ length: CROWD }, () => new Identity()),
    mine: random[0]! % CROWD,
    scope: BigInt(random[1]!),
  };
}

type Ball = { id: number; black: boolean };
const ivory = (): Ball[] => Array.from({ length: CROWD }, (_, id) => ({ id, black: false }));

/** Drops the black ball in a random slot: its place says nothing about whose ticket it was. */
function dropBlack(balls: Ball[]): Ball[] {
  const slot = crypto.getRandomValues(new Uint32Array(1))[0]! % CROWD;
  const rest = balls.slice(1);
  return [...rest.slice(0, slot), { id: CROWD, black: true }, ...rest.slice(slot)];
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
  const [balls, setBalls] = useState(ivory);
  const [state, setState] = useState<State>({ step: "ready" });
  const busy = state.step === "proving";

  async function veto() {
    if (busy) return;
    const previous = state.step === "done" ? state.proof : undefined;
    setState({ step: "proving" });
    try {
      const commitments = round.identities.map((identity) => identity.commitment);
      const proof = await proveVeto(round.identities[round.mine]!, commitments, round.scope);
      if (!(await verifyVeto(proof))) throw new Error("The proof did not verify.");
      if (!previous) setBalls(dropBlack);
      setState({ step: "done", proof, repeated: previous?.nullifier === proof.nullifier });
    } catch {
      setState({ step: "failed", message: "Could not build the proof. It needs a download of a few MB; try again." });
    }
  }

  function reset() {
    setRound(newRound());
    setBalls(ivory());
    setState({ step: "ready" });
  }

  return (
    <section id="try" className="try" aria-labelledby="try-title">
      <h2 id="try-title">Practice round</h2>
      <p className="muted">
        Ten tickets, and one of them is yours. No wallet needed; nothing is sent to a chain.
      </p>
      <div className="tray ten" role="img" aria-label={balls.some((b) => b.black) ? "Nine ivory balls and one black ball" : "Ten ivory balls"}>
        {balls.map((ball) => (
          <motion.span
            key={ball.id}
            layout
            className={`ball ${ball.black ? "black" : "ivory"}`}
            initial={ball.black ? { opacity: 0, y: -48 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 24 }}
          />
        ))}
      </div>

      <div className="try-result" aria-live="polite">
        {state.step === "proving" && <p>Building a zero-knowledge proof on your device…</p>}
        {state.step === "failed" && <p className="warning">{state.message}</p>}
        {state.step === "done" && (
          <>
            <dl className="seen">
              <div>
                <dt>Proof</dt>
                <dd>Valid: a ticket holder vetoed</dd>
              </div>
              <div>
                <dt>Nullifier</dt>
                <dd className="hex">{short(state.proof.nullifier)}</dd>
              </div>
              <div>
                <dt>Which ticket</dt>
                <dd>Not in the proof</dd>
              </div>
            </dl>
            {state.repeated && (
              <p className="warning">
                Same nullifier as before, so the contract would refuse it. One ticket, one veto per payout.
              </p>
            )}
          </>
        )}
      </div>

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
    </section>
  );
}
