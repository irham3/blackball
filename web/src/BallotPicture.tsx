import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import pictures from "./box.json";
import { still } from "./shared.tsx";

/** Pictures of the box for wide, low and phone screens, rendered by `art/box.py`. All places are in the picture's own pixels. */
export type LayoutName = keyof typeof pictures;
export type BallotLayout = (typeof pictures)[LayoutName];
export interface LidPlayer {
  /** The ball rolls into the hole and the hole shuts. */
  drop: () => Promise<void>;
  /** A second ball rolls up and stays on the closed hole. */
  refuse: () => Promise<void>;
  reset: () => void;
}

const PHONE = matchMedia("(max-width: 699px)");
const LOW = matchMedia("(max-width: 1119px), (max-height: 560px)");
const layoutNow = (): LayoutName => (PHONE.matches ? "phone" : LOW.matches ? "low" : "wide");

export function useBallotLayout() {
  const [name, setName] = useState(layoutNow);
  useEffect(() => {
    const change = () => setName(layoutNow());
    PHONE.addEventListener("change", change);
    LOW.addEventListener("change", change);
    return () => {
      PHONE.removeEventListener("change", change);
      LOW.removeEventListener("change", change);
    };
  }, []);
  return [name, pictures[name] as BallotLayout] as const;
}

const unit = (n: number) => `calc(var(--u) * ${n})`;
/** Puts an element on the picture. A height of 0 leaves the height to the content. */
export function placeAt([x, y, w, h]: number[]) {
  return { left: unit(x!), top: unit(y!), width: w ? unit(w) : undefined, height: h ? unit(h) : undefined };
}

const FRAME_MS = 1000 / 30;
/** The hole is shut from here on, and a second ball lies on the lid. */
const SECOND = 30;

/** The visitor's ball on the lid. Frame 0 is the picture at rest, so nothing shows while the strip loads. */
export function LidBall({ name, layout, ref }: { name: LayoutName; layout: BallotLayout; ref: Ref<LidPlayer> }) {
  const strip = useRef<HTMLDivElement>(null);
  const { lid, frames, cols } = layout;
  const rows = Math.ceil(frames / cols);

  function show(frame: number) {
    const x = ((frame % cols) / (cols - 1)) * 100;
    const y = (Math.floor(frame / cols) / (rows - 1)) * 100;
    strip.current?.style.setProperty("background-position", `${x}% ${y}%`);
  }
  function play(from: number, to: number) {
    if (still) {
      show(to);
      return Promise.resolve();
    }
    return new Promise<void>((done) => {
      const start = performance.now();
      const tick = (now: number) => {
        const frame = Math.min(to, from + Math.floor(Math.max(0, now - start) / FRAME_MS));
        show(frame);
        if (frame < to && strip.current) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
  }
  useImperativeHandle(ref, () => ({
    drop: () => play(0, SECOND - 1),
    refuse: () => play(SECOND, frames - 1),
    reset: () => show(0),
  }));

  return (
    <div
      className="lid"
      ref={strip}
      style={{ ...placeAt(lid), backgroundImage: `url(/box/${name}-lid.webp)`, backgroundSize: `${cols * 100}% ${rows * 100}%` }}
    />
  );
}
