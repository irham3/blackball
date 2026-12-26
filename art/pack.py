"""Turns the renders into what the page loads: web/public/box/*.webp and web/src/box.json.

Run: python3 pack.py <render dir>
"""
import base64
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops

here = Path(__file__).parent
src = Path(sys.argv[1])
out = here.parent / "web/public/box"
out.mkdir(parents=True, exist_ok=True)
COLS = 6


def feather(w, h):
    """Lets the ball's reflection fade out before the bottom edge of its frame."""
    across = Image.new("L", (w, 1))
    across.putdata([min(255, 255 * min(x, w - 1 - x) // (w // 16)) for x in range(w)])
    down = Image.new("L", (1, h))
    down.putdata([min(255, 255 * (h - 1 - y) // (h // 4)) for y in range(h)])
    return ImageChops.multiply(across.resize((w, h)), down.resize((w, h)))


def blur(picture):
    """A few hundred bytes to show while the picture loads."""
    data = io.BytesIO()
    picture.resize((32, 32 * picture.height // picture.width), Image.LANCZOS).save(data, "webp", quality=40, method=6)
    return "data:image/webp;base64," + base64.b64encode(data.getvalue()).decode()


pages = {}
for name, plan in json.loads((here / "layouts.json").read_text()).items():
    info = json.loads((src / f"{name}-info.json").read_text())
    frames = [Image.open(f) for f in sorted(src.glob(f"{name}-lid-*.png"))]
    base = Image.open(src / f"{name}-base.png").convert("RGB")
    # The visitor's ball is in the picture itself, so it is there before the strip of frames has loaded.
    scale = base.width / plan["w"]
    left, top = (round(v * scale) for v in info["lid"][:2])
    w, h = frames[0].size
    bare = base.crop((left, top, left + w, top + h))
    frames = [Image.composite(f.convert("RGB"), bare, feather(w, h)) for f in frames]
    base.paste(frames[0], (left, top))
    base.save(out / f"{name}.webp", quality=82, method=6)
    base.resize((base.width // 2, base.height // 2), Image.LANCZOS).save(out / f"{name}-1x.webp", quality=84, method=6)
    for part in ("ivory", "black", "red"):
        Image.open(src / f"{name}-{part}.png").save(out / f"{name}-{part}.webp", quality=84, method=6)
    sheet = Image.new("RGB", (w * COLS, h * -(-len(frames) // COLS)))
    for i, frame in enumerate(frames):
        sheet.paste(frame, (i % COLS * w, i // COLS * h))
    sheet.save(out / f"{name}-lid.webp", quality=76, method=6)
    keep = ("w", "h", "face", "slip", "win", "plate", "rows")
    pages[name] = {k: plan[k] for k in keep} | info | {"frames": len(frames), "cols": COLS, "px": base.width, "blur": blur(base)}
(here.parent / "web/src/box.json").write_text(json.dumps(pages, indent=1) + "\n")
