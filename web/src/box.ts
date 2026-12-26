// The ballot box. One world unit is one CSS pixel on the box front, and the lens is shifted instead of
// tilted, so the page can lay real controls on the box and they stay aligned at every size.
import gsap from "gsap";
import * as T from "three";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** Places of the page's own elements inside the canvas, in CSS pixels, y down. */
export interface Layout {
  w: number;
  h: number;
  face: Rect;
  win: Rect;
  slip: Rect | undefined;
  plate: Rect;
  hole: { x: number; r: number };
  rows: number;
  rise: number;
}
interface Spots {
  spots: T.Vector3[];
  rad: number;
  rest: T.Vector3;
  shutter: T.Mesh;
}
type Placed = Layout & Spots;
export type Box = ReturnType<typeof createBox>;

const NEAR = 200,
  DIST = 1250,
  DEEP = 300;
function grain(w: number, h: number, base: string, streak: string, seed: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * h,
      x = rnd() * w,
      l = 60 + rnd() * w * 0.7,
      a = rnd() * 0.12;
    g.strokeStyle = rnd() > 0.52 ? `rgba(${streak},${a})` : `rgba(0,0,0,${a * 2.1})`;
    g.lineWidth = 0.4 + rnd() * 1.5;
    const j = [0, 0, 0].map(() => rnd() * 7 - 3.5);
    for (const o of [0, -w]) {
      g.beginPath();
      g.moveTo(x + o, y);
      g.bezierCurveTo(x + o + l * 0.3, y + j[0], x + o + l * 0.7, y + j[1], x + o + l, y);
      g.stroke();
    }
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const rr = <P extends T.Path>(s: P, x: number, y: number, w: number, h: number, r: number): P => {
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5);
  return s;
};

export function createBox(canvas: HTMLCanvasElement, still: boolean) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFShadowMap;
  R.toneMapping = T.ACESFilmicToneMapping;
  R.toneMappingExposure = 1.12;
  const S = new T.Scene(),
    cam = new T.PerspectiveCamera();
  // Studio: three softboxes in a black room
  const room = new T.Scene(),
    soft = (x: number, y: number, z: number, w: number, h: number, k: number, c = "#fff1dc") => {
      const m = new T.Mesh(
        new T.PlaneGeometry(w, h),
        new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
  room.background = new T.Color("#060505");
  soft(-6, 7, 5, 6, 3, 9);
  soft(8, 3, 3, 1.2, 6, 5, "#dfe6f2");
  soft(0, 9, -5, 12, 1.4, 6);
  soft(0, -7, 4, 12, 4, 0.2);
  soft(-3, 2, 9, 9, 5, 0.55);
  soft(5, 5, 8, 3, 3, 1.6);
  const pm = new T.PMREMGenerator(R);
  S.environment = pm.fromScene(room, 0.02).texture;
  S.environmentIntensity = 0.8;
  S.fog = new T.Fog("#0e0b09", 1500, 2500);
  pm.dispose();

  const key = new T.SpotLight("#ffe6c6", 6.4, 0, 0.5, 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 1.2;
  key.shadow.radius = 5;
  const rim = new T.DirectionalLight("#cfd9ea", 0.8),
    fill = new T.AmbientLight("#ffe8d0", 0.12);
  S.add(key, key.target, rim, rim.target, fill);

  const wood = grain(1024, 512, "#342a24", "168,140,116", 7),
    table = grain(1024, 512, "#17120f", "120,98,80", 91);
  const M = {
    wood: new T.MeshPhysicalMaterial({
      map: wood,
      bumpMap: wood,
      bumpScale: 0.7,
      roughness: 0.46,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }),
    top: new T.MeshPhysicalMaterial({
      map: wood,
      bumpMap: wood,
      bumpScale: 0.7,
      roughness: 0.42,
      clearcoat: 0.5,
      clearcoatRoughness: 0.22,
      color: "#cfc4ba",
    }),
    steel: new T.MeshStandardMaterial({ color: "#8d867d", metalness: 0.9, roughness: 0.38 }),
    dark: new T.MeshStandardMaterial({ color: "#0a0807", roughness: 0.9 }),
    felt: new T.MeshStandardMaterial({ color: "#93866f", roughness: 1 }),
    rail: new T.MeshStandardMaterial({ color: "#4a4038", roughness: 0.8 }),
    ivory: new T.MeshPhysicalMaterial({ color: "#eadfc6", roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.12 }),
    black: new T.MeshPhysicalMaterial({ color: "#0b0a0a", roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
    glass: new T.MeshPhysicalMaterial({
      color: "#000",
      transparent: true,
      opacity: 0.07,
      roughness: 0.04,
      envMapIntensity: 2,
    }),
    table: new T.MeshStandardMaterial({ map: table, roughness: 0.4, metalness: 0.05 }),
  };
  const ballGeo = new T.SphereGeometry(1, 48, 32);
  let G = new T.Group(),
    L: Placed | undefined,
    balls: T.Mesh[] = [],
    busy: gsap.core.Timeline[] = [],
    voted = false,
    dead = false;
  const state: boolean[] = Array<boolean>(10).fill(false),
    mineBall = new T.Mesh(ballGeo, M.black);
  mineBall.castShadow = mineBall.receiveShadow = true;
  const add = (geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0, cast = true) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = cast;
    m.receiveShadow = true;
    G.add(m);
    return m;
  };
  const slab = (shape: T.Shape, depth: number, bevel: number) => {
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel > 0,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 3,
      curveSegments: 20,
    });
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 900, (p.getY(i) + p.getZ(i)) / 420);
    return g;
  };

  // l = {w,h, face, win, slip, plate, hole, rows} in stage pixels, y down
  function layout(l: Layout) {
    S.remove(G);
    G.traverse((o) => {
      if (o instanceof T.Mesh && o.geometry !== ballGeo) (o.geometry as T.BufferGeometry).dispose();
    });
    G = new T.Group();
    S.add(G);
    balls = [];
    const f = l.face,
      W = l.win,
      top = -f.y,
      bot = -(f.y + f.h),
      small = f.w < 600;
    // Front with a cut window
    const front = rr(new T.Shape(), f.x, bot, f.w, f.h, 7),
      cut = (r: Rect) => rr(new T.Path(), r.x, -(r.y + r.h), r.w, r.h, 9);
    front.holes.push(cut(W));
    add(slab(front, 30, 4), M.wood, 0, 0, -34);
    // Things behind the front are lowered so that, from this eye height, they sit on the window's edge
    const ey = top + l.rise * 5.2,
      sit = (y: number, z: number) => ey + ((y - ey) * (DIST - z)) / (DIST + 36);
    const ext = Math.min(80, W.x - f.x - 14);
    // Inside
    const iz = -DEEP * 0.42,
      back = add(new T.PlaneGeometry(W.w + ext * 2, W.h + 120), M.felt, W.x + W.w / 2, -(W.y + W.h / 2), iz, false);
    back.castShadow = false;
    add(
      new T.BoxGeometry(W.w + ext * 2, 60, -iz - 34),
      M.felt,
      W.x + W.w / 2,
      sit(-(W.y + W.h), -46) - 32,
      (iz - 34) / 2,
      false,
    );
    // Lid with a voting hole, base, table
    const hx = l.hole.x,
      hz = DEEP * 0.47,
      hr = l.hole.r,
      over = small ? 5 : 12;
    const lid = new T.Shape();
    lid.moveTo(f.x - over, -over);
    lid.lineTo(f.x + f.w + over, -over);
    lid.lineTo(f.x + f.w + over, DEEP);
    lid.lineTo(f.x - over, DEEP);
    lid.closePath();
    const hp = new T.Path();
    hp.absarc(hx, hz, hr, 0, Math.PI * 2);
    lid.holes.push(hp);
    const lg = slab(lid, 16, 4);
    lg.rotateX(-Math.PI / 2);
    add(lg, M.top, 0, top + 2, 0);
    const deckY = top + 22,
      tube = new T.Mesh(
        new T.CylinderGeometry(hr, hr, 60, 48, 1, true),
        new T.MeshStandardMaterial({ color: "#0b0908", side: T.BackSide, roughness: 1 }),
      );
    tube.position.set(hx, deckY - 30, -hz);
    G.add(tube);
    const collar = add(new T.TorusGeometry(hr + 5, 6, 20, 72), M.steel, hx, deckY + 2, -hz);
    collar.rotation.x = Math.PI / 2;
    collar.scale.z = 0.7;
    const shutter = add(new T.CylinderGeometry(hr + 1, hr + 1, 3, 48), M.steel, hx, deckY - 6, -hz);
    shutter.scale.set(0.01, 1, 0.01);
    shutter.visible = false;
    const side = new T.BoxGeometry(24, f.h - 4, DEEP - 34);
    add(side, M.wood, f.x + 12, (top + bot) / 2, -DEEP / 2 - 20);
    add(side, M.wood, f.x + f.w - 12, (top + bot) / 2, -DEEP / 2 - 20);
    const base = rr(new T.Shape(), f.x - over, bot - 16, f.w + over * 2, 18, 4);
    add(slab(base, DEEP + 10, 3), M.wood, 0, 0, -DEEP);
    const tb = add(new T.PlaneGeometry(9000, 5000), M.table, l.w / 2, bot - 17, -1400, false);
    tb.rotation.x = -Math.PI / 2;
    table.repeat.set(9, 10);
    // Steel: window frame, slip frame, plate, corners
    const ring = (r: Rect, t: number, d = 6) => {
      const s = rr(new T.Shape(), r.x - t, -(r.y + r.h) - t, r.w + t * 2, r.h + t * 2, 11);
      s.holes.push(rr(new T.Path(), r.x, -(r.y + r.h), r.w, r.h, 7));
      add(slab(s, d, 1.6), M.steel, 0, 0, -2);
    };
    ring(W, small ? 5 : 7);
    if (l.slip) ring(l.slip, 5);
    add(
      slab(rr(new T.Shape(), l.plate.x, -(l.plate.y + l.plate.h), l.plate.w, l.plate.h, 8), 3, 1.4),
      new T.MeshStandardMaterial({ color: "#39322d", metalness: 0.6, roughness: 0.55 }),
      0,
      0,
      -1,
    );
    const screw = (x: number, y: number, z = 6) => {
      const s = add(new T.CylinderGeometry(4, 4, 3, 20), M.steel, x, y, z);
      s.rotation.x = Math.PI / 2;
      const k = add(new T.BoxGeometry(6.4, 1.1, 1), M.dark, x, y, z + 1.6, false);
      k.rotation.z = (x * 7 + y) % 3;
    };
    const a = small ? 24 : 44,
      b = small ? 8 : 13;
    for (const [cx, cy, dx, dy] of [
      [f.x, top, 1, -1],
      [f.x + f.w, top, -1, -1],
      [f.x, bot, 1, 1],
      [f.x + f.w, bot, -1, 1],
    ] as const) {
      const s = new T.Shape();
      s.moveTo(cx, cy);
      s.lineTo(cx + dx * a, cy);
      s.lineTo(cx + dx * a, cy + dy * b);
      s.lineTo(cx + dx * b, cy + dy * b);
      s.lineTo(cx + dx * b, cy + dy * a);
      s.lineTo(cx, cy + dy * a);
      s.closePath();
      add(slab(s, 4, 1), M.steel, 0, 0, -1);
      if (!small) {
        screw(cx + dx * (a - 8), cy + (dy * b) / 2);
        screw(cx + (dx * b) / 2, cy + dy * (a - 8));
      }
    }
    const gl = add(new T.PlaneGeometry(W.w, W.h), M.glass, W.x + W.w / 2, -(W.y + W.h / 2), -6, false);
    gl.receiveShadow = false;
    // Balls
    const per = Math.ceil(10 / l.rows),
      pitch = (W.w - 14) / per,
      rowH = W.h / l.rows,
      rad = Math.min(pitch * 0.47, rowH * 0.4);
    const spots = Array.from({ length: 10 }, (_, i) => {
      const c = i % per,
        r = Math.floor(i / per);
      const z = -46 - rad * 0.3;
      return new T.Vector3(
        W.x + 7 + pitch * (c + 0.5),
        sit(-(W.y + rowH * (r + 1)), z) + rad * 0.92 + (r === l.rows - 1 ? 2 : 6),
        z,
      );
    });
    for (let r = 0; r < l.rows; r++)
      add(
        new T.BoxGeometry(W.w + Math.min(60, ext), 5, rad * 1.5),
        M.rail,
        W.x + W.w / 2,
        sit(-(W.y + rowH * (r + 1)), -46 - rad * 0.3) + (r === l.rows - 1 ? -1 : 3.5),
        -46 - rad * 0.3,
      );
    spots.forEach((p, i) => {
      const m = add(ballGeo, state[i] ? M.black : M.ivory);
      m.scale.set(rad, rad * 0.9, rad);
      m.position.copy(p);
      m.receiveShadow = l.rows === 1;
      balls.push(m);
    });
    const rest = new T.Vector3(hx, deckY + hr * 0.55, -hz);
    G.add(mineBall);
    mineBall.scale.setScalar(hr * 0.92);
    mineBall.position.copy(rest);
    mineBall.visible = !voted;
    L = { ...l, spots, rad, rest, shutter };
    // Lights follow the box
    const mx = f.x + f.w / 2,
      my = (top + bot) / 2,
      sp = Math.max(f.w * 0.62, 420);
    key.position.set(mx - f.w * 0.32, top + 400, 900);
    key.target.position.set(mx, my, -60);
    rim.position.set(mx + f.w * 0.7, top + 260, -500);
    rim.target.position.set(mx, my, 0);
    key.intensity = l.w < 1000 ? 3.9 : 6;
    key.angle = Math.atan((sp * 1.32) / key.position.distanceTo(key.target.position));
    Object.assign(key.shadow.camera, { near: 200, far: 2400 });
    lampX = key.position.x;
    const dpr = Math.min(devicePixelRatio, l.w < 600 ? 2 : 1.75);
    R.setPixelRatio(dpr);
    R.setSize(l.w, l.h, false);
    view(0);
    draw();
  }
  let lampX = 0,
    eye = 0,
    want = 0,
    clock = 0,
    last = 0,
    on = true,
    seen = true;
  function view(dx: number) {
    if (!L) return;
    const x = L.w / 2 + dx,
      y = -L.face.y + L.rise * 5.2,
      k = NEAR / DIST;
    cam.position.set(x, y, DIST);
    cam.projectionMatrix.makePerspective((0 - x) * k, (L.w - x) * k, (0 - y) * k, (-L.h - y) * k, NEAR, 6000);
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.updateMatrixWorld();
  }
  const draw = () => R.render(S, cam);
  function frame(t: number) {
    if (dead) return;
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (!L || !seen || document.hidden) return;
    if (on && !still) {
      clock += dt;
      eye += (want + Math.sin(clock * 0.35) * 26 - eye) * Math.min(1, dt * 3);
      view(eye);
      key.position.x = lampX + Math.sin(clock * 0.5) * 170;
      draw();
    } else if (busy.length) draw();
  }
  requestAnimationFrame(frame);
  const eyes = new IntersectionObserver((e) => {
    seen = e[0]!.isIntersecting;
  });
  eyes.observe(canvas);
  const look = (e: PointerEvent) => {
      if (e.pointerType === "mouse") want = (e.clientX / innerWidth - 0.5) * 110;
    },
    stage = canvas.parentElement!;
  stage.addEventListener("pointermove", look);
  const run = (tl: gsap.core.Timeline) => {
    busy.push(tl);
    tl.eventCallback("onComplete", () => {
      busy = busy.filter((x) => x !== tl);
      draw();
    });
    return tl;
  };

  // A ball leaves through the rail and the new one falls into its place
  function place(i: number, black: boolean, delay = 0) {
    if (state[i] === black) return;
    state[i] = black;
    if (!L) return;
    const m = balls[i]!,
      p = L.spots[i]!,
      r = L.rad,
      H = L.win.h / L.rows;
    if (still) {
      m.material = black ? M.black : M.ivory;
      draw();
      return;
    }
    gsap.killTweensOf(m.position);
    run(
      gsap
        .timeline({ delay })
        .to(m.position, { z: p.z - 95, y: p.y - r * 0.1, duration: 0.22, ease: "power2.in" })
        .set(m.position, { x: p.x, y: p.y + H + r * 1.4, z: p.z })
        .add(() => {
          m.material = black ? M.black : M.ivory;
        })
        .to(m.position, { y: p.y, duration: 0.62, ease: "bounce.out" }),
    );
  }
  return {
    layout,
    set(list: boolean[]) {
      list.forEach((b, i) => place(i, b, i * 0.02));
    },
    /** The visitor's ball falls through the hole and takes the place of ball `i`. */
    drop(i: number) {
      voted = true;
      if (!L || still) {
        mineBall.visible = false;
        place(i, true);
        draw();
        return Promise.resolve();
      }
      const { rest } = L;
      return new Promise<void>((ok) =>
        run(
          gsap
            .timeline()
            .to(mineBall.position, { y: rest.y + 26, duration: 0.22, ease: "power2.out" })
            .to(mineBall.position, { y: rest.y - 150, duration: 0.34, ease: "power2.in" })
            .add(() => {
              mineBall.visible = false;
              place(i, true);
              setTimeout(ok, 520);
            }),
        ),
      );
    },
    /** A second ball meets a closed hole and rolls away. */
    refuse() {
      if (!L || still) return Promise.resolve();
      const { shutter, rest, hole } = L,
        at = mineBall.position;
      shutter.visible = true;
      mineBall.visible = true;
      at.set(rest.x, rest.y + 190, rest.z);
      return new Promise<void>((ok) =>
        run(
          gsap
            .timeline()
            .to(shutter.scale, { x: 1, z: 1, duration: 0.2 })
            .to(at, { y: rest.y + 4, duration: 0.3, ease: "power2.in" })
            .to(at, { x: rest.x + hole.r * 3.2, duration: 0.8, ease: "power1.out" })
            .to(at, { y: rest.y + 46, duration: 0.24, yoyo: true, repeat: 1, ease: "power2.out" }, "<")
            .to(at, { z: -DEEP - 160, y: rest.y - 40, duration: 0.5, ease: "power1.in" })
            .add(() => {
              mineBall.visible = false;
            })
            .to(shutter.scale, { x: 0.01, z: 0.01, duration: 0.25 })
            .add(() => {
              shutter.visible = false;
              ok();
            }),
        ),
      );
    },
    reset() {
      voted = false;
      if (!L) return;
      mineBall.visible = true;
      mineBall.position.copy(L.rest);
      if (still) draw();
      else run(gsap.timeline().from(mineBall.position, { y: L.rest.y + 150, duration: 0.6, ease: "bounce.out" }));
    },
    /** Where ball `i` is on the canvas right now. */
    spot(i: number) {
      if (!L) return { x: 0, y: 0, r: 0 };
      const p = L.spots[i]!,
        k = DIST / (DIST - p.z),
        ex = L.w / 2 + eye,
        ey = -L.face.y + L.rise * 5.2;
      return { x: ex + (p.x - ex) * k, y: -(ey + (p.y - ey) * k), r: L.rad * k };
    },
    pause(v: boolean) {
      on = !v;
    },
    dispose() {
      dead = true;
      busy.forEach((tl) => tl.kill());
      eyes.disconnect();
      stage.removeEventListener("pointermove", look);
      S.traverse((o) => {
        if (o instanceof T.Mesh) (o.geometry as T.BufferGeometry).dispose();
      });
      Object.values(M).forEach((m) => m.dispose());
      wood.dispose();
      table.dispose();
      S.environment?.dispose();
      R.dispose();
      // Only when the page is gone for good: a canvas that stays needs its context again.
      if (!canvas.isConnected) R.forceContextLoss();
    },
  };
}
