"""The ballot box, photographed: one unit in layouts.json is one CSS pixel on the box front.

The lens is shifted, never tilted, so the page can lay real controls on the box.
Run: blender -b -P box.py -- <layout> <out dir> <texture dir> <scale> <samples> <pass,pass,...>
"""
import json
import math
import random
import sys
from pathlib import Path

import bpy

sys.path.append(str(Path(__file__).parent))
import studio
from studio import brass, ebony, felt, ivory, paper, plain, softbox, walnut

name, out, tex, scale, samples, passes = sys.argv[sys.argv.index("--") + 1 :]
out, tex, scale, samples = Path(out), Path(tex), float(scale), int(samples)
passes = passes.split(",")
L = json.loads((Path(__file__).parent / "layouts.json").read_text())[name]
U = 0.01
W, H, DEEP, DIST = L["w"], L["h"], L["depth"], L["dist"]
FX, FY, FW, FH = L["face"]
TOP, BOT = -FY, -(FY + FH)
EYE = TOP + L["eye"]
SMALL = W < 1000
K = 1 if not SMALL else 0.6

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
link = scene.collection.objects.link


studio.tex, studio.grain = tex, 1 / 15 if not SMALL else 1 / 10
BRASS, BRONZE, FELT = brass("brass"), brass("bronze", 0.86), felt()
IVORY, EBONY, DARK = ivory(), ebony(), plain("dark", (0.004, 0.003, 0.003))


# Shapes ----------------------------------------------------------------------
def outline(curve, points):
    s = curve.splines.new("POLY")
    s.points.add(len(points) - 1)
    for p, (x, y) in zip(s.points, points):
        p.co = (x * U, y * U, 0, 1)
    s.use_cyclic_u = True


def rounded(x, y, w, h, r, steps=10):
    pts = []
    for cx, cy, a in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        for i in range(steps + 1):
            t = math.radians(a + 90 * i / steps)
            pts.append((cx + r * math.cos(t), cy + r * math.sin(t)))
    return pts


def circle(x, y, r, n=96):
    return [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def slab(label, outlines, thick, bevel, mat, flat=False, at=(0, 0, 0)):
    """Outlines (the later ones cut holes) pulled to `thick`. Upright on the front, or `flat` like a lid."""
    c = bpy.data.curves.new(label, "CURVE")
    c.dimensions, c.fill_mode = "2D", "BOTH"
    c.extrude = (thick / 2 - bevel) * U
    c.bevel_depth, c.bevel_resolution, c.offset = bevel * U, 4, -bevel * U
    for pts in outlines:
        outline(c, pts)
    o = bpy.data.objects.new(label, c)
    o.rotation_euler = (0, 0, 0) if flat else (math.pi / 2, 0, 0)
    o.location = [v * U for v in at]
    o.data.materials.append(mat)
    link(o)
    return o


# A shifted lens draws a ball taller than it is, so the balls are pressed by the same amount
PRESS = 0.88


def ball(label, x, y, z, r, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=r * U, location=(x * U, y * U, z * U))
    o = bpy.context.object
    o.name = label
    o.rotation_euler = [random.Random(label).uniform(0, 6) for _ in range(3)]
    bpy.ops.object.shade_smooth()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    o.scale.z = PRESS
    o.data.materials.append(mat)
    return o


def block(label, x0, x1, y0, y1, z0, z1, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2 * U, (y0 + y1) / 2 * U, (z0 + z1) / 2 * U))
    o = bpy.context.object
    o.name = label
    o.scale = ((x1 - x0) * U, (y1 - y0) * U, (z1 - z0) * U)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        m = o.modifiers.new("edge", "BEVEL")
        m.width, m.segments = bevel * U, 3
    o.data.materials.append(mat)
    return o


def box_rect(r, grow=0):
    x, y, w, h = r
    return x - grow, -(y + h) - grow, w + grow * 2, h + grow * 2


OVER = L["over"]
WIN, SLIP, PLATE = L["win"], L["slip"], L["plate"]
FRAME = 7 if not SMALL else 5

# Front board, with openings for the window and the slip
slab(
    "front",
    [rounded(FX, BOT, FW, FH, 4), rounded(*box_rect(WIN, 1), 7), rounded(*box_rect(SLIP, 1), 6)],
    18,
    2.4,
    walnut("front wood", (0.1, 0.62, 0)),
    at=(0, 9, 0),
)
side = walnut("side wood", (0.4, 0.1, 0.3))
for x in (FX + 2, FX + FW - 26):
    block("side", x, x + 24, 16, DEEP, BOT, TOP, side)
block("back", FX, FX + FW, DEEP - 20, DEEP, BOT, TOP, side)


# Lid: a moulded board over a smaller bead
def lid_outline(over, back=0):
    return rounded(FX - over, -over, FW + over * 2, DEEP + over + back, 3)


HX, HR = L["hole"]
HY = DEEP * 0.4
DECK = TOP + 27 * K
lid_wood = walnut("lid wood", (0.32, 0.2, 0.0), tone=(0.38, 0.3, 0.24))
bead_wood = walnut("bead wood", (0.7, 0.45, 0.2), tone=(0.33, 0.25, 0.2))
slab("lid", [lid_outline(OVER), circle(HX, HY, HR + 1)], 17 * K, 4.5 * K, lid_wood, True, (0, 0, DECK - 8.5 * K))
slab("bead", [lid_outline(OVER * 0.45), circle(HX, HY, HR + 8)], 10 * K, 4.6 * K, bead_wood, True, (0, 0, TOP + 5 * K))
slab("plinth bead", [lid_outline(OVER * 0.45)], 9 * K, 4.2 * K, bead_wood, True, (0, 0, BOT + 3 * K))
slab("plinth", [lid_outline(OVER * 1.15)], 19 * K, 5 * K, walnut("plinth wood", (0.55, 0.83, 0.1)), True, (0, 0, BOT - 10 * K))
TABLE = BOT - 20 * K

# Table
bpy.ops.mesh.primitive_plane_add(size=1, location=(W / 2 * U, 9, TABLE * U))
table = bpy.context.object
table.scale = (90, 60, 1)
bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
table.data.materials.append(walnut("table wood", (0.2, 0.3, 0), (0.2, 0.15, 0.115), "american_walnut_veneer"))


# Brass -----------------------------------------------------------------------
def ring(r, wide, deep=9.0):
    slab("frame", [rounded(*box_rect(r, wide), 9), rounded(*box_rect(r), 5)], deep, 2.4 * max(K, 0.7), BRASS, at=(0, -deep / 2 + 2, 0))


def screw(x, z, r, y=-6.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, radius=r * U, location=(x * U, y * U, z * U))
    s = bpy.context.object
    s.scale = (1, 0.32, 1)
    bpy.ops.object.shade_smooth()
    s.data.materials.append(BRASS)
    slot = block("slot", -r * 1.1, r * 1.1, -r, r, -r * 0.13, r * 0.13, DARK)
    slot.location = (x * U, y * U, z * U)
    slot.rotation_euler = (0, random.Random(x * 3 + z).uniform(0, 3), 0)
    slot.hide_render = True
    cut = s.modifiers.new("slot", "BOOLEAN")
    cut.object, cut.operation = slot, "DIFFERENCE"
    cut.solver = "EXACT"


ring(WIN, FRAME)
ring(SLIP, FRAME * 0.8)
slab("plate", [rounded(*box_rect(PLATE), 8)], 6, 1.6, BRONZE, at=(0, -1, 0))
A, B = L["bracket"]
for cx, cz, dx, dz in ((FX, TOP, 1, -1), (FX + FW, TOP, -1, -1), (FX, BOT, 1, 1), (FX + FW, BOT, -1, 1)):
    r = B * 0.45
    pts = [(0, 0), (A - r, 0)]
    pts += [(A - r + r * math.sin(t), r - r * math.cos(t)) for t in (0.4, 0.8, 1.2, 1.57)]
    pts += [(A - r + r * math.cos(t), B - r + r * math.sin(t)) for t in (0.0, 0.4, 0.8, 1.2, 1.57)]
    pts += [(B + r, B), (B + r * 0.3, B + r * 0.3), (B, B + r)]
    pts += [(B - r + r * math.cos(t), A - r + r * math.sin(t)) for t in (0.0, 0.4, 0.8, 1.2, 1.57)]
    pts += [(0, A)]
    slab("bracket", [[(cx + dx * x, cz + dz * z) for x, z in pts]], 6, 1.5 * max(K, 0.6), BRASS, at=(0, -1.5, 0))
    screw(cx + dx * (A - B * 0.62), cz + dz * B / 2, B * 0.29, -4.4)
    screw(cx + dx * B / 2, cz + dz * (A - B * 0.62), B * 0.29, -4.4)

# The hole in the lid: a turned collar, a dark throat and a shutter that slides inside the lid
bpy.ops.mesh.primitive_torus_add(
    major_radius=(HR + 4.5 * K) * U, minor_radius=5.6 * K * U, major_segments=160, minor_segments=32,
    location=(HX * U, HY * U, (DECK + 0.5) * U),
)
collar = bpy.context.object
collar.scale = (1, 1, 0.62)
bpy.ops.object.shade_smooth()
collar.data.materials.append(BRASS)
bpy.ops.mesh.primitive_cylinder_add(
    radius=(HR + 1.5) * U, depth=90 * K * U, vertices=96, end_fill_type="NOTHING",
    location=(HX * U, HY * U, (DECK - 47 * K) * U),
)
bpy.context.object.data.materials.append(BRONZE)
block("floor of throat", HX - 60, HX + 60, HY - 60, HY + 60, DECK - 96 * K, DECK - 92 * K, DARK)
shutter = slab("shutter", [circle(0, 0, HR + 1.2)], 3, 0.8, BRASS, True, (HX, HY, DECK - 5 * K))
SHUT, OPEN = HX * U, (HX + HR * 2.4) * U

# Inside the window: a felt tray. The floor drops so the balls look seated on the frame.
SILL = -(WIN[1] + WIN[3])
R = L["ball"]
ROWS = L["rows"]
PER = 10 // ROWS
PITCH = (WIN[2] - 12) / PER
ROW_H = WIN[3] / ROWS
AT_Y = 20 + R * 1.25


def seat(z, y):
    """Height at depth `y` that lands on the same place in the picture as `z` on the front."""
    return EYE + (z - EYE) * (DIST + y) / DIST


x0, x1 = max(FX + 8, WIN[0] - 16), min(FX + FW - 8, WIN[0] + WIN[2] + 16)
back_y = AT_Y + R * 1.7
block("tray back", x0, x1, back_y, back_y + 6, SILL - 80, -WIN[1] + 40, FELT)
for x in (x0 - 6, x1):
    block("tray side", x, x + 6, 18, back_y, SILL - 80, -WIN[1] + 40, FELT)
block("tray top", x0, x1, 18, back_y, -WIN[1] + 18, -WIN[1] + 26, DARK)
spots = []
for row in range(ROWS):
    base = seat(-(WIN[1] + ROW_H * (row + 1)) + (5 if row == ROWS - 1 else 8), AT_Y - R)
    if row == ROWS - 1:
        block("tray floor", x0, x1, 18, back_y, base - 6, base, FELT)
    else:
        block("shelf", x0, x1, AT_Y - R * 0.9, back_y, base - 4, base, walnut("shelf wood", (0.8, 0.3, 0)), 1)
    for col in range(PER):
        spots.append((WIN[0] + 6 + PITCH * (col + 0.5), AT_Y, base + R * PRESS))
row_balls = [ball(f"ball {i}", *p, R, IVORY) for i, p in enumerate(spots)]

# The slip
CARD = paper("slip paper", (0.72, 0.64, 0.5), (0.63, 0.55, 0.41))
RED = paper("oxblood paper", (0.105, 0.0095, 0.0098), (0.072, 0.006, 0.0066))
sx, sz, sw, sh = box_rect(SLIP, 8)
slip = slab("slip", [rounded(sx, sz, sw, sh, 1)], 1.2, 0.3, CARD, at=(0, 7, 0))
block("slip backing", sx, sx + sw, 9, 12, sz, sz + sh, DARK)

# The visitor's ball on the lid
REST = (L["rest"], HY, DECK + R * PRESS)
mine = ball("mine", *REST, R, EBONY)


# Light: one big softbox high on the left, a strip behind for the edges, the rest is room
mx, mz, bw = (FX + FW / 2) * U, (TOP + BOT) / 2 * U, FW * U
softbox(mx - bw * 0.42, -7.5, mz + 9, 4.2, 3, 760, (1, 0.86, 0.68), (mx - bw * 0.02, 0.6, mz + 0.4), 95)
softbox(mx + bw * 0.2, 7.5, mz + 6, 15, 1.6, 230, (0.95, 0.95, 1), (mx + bw * 0.1, 0.5, TOP * U), 180)
softbox(mx + bw * 0.45, -10, mz + 1.5, 3, 5, 60, (1, 0.9, 0.78), (mx, 0, mz), 140)

studio.room(scene, 0.055)

# Camera ----------------------------------------------------------------------
cam = bpy.data.cameras.new("cam")
eye = bpy.data.objects.new("cam", cam)
eye.location = (W / 2 * U, -DIST * U, EYE * U)
eye.rotation_euler = (math.pi / 2, 0, 0)
link(eye)
scene.camera = eye
big = max(W, H)
cam.sensor_fit = "AUTO"
cam.sensor_width = 36
cam.lens = 36 * DIST / big
cam.shift_y = (-H / 2 - EYE) / big
cam.clip_end = 200
cam.dof.use_dof = True
cam.dof.focus_distance = (DIST + 15) * U
cam.dof.aperture_fstop = 1.6

r = studio.engine(scene, samples)
r.resolution_x, r.resolution_y = W, H
r.resolution_percentage = round(100 * scale)


def crop(x, y, w, h):
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x = x / W, (x + w) / W
    r.border_min_y, r.border_max_y = 1 - (y + h) / H, 1 - y / H


def shot(file, alpha=False):
    r.film_transparent = alpha
    r.image_settings.color_mode = "RGBA" if alpha else "RGB"
    r.filepath = str(out / f"{name}-{file}.png")
    bpy.ops.render.render(write_still=True)


def only_seen(objects):
    """The rest of the scene keeps lighting the picture but leaves it."""
    for o in scene.objects:
        o.visible_camera = o in objects


def everything():
    for o in scene.objects:
        o.visible_camera = True


shutter.location.x = OPEN
if "test" in passes:
    for i in (2, 5, 7):
        row_balls[i].data.materials[0] = EBONY
    shot("test")
    for b in row_balls:
        b.data.materials[0] = IVORY
if "base" in passes:
    for b in row_balls:
        b.visible_camera = False
    mine.hide_render = True
    shot("base")
    mine.hide_render = False
    everything()
if "cut" in passes:
    # Where the box is in the picture, so the page can let the room around it go dark
    only_seen([o for o in scene.objects if o is not table and o is not mine])
    shot("cut", True)
    everything()
if "rows" in passes:
    crop(WIN[0], WIN[1] - 6, WIN[2], WIN[3] + 12)
    only_seen(row_balls)
    shot("ivory", True)
    for b in row_balls:
        b.data.materials[0] = EBONY
    shot("black", True)
    for b in row_balls:
        b.data.materials[0] = IVORY
    everything()
if "red" in passes:
    crop(*SLIP)
    slip.data.materials[0] = RED
    shot("red")
    slip.data.materials[0] = CARD


# The ball on the lid, as a strip of frames: it rolls in and the hole shuts, then a second one is stopped
def seen(x, y, z):
    k = DIST / (DIST + y)
    return W / 2 + (x - W / 2) * k, -(EYE + (z - EYE) * k)


left, top = seen(REST[0] - R * 1.9, HY, DECK + R * 2.5)
right, low = seen(HX + HR * 2.1, HY - R * 2.6, DECK)
area = [math.floor(left), math.floor(top), math.ceil(right - left), math.ceil(low - top)]
near = DIST / (DIST + AT_Y)
info = {
    "lid": area,
    "balls": [[round(v, 1) for v in seen(x, y, z)] for x, y, z in spots],
    "r": round(R * near, 1),
}
(out / f"{name}-info.json").write_text(json.dumps(info))
if "lid" in passes:
    crop(*area)
    r.use_motion_blur = True
    r.motion_blur_shutter = 0.5
    lip = 3.5 * K
    travel = HX - REST[0]
    steps = []
    for i in range(16):
        t = (i / 15) ** 1.8
        x = REST[0] + travel * 0.72 * t
        steps.append((x, lip * max(0, 1 - abs(x - (HX - HR - 5 * K)) / (6 * K)), OPEN))
    for i in range(1, 7):
        steps.append((REST[0] + travel * (0.72 + 0.28 * min(1, i / 3)), -(i / 6) ** 1.7 * (2.4 * R + 60 * K), OPEN))
    for i in range(1, 9):
        steps.append((HX, -(2.4 * R + 60 * K), OPEN + (SHUT - OPEN) * (1 - (1 - i / 8) ** 2)))
    first = len(steps)
    sunk = -5 * K + 1.5
    for i in range(20):
        t = min(1, i / 13)
        x = REST[0] + travel * (1 - (1 - t) ** 1.7)
        settle = 2.2 * K * abs(math.sin(i * 1.3)) * max(0, 1 - (i - 13) / 6) if i > 13 else 0
        inside = max(0, 1 - abs(HX - x) / (HR * 0.8))
        steps.append((x, sunk * inside + settle + lip * max(0, 1 - abs(x - (HX - HR - 5 * K)) / (6 * K)), SHUT))
    for i, (x, dz, gate) in enumerate(steps):
        f = i if i < first else i + 10
        mine.location = (x * U, HY * U, (REST[2] + dz) * U)
        mine.rotation_euler = (0, (x - REST[0]) / R, 0)
        shutter.location.x = gate
        mine.keyframe_insert("location", frame=f)
        mine.keyframe_insert("rotation_euler", frame=f)
        shutter.keyframe_insert("location", frame=f)
    for i in range(len(steps)):
        scene.frame_set(i if i < first else i + 10)
        shot(f"lid-{i:02d}")
