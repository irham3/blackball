import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { currencies } from "./flap.ts";
import { DESK } from "./route.ts";
import { rise, Say, Seg } from "./shared.tsx";

const RANGE = {
  "test USD": { min: 25, max: 500, step: 25, start: 150 },
  tBNB: { min: 0.05, max: 1, step: 0.05, start: 0.25 },
};
type Unit = keyof typeof RANGE;
const UNITS = [
  ["test USD", "test USD"],
  ["tBNB", "tBNB"],
] as const;
const amount = (value: number) => value.toLocaleString("en", { maximumFractionDigits: 2 });

/** The largest ticket that lets all of them fit the space. Tickets are 1.9 times as wide as they are tall. */
function fit(count: number, width: number, height: number) {
  const gap = count > 24 ? 6 : 9;
  let best = 0;
  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    best = Math.max(
      best,
      Math.min((width - gap * (columns - 1)) / columns, ((height - gap * (rows - 1)) / rows) * 1.9),
    );
  }
  return { gap, width: Math.max(0, Math.floor(best - 0.5)) };
}

/** Which tickets are drawn black: `needed` of them, spread so that no ticket number stands out. */
function blackTickets(count: number, needed: number) {
  const stride = count % 7 === 0 ? 5 : 7;
  return new Set(Array.from({ length: count }, (_, i) => i).filter((i) => (i * stride + 3) % count < needed));
}

export function Planner() {
  const grid = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 0, height: 0 });
  const [unit, setUnit] = useState<Unit>("test USD");
  const [price, setPrice] = useState(RANGE["test USD"].start);
  const [count, setCount] = useState(10);
  const [share, setShare] = useState(30);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setSpace({ width: entry!.contentRect.width, height: entry!.contentRect.height });
    });
    observer.observe(grid.current!);
    return () => observer.disconnect();
  }, []);

  const minRaise = currencies.find((item) => item.unit === unit)!.minRaise;
  // Same rounding as BlackballLauncher.sol.
  const needed = Math.ceil((count * share) / 100);
  const raise = price * count;
  const enough = raise >= minRaise - 1e-9;
  const toControl = count - needed + 1;
  const ticket = fit(count, space.width, space.height);
  const black = blackTickets(count, needed);

  return (
    <section className="plan" id="sale">
      <div className="wrap">
        <div className="ctl">
          <h2>Launch a token with a vote</h2>
          <div className="f">
            <span>Paid in</span>
            <Seg
              name="unit"
              label="Paid in"
              options={UNITS}
              value={unit}
              set={(next) => {
                setUnit(next);
                setPrice(RANGE[next].start);
              }}
            />
          </div>
          <Range label="Ticket price" value={price} set={setPrice} {...RANGE[unit]} text={`${amount(price)} ${unit}`} />
          <Range label="Tickets" value={count} set={setCount} min={4} max={40} step={1} text={String(count)} />
          <Range
            label="Votes that block a payout"
            value={share}
            set={setShare}
            min={10}
            max={50}
            step={5}
            text={`${share}%, ${needed} of ${count}`}
          />
        </div>
        <motion.div className="res" {...rise}>
          <div
            className="grid"
            ref={grid}
            aria-hidden="true"
            style={
              {
                gap: ticket.gap,
                "--tw": `${ticket.width}px`,
                "--th": `${Math.floor(ticket.width / 1.9)}px`,
              } as CSSProperties
            }
          >
            <AnimatePresence initial={false}>
              {Array.from({ length: count }, (_, i) => (
                <motion.div
                  key={i}
                  className={black.has(i) ? "tk k" : "tk"}
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25 }}
                >
                  <span>{i + 1}</span>
                  <u />
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
          <div className="out" aria-live="polite">
            <b>
              <Say>
                {enough
                  ? `${needed} secret ${needed === 1 ? "vote blocks" : "votes block"} any payout`
                  : "This sale can never launch"}
              </Say>
            </b>
            <p>
              <Say>
                {enough
                  ? `The last of the ${count} tickets launches the token on Flap`
                  : `Flap needs about ${amount(minRaise)} ${unit}, and ${count} tickets raise ${amount(raise)}. Raise the price or add tickets.`}
              </Say>
            </p>
          </div>
          {enough && (
            <a className="btn plan-open" href={`${DESK}?${new URLSearchParams({ unit, price: String(price), tickets: String(count), block: String(share) })}#open`}>
              Open this sale
            </a>
          )}
          <dl>
            <div>
              <dt>Raised for the trading pool</dt>
              <dd>
                {amount(raise)} {unit}
              </dd>
            </div>
            <div>
              <dt>Tickets you would need to win every vote</dt>
              <dd>
                {toControl}, for {amount(toControl * price)}
              </dd>
            </div>
          </dl>
        </motion.div>
      </div>
    </section>
  );
}

interface RangeProps {
  label: string;
  text: string;
  value: number;
  min: number;
  max: number;
  step: number;
  set: (value: number) => void;
}

function Range({ label, text, value, min, max, step, set }: RangeProps) {
  const filled = `${((value - min) / (max - min)) * 100}%`;
  return (
    <label className="f">
      <span>{label}</span>
      <output>{text}</output>
      <input
        type="range"
        aria-valuetext={text}
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ "--p": filled } as CSSProperties}
        onChange={(event) => set(Number(event.target.value))}
      />
    </label>
  );
}
