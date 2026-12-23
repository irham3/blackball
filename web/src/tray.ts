/** Round balls in a rectangular tray, seen from above. Shared by the drawer and the crowd tray. */
export type Ball = { x: number; y: number; vx: number; vy: number; r: number; black: boolean };

/** Moves every ball by `dt` seconds. Returns true while some still overlap. */
export function step(balls: Ball[], halfW: number, halfH: number, dt: number, drag = 1.6) {
  let overlapping = false;
  const k = Math.exp(-drag * dt);
  for (const b of balls) {
    b.vx *= k;
    b.vy *= k;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
  }
  for (let pass = 0; pass < 4; pass++) {
    overlapping = false;
    for (let i = 0; i < balls.length; i++)
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j];
        // A row pressed flat against the side needs a nudge to spread out again.
        const dx = b.x - a.x, dy = b.y - a.y + (i % 2 ? 1 : -1) * a.r * 0.02, d = Math.hypot(dx, dy) || 0.001, gap = a.r + b.r - d;
        if (gap <= 0) continue;
        overlapping ||= gap > a.r * 0.03;
        const nx = dx / d, ny = dy / d;
        a.x -= (nx * gap) / 2; a.y -= (ny * gap) / 2;
        b.x += (nx * gap) / 2; b.y += (ny * gap) / 2;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const push = -rel * 0.85;
          a.vx -= nx * push; a.vy -= ny * push;
          b.vx += nx * push; b.vy += ny * push;
        }
      }
    for (const b of balls) {
      const w = halfW - b.r, h = halfH - b.r;
      if (b.x < -w) { b.x = -w; b.vx = Math.abs(b.vx) * 0.5; }
      if (b.x > w) { b.x = w; b.vx = -Math.abs(b.vx) * 0.5; }
      if (b.y < -h) { b.y = -h; b.vy = Math.abs(b.vy) * 0.5; }
      if (b.y > h) { b.y = h; b.vy = -Math.abs(b.vy) * 0.5; }
    }
  }
  return overlapping;
}
export const moving = (balls: Ball[], eps: number) => balls.some((b) => Math.hypot(b.vx, b.vy) > eps);
