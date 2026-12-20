import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useRef } from "react";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const steps = [
  ["Buy a ticket", "Every ticket costs the same. With it you register a secret that only your wallet can rebuild."],
  ["The last ticket launches", "Flap Pool Launch creates the token in that transaction. Half the supply and the whole raise go into the pool."],
  ["Tax waits in the contract", "80% of the 3% trade tax piles up there. The creator has to ask for it, and the request stays open for days."],
  ["Drop a black ball", "A zero-knowledge proof says you hold a ticket, not which one. Enough vetoes and the money goes to the backers instead."],
];

export function HowItWorks() {
  const list = useRef<HTMLOListElement>(null);
  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from("li", {
          y: 24,
          opacity: 0,
          duration: 0.5,
          stagger: 0.1,
          scrollTrigger: { trigger: list.current, start: "top 80%", once: true },
        });
      });
    },
    { scope: list },
  );

  return (
    <section id="how" aria-labelledby="how-title">
      <h2 id="how-title">How the veto works</h2>
      <ol className="steps" ref={list}>
        {steps.map(([title, body]) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Limits() {
  return (
    <section id="limits" aria-labelledby="limits-title">
      <h2 id="limits-title">What stays public</h2>
      <ul className="limits">
        <li>Who bought tickets, what they paid, and how many vetoes each payout has. Only the link between a veto and a ticket is hidden.</li>
        <li>You hide among the ticket holders. In a ten ticket sale that is a crowd of ten, and if everyone vetoes there is nowhere to hide.</li>
        <li>Sending the veto from your ticket wallet gives you away. The relayer avoids that, but it sees your IP address.</li>
        <li>A creator can buy tickets to make a veto harder. Those BNB go into the pool like anyone else's.</li>
        <li>This runs on BSC testnet. The contracts are not audited and Flap has not enabled them on mainnet.</li>
      </ul>
    </section>
  );
}
