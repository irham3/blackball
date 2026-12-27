import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";

export const REPO = "https://github.com/irham3/blackball";
export const explorerTx = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const EXPLORER = "https://testnet.bscscan.com";
/** The faucet wants 0.002 BNB on mainnet in the same wallet. The official guide names this bot as another way. */
export const FAUCET_BOT = "https://t.me/bnbchain_official_bot";
export const FAUCET = "https://www.bnbchain.org/en/testnet-faucet";
export const WALLET_INSTALL = "https://metamask.io/download";
export const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

/** Copies text, and says so for a moment. */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(timer);
  }, [copied]);
  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      // A browser may block the clipboard. This box still lets the visitor copy by hand.
      () => window.prompt("Copy this:", text),
    );
  return [copied, copy] as const;
}

/** A panel settles in the first time it is seen. */
export const rise = {
  initial: { opacity: 0, y: 46 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.04 },
  transition: { duration: 0.7, ease: [0.2, 0.7, 0.2, 1] },
} as const;

/** Old words lift out, new words settle in. `id` names the content when it is more than plain text. */
export function Say(props: { children: string; id?: undefined } | { children: ReactNode; id: string }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        className="words"
        key={props.id ?? props.children}
        initial={{ opacity: 0, y: 9 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 0.28, ease: [0.2, 0.7, 0.2, 1] } }}
        exit={{ opacity: 0, y: -7, transition: { duration: 0.13 } }}
      >
        {props.children}
      </motion.span>
    </AnimatePresence>
  );
}

interface SegProps<T extends string> {
  name: string;
  label: string;
  options: readonly (readonly [value: T, text: string])[];
  value: T;
  set: (value: T) => void;
  className?: string;
  children?: ReactNode;
}

/** A row of choices. Real radio buttons, so arrow keys and screen readers work. */
export function Seg<T extends string>({ name, label, options, value, set, className = "", children }: SegProps<T>) {
  return (
    <div className={`seg ${className}`} role="radiogroup" aria-label={label}>
      {options.map(([option, text]) => (
        <label key={option}>
          <input type="radio" name={name} checked={option === value} onChange={() => set(option)} />
          <span>{text}</span>
        </label>
      ))}
      {children}
    </div>
  );
}

export function Mark() {
  return (
    <svg viewBox="30 30 196 196" aria-hidden="true">
      <circle cx="80" cy="80" r="44" fill="#efe7d6" />
      <circle cx="176" cy="80" r="44" fill="#efe7d6" />
      <circle cx="80" cy="176" r="44" fill="#efe7d6" />
      <circle cx="176" cy="176" r="41" fill="#0b0908" stroke="#efe7d6" strokeWidth="6" />
    </svg>
  );
}

export const BnbLogo = () => <img className="logo bnb" src="/brand/partners/bnb-chain-logo.svg" alt="BNB Chain" />;
export const FlapLogo = () => <img className="logo flap-logo" src="/brand/partners/flap-logo.svg" alt="Flap" />;
