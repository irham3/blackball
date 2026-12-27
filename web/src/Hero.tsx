import type { Identity } from "@semaphore-protocol/identity";
import { Minus } from "@phosphor-icons/react/dist/csr/Minus";
import { Plus } from "@phosphor-icons/react/dist/csr/Plus";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { type BallotLayout, LidBall, type LidPlayer, placeAt, useBallotLayout } from "./BallotPicture.tsx";
import { AMOUNT, RUN, SHARE } from "./run.ts";
import { DESK, MINE } from "./route.ts";
import { BnbLogo, EXPLORER, FlapLogo, Say, Seg, short } from "./shared.tsx";

const TICKETS = 10;
const NEEDED = 3;
/** Scattered on purpose: a black ball's place must not suggest a ticket. */
const ORDER = [6, 2, 8, 0, 5, 3, 9, 1, 7, 4];
const enter = (delay: number) => ({
  initial: { opacity: 0, y: 22 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay, ease: [0.2, 0.7, 0.2, 1] as const },
});

type Cast =
  | { step: "none" | "proving" | "failed" }
  | { step: "done" | "refused"; place: number; code: string; seconds: number };

/** Which of the ten balls are black, with the visitor's own ball at `mine` once they have voted. */
function ballsOf(others: number, mine: number | undefined) {
  const black = new Set(ORDER.filter((i) => i !== mine).slice(0, others));
  if (mine !== undefined) black.add(mine);
  return Array.from({ length: TICKETS }, (_, i) => black.has(i));
}

const anyOf = (list: number[]) => list[crypto.getRandomValues(new Uint32Array(1))[0]! % list.length]!;

/** The sample's ten tickets are made in this browser. The proof is the kind the contract checks. */
async function newBallot() {
  const { Identity } = await import("@semaphore-protocol/identity");
  return {
    voters: Array.from({ length: TICKETS }, () => new Identity()),
    payout: BigInt(crypto.getRandomValues(new Uint32Array(1))[0]!),
  };
}
async function castBlack({ voters, payout }: { voters: Identity[]; payout: bigint }) {
  const { proveVeto, verifyVeto } = await import("./proof.ts");
  const start = performance.now();
  const proof = await proveVeto(
    voters[0]!,
    voters.map((voter) => voter.commitment),
    payout,
  );
  if (!(await verifyVeto(proof))) throw new Error("The proof did not verify.");
  return {
    code: short(`0x${proof.nullifier.toString(16).padStart(64, "0")}`),
    seconds: (performance.now() - start) / 1000,
  };
}

export function Hero() {
  const [name, box] = useBallotLayout();
  const lid = useRef<LidPlayer>(null);
  const ballot = useRef<Awaited<ReturnType<typeof newBallot>>>(undefined);
  const [others, setOthers] = useState(2);
  const [cast, setCast] = useState<Cast>({ step: "none" });
  const [viewer, setViewer] = useState<"you" | "creator">("you");

  const voted = cast.step === "done" || cast.step === "refused";
  const mine = voted ? cast.place : undefined;
  const busy = cast.step === "proving";
  const balls = ballsOf(others, mine);
  const count = balls.filter(Boolean).length;
  const blocked = count >= NEEDED;

  async function vote() {
    const before = cast;
    setCast({ step: "proving" });
    try {
      ballot.current ??= await newBallot();
      const [proof] = await Promise.all([castBlack(ballot.current), lid.current?.drop()]);
      setCast({ step: "done", place: anyOf(balls.flatMap((black, i) => (black ? [] : [i]))), ...proof });
    } catch (error) {
      console.error(error);
      lid.current?.reset();
      setCast(before.step === "none" ? { step: "failed" } : before);
    }
  }
  async function voteAgain() {
    if (cast.step !== "done" || !ballot.current) return;
    const [again] = await Promise.all([castBlack(ballot.current), lid.current?.refuse()]);
    setCast({ ...cast, step: "refused", code: again.code });
  }
  function restart() {
    ballot.current = undefined;
    lid.current?.reset();
    setCast({ step: "none" });
    setOthers(2);
  }

  return (
    <section className="hero" id="top">
      <div className="say">
        <motion.h1 {...enter(0)}>
          Block the creator&rsquo;s payout, <br />
          keep your vote secret
        </motion.h1>
        <motion.div {...enter(0.09)}>
          <p>
            Tokens launched on <FlapLogo /> can tax every trade for their creator. Here the creator asks the ticket
            buyers first. If 3 of 10 secretly object, the buyers share that money instead.
          </p>
          <div className="pair">
            <a className="btn" href={DESK}>
              Buy a ticket
            </a>
            <a className="btn line" href={MINE}>
              Vote on a sale I joined
            </a>
          </div>
          <small>Runs on free test money. Bring a wallet and a little tBNB.</small>
        </motion.div>
      </div>
      <div className={`stage ${name}`} style={{ "--w": box.w, "--h": box.h }}>
        <div className={blocked ? "ballot blocked" : "ballot"}>
          <img
            className="photo"
            src={`/box/${name}.webp`}
            srcSet={`/box/${name}-1x.webp ${box.px / 2}w, /box/${name}.webp ${box.px}w`}
            sizes="min(100vw, 1560px)"
            style={{ backgroundImage: `url(${box.blur})` }}
            alt="A walnut ballot box with brass fittings"
            width={box.w}
            height={box.h}
            fetchPriority="high"
          />
          <LidBall key={name} name={name} layout={box} ref={lid} />
          <div className="slip" style={placeAt(box.slip)}>
            <div className="paper" aria-hidden={blocked}>
              <span>Payout 1</span>
              <b>{AMOUNT}</b>
              <span>test USD</span>
              <small>
                Asked by the creator <code>{short(RUN.creator)}</code>
              </small>
            </div>
            <div className="paper red" aria-hidden={!blocked} style={{ backgroundImage: `url(/box/${name}-red.webp)` }}>
              <span>Payout 1</span>
              <b>Blocked</b>
              <span>{AMOUNT} test USD</span>
              <small>
                Each ticket gets <code>{SHARE}</code>
              </small>
            </div>
          </div>
          <div className="verdict" aria-live="polite" style={placeAt([box.win[0], 0, box.win[2], 0])}>
            <b>
              <Say>{blocked ? "Payout blocked" : "The payout goes through"}</Say>
            </b>
            <p>
              <Say>
                {blocked
                  ? `${count} of ${TICKETS} buyers object, so all ten share it`
                  : `${count || "No"} ${count === 1 ? "buyer objects" : "buyers object"}, ${NEEDED} are needed to block it`}
              </Say>
            </p>
          </div>
          <Window name={name} layout={box} balls={balls} mine={viewer === "you" ? mine : undefined} />
          <div className="see" style={placeAt([box.win[0], box.win[1] + box.win[3], box.win[2], 0])}>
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
              <Say>{captionOf(cast, viewer, count)}</Say>
            </p>
          </div>
          <div className="plate" style={placeAt(box.plate)}>
            <button
              className="btn big line"
              disabled={busy}
              onClick={cast.step === "refused" ? restart : () => void (voted ? voteAgain() : vote())}
            >
              {cast.step === "refused"
                ? "Start again"
                : voted
                  ? "Try to vote twice"
                  : busy
                    ? "Making your proof"
                    : "Drop my black ball"}
            </button>
            {voted && (
              <a className="next" href={DESK}>
                Buy a ticket
              </a>
            )}
            <div className="step">
              <span id="others">Others who object</span>
              <div>
                <button aria-label="One fewer" disabled={busy || others === 0} onClick={() => setOthers(others - 1)}>
                  <Minus weight="bold" />
                </button>
                <output aria-labelledby="others">{others}</output>
                <button
                  aria-label="One more"
                  disabled={busy || others === TICKETS - 1}
                  onClick={() => setOthers(others + 1)}
                >
                  <Plus weight="bold" />
                </button>
              </div>
            </div>
          </div>
          <p className="source">
            Sample vote with the amounts of <a href={`${EXPLORER}/tx/${RUN.tx.ask.h}`}>a real payout</a> on{" "}
            <BnbLogo /> testnet
          </p>
        </div>
      </div>
    </section>
  );
}

function captionOf(cast: Cast, viewer: "you" | "creator", count: number) {
  if (cast.step === "failed") return "The prover did not load. Check your connection and try again";
  if (cast.step === "refused") return `Refused. Both proofs carry ${cast.code}`;
  if (viewer === "creator") return count ? `${count} black ${count === 1 ? "ball" : "balls"} and no names` : "No black balls yet";
  if (cast.step === "done")
    return `Proof made here in ${cast.seconds.toFixed(1)} s, with no name in it`;
  return cast.step === "proving" ? "Your browser is making a real proof" : "Nobody has your vote yet";
}

interface WindowProps {
  name: string;
  layout: BallotLayout;
  balls: boolean[];
  mine: number | undefined;
}

/** The ten balls behind the brass frame. A changed ball leaves and its replacement falls into the same place. */
function Window({ name, layout: { win, balls: spots, r }, balls, mine }: WindowProps) {
  const [x, y, w] = win;
  const mark = mine === undefined ? undefined : spots[mine];
  const reach = r + 2;
  // The pictures of the row start 6 above the opening.
  const slice = ([cx, cy]: number[]) => ({
    backgroundSize: `calc(var(--u) * ${w}) auto`,
    backgroundPosition: `calc(var(--u) * ${x - cx! + reach}) calc(var(--u) * ${y - 6 - cy! + reach})`,
  });
  return (
    <>
      <div className="win" style={placeAt(win)} role="img" aria-label={`${balls.filter(Boolean).length} of 10 balls are black`}>
        {balls.map((black, i) => {
          const [cx, cy] = spots[i]!;
          return (
            <span key={i} style={placeAt([cx! - reach - x, cy! - reach - y, reach * 2, reach * 2])}>
              <AnimatePresence initial={false}>
                <motion.u
                  key={String(black)}
                  style={{ ...slice(spots[i]!), backgroundImage: `url(/box/${name}-${black ? "black" : "ivory"}.webp)` }}
                  initial={{ y: "-190%" }}
                  animate={{ y: 0, transition: { type: "spring", duration: 0.55, bounce: 0.24, delay: 0.14 } }}
                  exit={{ y: "160%", transition: { duration: 0.2, ease: "easeIn" } }}
                />
              </AnimatePresence>
            </span>
          );
        })}
      </div>
      {mark && (
        <motion.i
          className="yours"
          style={placeAt([mark[0]!, mark[1]! - r, 0, 0])}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { delay: 0.6 } }}
        >
          <span>your ball</span>
        </motion.i>
      )}
    </>
  );
}
