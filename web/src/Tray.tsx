import { useEffect, useRef } from "react";
import { still } from "./shared.tsx";
import { moving, step, type Ball } from "./tray.ts";

interface Props {
  tickets: number;
  black: number;
  /** Colour of the visitor's own ball, ringed. Left out when the tray is shown as the creator sees it. */
  mine: "ivory" | "black" | undefined;
}
interface Wanted extends Props {
  wake: () => void;
}

/** Loose balls on cloth, one per ticket. They roll away from the pointer and never keep a place. */
export function Tray({ tickets, black, mine }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const wanted = useRef<Wanted>({ tickets, black, mine, wake: () => undefined });

  useEffect(() => {
    Object.assign(wanted.current, { tickets, black, mine });
    wanted.current.wake();
  }, [tickets, black, mine]);

  useEffect(() => roll(canvas.current!, wanted.current), []);

  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={`${black} black balls and ${tickets - black} white balls${mine ? ", with yours ringed" : ""}`}
    />
  );
}

function roll(canvas: HTMLCanvasElement, wanted: Wanted) {
  const g = canvas.getContext("2d")!;
  const balls: Ball[] = [];
  const art = { ivory: new Image(), black: new Image() };
  const pen = { x: 1e4, y: 1e4, vx: 0, vy: 0 };
  let w = 0;
  let h = 0;
  let frame = 0;
  let last = 0;
  let settle = 0;
  let seen = false;

  function draw() {
    g.clearRect(0, 0, w, h);
    balls.forEach((ball, index) => {
      const x = ball.x + w / 2;
      const y = ball.y + h / 2;
      g.fillStyle = "rgb(4 14 28 / .38)";
      g.beginPath();
      g.ellipse(x + ball.r * 0.22, y + ball.r * 0.3, ball.r * 1.02, ball.r * 0.96, 0, 0, 7);
      g.fill();
      const picture = ball.black ? art.black : art.ivory;
      if (picture.naturalWidth) g.drawImage(picture, x - ball.r, y - ball.r, ball.r * 2, ball.r * 2);
      if (index === 0 && wanted.mine) {
        g.strokeStyle = "#f2c868";
        g.lineWidth = 4;
        g.beginPath();
        g.arc(x, y, ball.r + 4, 0, 7);
        g.stroke();
      }
    });
  }

  function tick(ms: number) {
    const dt = Math.min(0.033, (ms - last) / 1000 || 0.016);
    last = ms;
    for (const ball of balls) {
      const dx = ball.x - pen.x;
      const dy = ball.y - pen.y;
      const d = Math.hypot(dx, dy);
      if (d >= ball.r + 26) continue;
      ball.vx += (dx / d) * 1560 * dt + pen.vx * 0.25;
      ball.vy += (dy / d) * 1560 * dt + pen.vy * 0.25;
    }
    pen.vx = pen.vy = 0;
    step(balls, w / 2, h / 2, dt, 1.4);
    draw();
    frame = seen && (moving(balls, 2) || settle-- > 0) ? requestAnimationFrame(tick) : 0;
  }

  function wake() {
    const { tickets, black, mine } = wanted;
    const r = Math.min(46, Math.sqrt((w * h * 0.36) / (tickets * Math.PI)));
    balls.length = Math.min(balls.length, tickets);
    while (balls.length < tickets) {
      const place = (size: number) => (Math.random() - 0.5) * size;
      balls.push({ x: place(w * 0.8), y: place(h * 0.8), vx: place(480), vy: place(480), r, black: false });
    }
    // Ball 0 is the visitor's. Seen as the creator, any ball could be black.
    const own = mine === "black" ? 1 : 0;
    balls.forEach((ball, index) => {
      ball.r = r;
      ball.black = mine ? (index === 0 ? mine === "black" : index <= black - own) : (index + 1) % tickets < black;
    });
    settle = 30;
    if (still) {
      for (let i = 0; i < 240; i++) step(balls, w / 2, h / 2, 0.016, 1.4);
      draw();
    } else if (!frame) frame = requestAnimationFrame(tick);
  }
  wanted.wake = wake;

  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const density = Math.min(2, devicePixelRatio);
    canvas.width = w * density;
    canvas.height = h * density;
    g.setTransform(density, 0, 0, density, 0, 0);
    wake();
  });
  const visible = new IntersectionObserver(([entry]) => {
    seen = entry!.isIntersecting;
    if (seen) wake();
  }, { threshold: 0.2 });

  function move(event: PointerEvent) {
    const bounds = canvas.getBoundingClientRect();
    const x = event.clientX - bounds.left - w / 2;
    const y = event.clientY - bounds.top - h / 2;
    if (pen.x < 1e4) {
      const push = (delta: number) => Math.max(-300, Math.min(300, delta * 30));
      pen.vx = push(x - pen.x);
      pen.vy = push(y - pen.y);
    }
    pen.x = x;
    pen.y = y;
    if (!still) wake();
  }
  const leave = () => void (pen.x = pen.y = 1e4);

  art.ivory.onload = art.black.onload = draw;
  art.ivory.src = "/art/ivory-ball.png";
  art.black.src = "/art/black-ball.png";
  resize.observe(canvas);
  visible.observe(canvas);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerleave", leave);
  return () => {
    cancelAnimationFrame(frame);
    resize.disconnect();
    visible.disconnect();
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerleave", leave);
  };
}
