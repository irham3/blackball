import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { RadioGroup } from "radix-ui";
import { useRef, useState } from "react";
import { still } from "./shared.tsx";

const READERS = {
  creator: ["The creator", "Reads the same public chain as everyone else"],
  relayer: ["The relayer", "Sends your proof, so your wallet never signs the veto"],
  node: ["Your RPC node", "Answers your browser when it loads a sale"],
} as const;
type Reader = keyof typeof READERS;
const ROWS: [string, string, Reader[]][] = [
  ["Ticket buyers", "All ten wallets", ["creator", "relayer", "node"]],
  ["Price of a ticket", "150 test USD", ["creator", "relayer", "node"]],
  ["Votes to block payout 1", "3 of 10, blocked", ["creator", "relayer", "node"]],
  ["Your internet address", "Seen when you connect", ["relayer", "node"]],
  ["The wallet you browse with", "Seen when the page looks it up", ["node"]],
  ["Who voted to block", "Not recorded", []],
];

export function Readers() {
  const root = useRef<HTMLElement>(null);
  const [who, setWho] = useState<Reader>("creator");
  useGSAP(() => {
    if (still) return;
    gsap.from(".book", { rotateX: 16, y: 90, transformOrigin: "50% 100%", ease: "none", scrollTrigger: { trigger: root.current, start: "top bottom", end: "top 25%", scrub: 0.5 } });
  }, { scope: root });
  return (
    <section ref={root} id="readers" className="readers" aria-labelledby="readers-title">
      <div className="book">
        <div className="page">
          <h2 id="readers-title">Who can read what</h2>
          <p>Pick a reader. Blue cloth covers what they cannot see</p>
          <RadioGroup.Root className="cards" value={who} onValueChange={(v) => setWho(v as Reader)} aria-label="Reader">
            {(Object.keys(READERS) as Reader[]).map((k) => (
              <RadioGroup.Item key={k} value={k} className="tent"><b>{READERS[k][0]}</b><span>{READERS[k][1]}</span></RadioGroup.Item>
            ))}
          </RadioGroup.Root>
        </div>
        <div className="page">
          <dl>
            {ROWS.map(([name, value, readers]) => {
              const seen = readers.includes(who);
              return (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd><span aria-hidden={!seen}>{value}</span><i className={seen ? "cover" : "cover on"} />{!seen && <span className="sr">Hidden from {READERS[who][0].toLowerCase()}</span>}</dd>
                </div>
              );
            })}
          </dl>
          <p className="small">{who === "creator" ? "Values from a full sale run on a local copy of BSC testnet" : "If the relayer and the node compared internet addresses, they could connect you to a veto"}</p>
        </div>
      </div>
    </section>
  );
}
