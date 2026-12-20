import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion } from "motion/react";
import { useRef, useState } from "react";

const BLACK = new Set([1, 6, 8]);

const steps = [
  {
    title: "Buy a ticket",
    body: "Every ticket costs the same. With it you register a secret that only your wallet can rebuild.",
    caption: "Four of ten tickets sold.",
    ball: (i: number) => (i < 4 ? "ivory" : "empty"),
  },
  {
    title: "The last ticket launches",
    body: "Flap Pool Launch creates the token in that transaction. Half the supply and the whole raise go into the pool.",
    caption: "Ten of ten. The token exists.",
    ball: () => "ivory",
  },
  {
    title: "Tax waits in the contract",
    body: "80% of the 3% trade tax piles up there. The creator has to ask for it, and the request stays open before it can be paid.",
    caption: "A payout is requested. Voting is open.",
    ball: () => "ivory",
  },
  {
    title: "Drop a black ball",
    body: "A zero-knowledge proof says you hold a ticket, not which one. A relayer sends it, so your wallet stays out of it.",
    caption: "Three black balls. Nobody can tell whose.",
    ball: (i: number) => (BLACK.has(i) ? "black" : "ivory"),
  },
  {
    title: "The money changes direction",
    body: "If the veto reaches the line, the payout is split between ticket holders. If it does not, the creator is paid.",
    caption: "Three of ten met the line. The backers split the payout.",
    ball: (i: number) => (BLACK.has(i) ? "black" : "ivory"),
  },
] as const;

export function HowItWorks() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  useGSAP(
    () => {
      gsap.utils.toArray<HTMLElement>(".steps li").forEach((item, index) => {
        ScrollTrigger.create({
          trigger: item,
          start: "top 65%",
          end: "bottom 65%",
          onToggle: (self) => self.isActive && setActive(index),
        });
      });
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".rail span",
          { scaleY: 0 },
          { scaleY: 1, ease: "none", scrollTrigger: { trigger: ".steps", start: "top 65%", end: "bottom 65%", scrub: true } },
        );
      });
    },
    { scope: root },
  );

  const step = steps[active]!;
  return (
    <section id="how" aria-labelledby="how-title" ref={root}>
      <h2 id="how-title">How the veto works</h2>
      <div className="how">
        <figure className="stage">
          <div className="tray ten" aria-hidden="true">
            {Array.from({ length: 10 }, (_, i) => {
              const kind = step.ball(i);
              return (
                <motion.span
                  key={`${i}-${kind}`}
                  className={`ball ${kind}`}
                  initial={{ opacity: 0, y: -24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.02 }}
                />
              );
            })}
          </div>
          <figcaption>{step.caption}</figcaption>
        </figure>
        <div className="track">
          <div className="rail" aria-hidden="true">
            <span />
          </div>
          <ol className="steps">
            {steps.map((item, index) => (
              <li key={item.title} data-active={index === active || undefined}>
                <h3>{item.title}</h3>
                <p>{item.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

const visibility = [
  ["Which ticket sent a veto", "Hidden"],
  ["Who bought tickets, and what they paid", "Public"],
  ["How many vetoes a payout has, and the outcome", "Public"],
  ["Your IP address", "Seen by the relayer and your RPC node"],
] as const;

export function Limits() {
  return (
    <section id="limits" aria-labelledby="limits-title">
      <h2 id="limits-title">What stays public</h2>
      <table className="visibility">
        <tbody>
          {visibility.map(([what, who]) => (
            <tr key={what} data-hidden={who === "Hidden" || undefined}>
              <th scope="row">{what}</th>
              <td>{who}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="limits">
        <li>You hide among the ticket holders. In a ten ticket sale that is a crowd of ten, and if everyone vetoes there is nowhere to hide.</li>
        <li>Sending the veto from your ticket wallet gives you away.</li>
        <li>A creator can buy tickets to make a veto harder. Those BNB go into the pool like anyone else's.</li>
        <li>This is a testnet prototype. The contracts are not audited and Flap has not enabled them on mainnet.</li>
      </ul>
    </section>
  );
}
