import { motion } from "motion/react";

interface Props {
  total: number;
  sold: number;
  vetoes: number;
  needed: number;
  caption: string;
}

/**
 * One ball per ticket. Black balls are vetoes. Their positions are scattered on purpose: the chain
 * does not know which ticket a veto came from, so the picture must not suggest one.
 */
export function BallotBox({ total, sold, vetoes, needed, caption }: Props) {
  const shown = Math.min(total, 100);
  const scale = shown / total;
  const black = new Set(Array.from({ length: Math.round(vetoes * scale) }, (_, i) => (i * 7 + 3) % shown));
  // Fill any gap left when 7 shares a factor with the ball count.
  for (let i = 0; black.size < Math.round(vetoes * scale); i++) black.add(i);

  return (
    <figure className="box">
      <div
        className="tray"
        style={shown <= 25 ? { gridTemplateColumns: `repeat(${Math.ceil(Math.sqrt(shown * 2))}, minmax(0, 56px))` } : undefined}
        role="img"
        aria-label={`${sold} of ${total} tickets sold, ${vetoes} vetoes, ${needed} needed to block a payout`}
      >
        {Array.from({ length: shown }, (_, i) => {
          const kind = black.has(i) ? "black" : i < sold * scale ? "ivory" : "empty";
          return (
            <motion.span
              key={`${i}-${kind}`}
              className={`ball ${kind}`}
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.012, duration: 0.3, ease: "easeOut" }}
            />
          );
        })}
      </div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}
