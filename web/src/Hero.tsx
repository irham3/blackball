import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { motion } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { Box, Rect } from "./box.ts";
import { AMOUNT, RUN, SHARE } from "./run.ts";
import { BuiltOnBnb, Say, Seg, short, still, UsesFlap } from "./shared.tsx";

const TICKETS = 10;
const NEEDED = 3;
/** The canvas reaches this far above the stage, so the ball on the lid has room. */
const HEADROOM = 150;
/** Scattered on purpose: a black ball's place must not suggest a ticket. */
const ORDER = [6, 2, 8, 0, 5, 3, 9, 1, 7, 4];
const enter = (delay: number) => ({
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: [0.2, 0.7, 0.2, 1] as const },
});

/** Which of the ten balls are black, with the visitor's own ball at `mine` once they have voted. */
function ballsOf(others: number, mine: number | undefined) {
  const black = new Set(ORDER.filter((i) => i !== mine).slice(0, others));
  if (mine !== undefined) black.add(mine);
  return Array.from({ length: TICKETS }, (_, i) => black.has(i));
}

const anyOf = (list: number[]) => list[Math.floor(Math.random() * list.length)]!;

export function Hero() {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  const box = useRef<Box>(undefined);
  const [scene, setScene] = useState<"loading" | "on" | "off">("loading");
  const [others, setOthers] = useState(2);
  const [mine, setMine] = useState<number>();
  const [refused, setRefused] = useState(false);
  const [busy, setBusy] = useState(false);
  const [viewer, setViewer] = useState<"you" | "creator">("you");
  const [tag, setTag] = useState({ x: 0, y: 0, under: false });
  const [paused, setPaused] = useState(false);

  const balls = ballsOf(others, mine);
  const count = balls.filter(Boolean).length;
  const blocked = count >= NEEDED;

  /** Puts the "your ball" label next to ball `index`. */
  function label(index: number) {
    const hole = windowRef.current!;
    if (!box.current) {
      const ball = hole.querySelectorAll("u")[index];
      if (ball) setTag({ x: ball.offsetLeft + ball.offsetWidth / 2, y: ball.offsetTop - 25, under: false });
      return;
    }
    const spot = box.current.spot(index);
    const frame = hole.getBoundingClientRect();
    const picture = canvas.current!.getBoundingClientRect();
    const under = innerWidth < 700 || innerHeight <= 560;
    setTag({
      x: spot.x - (frame.left - picture.left),
      y: (under ? spot.y + spot.r - 2 : spot.y - spot.r - 25) - (frame.top - picture.top),
      under,
    });
  }

  const lay = useEffectEvent(() => {
    if (!box.current) return;
    const bounds = stage.current!.getBoundingClientRect();
    const place = (element: HTMLElement): Rect => {
      const r = element.getBoundingClientRect();
      return { x: r.left - bounds.left, y: r.top - bounds.top + HEADROOM, w: r.width, h: r.height };
    };
    const front = place(face.current!);
    const button = place(plate.current!);
    const phone = innerWidth < 700;
    const above = front.y - HEADROOM;
    box.current.layout({
      w: bounds.width,
      h: bounds.height + HEADROOM,
      face: front,
      win: place(windowRef.current!),
      slip: phone ? undefined : place(slip.current!),
      plate: button,
      rows: phone ? 2 : 1,
      rise: Math.max(14, above * 0.6),
      hole: {
        x: phone ? front.x + front.w * 0.74 : button.x + button.w / 2,
        r: Math.min(42, Math.max(17, above * 0.27)),
      },
    });
    if (mine !== undefined) label(mine);
  });

  useEffect(() => {
    let gone = false;
    let timer = 0;
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => lay(), 60);
    });
    // Three.js is large, so it arrives after the headline and the controls.
    import("./box.ts")
      .then(async ({ createBox }) => {
        await document.fonts.ready;
        if (gone) return;
        box.current = createBox(canvas.current!, still);
        setScene("on");
        observer.observe(stage.current!);
      })
      .catch(() => {
        if (!gone) setScene("off");
      });
    return () => {
      gone = true;
      clearTimeout(timer);
      observer.disconnect();
      box.current?.dispose();
      box.current = undefined;
    };
  }, []);

  useEffect(() => box.current?.set(ballsOf(others, mine)), [others, mine, scene]);

  useEffect(() => {
    box.current?.pause(paused);
    document.documentElement.classList.toggle("paused", paused);
    return () => document.documentElement.classList.remove("paused");
  }, [paused]);

  async function vote() {
    setBusy(true);
    if (mine !== undefined) {
      setRefused(true);
      await box.current?.refuse();
    } else {
      const free = balls.flatMap((black, i) => (black ? [] : [i]));
      const next = anyOf(free);
      await box.current?.drop(next);
      setMine(next);
      label(next);
    }
    setBusy(false);
  }
  function restart() {
    box.current?.reset();
    setMine(undefined);
    setRefused(false);
    setOthers(2);
  }

  const objections = count === 1 ? "1 buyer objects" : `${count || "No"} buyers object`;
  const caption = refused
    ? "Refused. One ticket has one vote per payout"
    : viewer === "creator"
      ? count
        ? `${count} black ${count === 1 ? "ball" : "balls"} and no names`
        : "No black balls yet"
      : mine !== undefined
        ? "Your ball is marked for you only"
        : "Nobody has your vote yet";

  return (
    <section className="hero" id="top">
      <div className="say">
        <motion.h1 {...enter(0)}>
          Block the creator&rsquo;s payout, <br />
          keep your vote secret
        </motion.h1>
        <motion.p {...enter(0.09)}>
          A token on Flap can tax every trade for its creator. With Blackball the creator has to ask the buyers for that
          money, and enough secret votes stop it
        </motion.p>
      </div>
      <div className={scene === "off" ? "stage flat" : "stage"} ref={stage}>
        {scene !== "off" && <canvas ref={canvas} className={scene === "on" ? "on" : ""} aria-hidden="true" />}
        <div className={blocked ? "face blocked" : "face"} ref={face}>
          <div className="slip" ref={slip}>
            <div className="paper" aria-hidden={blocked}>
              <span>Payout 1</span>
              <b>{AMOUNT}</b>
              <span>test USD</span>
              <small>
                Asked by the creator
                <br />
                <code>{short(RUN.creator)}</code>
              </small>
            </div>
            <div className="paper red" aria-hidden={!blocked}>
              <span>Payout 1</span>
              <b>Blocked</b>
              <span>{AMOUNT} test USD</span>
              <small>
                Each ticket gets
                <br />
                <code>{SHARE}</code>
              </small>
            </div>
          </div>
          <div className="mid">
            <div className="verdict" aria-live="polite">
              <b>
                <Say>{blocked ? "Payout blocked" : "The payout goes through"}</Say>
              </b>
              <p>
                <Say>
                  {blocked
                    ? `${count} of ${TICKETS} buyers object, so all ten share it`
                    : `${objections} and it takes ${NEEDED} to block it`}
                </Say>
              </p>
            </div>
            <div className="win" ref={windowRef}>
              {scene === "off" && balls.map((black, i) => <u key={i} className={black ? "k" : ""} />)}
              <i
                className={`${mine !== undefined && viewer === "you" && !busy ? "on" : ""} ${tag.under ? "under" : ""}`}
                style={{ left: tag.x, top: tag.y }}
              >
                your ball
              </i>
            </div>
            <div className="see">
              <Seg
                name="viewer"
                label="Look at the box as"
                options={[
                  ["you", "You see"],
                  ["creator", "The creator sees"],
                ]}
                value={viewer}
                set={setViewer}
              />
              <p aria-live="polite">
                <Say>{caption}</Say>
              </p>
            </div>
          </div>
          <div className="plate" ref={plate}>
            <button className="btn big" disabled={busy} onClick={refused ? restart : () => void vote()}>
              {refused ? "Start again" : mine !== undefined ? "Try to vote twice" : "Drop my black ball"}
            </button>
            <div className="step">
              <span id="others">Other buyers who object</span>
              <div>
                <button aria-label="One fewer" disabled={busy || others === 0} onClick={() => setOthers(others - 1)}>
                  <Minus size={18} weight="bold" />
                </button>
                <output aria-labelledby="others">{others}</output>
                <button
                  aria-label="One more"
                  disabled={busy || others === TICKETS - 1}
                  onClick={() => setOthers(others + 1)}
                >
                  <Plus size={18} weight="bold" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="bar">
        <BuiltOnBnb />
        <UsesFlap>
          <span>Pool Launch</span>
        </UsesFlap>
        <p className="src">Amounts from our run on public BSC testnet</p>
        {!still && scene === "on" && (
          <button onClick={() => setPaused(!paused)}>{paused ? "Play motion" : "Pause motion"}</button>
        )}
      </div>
    </section>
  );
}
