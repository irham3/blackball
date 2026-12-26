"""The table seen from above, and single balls with their shadows, for the sections below the first screen.

Run: blender -b -P table.py -- <out dir> <texture dir> <samples>
"""
import math
import sys
from pathlib import Path

import bpy

sys.path.append(str(Path(__file__).parent))
import studio
from studio import ebony, ivory, softbox, walnut

out, tex, samples = sys.argv[sys.argv.index("--") + 1 :]
studio.tex, studio.grain = Path(tex), 1 / 15
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
r = studio.engine(scene, int(samples))
studio.room(scene, 0.03)
softbox(-4.5, 6.5, 8, 3.4, 2.6, 520, (1, 0.86, 0.68), (2.2, 0.6, 0), 80)
softbox(9, -5, 6, 4, 4, 40, (0.95, 0.95, 1), (2, 0, 0), 160)

cam = bpy.data.cameras.new("cam")
eye = bpy.data.objects.new("cam", cam)
eye.location = (0, 0, 30)
scene.collection.objects.link(eye)
scene.camera = eye
cam.sensor_width = 36


def frame(w, h, wide, x=0.0, y=0.0):
    r.resolution_x, r.resolution_y = w, h
    cam.lens = 36 * 30 / wide * (1 if w >= h else h / w)
    eye.location.x, eye.location.y = x, y


def shot(file, alpha=False):
    r.film_transparent = alpha
    r.image_settings.color_mode = "RGBA" if alpha else "RGB"
    r.filepath = str(Path(out) / f"{file}.png")
    bpy.ops.render.render(write_still=True)


bpy.ops.mesh.primitive_plane_add(size=60)
top = bpy.context.object
top.data.materials.append(walnut("table", (0.12, 0.55, 0), (0.24, 0.185, 0.145)))
frame(2560, 1600, 16)
shot("table")

R = 0.39
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=96, radius=R, location=(2.2, 0.6, R))
one = bpy.context.object
bpy.ops.object.shade_smooth()
top.is_shadow_catcher = True
for name, material in (("black", ebony()), ("ivory", ivory())):
    one.data.materials.clear()
    one.data.materials.append(material)
    top.hide_render = True
    frame(256, 256, R * 2 * 1.03, 2.2, 0.6)
    shot(name, True)
    top.hide_render = False
    frame(512, 512, R * 2 * 3.2, 2.2, 0.6)
    shot(f"{name}-on-table", True)
