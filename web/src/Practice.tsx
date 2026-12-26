import { Identity } from "@semaphore-protocol/identity";
import { Slider } from "radix-ui";
import { useState } from "react";
import { proveVeto, verifyVeto } from "./proof.ts";
import type { VetoProof } from "./proof-format.ts";
import { Tray } from "./Tray.tsx";

const randomInt = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
const newRound = (tickets: number) => ({
  identities: Array.from({ length: tickets }, () => new Identity()),
  scope: BigInt(randomInt()),
});
/** Same rounding as BlackballLauncher.sol, with the 30% share the app suggests. */
const neededOf = (tickets: number) => Math.ceil((tickets * 30) / 100);

function short(value: bigint) {
  const hex = value.toString(16).padStart(64, "0");
  return `0x${hex.slice(0, 6)}…${hex.slice(-4)}`;
}

function cover(black: number, tickets: number) {
  if (black === 0) return "Nobody has objected yet, so there is nobody to look for";
  if (black === tickets) return "Every ticket voted to block, so everyone knows you did. Secrecy needs somebody who did not.";
  return `Someone who points at you is right ${black} times in ${tickets}`;
}

type State =
  | { step: "ready" }
  | { step: "proving" }
  | { step: "done"; proof: VetoProof; repeated: boolean }
  | { step: "failed" };

/** A veto with a real Semaphore proof, made and checked in the browser. No wallet, nothing sent. */
export function Practice() {
  const [tickets, setTickets] = useState(10);
  const [others, setOthers] = useState(2);
  const [round, setRound] = useState(() => newRound(10));
  const [state, setState] = useState<State>({ step: "ready" });
  const [voted, setVoted] = useState(false);
  const [mineShown, setMineShown] = useState(true);

  const busy = state.step === "proving";
  const black = others + (voted ? 1 : 0);
  const needed = neededOf(tickets);

  async function veto() {
    const previous = state.step === "done" ? state.proof.nullifier : undefined;
    setState({ step: "proving" });
    try {
      const proof = await proveVeto(round.identities[0]!, round.identities.map((one) => one.commitment), round.scope);
      if (!(await verifyVeto(proof))) throw new Error("The proof did not verify.");
      setVoted(true);
      setState({ step: "done", proof, repeated: previous === proof.nullifier });
    } catch {
      setState({ step: "failed" });
    }
  }
  function reset(count = tickets) {
    setTickets(count);
    setOthers((n) => Math.min(n, count - 1));
    setRound(newRound(count));
    setVoted(false);
    setState({ step: "ready" });
  }

  return (
    <section className="practice" id="try" aria-labelledby="try-title">
      <div className="say">
        <h2 id="try-title">Cast a real secret vote</h2>
        <p>
          Your browser builds the same zero-knowledge proof the contract checks. You need no wallet, and nothing is sent.
        </p>
        <Rail label="Tickets in the sale" value={tickets} min={2} max={40} set={reset} disabled={busy} />
        <Rail label="Other buyers who block" value={others} min={0} max={tickets - 1} set={setOthers} disabled={busy} dark />
        <div className="pair">
          <button className="slip" disabled={busy} onClick={() => void veto()}>
            {busy ? "Building the proof…" : state.step === "done" ? "Try to vote twice" : "Drop my black ball"}
          </button>
          {state.step === "done" && (
            <button className="slip dark" onClick={() => reset()}>
              Start again
            </button>
          )}
        </div>
        <div aria-live="polite">
          <p className="tally">
            <b>
              {black} of {needed}
            </b>{" "}
            {black >= needed ? "needed to block. The payout is blocked." : "needed to block. The payout still goes through."}
          </p>
          <p>{cover(black, tickets)}</p>
          {state.step === "failed" && (
            <p>Could not build the proof. It needs a download of a few MB, so check your connection and try again.</p>
          )}
          {state.step === "done" && (
            <p className="receipt">
              {state.repeated
                ? `Refused. The proof carries the same one-time number, ${short(state.proof.nullifier)}, so the contract would reject it.`
                : `Proof checked: one of the ${tickets} ticket holders voted. Its one-time number is ${short(state.proof.nullifier)}, and it does not point to a ticket.`}
            </p>
          )}
        </div>
      </div>
      <div className="trough">
        <Tray tickets={tickets} black={black} mine={mineShown ? (voted ? "black" : "ivory") : undefined} />
        <button className="slip view" aria-pressed={!mineShown} onClick={() => setMineShown((shown) => !shown)}>
          {mineShown ? "See it as the creator" : "Show my ball again"}
        </button>
      </div>
    </section>
  );
}

interface RailProps {
  label: string;
  value: number;
  min: number;
  max: number;
  set: (value: number) => void;
  disabled: boolean;
  dark?: boolean;
}

function Rail({ label, value, min, max, set, disabled, dark = false }: RailProps) {
  return (
    <div className="rail">
      <span>{label}</span>
      <b>{value}</b>
      <Slider.Root className="groove" value={[value]} min={min} max={max} disabled={disabled} onValueChange={([next]) => set(next!)}>
        <Slider.Track className="cut">
          <Slider.Range />
        </Slider.Track>
        <Slider.Thumb className={`pea ${dark ? "black" : "ivory"}`} aria-label={label} />
      </Slider.Root>
    </div>
  );
}
