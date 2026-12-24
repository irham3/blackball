import gsap from "gsap";
import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { brandSign, cloth, coinFace, floorShade, ivory, plaque, windowLight, wood } from "./textures.ts";
import { moving, step, type Ball } from "./tray.ts";

export type Choice = "black" | "ivory";
/** `i` is how far the camera has walked along the table: 0 is the vote, 1 to 3 are the objects in the second room. */
export type Travel = { i: number; rack: number; coin: number; bowl: number };
/** Page elements pinned to objects in the scene. */
export type Tags = { payout: HTMLElement; ivory: HTMLElement; black: HTMLElement };
const R = 0.2;
const DRAWER_OPEN = 2.15;
const TRAY = { w: 1.12, d: 0.8, z: 0.09 };

export function createWorld(canvas: HTMLCanvasElement, tags: Tags, still: boolean) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environmentIntensity = 0.42;
  const camera = new T.PerspectiveCamera(30, 1, 0.1, 80);

  const tex = (c: HTMLCanvasElement, rx: number, ry = rx, color = true) => {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.MirroredRepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    if (color) t.colorSpace = T.SRGBColorSpace;
    return t;
  };
  const mahogany = wood([40, 14, 8], [128, 58, 30], 3);
  const walnut = wood([22, 10, 6], [62, 31, 18], 11);
  const mat = {
    box: new T.MeshPhysicalMaterial({ map: tex(mahogany, 0.34), roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.22 }),
    turned: new T.MeshPhysicalMaterial({ map: tex(mahogany, 1.5, 0.6), roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    table: new T.MeshPhysicalMaterial({ map: tex(walnut, 0.13, 0.13), roughness: 0.62, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    baize: new T.MeshStandardMaterial({ map: tex(cloth([52, 98, 146]), 2), roughness: 1 }),
    sleeve: new T.MeshPhysicalMaterial({ color: 0x2c639b, roughness: 0.75, sheen: 1, sheenColor: new T.Color(0x9cc6ee), sheenRoughness: 0.4, side: T.DoubleSide }),
    wall: new T.MeshStandardMaterial({ color: 0x5e1d12, roughness: 1, envMapIntensity: 0.5 }),
    green: new T.MeshStandardMaterial({ color: 0x1f4536, roughness: 1, envMapIntensity: 0.5 }),
    ivory: new T.MeshPhysicalMaterial({ map: tex(ivory(), 1), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    black: new T.MeshPhysicalMaterial({ color: 0x0c0a0a, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }),
    brass: new T.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.27, metalness: 1 }),
    dark: new T.MeshBasicMaterial({ color: 0x0b0504 }),
  };

  const add = (parent: T.Object3D, geo: T.BufferGeometry, m: T.Material | T.Material[], x = 0, y = 0, z = 0) => {
    const mesh = new T.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const lathe = (pts: [number, number][], seg = 56) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg);
  /** World-scale box UVs, so grain keeps one size on every plank. */
  const plank = (w: number, h: number, d: number) => {
    const g = new T.BoxGeometry(w, h, d);
    const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i), p.getY(i));
      else if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i), p.getZ(i));
      else uv.setXY(i, p.getX(i), p.getY(i) + 3);
    }
    return g;
  };

  // Room
  const wall = add(scene, new T.PlaneGeometry(240, 40), mat.wall, 60, 12, -3.6);
  wall.castShadow = false;
  // The second room, behind a wooden post
  const green = add(scene, new T.PlaneGeometry(240, 40), mat.green, 0, 12, -3.55);
  green.castShadow = false;
  const post = add(scene, plank(0.7, 14, 0.3), mat.box, 0, 7, -3.45);
  // Late sun through a club window, falling behind each object
  const paneTex = new T.CanvasTexture(windowLight());
  const pane = new T.MeshBasicMaterial({ map: paneTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const window = add(scene, new T.PlaneGeometry(6.6, 6.2), pane, 0, 3.3, -3.58);
  window.castShadow = window.receiveShadow = false;
  const greenPane = new T.MeshBasicMaterial({ map: new T.CanvasTexture(windowLight([9, 19, 10])), transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });
  const greenWindow = add(scene, new T.PlaneGeometry(6.6, 6.2), greenPane, 0, 0, -3.5);
  greenWindow.castShadow = greenWindow.receiveShadow = false;
  const shade = add(scene, new T.PlaneGeometry(240, 1.6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(floorShade()), transparent: true, depthWrite: false }), 60, 0.8, -3.5);
  shade.castShadow = shade.receiveShadow = false;
  const tableGeo = plank(240, 0.4, 16);
  const table = add(scene, tableGeo, mat.table, 60, -0.2, 4.4);
  table.castShadow = false;

  const sun = new T.DirectionalLight(0xffe7c4, 3.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 6;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -6, near: 1, far: 30 });
  scene.add(sun, sun.target, new T.HemisphereLight(0xffd9b0, 0x3a120a, 0.55));

  // Ballot box: serpentine lid, turned mouth, cloth sleeve, baize drawer
  const box = new T.Group();
  scene.add(box);
  const profile = new T.Shape();
  profile.moveTo(-1.3, 0.14);
  profile.lineTo(1.25, 0.14);
  profile.lineTo(1.25, 1.02);
  profile.bezierCurveTo(0.75, 1.06, 0.72, 1.5, 0.42, 1.98);
  profile.bezierCurveTo(0.12, 2.5, -0.62, 2.78, -1.05, 2.3);
  profile.bezierCurveTo(-1.26, 2.06, -1.3, 1.7, -1.3, 1.3);
  const bodyGeo = new T.ExtrudeGeometry(profile, { depth: 2.7, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045, bevelSegments: 3, curveSegments: 28 });
  bodyGeo.rotateY(-Math.PI / 2);
  bodyGeo.translate(1.35, 0, 0);
  add(box, bodyGeo, mat.box);
  for (const s of [-1, 1]) {
    // Raised side cheeks give the lid its lip.
    const cheek = new T.ExtrudeGeometry(profile, { depth: 0.1, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 28 });
    cheek.rotateY(-Math.PI / 2);
    cheek.translate(s * 1.42 + 0.05, 0, 0);
    add(box, cheek, mat.box);
  }
  add(box, plank(3.24, 0.12, 2.94), mat.box, 0, 0.06, 0);
  add(box, plank(3.1, 0.06, 2.8), mat.box, 0, 0.15, 0);
  add(box, plank(2.46, 0.72, 0.02), mat.dark, 0, 0.58, 1.3);
  const handle = add(box, lathe([[0, 0], [0.13, 0], [0.09, 0.06], [0.07, 0.14], [0.16, 0.24], [0.2, 0.34], [0.15, 0.45], [0, 0.49]]), mat.turned, 0, 2.55, -0.55);
  handle.rotation.x = -0.12;

  const MOUTH = new T.Vector3(0, 1.62, 0.66);
  const OUT = new T.Vector3(0, 0.5, 0.87).normalize();
  const ring = new T.Group();
  ring.position.copy(MOUTH);
  ring.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), OUT);
  box.add(ring);
  add(ring, new T.TorusGeometry(0.5, 0.1, 20, 64), mat.turned, 0, 0, 0.02);
  add(ring, new T.TorusGeometry(0.58, 0.05, 16, 64), mat.turned, 0, 0, -0.02);
  add(ring, new T.TorusGeometry(0.44, 0.035, 12, 64), mat.brass, 0, 0, 0.12);

  // Sleeve: a tube of cloth whose bulge follows the ball
  const RINGS = 30, SEG = 72, LEN = 0.95;
  const sleeveGeo = new T.BufferGeometry();
  const sleevePos = new Float32Array((RINGS + 1) * (SEG + 1) * 3);
  const sleeveIdx: number[] = [];
  for (let a = 0; a < RINGS; a++)
    for (let b = 0; b < SEG; b++) {
      const p = a * (SEG + 1) + b, q = p + SEG + 1;
      sleeveIdx.push(p, q, p + 1, q, q + 1, p + 1);
    }
  sleeveGeo.setAttribute("position", new T.BufferAttribute(sleevePos, 3));
  sleeveGeo.setIndex(sleeveIdx);
  add(box, sleeveGeo, mat.sleeve).frustumCulled = false;
  const throat = add(box, new T.CircleGeometry(0.42, 40), mat.dark);
  throat.position.copy(MOUTH).addScaledVector(OUT, 0.06);
  throat.quaternion.copy(ring.quaternion);
  const hem = add(box, new T.TorusGeometry(1, 0.03, 8, SEG), new T.MeshPhysicalMaterial({ color: 0xe8c987, roughness: 0.6, sheen: 1 }));
  const hemPos = hem.geometry.attributes.position, hemBase = Float32Array.from(hemPos.array as Float32Array);
  const axis = (t: number, out = new T.Vector3()) => out.copy(OUT).multiplyScalar(t * LEN).add(MOUTH).add(new T.Vector3(0, 0.42 * t * t, -0.2 * t * t));
  const state = { bulge: -1, squeeze: 0, drawer: 0, look: 0, jolt: 0 };
  const side = new T.Vector3(1, 0, 0), up = new T.Vector3(), c = new T.Vector3(), tan = new T.Vector3(), c2 = new T.Vector3();
  function shapeSleeve(time: number) {
    for (let a = 0, i = 0; a <= RINGS; a++) {
      const t = a / RINGS;
      axis(t, c);
      tan.copy(axis(t + 0.02, c2)).sub(c).normalize();
      up.crossVectors(tan, side).normalize();
      const swell = 0.1 * Math.exp(-(((t - state.bulge) / 0.16) ** 2));
      const waist = 0.42 - 0.1 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 0.07 * t * t + (t > 0.93 ? 0.022 : 0);
      for (let b = 0; b <= SEG; b++, i += 3) {
        const th = (b / SEG) * Math.PI * 2;
        const fold = (0.022 + 0.012 * t) * Math.sin(th * 13 + t * 1.6 + Math.sin(time * 0.7) * 0.3) + 0.03 * t * Math.sin(th * 3 - time * 0.8) + 0.012 * Math.sin(th * 5 + t * 9);
        const r = waist + swell + fold * (1 - swell * 6);
        const x = Math.cos(th) * r, y = Math.sin(th) * r * (1 - 0.12 * t);
        sleevePos[i] = c.x + x;
        sleevePos[i + 1] = c.y + up.y * y;
        sleevePos[i + 2] = c.z + up.z * y;
      }
    }
    // The hem follows the last ring of cloth.
    const row = RINGS * (SEG + 1) * 3;
    for (let j = 0, i = 0; j <= 8; j++)
      for (let b = 0; b <= SEG; b++, i++) {
        const o = row + b * 3, th = (b / SEG) * Math.PI * 2;
        const out = Math.hypot(hemBase[i * 3], hemBase[i * 3 + 1]) - 1, along = hemBase[i * 3 + 2];
        hemPos.setXYZ(i, sleevePos[o] + Math.cos(th) * out, sleevePos[o + 1] + up.y * Math.sin(th) * out + tan.y * along, sleevePos[o + 2] + up.z * Math.sin(th) * out + tan.z * along);
      }
    hemPos.needsUpdate = true;
    hem.geometry.computeVertexNormals();
    sleeveGeo.attributes.position.needsUpdate = true;
    sleeveGeo.computeVertexNormals();
  }

  const drawer = new T.Group();
  box.add(drawer);
  add(drawer, plank(2.5, 0.76, 0.1), mat.box, 0, 0.58, 1.34);
  add(drawer, plank(2.2, 0.5, 0.05), mat.box, 0, 0.58, 1.4);
  add(drawer, lathe([[0, 0], [0.06, 0], [0.05, 0.08], [0.12, 0.15], [0.13, 0.2], [0.07, 0.26], [0, 0.27]]), mat.brass, 0, 0.45, 1.42).rotation.x = Math.PI / 2;
  add(drawer, plank(1.5, 0.2, 0.02), mat.brass, 0, 0.73, 1.43);
  const sign = add(drawer, new T.PlaneGeometry(1.46, 0.17), new T.MeshStandardMaterial({ map: tex(plaque("SECRET BALLOT"), 1), roughness: 0.5, metalness: 0.35 }), 0, 0.73, 1.442);
  sign.castShadow = false;
  add(drawer, plank(2.34, 0.05, 2.06), mat.baize, 0, 0.24, 0.27);
  for (const s of [-1, 1]) add(drawer, plank(0.07, 0.42, 2.06), mat.box, s * 1.18, 0.42, 0.27);
  add(drawer, plank(2.4, 0.42, 0.07), mat.box, 0, 0.42, -0.77);
  // A low rail keeps every ball in view behind the drawer front.
  add(drawer, plank(2.3, 0.12, 0.05), mat.box, 0, 0.32, TRAY.z + TRAY.d + 0.03);

  const ballGeo = new T.SphereGeometry(R, 40, 28);
  const spin = (m: T.Object3D, dx: number, dz: number) => {
    const d = Math.hypot(dx, dz);
    if (d > 1e-5) m.rotateOnWorldAxis(c.set(dz / d, 0, -dx / d), d / R);
  };
  const balls: Ball[] = [];
  const ballMeshes = Array.from({ length: 10 }, (_, i) => {
    balls.push({ x: -0.88 + (i % 5) * 0.44, y: -0.4 + Math.floor(i / 5) * 0.44, vx: 0, vy: 0, r: R, black: false });
    const m = add(drawer, ballGeo, mat.ivory, 0, 0.265 + R, 0);
    m.rotation.set(i, i * 2, i * 3);
    return m;
  });
  const placeBalls = () => balls.forEach((b, i) => ballMeshes[i].position.set(b.x, 0.265 + R, TRAY.z + b.y));
  placeBalls();

  // The two balls the visitor chooses between
  const cupGeo = lathe([[0, 0], [0.3, 0], [0.31, 0.04], [0.15, 0.09], [0.1, 0.2], [0.13, 0.28], [0.27, 0.36], [0.33, 0.47], [0.3, 0.49], [0.23, 0.4], [0, 0.35]]);
  const cups = ([["ivory", -1], ["black", 1]] as const).map(([kind, s]) => {
    const g = new T.Group();
    scene.add(g);
    add(g, cupGeo, mat.turned);
    const ball = add(scene, new T.SphereGeometry(0.25, 40, 28), mat[kind]);
    return { kind, s, g, ball, hover: 0 };
  });
  let cupX = 2.15;
  const CUP_Z = 2.0;
  const hold = { cups: 0 };
  const flying: Record<Choice, boolean> = { ivory: false, black: false };

  // Ten coins, one per ticket: 0.6 tBNB in all
  const coinGeo = new T.CylinderGeometry(0.24, 0.24, 0.07, 48);
  const coins = Array.from({ length: 10 }, () => add(scene, coinGeo, mat.brass));
  const paleBrass = new T.MeshStandardMaterial({ color: 0xf2c868, roughness: 0.42, metalness: 0.85 });
  coins.forEach((m) => (m.material = [mat.brass, paleBrass, paleBrass]));
  const stackAt = (i: number) => ({ x: cupX - 0.12 + Math.sin(i * 2.3) * 0.02, y: 0.036 + i * 0.072, z: 0.45 + Math.cos(i * 3.1) * 0.02 });
  const shareAt = (i: number) => (wide ? { x: (i - 4.5) * 0.56, y: 0.036, z: 4.25 } : { x: ((i % 5) - 2) * 0.62, y: 0.036, z: 3.75 + Math.floor(i / 5) * 0.52 });
  const goneAt = (i: number) => ({ x: cupX + 14, y: 0.036 + i * 0.072, z: 0.45 });
  let coinsTo: (i: number) => { x: number; y: number; z: number } = stackAt;

  // Station 1: ten tickets
  const stations = [1, 2, 3].map(() => {
    const g = new T.Group();
    scene.add(g);
    return g;
  });
  const rack = stations[0];
  [0, 1].forEach((row) => add(rack, plank(4.3, 0.3 + row * 0.42, 0.78), mat.box, 0, 0.15 + row * 0.21, 0.5 - row * 0.78));
  add(rack, plank(4.7, 0.09, 1.9), mat.box, 0, 0.045, 0.1);
  for (const s of [-1, 1]) add(rack, lathe([[0, 0], [0.16, 0], [0.12, 0.1], [0.09, 0.5], [0.16, 0.7], [0.1, 0.8], [0.17, 0.95], [0.11, 1.12], [0, 1.15]]), mat.turned, s * 2.24, 0.09, -0.3);
  const rackBalls = Array.from({ length: 10 }, (_, i) => {
    const row = i < 5 ? 1 : 0;
    const x = -1.6 + (i % 5) * 0.8, y = (row ? 0.72 : 0.3) + 0.2, z = 0.5 - row * 0.78;
    add(rack, new T.TorusGeometry(0.2, 0.04, 12, 40), mat.brass, x, y - 0.18, z).rotation.x = Math.PI / 2;
    const m = add(rack, new T.SphereGeometry(0.27, 40, 28), mat.ivory, x, y + 0.06, z);
    return { m, y: y + 0.06 };
  });

  // Station 2: the token, struck when the last ticket sells
  const face = tex(coinFace(), 1, 1, false);
  const faceMat = new T.MeshStandardMaterial({ map: tex(coinFace(true), 1), roughness: 0.3, metalness: 1, bumpMap: face, bumpScale: 9 });
  for (const t of [face, faceMat.map!]) t.wrapS = t.wrapT = T.ClampToEdgeWrapping;
  const token = new T.Group();
  stations[1].add(token);
  const tokenGeo = new T.CylinderGeometry(1.35, 1.35, 0.2, 120);
  tokenGeo.rotateY(Math.PI / 2);
  tokenGeo.rotateX(Math.PI / 2);
  add(token, tokenGeo, [mat.brass, faceMat, faceMat]);
  // Signs on the wall: where the token trades, and the chain that holds the tax. Unlit, so the logo colours stay exact.
  const signs = ["flap-logo.svg", "bnb-chain-logo.svg"].map((file) => {
    const group = new T.Group();
    scene.add(group);
    const map = tex(brandSign(`/brand/partners/${file}`, () => {
      map.needsUpdate = true;
      dirty = true;
    }), 1);
    add(group, plank(3.72, 1.16, 0.1), mat.brass);
    add(group, new T.PlaneGeometry(3.56, 1), new T.MeshBasicMaterial({ map, toneMapped: false }), 0, 0, 0.06);
    return group;
  });
  const press = add(stations[1], plank(2.6, 0.16, 1.1), mat.box, 0, 0.08, 0);
  press.position.y = 0.08;

  // Station 3: tax waits in the bowl, the creator can only ring
  const bowl = stations[2];
  add(bowl, lathe([[0, 0], [0.7, 0], [0.74, 0.07], [0.5, 0.16], [0.46, 0.26], [0.95, 0.5], [1.3, 0.92], [1.38, 1.2], [1.3, 1.22], [1.18, 0.95], [0.85, 0.6], [0, 0.42]], 90), mat.turned, -0.75);
  const bowlCoins = Array.from({ length: 34 }, (_, i) => {
    const a = i * 2.4, r = 0.86 * Math.sqrt((i % 17) / 17);
    const m = add(bowl, coinGeo, [mat.brass, paleBrass, paleBrass]);
    m.rotation.set(Math.sin(i * 5) * 0.35, i, Math.cos(i * 7) * 0.35);
    return { m, x: -0.75 + Math.cos(a) * r, y: 0.72 + r * 0.22 + (i >= 17 ? 0.17 : 0), z: Math.sin(a) * r };
  });
  const bell = new T.Group();
  bell.position.set(1.65, 0, 0.75);
  bowl.add(bell);
  add(bell, lathe([[0, 0], [0.6, 0], [0.6, 0.08], [0.52, 0.12], [0, 0.12]]), mat.turned);
  const dome = add(bell, lathe([[0.5, 0], [0.49, 0.1], [0.42, 0.28], [0.27, 0.4], [0.08, 0.45], [0, 0.45]]), mat.brass, 0, 0.17);
  const plunger = add(bell, lathe([[0, 0], [0.04, 0], [0.04, 0.12], [0.09, 0.15], [0.07, 0.21], [0, 0.22]]), mat.brass, 0, 0.58);

  // Camera
  let W = 1, H = 1, wide = true, spacing = 12;
  const travel: Travel = { i: 0, rack: still ? 1 : 0, coin: still ? 1 : 0, bowl: still ? 1 : 0 };
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const eye = new T.Vector3(), at = new T.Vector3();
  function resize() {
    W = canvas.clientWidth || innerWidth;
    H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, W < 700 ? 2 : 1.75));
    renderer.setSize(W, H, false);
    const aspect = W / H;
    wide = aspect > 1;
    camera.aspect = aspect;
    cupX = wide ? 2.2 : 1.95;
    camera.updateProjectionMatrix();
    aim();
    const depth = eye.z + 3.6;
    spacing = 2 * Math.tan((camera.fov * Math.PI) / 360) * depth * aspect;
    const near = 2 * Math.tan((camera.fov * Math.PI) / 360) * eye.z * aspect;
    // Side by side when they fit, one after another on a phone.
    stations.forEach((g, k) => {
      g.position.x = wide ? spacing + (k - 1) * near * 0.32 : (k + 1) * spacing;
      g.scale.setScalar(wide ? near / 14.5 : 1);
    });
    signs.forEach((g, k) => {
      g.visible = !wide || H >= 560; // A low screen has no free wall above the token.
      g.position.set(wide ? spacing + k * near * 0.36 : (k + 2) * spacing, wide ? 3.7 : 4.3, -3.4);
      g.scale.setScalar(wide ? near / 14.5 : 0.95);
    });
    post.position.x = spacing * 0.52;
    green.position.x = post.position.x + 120;
    greenWindow.position.set(wide ? spacing + near * 0.3 : 2 * spacing, wide ? 4.1 : 3.1, -3.5);
    greenWindow.scale.setScalar(wide ? 1 : 0.6);
    window.position.set(-0.2, wide ? 2.45 : 1.75, -3.58);
    window.scale.setScalar(wide ? 0.86 : 0.66);
    if (!tweening) coins.forEach((m, i) => m.position.copy(coinsTo(i) as T.Vector3));
    dirty = true;
  }
  function aim() {
    const station = Math.min(1, travel.i);
    const k = state.look * (1 - station);
    if (wide) {
      eye.set(0, 4.5 + k * 6.3, 12.6 - k * 2.9);
      at.set(0, 1.72 - k * 1.02, k * 1.55);
    } else {
      const far = Math.max(1, 0.62 / camera.aspect);
      eye.set(0, 6.4 + k * 9.6, 15.4 * far - k * 2.6);
      at.set(0, 1.62 - k * 1.02, k * 1.35);
    }
    eye.y += (3.6 - eye.y) * station * (wide ? 0.8 : 0.3);
    if (!wide) at.y += station * 0.6;
    else if (H < 560) at.y -= 0.4 + station * 0.35;
    else if (H < 860) at.y -= station * (860 - H) * 0.0022; // Room for the captions under the table.
    const x = (wide ? Math.min(1, travel.i) : travel.i) * spacing;
    eye.x += x;
    at.x += x;
  }

  const spot = new T.Vector3();
  function pin(el: HTMLElement, x: number, y: number, z: number) {
    spot.set(x, y, z).project(camera);
    const half = el.offsetWidth / 2 + 8;
    const left = Math.min(W - half, Math.max(half, ((spot.x + 1) / 2) * W));
    el.style.transform = `translate(${left}px, ${((1 - spot.y) / 2) * H}px) translate(-50%, 0)`;
  }
  function pinTags() {
    if (travel.i > 0.98) return;
    pin(tags.ivory, -cupX, -0.05, CUP_Z + 0.45);
    pin(tags.black, cupX, -0.05, CUP_Z + 0.45);
    if (coinsTo === shareAt) pin(tags.payout, 3.75, 0.15, 4.1);
    else if (wide && H < 560) pin(tags.payout, cupX + 2.45, 0.8, 0.45);
    else pin(tags.payout, cupX + (wide ? 0.55 : 0), wide ? 1.4 : 1.5, 0.45);
  }

  let overlapping = false, lastSpeed = 0, dirty = true, tweening = false, visible = true, last = 0, raf = 0;
  const lift = new T.Vector3();
  function frame(ms: number) {
    raf = requestAnimationFrame(frame);
    if (visible) advance(ms);
  }
  function advance(ms: number) {
    const dt = Math.min(0.033, (ms - last) / 1000 || 0.016), time = still ? 0 : ms / 1000;
    last = ms;
    if (still && !dirty) return;
    dirty = false;

    if (travel.i < 0.98) {
      shapeSleeve(time);
      const before = drawer.position.z;
      drawer.position.z = state.drawer * DRAWER_OPEN;
      const speed = (drawer.position.z - before) / dt, push = gsap.utils.clamp(-3, 3, speed - lastSpeed);
      lastSpeed = speed;
      if (Math.abs(speed) > 0.01 || overlapping || moving(balls, 0.004)) {
        balls.forEach((b, i) => {
          // Balls keep their own momentum while the drawer moves under them.
          b.vy -= push * (push < 0 ? 0.4 : 0.9);
          b.vx += push * Math.sin(i * 2.7) * 0.22;
        });
        const old = balls.map((b) => [b.x, b.y]);
        overlapping = step(balls, TRAY.w, TRAY.d, dt);
        balls.forEach((b, i) => spin(ballMeshes[i], b.x - old[i][0], b.y - old[i][1]));
        placeBalls();
      }
      box.rotation.x = state.jolt * 0.012;
      box.position.y = state.jolt * 0.03;
      cups.forEach((cup) => {
        cup.g.position.set(cup.s * cupX, 0, CUP_Z + hold.cups * 9);
        cup.hover += ((hot === cup.kind ? 1 : 0) - cup.hover) * Math.min(1, dt * 9);
        if (!flying[cup.kind]) {
          cup.ball.position.set(cup.s * cupX, 0.62 + cup.hover * 0.26 + (hold.cups === 0 && !still ? Math.sin(time * 1.6 + cup.s) * 0.012 : 0), CUP_Z + hold.cups * 9);
          cup.ball.rotation.y = time * 0.25 * cup.s + cup.hover;
        }
      });
    }
    rackBalls.forEach(({ m, y }, i) => {
      const k = gsap.utils.clamp(0, 1, travel.rack * 10 - i);
      m.visible = k > 0;
      m.position.y = y + (1 - gsap.parseEase("bounce.out")(k)) * 3.4;
    });
    const roll = (1 - travel.coin) * -8;
    token.visible = travel.coin > 0.01;
    token.position.set(roll, 1.51 - Math.min(1, Math.abs(roll)) * 0.16, 0);
    token.rotation.z = -roll / 1.35;
    token.rotation.y = (1 - Math.min(1, travel.coin * 1.02)) * 0.4 - 0.32 * travel.coin + (still ? 0 : Math.sin(time * 0.8) * 0.05);
    bowlCoins.forEach(({ m, x, y, z }, i) => {
      const k = gsap.utils.clamp(0, 1, (travel.bowl / 0.8) * 12 - (i / 34) * 11);
      m.visible = k > 0;
      m.position.set(x, y + (1 - k * k) * 4.5, z);
    });
    const ring3 = gsap.utils.clamp(0, 1, (travel.bowl - 0.84) / 0.08) * (1 - gsap.utils.clamp(0, 1, (travel.bowl - 0.92) / 0.08));
    plunger.position.y = 0.58 - ring3 * 0.09;
    dome.rotation.z = ring3 * Math.sin(ms * 0.09) * 0.03;

    pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
    // On a phone the text sits on this light, so it stays faint.
    pane.opacity = (still ? 0.9 : 0.86 + Math.sin(time * 0.5) * 0.08) * (wide ? 1 : 0.3);
    draw();
  }
  function draw() {
    aim();
    if (!wide) greenWindow.position.x = Math.max(spacing, at.x);
    camera.position.copy(eye).add(lift.set(pointer.x * 0.35, -pointer.y * 0.2, 0));
    camera.lookAt(at);
    sun.position.set(at.x - 5, 9.5, 8);
    sun.target.position.set(at.x, 0, 0);
    camera.updateMatrixWorld();
    pinTags();
    renderer.render(scene, camera);
  }

  let hot: Choice | null = null;
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  function pick(clientX: number, clientY: number): Choice | number | null {
    const b = canvas.getBoundingClientRect();
    ndc.set(((clientX - b.left) / b.width) * 2 - 1, 1 - ((clientY - b.top) / b.height) * 2);
    ray.setFromCamera(ndc, camera);
    if (state.drawer > 0.9) {
      const hit = ray.intersectObjects(ballMeshes)[0];
      return hit ? ballMeshes.indexOf(hit.object as T.Mesh) : null;
    }
    if (hold.cups > 0) return null;
    return cups.find((cup) => ray.intersectObjects([cup.ball, cup.g], true).length)?.kind ?? null;
  }

  function fill(choice: Choice) {
    const dark = choice === "black" ? 3 : 2;
    const order = balls.map((_, i) => i).sort(() => Math.random() - 0.5);
    order.forEach((i, n) => {
      balls[i].black = n < dark;
      ballMeshes[i].material = balls[i].black ? mat.black : mat.ivory;
    });
  }

  let tl: gsap.core.Timeline | null = null;
  function drop(choice: Choice, onResult: () => void) {
    tl?.kill();
    fill(choice);
    coinsTo = choice === "black" ? shareAt : goneAt;
    if (still) {
      Object.assign(state, { drawer: 1, look: 1 });
      hold.cups = 1;
      coins.forEach((m, i) => m.position.copy(coinsTo(i) as T.Vector3));
      drawer.position.z = DRAWER_OPEN;
      dirty = true;
      onResult();
      return;
    }
    const { ball } = cups.find((cup) => cup.kind === choice)!;
    const from = ball.position.clone(), lip = axis(1.25).add(new T.Vector3(0, 0.1, 0));
    const path = { k: 0 };
    flying[choice] = tweening = true;
    hot = null;
    tl = gsap.timeline({ onComplete: () => void (tweening = false) });
    tl.to(path, {
      k: 1, duration: 0.75, ease: "power1.inOut",
      onUpdate: () => {
        ball.position.lerpVectors(from, lip, path.k);
        ball.position.y += Math.sin(Math.PI * path.k) * 1.5;
        ball.rotation.x -= 0.08;
      },
    })
      .fromTo(state, { bulge: 1.1 }, { bulge: -0.35, duration: 0.7, ease: "power1.in", onUpdate: () => void axis(state.bulge, ball.position) }, ">-0.02")
      .to(state, { jolt: 1, duration: 0.05, yoyo: true, repeat: 3 }, ">-0.05")
      .to(hold, { cups: 1, duration: 0.7, ease: "power2.in" }, "<")
      .to(state, { drawer: 1, duration: 1.15, ease: "power3.inOut" }, "<0.1")
      .to(state, { look: 1, duration: 1.3, ease: "power2.inOut" }, "<")
      .call(onResult, [], "<0.75");
    coins.forEach((m, i) => {
      const to = coinsTo(i);
      tl!.to(m.position, { x: to.x, z: to.z, duration: 0.7, ease: "power2.inOut" }, 2.55 + i * 0.05);
      tl!.to(m.position, { y: to.y + (choice === "black" ? 0.7 : 0), duration: 0.35, yoyo: choice === "black", repeat: choice === "black" ? 1 : 0, ease: "power1.out" }, "<");
      tl!.set(m.position, { y: to.y }, ">");
    });
  }
  function reset() {
    tl?.kill();
    tweening = true;
    coinsTo = stackAt;
    state.bulge = -1;
    flying.ivory = flying.black = false;
    const d = still ? 0 : 1;
    tl = gsap.timeline({ onUpdate: () => void (dirty = true), onComplete: () => void ((tweening = false), (dirty = true)) });
    tl.to(state, { drawer: 0, look: 0, jolt: 0, duration: 0.9 * d, ease: "power2.inOut" }, 0).to(hold, { cups: 0, duration: 0.8 * d, ease: "power2.out" }, 0.4 * d);
    coins.forEach((m, i) => tl!.to(m.position, { ...stackAt(i), duration: 0.6 * d, ease: "power2.inOut" }, (0.2 + i * 0.03) * d));
  }
  function nudge(i: number) {
    const b = balls[i];
    b.vx += (Math.random() - 0.5) * 2.4;
    b.vy -= 1.1;
    dirty = true;
  }

  resize();
  coins.forEach((m, i) => m.position.copy(stackAt(i) as T.Vector3));
  const ro = new ResizeObserver(() => {
    resize();
    draw();
  });
  ro.observe(canvas);
  raf = requestAnimationFrame(frame);

  return {
    travel,
    /** Draws the first picture and puts the buttons on it at once: a browser may hold back animation frames for a while. */
    settle: () => {
      dirty = true;
      advance(performance.now());
    },
    drop,
    reset,
    nudge,
    pick,
    hover: (k: Choice | null) => void ((hot = k), (dirty = true)),
    point: (x: number, y: number) => void ((pointer.tx = x), (pointer.ty = y)),
    show: (v: boolean) => void (visible = v),
    touch: () => void (dirty = true),
    dispose() {
      cancelAnimationFrame(raf);
      tl?.kill();
      ro.disconnect();
      renderer.dispose();
    },
  };
}
export type World = ReturnType<typeof createWorld>;
