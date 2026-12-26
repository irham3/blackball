import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Say } from "./shared.tsx";

interface Props {
  id: string;
  amount: string;
  unit: string;
  state: "open" | "blocked" | "paid";
  children: ReactNode;
}

/** The slip a creator hands in to ask for money. It turns red when the buyers block it. */
export function PayoutSlip({ id, amount, unit, state, children }: Props) {
  return (
    <motion.article
      className={state === "blocked" ? "ask red" : "ask"}
      initial={{ opacity: 0, y: -24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <h3>
        <span>Payout {id}</span>
        <span>
          <Say>{{ open: "Asked by the creator", blocked: "Blocked", paid: "Paid to the creator" }[state]}</Say>
        </span>
      </h3>
      <p className="money">
        {amount} <small>{unit}</small>
      </p>
      {children}
    </motion.article>
  );
}
