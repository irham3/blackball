import { AnimatePresence, motion } from "motion/react";

interface Props {
  total: number;
  sold: number;
  vetoes: number;
  needed: number;
  caption: string;
  /** Tickets to mark as the visitor's. Only for the time before a vote. */
  yours?: (index: number) => boolean;
}

/**
 * One ball per ticket. Black balls are vetoes. Their positions are scattered on purpose: the chain
 * does not know which ticket a veto came from, so the picture must not suggest one.
 */
export function BallotBox({ total, sold, vetoes, needed, caption, yours }: Props) {
  const shown = Math.min(total, 100);
  const scale = shown / total;
  const dark = Math.round(vetoes * scale);
  const black = new Set(Array.from({ length: dark }, (_, i) => (i * 7 + 3) % shown));
  // Fill any gap left when 7 shares a factor with the ball count.
  for (let i = 0; black.size < dark; i++) black.add(i);
  const columns = shown <= 10 ? shown : Math.ceil(Math.sqrt(shown * 3));

  return (
    <figure className="box">
      <div
        className={shown <= 10 ? "tray few" : "tray"}
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, ${shown <= 10 ? "96px" : "1fr"}))` }}
        role="img"
        aria-label={`${sold} of ${total} tickets sold, ${vetoes} black, ${needed} block a payout`}
      >
        {Array.from({ length: shown }, (_, i) => {
          const kind = black.has(i) ? "black" : i < sold * scale ? "ivory" : "empty";
          return (
            <span key={i} className="seat">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span
                  key={kind}
                  className={`ball ${kind}`}
                  initial={{ opacity: 0, y: -46 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 18 }}
                  transition={{ delay: kind === "black" ? i * 0.02 : 0, type: "spring", stiffness: 260, damping: 19 }}
                />
              </AnimatePresence>
              {yours?.(i) && <em>yours</em>}
            </span>
          );
        })}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
