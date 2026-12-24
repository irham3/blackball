import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pea, still } from "./shared.tsx";
import type { Choice, World } from "./world.ts";

type Phase = "choose" | "dropping" | "counted";
const swap = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.28 },
};

const PATH = [
  ["Ten people buy equal tickets", "Each one registers a secret to vote with later. If the sale never fills, everyone gets their money back."],
  ["The last ticket launches the token", "It goes live on Flap in the same transaction, and everything raised goes into its trading pool."],
  ["Every trade pays a tax", "It collects in our contract on BNB Chain. The creator can only ring the bell and ask for it, which opens the secret vote."],
] as const;

/** The vote and, behind it, how the money got there. The 3D scene arrives after the text and a still picture. */
export function Scene() {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const payout = useRef<HTMLParagraphElement>(null);
  const ivory = useRef<HTMLButtonElement>(null);
  const black = useRef<HTMLButtonElement>(null);
  const world = useRef<World>(undefined);
  const [phase, setPhase] = useState<Phase>("choose");
  const [choice, setChoice] = useState<Choice>("black");
  const [guesses, setGuesses] = useState(0);
  const [stop, setStop] = useState(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let gone = false;
    let seen: IntersectionObserver | undefined;
    void import("./world.ts").then(
      ({ createWorld }) => {
        if (gone) return;
        const tags = { payout: payout.current!, ivory: ivory.current!, black: black.current! };
        const created = createWorld(canvas.current!, tags, still);
        world.current = created;
        seen = new IntersectionObserver(([entry]) => created.show(entry!.isIntersecting));
        seen.observe(root.current!);
        setLive(true);
      },
    ).catch(() => setLive(false)); // No WebGL: the still pictures and the buttons below carry the page.
    return () => {
      gone = true;
      seen?.disconnect();
      world.current?.dispose();
      world.current = undefined;
    };
  }, []);

  // Only now are the labels laid out and measurable.
  useLayoutEffect(() => {
    if (live) world.current?.settle();
  }, [live]);

  useGSAP(
    () => {
      const go = { i: 0, rack: still ? 1 : 0, coin: still ? 1 : 0, bowl: still ? 1 : 0 };
      const apply = () => {
        if (world.current) Object.assign(world.current.travel, go);
        world.current?.touch();
        gsap.set(track.current, { xPercent: -Math.min(1, go.i) * 100 });
        setStop(Math.round(go.i));
      };
      const ease = still ? "steps(1)" : "power2.inOut";
      gsap
        .timeline({
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: still ? true : 0.6 },
          onUpdate: apply,
        })
        .to(go, { i: 1, duration: 1, ease }, 0.2)
        .to(go, { rack: 1, duration: 0.8, ease: "none" }, 0.7)
        .to(go, { i: 2, duration: 0.5, ease }, 1.55)
        .to(go, { coin: 1, duration: 0.8, ease: "power2.out" }, 1.6)
        .to(go, { i: 3, duration: 0.5, ease }, 2.45)
        .to(go, { bowl: 1, duration: 0.9, ease: "none" }, 2.6)
        .to({}, { duration: 0.3 });
    },
    { scope: root },
  );

  function drop(kind: Choice) {
    if (phase !== "choose") return;
    setChoice(kind);
    setGuesses(0);
    setPhase("dropping");
    if (world.current) world.current.drop(kind, () => setPhase("counted"));
    else setPhase("counted");
  }
  function again() {
    world.current?.reset();
    setPhase("choose");
  }
  function press(event: React.PointerEvent) {
    if (stop !== 0 || (event.target as Element).closest("button")) return;
    const hit = world.current?.pick(event.clientX, event.clientY) ?? null;
    if (typeof hit === "number") {
      world.current?.nudge(hit);
      setGuesses((n) => n + 1);
    } else if (hit) drop(hit);
  }
  function move(event: React.PointerEvent<HTMLElement>) {
    const w = world.current;
    if (!w || event.pointerType === "touch") return;
    w.point((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
    const hit = stop === 0 ? w.pick(event.clientX, event.clientY) : null;
    if (phase === "choose") w.hover(typeof hit === "string" ? hit : null);
    event.currentTarget.style.cursor = hit === null ? "" : "pointer";
  }
  const lift = (kind: Choice | null) => world.current?.hover(kind);

  const counted = phase === "counted";
  const blocked = choice === "black";
  const seenBlack = counted && blocked ? 3 : 2;
  const picture = stop > 0 ? "path" : counted ? choice : "vote";

  return (
    <section ref={root} className={live ? "run live" : "run"} aria-label="How the secret vote works">
      <div className="stage" onPointerDown={press} onPointerMove={move}>
        {!live && (
          <picture className="still">
            <source media="(max-aspect-ratio: 1/1)" srcSet={`/art/${picture}-tall.jpg`} />
            <img alt="" src={`/art/${picture}.jpg`} fetchPriority="high" />
          </picture>
        )}
        <canvas ref={canvas} aria-hidden="true" />
        <div ref={track} className="track">
          <div className="panel hero" data-phase={phase} inert={stop !== 0}>
            <h1>
              <span className="left">Block a token creator&rsquo;s payout</span>{" "}
              <span className="right">Nobody learns how you voted</span>
            </h1>
            <p className="lead">
              For buyers of new tokens on the launch site Flap. The creator has to ask for the trade tax, and buyers
              can refuse.
            </p>
            <div className="act" aria-live="polite">
              <AnimatePresence mode="wait" initial={false}>
                {phase === "choose" && (
                  <motion.p key="choose" {...swap}>
                    You are one of ten buyers. The creator asks for <b>0.6 tBNB</b>, and two of you have dropped black.{" "}
                    <b>Three black balls block it.</b>
                  </motion.p>
                )}
                {phase === "dropping" && (
                  <motion.p key="dropping" {...swap}>
                    Your hand is inside the sleeve, so nobody sees which ball you let go
                  </motion.p>
                )}
                {counted && (
                  <motion.div key="counted" {...swap}>
                    <p className="verdict">{blocked ? "Payout blocked" : "Creator paid"}</p>
                    <p>
                      {guesses > 0
                        ? `${guesses === 1 ? "Could be yours" : "Could be that one too"}. Nobody can tell from the box.`
                        : blocked
                          ? "The ten buyers split the money. The creator sees no names. Tap the ball you think is yours."
                          : "Two black balls were not enough. The creator never learns whose they were. Tap the ball you think is yours."}
                    </p>
                    <button className="slip" onClick={again}>
                      Vote again
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <p ref={payout} className="tag-payout" data-gone={(counted && !blocked) || undefined}>
              {counted && blocked ? "0.06 tBNB back to each buyer" : "Creator’s payout: 0.6 tBNB"}
            </p>
            <div className="choices" hidden={phase !== "choose"}>
              <button 
                ref={ivory}
                className="slip"
                onClick={() => drop("ivory")}
                onPointerEnter={() => lift("ivory")}
                onPointerLeave={() => lift(null)}
                onFocus={() => lift("ivory")}
                onBlur={() => lift(null)}
              >
                <Pea />
                Pay it
              </button>
              <button 
                ref={black}
                className="slip"
                onClick={() => drop("black")}
                onPointerEnter={() => lift("black")}
                onPointerLeave={() => lift(null)}
                onFocus={() => lift("black")}
                onBlur={() => lift(null)}
              >
                <Pea black />
                Block it
              </button>
            </div>
            <dl className="seen">
              <dt>The creator sees</dt>
              <dd>{seenBlack} black balls, 3 block</dd>
              <dt>Who dropped them</dt>
              <dd>Hidden</dd>
            </dl>
          </div>
          <div className="panel path" inert={stop === 0}>
            <h2>How the money gets to a vote</h2>
            <ol>
              {PATH.map(([title, text], index) => (
                <li key={title} data-on={index === Math.max(0, stop - 1) || undefined}>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <p className="note">Example sale, nothing is sent</p>
      </div>
    </section>
  );
}
