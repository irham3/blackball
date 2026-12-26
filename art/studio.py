"""Materials, lights and render settings shared by the pictures of the ballot box.

Scans are CC0: Poly Haven (walnut veneers, photo studio light) and ambientCG (smudges).
"""
import math
from pathlib import Path

import bpy

tex = Path(".")
grain = 1 / 15


class Nodes:
    def __init__(self, label):
        self.mat = bpy.data.materials.new(label)
        self.mat.use_nodes = True
        self.t = self.mat.node_tree
        self.t.nodes.clear()
        self.out = self.add("ShaderNodeOutputMaterial")
        self.bsdf = self.add("ShaderNodeBsdfPrincipled")
        self.t.links.new(self.bsdf.outputs[0], self.out.inputs[0])
        self.coord = self.add("ShaderNodeTexCoord").outputs["Object"]

    def add(self, kind, **props):
        node = self.t.nodes.new(kind)
        for key, value in props.items():
            setattr(node, key, value)
        return node

    def join(self, a, b):
        self.t.links.new(a, b)

    def set(self, **values):
        for key, value in values.items():
            socket = self.bsdf.inputs[key.replace("_", " ")]
            if isinstance(value, bpy.types.NodeSocket):
                self.join(value, socket)
            else:
                socket.default_value = value

    def move(self, size, offset=(0, 0, 0), turn=(0, 0, 0)):
        m = self.add("ShaderNodeMapping")
        m.inputs["Scale"].default_value = (size, size, size)
        m.inputs["Location"].default_value = offset
        m.inputs["Rotation"].default_value = turn
        self.join(self.coord, m.inputs[0])
        return m.outputs[0]

    def image(self, file, vector, data=False):
        img = bpy.data.images.load(str(tex / file), check_existing=True)
        img.colorspace_settings.name = "Non-Color" if data else "sRGB"
        node = self.add("ShaderNodeTexImage", image=img, projection="BOX", projection_blend=0.15)
        self.join(vector, node.inputs[0])
        return node.outputs[0]

    def noise(self, size, detail=6, stretch=(1, 1, 1)):
        m = self.add("ShaderNodeMapping")
        m.inputs["Scale"].default_value = [size * s for s in stretch]
        self.join(self.coord, m.inputs[0])
        n = self.add("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = 1
        n.inputs["Detail"].default_value = detail
        self.join(m.outputs[0], n.inputs["Vector"])
        return n.outputs[0]

    def ramp(self, value, lo, hi, a, b):
        r = self.add("ShaderNodeMapRange", clamp=True)
        for i, v in enumerate((lo, hi, a, b), 1):
            r.inputs[i].default_value = v
        self.join(value, r.inputs[0])
        return r.outputs[0]

    def mix(self, factor, a, b, blend="MIX"):
        m = self.add("ShaderNodeMix", data_type="RGBA", blend_type=blend)
        for socket, value in ((m.inputs[0], factor), (m.inputs[6], a), (m.inputs[7], b)):
            if isinstance(value, bpy.types.NodeSocket):
                self.join(value, socket)
            else:
                socket.default_value = value if not isinstance(value, tuple) else (*value, 1)
        return m.outputs[2]

    def cavity(self, reach):
        ao = self.add("ShaderNodeAmbientOcclusion", samples=8, only_local=False)
        ao.inputs["Distance"].default_value = reach
        return ao.outputs["AO"]

    def bump(self, height, strength, distance=0.02):
        b = self.add("ShaderNodeBump")
        b.inputs["Strength"].default_value = strength
        b.inputs["Distance"].default_value = distance
        self.join(height, b.inputs["Height"])
        self.join(b.outputs[0], self.bsdf.inputs["Normal"])




def walnut(label, offset, tone=(0.4, 0.31, 0.245), scan="walnut_veneer_02", turn=(0, 0, math.pi / 2)):
    n = Nodes(label)
    at = n.move(grain, offset, turn)
    colour = n.image(f"{scan}_Diffuse.jpg", at)
    gamma = n.add("ShaderNodeGamma")
    gamma.inputs[1].default_value = 1.7
    calm = n.add("ShaderNodeHueSaturation")
    calm.inputs["Saturation"].default_value = 0.72
    n.join(colour, calm.inputs["Color"])
    n.join(calm.outputs[0], gamma.inputs[0])
    stained = n.mix(1.0, gamma.outputs[0], tuple(0.86 * c for c in tone), "MULTIPLY")
    # Years of hands and wax: darker where cloth never reaches, lighter broad patches where it does
    grime = n.ramp(n.cavity(0.35), 0.35, 0.95, 0.72, 0.0)
    worn = n.ramp(n.noise(0.35, 3), 0.35, 0.7, 0.0, 0.34)
    dirty = n.mix(grime, stained, (0.012, 0.008, 0.006))
    n.set(Base_Color=n.mix(worn, dirty, (0.02, 0.012, 0.008)))
    rough = n.image(f"{scan}_Rough.jpg", at, True)
    smudge = n.image("si/SurfaceImperfections003_2K-JPG_Color.jpg", n.move(0.21, offset), True)
    n.set(
        Roughness=n.ramp(rough, 0.2, 0.8, 0.36, 0.62),
        Coat_Weight=0.32,
        Coat_Roughness=n.ramp(smudge, 0.0, 0.7, 0.2, 0.42),
        Specular_IOR_Level=0.4,
    )
    n.bump(rough, 0.22, 0.012)
    return n.mat


def brass(label, dark=0.0):
    n = Nodes(label)
    clean = n.mix(n.noise(1.1, 8), (0.52, 0.37, 0.17), (0.37, 0.25, 0.115))
    patina = n.ramp(n.cavity(0.12), 0.45, 0.98, 0.95, 0.0)
    spots = n.ramp(n.noise(3.4, 9), 0.5, 0.72, 0.0, 0.6)
    aged = n.mix(spots, clean, (0.13, 0.085, 0.045))
    aged = n.mix(patina, aged, (0.035, 0.024, 0.015))
    n.set(Base_Color=n.mix(dark, aged, (0.028, 0.023, 0.019)), Metallic=1.0)
    smudge = n.image("si/SurfaceImperfections003_2K-JPG_Color.jpg", n.move(0.3), True)
    n.set(Roughness=n.ramp(smudge, 0.0, 0.8, 0.27 + dark * 0.18, 0.52 + dark * 0.12))
    n.bump(n.noise(14, 6, (0.12, 1, 1)), 0.05, 0.006)
    return n.mat


def felt():
    n = Nodes("felt")
    n.set(Base_Color=n.mix(n.noise(1.7, 7), (0.31, 0.265, 0.185), (0.2, 0.165, 0.11)))
    n.set(Roughness=1.0, Sheen_Weight=0.5, Sheen_Roughness=0.6, Specular_IOR_Level=0.1)
    n.bump(n.noise(42, 4), 0.45, 0.02)
    return n.mat


def paper(label, light, shade):
    n = Nodes(label)
    n.set(Base_Color=n.mix(n.noise(2.2, 10), light, shade), Roughness=0.86, Specular_IOR_Level=0.22)
    n.bump(n.noise(26, 8), 0.22, 0.012)
    return n.mat


def ivory():
    n = Nodes("ivory")
    n.set(
        Base_Color=n.mix(n.noise(3.2, 5, (1, 0.35, 1)), (0.72, 0.62, 0.46), (0.6, 0.485, 0.325)),
        Subsurface_Weight=0.22,
        Subsurface_Scale=0.05,
        Subsurface_Radius=(1.0, 0.6, 0.35),
        Roughness=0.34,
        Coat_Weight=0.4,
        Coat_Roughness=0.16,
    )
    return n.mat


def ebony():
    n = Nodes("ebony")
    smudge = n.image("si/SurfaceImperfections003_2K-JPG_Color.jpg", n.move(0.55), True)
    n.set(
        Base_Color=n.mix(n.noise(2.6, 6, (1, 0.3, 1)), (0.004, 0.0035, 0.003), (0.008, 0.0065, 0.0055)),
        Roughness=n.ramp(smudge, 0.0, 0.8, 0.13, 0.24),
        Specular_IOR_Level=0.3,
        Coat_Weight=0.5,
        Coat_Roughness=n.ramp(smudge, 0.0, 0.7, 0.07, 0.2),
    )
    return n.mat


def plain(label, colour, rough=1.0):
    n = Nodes(label)
    n.set(Base_Color=(*colour, 1), Roughness=rough, Specular_IOR_Level=0.2)
    return n.mat




def room(scene, strength):
    world = bpy.data.worlds.new("room")
    world.use_nodes = True
    scene.world = world
    t = world.node_tree
    background = next(n for n in t.nodes if n.type == "BACKGROUND")
    env = t.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str(tex / "hall.hdr"))
    turn = t.nodes.new("ShaderNodeMapping")
    turn.inputs["Rotation"].default_value = (0, 0, math.radians(200))
    coord = t.nodes.new("ShaderNodeTexCoord")
    t.links.new(coord.outputs["Generated"], turn.inputs[0])
    t.links.new(turn.outputs[0], env.inputs[0])
    # The studio has blue daylight in it, which would tint the wax on dark wood
    calm = t.nodes.new("ShaderNodeHueSaturation")
    calm.inputs["Saturation"].default_value = 0.1
    t.links.new(env.outputs[0], calm.inputs["Color"])
    t.links.new(calm.outputs[0], background.inputs[0])
    background.inputs[1].default_value = strength


def engine(scene, samples):
    r = scene.render
    r.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    c = scene.cycles
    c.device, c.samples, c.seed, c.max_bounces = "GPU", samples, 3, 10
    c.use_denoising, c.denoiser, c.denoising_prefilter = True, "OPENIMAGEDENOISE", "ACCURATE"
    r.image_settings.file_format, r.image_settings.color_depth = "PNG", "8"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.view_settings.exposure = 0.35
    return r


def softbox(x, y, z, w, h, power, colour, aim, spread=180):
    d = bpy.data.lights.new("softbox", "AREA")
    d.shape, d.size, d.size_y, d.energy, d.color = "RECTANGLE", w, h, power, colour
    d.spread = math.radians(spread)
    o = bpy.data.objects.new("softbox", d)
    o.location = (x, y, z)
    direction = bpy.data.objects.new("aim", None)
    direction.location = aim
    bpy.context.scene.collection.objects.link(direction)
    c = o.constraints.new("TRACK_TO")
    c.target, c.track_axis, c.up_axis = direction, "TRACK_NEGATIVE_Z", "UP_Y"
    bpy.context.scene.collection.objects.link(o)
