import NumberFlow from "@number-flow/react";
import { ArrowCounterClockwise } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { Pea } from "./shared.tsx";

type Phase = "open" | "launched" | "voting" | "counted" | "settled" | "claimed";
const START = { phase: "open" as Phase, sold: 7, mine: 0, vetoes: 2, voted: false, order: Array.from({ length: 10 }, (_, i) => i) };
const TITLE: Record<Phase, string> = {
  open: "The sale is open", launched: "The token is live", voting: "The creator asked for the tax",
  counted: "Voting has closed", settled: "Payout 1 is settled", claimed: "Your share is in your wallet",
};

/** The whole life of one sale with made-up numbers, for visitors without a wallet. */
export function ExampleSale({ onLeave }: { onLeave: () => void }) {
  const [s, setS] = useState(START);
  const to = (patch: Partial<typeof START>) => setS((v) => ({ ...v, ...patch }));
  const { phase, sold, mine, vetoes } = s;
  const mixed = phase === "voting" || phase === "counted" || phase === "settled" || phase === "claimed";
  const blocked = vetoes >= 3;
  const money = phase === "open" ? sold * 0.25 : phase === "claimed" ? mine * 0.06 : 0.6;
  const buy = () => {
    const next = sold + 1;
    to({ sold: next, mine: mine + 1, phase: next === 10 ? "launched" : "open" });
  };
  const vote = (black: boolean) => to({ vetoes: black ? 3 : 2, voted: black, phase: "counted", order: [...s.order].sort(() => Math.random() - 0.5) });

  return (
    <>
      <div className="head">
        <h1>Example sale</h1>
        <div className="wallet">
          <p>Quiet Ledger, sold in ten tickets of 0.25 tBNB. The numbers are made up and nothing is sent.</p>
          <button className="slip" onClick={onLeave}>
            Back to the live sales
          </button>
        </div>
      </div>
      <div className="bench">
        <ol className="sockets" aria-label={mixed ? `${vetoes} black balls of 10` : `${sold} of 10 tickets sold`}>
          {s.order.map((id, i) => {
            const here = id < sold, black = mixed && id < vetoes;
            return (
              <motion.li layout key={id} transition={{ type: "spring", stiffness: 160, damping: 20, delay: mixed ? i * 0.02 : 0 }}>
                <AnimatePresence>{here && <motion.span className="seat" initial={{ y: -240 }} animate={{ y: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 210, damping: 17 }}><Pea black={black} /></motion.span>}</AnimatePresence>
                <AnimatePresence>{here && !mixed && id >= 7 && <motion.span className="yours" exit={{ y: 40, opacity: 0, rotate: 14 }}>Yours</motion.span>}</AnimatePresence>
              </motion.li>
            );
          })}
        </ol>
        <p className="plate">{mixed ? <><b>{vetoes}</b> black of 10, no names kept</> : <><b>{sold}</b> of 10 tickets sold</>}</p>
      </div>
      <div className="sheet">
        <p className="sum"><NumberFlow value={money} format={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }} /> <small>tBNB {phase === "open" ? "raised" : phase === "claimed" ? "claimed" : "of tax"}</small></p>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={phase} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }} aria-live="polite">
            <h2>{TITLE[phase]}</h2>
            {phase === "open" && <><p>{10 - sold} left. The last ticket launches the token, and an unsold sale refunds everyone.</p><button className="slip dark" onClick={buy}>Buy a ticket for 0.25 tBNB</button></>}
            {phase === "launched" && <><p>You hold {mine} tickets and opened this sale. Trades have paid 0.6 tBNB of tax into the contract.</p><button className="slip dark" onClick={() => to({ phase: "voting" })}>Ask for 0.6 tBNB</button></>}
            {phase === "voting" && <><p>Two backers dropped black. Three block the payout. Your proof goes through the relayer, not your wallet.</p><div className="pair"><button className="slip dark" onClick={() => vote(true)}><Pea black />Drop black</button><button className="slip" onClick={() => vote(false)}><Pea />Let it pass</button></div></>}
            {phase === "counted" && <><p>{blocked ? "Three black balls, enough to block. Anyone can settle it." : "Two black balls, one short of a block. Anyone can settle it."}</p><button className="slip dark" onClick={() => to({ phase: "settled" })}>Settle payout 1</button></>}
            {phase === "settled" && (blocked
              ? <><p>Blocked. Each ticket gets 0.06 tBNB, and you hold {mine}.</p><button className="slip dark" onClick={() => to({ phase: "claimed" })}>Claim {(mine * 0.06).toFixed(2)} tBNB</button></>
              : <><p>Paid. The creator received 0.6 tBNB, and two vetoes stay on the record without names.</p><button className="slip dark" onClick={() => setS(START)}><ArrowCounterClockwise size={18} />Start again</button></>)}
            {phase === "claimed" && <><p>The next time the creator asks, every ticket can vote again</p><button className="slip dark" onClick={() => setS(START)}><ArrowCounterClockwise size={18} />Start again</button></>}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  );
}
