/** Procedural materials, shared by the 3D scene and the page, so nothing is downloaded. */
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x: number, y: number) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;

type RGB = [number, number, number];
function paint(w: number, h: number, pixel: (x: number, y: number) => RGB) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      const [r, g, b] = pixel(x / w, y / h);
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Grain runs along x. Mirrored repeat hides the seam. */
export function wood(dark: RGB, light: RGB, seed: number, size = 640) {
  return paint(size, size, (x, y) => {
    const warp = fbm(x * 1.6 + seed, y * 3 + seed) * 1.5;
    const ring = 0.5 + 0.5 * Math.sin((y * 9 + warp * 3.2) * 6.283);
    const streak = fbm(x * 3 + seed, y * 70);
    const pore = noise(x * 16 + seed, y * 330) > 0.84 ? 0.86 : 1;
    const t = Math.min(1, Math.max(0, ring * 0.42 + streak * 0.62 - 0.04));
    return [0, 1, 2].map((k) => (dark[k] + (light[k] - dark[k]) * t) * pore) as RGB;
  });
}

export function cloth(base: RGB, size = 256) {
  return paint(size, size, (x, y) => {
    const n = 0.86 + noise(x * 130, y * 130) * 0.2 + fbm(x * 9, y * 9) * 0.1;
    return base.map((v) => Math.min(255, v * n)) as RGB;
  });
}

export function ivory(size = 256) {
  return paint(size, size, (x, y) => {
    const n = 0.93 + fbm(x * 5, y * 26) * 0.1 - (noise(x * 3, y * 60) > 0.86 ? 0.06 : 0);
    return [245 * n, 233 * n, 206 * n];
  });
}

/** Soft window panes, drawn as light to add to the wall. */
export function windowLight(tint: RGB = [34, 12, 5]) {
  const c = document.createElement("canvas");
  c.width = 576;
  c.height = 448;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 576, 448);
  g.filter = "blur(9px)";
  g.globalCompositeOperation = "lighter";
  g.transform(1, 0.16, -0.24, 1, 66, -34);
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++) {
      g.fillStyle = `rgb(${tint.map((v) => v * (1 + y * 0.22)).join(" ")})`;
      g.fillRect(148 + x * 92, 74 + y * 104, 78, 90);
    }
  return c;
}
export function floorShade() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 128;
  const g = c.getContext("2d")!, f = g.createLinearGradient(0, 0, 0, 128);
  f.addColorStop(0, "rgb(18 4 2 / 0)");
  f.addColorStop(1, "rgb(18 4 2 / .72)");
  g.fillStyle = f;
  g.fillRect(0, 0, 4, 128);
  return c;
}

/** Relief by default; `gilt` returns the colour of the same face. */
export function coinFace(gilt = false) {
  const s = 512, c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  g.fillStyle = gilt ? "#dca645" : "#808080";
  g.fillRect(0, 0, s, s);
  g.translate(s / 2, s / 2);
  if (gilt) {
    g.fillStyle = "#120c0a";
    g.beginPath();
    g.arc(52, 16, 42, 0, 7);
    g.fill();
    return c;
  }
  g.strokeStyle = "#d8d8d8";
  g.lineWidth = 16;
  g.beginPath();
  g.arc(0, 0, 226, 0, 7);
  g.stroke();
  for (let i = 0; i < 60; i++) {
    g.rotate(Math.PI / 30);
    g.fillStyle = "#c4c4c4";
    g.beginPath();
    g.arc(0, 200, 5, 0, 7);
    g.fill();
  }
  [[-52, -88], [52, -88], [-52, 16], [52, 16]].forEach(([x, y], i) => {
    g.fillStyle = i === 3 ? "#1c1c1c" : "#ececec";
    g.beginPath();
    g.arc(x, y, 42, 0, 7);
    g.fill();
  });
  g.fillStyle = "#ececec";
  g.font = '56px "Libre Caslon Text"';
  g.textAlign = "center";
  g.fillText("LEDGER", 0, 128);
  return c;
}

/** A flat dark sign with a brand's own logo on it, unmodified. The logo appears once its file has loaded. */
export function brandSign(src: string, ready: () => void) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 288;
  const g = c.getContext("2d")!;
  g.fillStyle = "#171010";
  g.fillRect(0, 0, c.width, c.height);
  const logo = new Image();
  logo.onload = () => {
    const w = 800, h = (w * logo.naturalHeight) / logo.naturalWidth;
    g.drawImage(logo, (c.width - w) / 2, (c.height - h) / 2, w, h);
    ready();
  };
  logo.src = src;
  return c;
}

/** Engraved lettering for the brass plate on the drawer. */
export function plaque(text: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 120;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e3b452";
  g.fillRect(0, 0, 1024, 120);
  g.fillStyle = "#2a1406";
  g.font = '84px "Libre Caslon Text", Georgia, serif';
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.letterSpacing = "10px";
  g.fillText(text, 512, 64);
  return c;
}
