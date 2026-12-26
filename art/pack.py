"""Turns the renders into what the page loads: web/public/box/*.webp and web/src/box.json.

Run: python3 pack.py <render dir>
"""
import base64
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw

here = Path(__file__).parent
src = Path(sys.argv[1])
out = here.parent / "web/public/box"
out.mkdir(parents=True, exist_ok=True)
COLS = 6
PAGE = (14, 11, 9)  # --bg in styles.css


def feather(w, h):
    """Lets the ball's reflection fade out before the bottom edge of its frame."""
    across = Image.new("L", (w, 1))
    across.putdata([min(255, 255 * min(x, w - 1 - x) // (w // 16)) for x in range(w)])
    down = Image.new("L", (1, h))
    down.putdata([min(255, 255 * (h - 1 - y) // (h // 4)) for y in range(h)])
    return ImageChops.multiply(across.resize((w, h)), down.resize((w, h)))


def ramp(length, reach):
    """0 at both ends, 1 from `reach` inwards."""
    x = np.arange(length)
    t = np.clip(np.minimum(x, length - 1 - x) / reach, 0, 1)
    return t * t * (3 - 2 * t)


def room_light(cut, foot):
    """How much of the picture stays: all of the box, and of the room only the table in front of it."""
    h, w = cut.shape
    front = np.clip((np.arange(h) - foot) / 24, 0, 1)
    return np.maximum(cut, front[:, None] * ramp(w, w * 0.2)[None, :])


def onto_page(picture, keep):
    mixed = np.asarray(picture, float) * keep[..., None] + np.array(PAGE) * (1 - keep[..., None])
    return Image.fromarray(np.uint8(mixed.round()))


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
    cut = np.asarray(Image.open(src / f"{name}-cut.png").getchannel("A"), float) / 255
    foot = np.flatnonzero(cut.max(1) > 0.5).max()
    keep = room_light(cut, foot)
    shade = keep[top : top + h, left : left + w]
    lit = []
    for frame in frames:
        frame = Image.composite(frame.convert("RGB"), bare, feather(w, h))
        # The ball can stand higher than the back edge of the lid
        ball = np.clip(np.abs(np.asarray(frame, float) - np.asarray(bare, float)).max(2) / 12, 0, 1)
        lit.append(onto_page(frame, np.maximum(shade, ball)))
    frames = lit
    base = onto_page(base, keep)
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
# The brass frame of the slip alone, for the trays in the app. CSS stretches its sides with border-image.
x, y, w, h = json.loads((here / "layouts.json").read_text())["wide"]["slip"]
full = Image.open(src / "wide-base.png").convert("RGB")
scale, edge = full.width / 1280, 7
box = [round(v * scale) for v in (x - edge, y - edge, x + w + edge, y + h + edge)]
frame = full.crop(box)
ring = Image.new("L", (frame.width * 4, frame.height * 4))
draw = ImageDraw.Draw(ring)
draw.rounded_rectangle((0, 0, ring.width - 1, ring.height - 1), 9 * scale * 4, 255)
inner = edge * scale * 4
draw.rounded_rectangle((inner, inner, ring.width - inner, ring.height - inner), 5 * scale * 4, 0)
frame.putalpha(ring.resize(frame.size, Image.LANCZOS))
frame.save(here.parent / "web/public/art/brass.webp", quality=86, method=6)
(here.parent / "web/src/box.json").write_text(json.dumps(pages, indent=1) + "\n")
