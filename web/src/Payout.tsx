import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { AMOUNT, RUN, SHARE } from "./run.ts";
import { EXPLORER, short, still } from "./shared.tsx";

const STEPS = [
  {
    title: "The tax collects in the sale",
    text: `The token had launched at ${RUN.launchedAt} UTC. ${RUN.trades} trades later, their tax sat in the sale contract`,
    tx: RUN.tx.tax,
  },
  {
    title: "The creator asks for it",
    text: `Asking is the only way to get it. The buyers now have ${RUN.windowMinutes} minutes`,
    tx: RUN.tx.ask,
  },
  {
    title: "Three buyers object",
    text: "The relayer sends each vote from its own wallet, so no buyer signs anything",
    tx: RUN.votes[2]!,
  },
  {
    title: "The payout is blocked",
    text: "Three of ten was the limit set when the sale opened. The creator gets nothing",
    tx: RUN.tx.settle,
  },
  {
    title: "Ten buyers split it",
    text: `Each ticket can claim ${SHARE}. In our run the wallet marked here has done so`,
    tx: RUN.tx.claim,
  },
];
const SPREAD = [-0.7, 0.5, -0.2, 0.9, -0.9, 0.3, 1, -0.5, 0.6, -0.3];
const TILT = [-0.5, 0.4, 0.2, -0.3, 0.6, -0.4, 0.3, 0.5, -0.2, -0.5];
const money = new Intl.NumberFormat("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const clamp = (value: number) => Math.max(0, Math.min(1, value));

type Size = "phone" | "low" | "wide";
function sizeNow(): Size {
  if (innerWidth < 700) return "phone";
  return innerHeight < 560 ? "low" : "wide";
}
const VOTES_AT: Record<Size, [x: number, y: number][]> = {
  phone: [
    [24, 56],
    [54, 47],
    [84, 55],
  ],
  low: [
    [46, 46],
    [68, 60],
    [88, 44],
  ],
  wide: [
    [42, 52],
    [64, 60],
    [86, 50],
  ],
};

/** One payout from the public testnet, told by scrolling: the slip is filled in, blocked and cut in ten. */
export function Payout() {
  const root = useRef<HTMLElement>(null);
  const timeline = useRef<gsap.core.Timeline>(undefined);
  const [step, setStep] = useState(0);
  const [size, setSize] = useState(sizeNow);

  useEffect(() => {
    const change = () => setSize(sizeNow());
    addEventListener("resize", change);
    return () => removeEventListener("resize", change);
  }, []);

  useGSAP(
    () => {
      const strips = gsap.utils.toArray<HTMLElement>(".strip");
      const balls = gsap.utils.toArray<HTMLElement>(".balls u");
      const amounts = gsap.utils.toArray<HTMLElement>(".full .n");
      const phone = size === "phone";
      const state = { amount: 0, red: 0, own: 0 };
      const paint = () => {
        const text = money.format(state.amount);
        if (amounts[0]!.textContent !== text) for (const amount of amounts) amount.textContent = text;
        strips.forEach((strip, i) => {
          strip.style.setProperty("--r", String(clamp(state.red) * 100));
          strip.style.setProperty("--o", String(clamp(state.own * 2 - i * 0.1)));
        });
      };
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        onUpdate: () => {
          paint();
          setStep(Math.min(4, Math.floor(tl.time())));
        },
        scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: still || 0.5 },
      });
      tl.to(state, { amount: RUN.amountValue, duration: 0.8 }, 0.08)
        .fromTo(strips, { y: -18 }, { y: 0, duration: 0.4 }, 1)
        .fromTo(".sheet", { scale: 0.93 }, { scale: 1, duration: 0.6 }, 0.9);
      balls.forEach((ball, i) =>
        tl.fromTo(
          ball,
          { x: 520 + i * 70, y: -170, rotation: 200, opacity: 0 },
          { x: 0, y: 0, rotation: 0, opacity: 1, duration: 0.3, ease: "power2.out" },
          2 + i * 0.26,
        ),
      );
      tl.to(
        balls,
        { x: phone ? 260 : 560, opacity: 0, rotation: 160, duration: 0.3, stagger: 0.05, ease: "power2.in" },
        3,
      );
      tl.to(state, { red: 1, duration: 0.42 }, 3.18);
      const drift = { phone: 5, low: 14, wide: 30 }[size];
      const gap = { phone: 4, low: 2, wide: 8 }[size];
      strips.forEach((strip, i) =>
        tl.to(
          strip,
          {
            y: (i - 4.5) * gap,
            x: drift * SPREAD[i]!,
            rotation: phone ? 0 : TILT[i]!,
            duration: 0.5,
            ease: "power2.inOut",
          },
          4 + i * 0.015,
        ),
      );
      tl.to(state, { own: 1, duration: 0.5 }, 4.06).to({}, { duration: 0.35 }, 4.65);
      timeline.current = tl;
      paint();
    },
    { scope: root, dependencies: [size], revertOnUpdate: true },
  );

  function go(index: number) {
    const tl = timeline.current;
    const trigger = tl?.scrollTrigger;
    if (!tl || !trigger) return;
    const top = trigger.start + ((trigger.end - trigger.start) * (index + 0.8)) / tl.duration();
    scrollTo({ top, behavior: still ? "instant" : "smooth" });
  }

  return (
    <section className="run" id="run" ref={root}>
      <div className="pin">
        <div className="wrap">
          <div className="tell">
            <h2>Follow {AMOUNT} test USD</h2>
            <p className="note">A payout we ran on public BSC testnet, {RUN.date}</p>
            <ol className="steps">
              {STEPS.map(({ title, text, tx }, i) => (
                <li key={title} className={i === step ? "on" : ""}>
                  <button aria-expanded={i === step} onClick={() => go(i)}>
                    {title}
                  </button>
                  <div className="more" inert={i !== step}>
                    <div>
                      {text}
                      <br />
                      <a href={`${EXPLORER}/tx/${tx.h}`}>
                        {tx.t} UTC, {tx.h.slice(0, 10)}…
                      </a>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <div className="board" aria-hidden="true">
            <div className={step > 3 ? "sheet cut" : "sheet"}>
              {RUN.buyers.map((buyer, i) => (
                <div className="strip" key={buyer} style={{ top: `${i * 10}%` }}>
                  <div>
                    <Slip top={-i * 100} />
                    <Slip top={-i * 100} blocked />
                    <div className="own">
                      <span>{short(buyer)}</span>
                      {i === RUN.claimer && <em>claimed</em>}
                      <b>{SHARE}</b>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="balls">
              {RUN.votes.map((vote, i) => (
                <u key={vote.h} style={{ left: `${VOTES_AT[size][i]![0]}%`, top: `${VOTES_AT[size][i]![1]}%` }}>
                  <span>{vote.t}</span>
                </u>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The whole payout slip. Each strip shows its own tenth of it, so the cut falls where the paper is. */
function Slip({ top, blocked = false }: { top: number; blocked?: boolean }) {
  return (
    <div className={blocked ? "full rd" : "full"} style={{ top: `${top}%` }}>
      <div className="a">
        <span>Payout 1</span>
        <span>{blocked ? "Blocked" : "Quiet Ledger, LEDGER"}</span>
      </div>
      <div className="n">0.00</div>
      <div className="u">test USD</div>
      <div className="z">
        <span>
          {blocked ? "Creator gets" : "Asked by the creator"}
          <code>{blocked ? "0" : short(RUN.creator)}</code>
        </span>
        <span>
          {blocked ? "Votes to block" : "Buyers can object until"}
          <code>{blocked ? "3 of 10" : `${RUN.deadline} UTC`}</code>
        </span>
      </div>
    </div>
  );
}
