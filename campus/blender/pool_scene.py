"""
The neighbourhood pool, modelled in Blender and lit with Cycles: a teak deck, a mosaic basin with
steps and underwater lights, a diving board, sunbeds, parasols, a bar and strings of bulbs. The
light (night: bulbs, bar and underwater lamps with their bounces; day: sun and sky) is baked into
the textures, so the page shows path-traced light at the price of a plain textured mesh.

Frame: x east, y up, z south (the page's), origin at the middle of the pool, deck at y = 0.
Usage: <python with bpy> pool_scene.py <out dir> [samples] [size]
"""
import math
import random
import sys

import bpy
import numpy as np

OUT = sys.argv[1]
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 48
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
P = lambda x, y, z: (x, -z, y)

# ───────────── materials (procedural, baked away) ─────────────


def material(name, color, rough=0.7, brick=None, noise=0.0, scale=3.0, emit=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    n, link = t.nodes, t.links
    bsdf = n['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*color, 1)
        bsdf.inputs['Emission Strength'].default_value = emit
    geo = n.new('ShaderNodeNewGeometry')
    out = None
    if brick:
        w, h, c2, mortar, msize, swap = brick
        b = n.new('ShaderNodeTexBrick')
        b.inputs['Color1'].default_value = (*color, 1)
        b.inputs['Color2'].default_value = (*c2, 1)
        b.inputs['Mortar'].default_value = (*mortar, 1)
        b.inputs['Scale'].default_value = 1
        b.inputs['Mortar Size'].default_value = msize
        b.inputs['Brick Width'].default_value = w
        b.inputs['Row Height'].default_value = h
        sep, com = n.new('ShaderNodeSeparateXYZ'), n.new('ShaderNodeCombineXYZ')
        link.new(geo.outputs['Position'], sep.inputs[0])
        if swap == 'wall':  # tiles on walls too: run along x + y, up z on upright faces
            nor = n.new('ShaderNodeSeparateXYZ')
            link.new(geo.outputs['True Normal'], nor.inputs[0])
            up = n.new('ShaderNodeMath')
            up.operation = 'ABSOLUTE'
            link.new(nor.outputs[2], up.inputs[0])
            add = n.new('ShaderNodeMath')
            add.operation = 'ADD'
            link.new(sep.outputs[0], add.inputs[0])
            link.new(sep.outputs[1], add.inputs[1])
            for k, (flat, wall) in enumerate(((sep.outputs[0], add.outputs[0]), (sep.outputs[1], sep.outputs[2]))):
                mix = n.new('ShaderNodeMix')
                link.new(up.outputs[0], mix.inputs[0])
                link.new(wall, mix.inputs[2])
                link.new(flat, mix.inputs[3])
                link.new(mix.outputs[0], com.inputs[k])
        else:
            a, c = (1, 0) if swap else (0, 1)
            link.new(sep.outputs[a], com.inputs[0])
            link.new(sep.outputs[c], com.inputs[1])
        link.new(com.outputs[0], b.inputs['Vector'])
        out = b.outputs['Color']
    if noise:
        no = n.new('ShaderNodeTexNoise')
        no.inputs['Scale'].default_value = scale
        no.inputs['Detail'].default_value = 6
        link.new(geo.outputs['Position'], no.inputs['Vector'])
        ramp = n.new('ShaderNodeMapRange')
        ramp.inputs['To Min'].default_value, ramp.inputs['To Max'].default_value = 1 - noise, 1 + noise
        ramp.inputs['From Min'].default_value, ramp.inputs['From Max'].default_value = 0.3, 0.7
        link.new(no.outputs[0], ramp.inputs['Value'])
        mul = n.new('ShaderNodeVectorMath')
        mul.operation = 'SCALE'
        if out:
            link.new(out, mul.inputs[0])
        else:
            mul.inputs[0].default_value = color
        link.new(ramp.outputs[0], mul.inputs['Scale'])
        out = mul.outputs[0]
    if out:
        link.new(out, bsdf.inputs['Base Color'])
    return m


TEAK = material('teak', (0.36, 0.2, 0.1), brick=(2.4, 0.14, (0.25, 0.13, 0.065), (0.05, 0.028, 0.016), 0.008, False), noise=0.25, scale=5)
STONE = material('stone', (0.74, 0.68, 0.57), brick=(0.9, 0.45, (0.66, 0.59, 0.49), (0.45, 0.4, 0.33), 0.008, False), noise=0.1, scale=6)
MOSAIC = material('mosaic', (0.2, 0.58, 0.68), brick=(0.12, 0.12, (0.38, 0.74, 0.8), (0.75, 0.86, 0.86), 0.007, 'wall'), noise=0.12, scale=2)
NAVY = material('navy', (0.02, 0.07, 0.2))
WOOD = material('wood', (0.4, 0.23, 0.11), noise=0.3, scale=9)
CLOTH = material('cloth', (0.86, 0.84, 0.78), noise=0.04)
STEEL = material('steel', (0.62, 0.64, 0.66), rough=0.35)
WHITE = material('white', (0.85, 0.85, 0.83))
DARK = material('dark', (0.045, 0.047, 0.052))
GREEN = material('green', (0.05, 0.14, 0.035), noise=0.6, scale=14)
TOWELS = [material(f'towel{i}', c) for i, c in enumerate([(0.75, 0.12, 0.1), (0.08, 0.3, 0.6), (0.9, 0.62, 0.1), (0.05, 0.45, 0.4)])]
BOTTLES = [material(f'bottle{i}', c, 0.2) for i, c in enumerate([(0.1, 0.35, 0.12), (0.5, 0.2, 0.04), (0.7, 0.7, 0.6), (0.35, 0.03, 0.05)])]

BULB = material('bulb', (1, 0.72, 0.38), emit=6)
ARCH, FURN, BULBS = [], [], []


def add(obj, mat, group, bevel=0.0):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    if bevel:
        b = obj.modifiers.new('b', 'BEVEL')
        b.width, b.segments = bevel, 2
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier='b')
    group.append(obj)
    return obj


def mesh(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([P(*v) for v in verts], [], faces)
    me.validate()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def box(x0, x1, y0, y1, z0, z1, mat, group, bevel=0.0, rot=None):
    """An upright box; rot = (angle, 'x'|'y'|'z') about its centre, axes of the page."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    o = bpy.context.object
    o.scale = (x1 - x0, z1 - z0, y1 - y0)
    if rot:
        a, ax = rot
        o.rotation_euler = {'x': (a, 0, 0), 'y': (0, 0, a), 'z': (0, -a, 0)}[ax]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return add(o, mat, group, bevel)


def rod(a, b, r, mat, group, n=8):
    import mathutils
    A, B = mathutils.Vector(P(*a)), mathutils.Vector(P(*b))
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=(B - A).length, location=(A + B) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = (B - A).to_track_quat('Z', 'Y')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.shade_smooth_by_angle(angle=0.9)
    return add(o, mat, group)


def quad(a, b, c, d, mat, group, flip=False):
    """One face, drawn exactly where given (for deck and basin: no hidden sides to waste texture on)."""
    me = bpy.data.meshes.new('q')
    me.from_pydata([P(*v) for v in ((a, b, c, d) if not flip else (d, c, b, a))], [], [(0, 1, 2, 3)])
    o = bpy.data.objects.new('q', me)
    scene.collection.objects.link(o)
    return add(o, mat, group)


# ───────────── deck and basin ─────────────
DX, DZ = 10.5, 20.0  # half size of the terrace
PX, PZ = 5.0, 11.0  # half size of the water
C = 0.45  # coping


def ground(x0, x1, z0, z1, mat, y=0.0):
    return quad((x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0), mat, ARCH)


for a, b in ((-DZ, 0), (0, DZ)):
    ground(-DX, -PX - C, a, b, TEAK)
    ground(PX + C, DX, a, b, TEAK)
ground(-PX - C, PX + C, -DZ, -PZ - C, TEAK)
ground(-PX - C, PX + C, PZ + C, DZ, TEAK)
for x0, x1, z0, z1 in ((-PX - C, -PX, -PZ - C, PZ + C), (PX, PX + C, -PZ - C, PZ + C), (-PX, PX, -PZ - C, -PZ), (-PX, PX, PZ, PZ + C)):
    ground(x0, x1, z0, z1, STONE, 0.03)
for s in (-1, 1):
    quad((s * (PX + C), 0.03, -PZ - C), (s * (PX + C), 0.03, PZ + C), (s * (PX + C), 0, PZ + C), (s * (PX + C), 0, -PZ - C), STONE, ARCH, s < 0)

S0, D1, D2 = -9.4, -1.3, -2.7  # foot of the steps, shallow and deep floor
STEPS = 4
rows = [(-PZ, 0.03)]
for k in range(STEPS):
    z = -PZ + k * (S0 + PZ) / STEPS
    y = D1 * (k + 1) / (STEPS + 0.35)
    rows += [(z, y), (z + (S0 + PZ) / STEPS, y)]
rows += [(S0, D1), (0, D1), (4, D2), (PZ, D2), (PZ, 0.03)]
for (za, ya), (zb, yb) in zip(rows, rows[1:]):
    quad((-PX, yb, zb), (PX, yb, zb), (PX, ya, za), (-PX, ya, za), MOSAIC, ARCH)
for k in range(STEPS):  # a dark line on every step's nose
    z, y = rows[1 + 2 * k][0] + (S0 + PZ) / STEPS, rows[1 + 2 * k][1]
    quad((-PX, y + 0.004, z), (PX, y + 0.004, z), (PX, y + 0.004, z - 0.07), (-PX, y + 0.004, z - 0.07), NAVY, ARCH)
for x in (-1.7, 1.7):  # lane lines
    quad((x - 0.12, D1 + 0.004, -1), (x + 0.12, D1 + 0.004, -1), (x + 0.12, D1 + 0.004, S0 + 0.8), (x - 0.12, D1 + 0.004, S0 + 0.8), NAVY, ARCH)
side = [(z, y) for z, y in rows[1:-1]]
for s in (-1, 1):  # side walls, column by column down to the floor
    for (za, ya), (zb, yb) in zip(side, side[1:]):
        if zb - za < 1e-6:
            continue
        quad((s * PX, 0.03, za), (s * PX, 0.03, zb), (s * PX, yb, zb), (s * PX, ya, za), MOSAIC, ARCH, s > 0)

# ───────────── furniture ─────────────
F = FURN
box(-0.28, 0.28, 0.5, 0.56, 9.7, 13.4, WHITE, F, 0.02)  # the diving board, over a frame
for x in (-0.36, 0.36):
    rod((x, 0, 11.7), (x, 1.35, 11.7), 0.03, STEEL, F)
    rod((x, 0, 13.3), (x, 1.35, 13.3), 0.03, STEEL, F)
    rod((x, 1.35, 11.7), (x, 1.35, 13.3), 0.03, STEEL, F)
box(-0.35, 0.35, 0.4, 0.5, 11.6, 13.4, STEEL, F, 0.01)
box(-0.32, 0.32, 0.0, 0.26, 13.45, 13.85, WOOD, F, 0.015)

BEDS = []
for s in (-1, 1):
    for z in (-7.4, -5.2, 3.0, 5.2, 8.6, 10.8):
        BEDS.append((s, z))


def sunbed(s, z, i):
    """Feet to the pool; the back is raised by 49 degrees, hinged at |x| = 8.75."""
    X = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
    for dz in (-0.33, 0.33):
        box(*X(7.35, 9.35), 0.24, 0.3, z + dz - 0.03, z + dz + 0.03, WOOD, F)
        for x in (7.45, 9.25):
            box(*X(x - 0.03, x + 0.03), 0, 0.24, z + dz - 0.03, z + dz + 0.03, WOOD, F)
    box(*X(7.35, 8.78), 0.3, 0.4, z - 0.34, z + 0.34, CLOTH, F, 0.035)
    a = 0.855
    L = 0.86
    cx, cy = 8.75 + math.cos(a) * L / 2, 0.36 + math.sin(a) * L / 2
    box(s * cx - L / 2, s * cx + L / 2, cy - 0.05, cy + 0.05, z - 0.34, z + 0.34, CLOTH, F, 0.035, rot=(s * a, 'z'))
    if i % 3 != 1:
        box(*X(7.42, 8.05), 0.4, 0.415, z - 0.3, z + 0.3, TOWELS[i % 4], F)


for i, (s, z) in enumerate(BEDS):
    sunbed(s, z, i)


def parasol(x, z, h=2.55, r=1.6):
    rod((x, 0, z), (x, h + 0.25, z), 0.03, WOOD, F)
    box(x - 0.28, x + 0.28, 0, 0.08, z - 0.28, z + 0.28, STONE, F, 0.02)
    n = 8
    ring = [(x + r * math.cos(2 * math.pi * k / n), h - 0.35, z + r * math.sin(2 * math.pi * k / n)) for k in range(n)]
    mid = [(x + r * 0.5 * math.cos(2 * math.pi * k / n), h - 0.05, z + r * 0.5 * math.sin(2 * math.pi * k / n)) for k in range(n)]
    low = [(a, b - 0.16, c) for a, b, c in ring]
    v = [(x, h + 0.16, z)] + mid + ring + low
    f = [(0, 1 + (k + 1) % n, 1 + k) for k in range(n)]
    f += [(1 + k, 1 + (k + 1) % n, 1 + n + (k + 1) % n, 1 + n + k) for k in range(n)]
    f += [(1 + n + k, 1 + n + (k + 1) % n, 1 + 2 * n + (k + 1) % n, 1 + 2 * n + k) for k in range(n)]
    o = mesh('parasol', v, f)
    m = o.modifiers.new('s', 'SOLIDIFY')
    m.thickness = 0.02
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='s')
    add(o, CLOTH, F)


for s in (-1, 1):
    for z in (-6.3, 4.1, 9.7):
        parasol(s * 9.0, z)
        rod((s * 8.2, 0, z), (s * 8.2, 0.42, z), 0.03, WOOD, F)
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.24, depth=0.03, location=P(s * 8.2, 0.44, z))
        add(bpy.context.object, WOOD, F)
        rod((s * 8.25, 0.455, z + 0.06), (s * 8.25, 0.6, z + 0.06), 0.03, BOTTLES[(int(z * 10) + s) % 4], F)

# the bar: a pergola roof over a stone counter, shelves of bottles behind
BX0, BX1, BZ0, BZ1 = -4.2, 4.2, -19.3, -15.6
box(BX0, BX1, 0, 1.02, -16.1, -15.65, STONE, F, 0.02)
box(BX0 - 0.12, BX1 + 0.12, 1.02, 1.1, -16.3, -15.45, WOOD, F, 0.02)
for x in (BX0, BX1):
    box(x - 0.09, x + 0.09, 0, 2.9, BZ0, BZ0 + 0.18, WOOD, F, 0.01)
    box(x - 0.09, x + 0.09, 1.1, 2.9, -15.9, -15.72, WOOD, F, 0.01)
box(BX0 - 0.5, BX1 + 0.5, 2.9, 3.05, BZ0 - 0.4, -14.6, WOOD, F, 0.02)
box(BX0, BX1, 0, 2.9, BZ0 - 0.02, BZ0 + 0.06, WOOD, F)
for k, y in enumerate((1.15, 1.6, 2.05)):
    box(BX0 + 0.3, BX1 - 0.3, y, y + 0.04, BZ0 + 0.06, BZ0 + 0.34, WHITE, F)
    x = BX0 + 0.5
    while x < BX1 - 0.4:
        h = random.uniform(0.2, 0.32)
        rod((x, y + 0.04, BZ0 + 0.2), (x, y + 0.04 + h, BZ0 + 0.2), random.uniform(0.032, 0.045), random.choice(BOTTLES), F, 7)
        x += random.uniform(0.14, 0.32)

# tables with four chairs, for those who came in clothes
TABLES = [(-7.4, -16.2), (7.4, -16.6), (-7.4, 16.2), (7.2, 16.2)]
for x, z in TABLES:
    rod((x, 0, z), (x, 0.72, z), 0.05, DARK, F)
    bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.5, depth=0.04, location=P(x, 0.74, z))
    add(bpy.context.object, WOOD, F)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        cx, cz = x + 0.92 * math.sin(a), z + 0.92 * math.cos(a)
        seat = box(-0.22, 0.22, 0.42, 0.46, -0.22, 0.22, WOOD, F, 0.01)
        back = box(-0.22, 0.22, 0.6, 0.92, 0.2, 0.23, WOOD, F, 0.01)
        legs = [box(sx * 0.19 - 0.018, sx * 0.19 + 0.018, 0, 0.92 if sz > 0 else 0.42, sz * 0.19 - 0.018, sz * 0.19 + 0.018, DARK, F) for sx in (-1, 1) for sz in (-1, 1)]
        for o in (seat, back, *legs):
            o.rotation_euler = (0, 0, a)
            o.location = P(cx, 0, cz)
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    for dx, dz in ((0.18, 0.1), (-0.15, -0.16)):
        rod((x + dx, 0.76, z + dz), (x + dx, 0.89, z + dz), 0.032, BOTTLES[2], F)

# the slatted fence round the terrace, open at the east gate (to the plaza) and the west one (the park)
GATES = {1: (-13.0, 1.2), -1: (0.0, 1.2)}


def fence(ax, a0, a1, at):
    y = 0.12
    while y < 1.35:
        if ax == 'z':
            box(at - 0.015, at + 0.015, y, y + 0.1, a0, a1, WOOD, F)
        else:
            box(a0, a1, y, y + 0.1, at - 0.015, at + 0.015, WOOD, F)
        y += 0.15
    n = max(1, round((a1 - a0) / 2.4))
    for k in range(n + 1):
        t = a0 + (a1 - a0) * k / n
        if ax == 'z':
            box(at - 0.045, at + 0.045, 0, 1.45, t - 0.045, t + 0.045, DARK, F)
        else:
            box(t - 0.045, t + 0.045, 0, 1.45, at - 0.045, at + 0.045, DARK, F)


for s in (-1, 1):
    g, w = GATES[s]
    fence('z', -DZ + 0.1, g - w, s * (DX - 0.1))
    fence('z', g + w, DZ - 0.1, s * (DX - 0.1))
    fence('x', -DX + 0.1, DX - 0.1, s * (DZ - 0.1))
# planters with clipped greenery in the corners and by the gates
for x, z, l in ((-9.7, -12.4, 1.2), (9.7, -9.7, 1.2), (-9.7, 13.4, 1.2), (9.7, 13.4, 1.2), (-2.4, 19.2, 3.4), (2.4, 19.2, 3.4)):
    wide = l > 2
    hx, hz = (l / 2, 0.32) if wide else (0.32, l / 2)
    box(x - hx, x + hx, 0, 0.5, z - hz, z + hz, STONE, F, 0.02)
    for k in range(9 if wide else 5):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=random.uniform(0.26, 0.38), location=P(x + random.uniform(-hx + 0.2, hx - 0.2) if wide else x, 0.62 + random.uniform(0, 0.16), z if wide else z + random.uniform(-hz + 0.2, hz - 0.2)))
        o = bpy.context.object
        for v in o.data.vertices:
            v.co *= random.uniform(0.88, 1.14)
        add(o, GREEN, F)
# grab rails into the steps, a ladder at the deep end
for x in (-4.4, 4.4):
    rod((x, 0, -11.5), (x, 0.92, -11.4), 0.025, STEEL, F)
    rod((x, 0.92, -11.4), (x, 0.1, -9.6), 0.025, STEEL, F)
    rod((x, 0.1, -9.6), (x, -1.25, -9.6), 0.025, STEEL, F)
for z in (8.0, 8.5):
    rod((4.93, -1.5, z), (4.93, 0.85, z), 0.022, STEEL, F)
    rod((4.93, 0.85, z), (5.4, 0.85, z), 0.022, STEEL, F)
    rod((5.4, 0.85, z), (5.4, 0.02, z), 0.022, STEEL, F)
for y in (-1.3, -1.0, -0.7, -0.4):
    rod((4.93, y, 8.0), (4.93, y, 8.5), 0.02, STEEL, F)

# strings of bulbs across the terrace, from pole to pole
SPOTS = []
for z in (-12.4, -4.1, 4.2 - 2.0, 12.6):
    for s in (-1, 1):
        rod((s * 10.15, 0, z), (s * 10.15, 4.0, z), 0.035, DARK, F)
    pts = [(-10.15 + 20.3 * k / 16, 4.0 - 0.95 * (1 - (k / 8 - 1) ** 2), z) for k in range(17)]
    for a, b in zip(pts, pts[1:]):
        rod(a, b, 0.008, DARK, F, 4)
    for x, y, zz in pts[1:-1]:
        SPOTS.append((x, y - 0.1, zz))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=0.055, location=P(x, y - 0.1, zz))
        add(bpy.context.object, BULB, BULBS)

# ───────────── join, unwrap, bake ─────────────


def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = name
    return o


arch, furn, bulbs = join(ARCH, 'arch'), join(FURN, 'furniture'), join(BULBS, 'bulbs')
for o, margin in ((arch, 0.002), (furn, 0.001)):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=margin, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    print(o.name, len(o.data.polygons), 'faces')

scene.render.engine = 'CYCLES'
scene.cycles.samples = SAMPLES
scene.cycles.max_bounces = 5
scene.cycles.sample_clamp_indirect = 3
world = scene.world = bpy.data.worlds.new('w')
world.use_nodes = True
sky = world.node_tree.nodes['Background']


def lamp(kind, loc, energy, color, size=0.06, rot=None, size_y=None):
    l = bpy.data.lights.new('l', kind)
    l.energy, l.color = energy, color
    if kind == 'AREA':
        l.shape, l.size, l.size_y = 'RECTANGLE', size, size_y or size
    elif kind == 'SUN':
        l.angle = 0.01
    else:
        l.shadow_soft_size = size
    o = bpy.data.objects.new('l', l)
    o.location = P(*loc)
    if rot:
        o.rotation_mode = 'QUATERNION'
        import mathutils
        o.rotation_quaternion = mathutils.Vector(P(*rot)).to_track_quat('-Z', 'Y')
    scene.collection.objects.link(o)
    return o


night = [lamp('POINT', p, 48, (1, 0.68, 0.36), 0.08) for p in SPOTS]
AQUA = (0.45, 0.88, 1.0)
for s in (-1, 1):
    for z in (-6.5, -1.5, 3.5, 8.0):
        night.append(lamp('AREA', (s * 4.96, -0.62, z), 95, AQUA, 0.5, (-s, -0.12, 0), 0.3))
night.append(lamp('AREA', (0, -0.9, 10.96), 130, AQUA, 1.6, (0, -0.1, -1), 0.3))
night += [lamp('AREA', (0, 2.8, -17.6), 70, (1, 0.74, 0.45), 7.5, (0, -1, 0), 0.3), lamp('AREA', (0, 2.6, BZ0 + 0.5), 28, (1, 0.7, 0.4), 7.5, (0, -1, -0.4), 0.06)]
day = [lamp('SUN', (0, 30, 0), 3.0, (1, 0.93, 0.82), rot=(-0.45, -0.8, -0.4))]


def bake(obj, name, size, peak):
    img = bpy.data.images.new(name, size, size, float_buffer=True)
    img.colorspace_settings.name = 'Linear Rec.709'
    for sl in obj.material_slots:
        t = sl.material.node_tree
        nd = t.nodes.get('bake') or t.nodes.new('ShaderNodeTexImage')
        nd.name = 'bake'
        nd.image = img
        t.nodes.active = nd
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type='COMBINED', pass_filter={'DIRECT', 'INDIRECT', 'DIFFUSE', 'EMIT', 'COLOR'}, margin=6, use_clear=True)
    px = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    np.save(f'{OUT}/{name}.npy', px.reshape(size, size, 4)[::-1, :, :3].astype(np.float16))
    print(name, 'mean', px.reshape(-1, 4)[:, :3].mean(0), '99.5%', np.percentile(px.reshape(-1, 4)[:, :3], 99.5))
    bpy.data.images.remove(img)


for mode in ('night', 'day') if SAMPLES else ():  # 0 samples: the shapes only
    for l in night:
        l.hide_render = mode != 'night'
    for l in day:
        l.hide_render = mode == 'night'
    bulbs.hide_render = mode == 'day'
    sky.inputs[0].default_value = (0.05, 0.08, 0.17, 1) if mode == 'night' else (0.42, 0.56, 0.78, 1)
    sky.inputs[1].default_value = 0.35 if mode == 'night' else 0.75
    bake(arch, f'arch_{mode}', SIZE, 1)
    bake(furn, f'furniture_{mode}', SIZE, 1)

import json
json.dump({'bulbs': [[round(v, 2) for v in p] for p in SPOTS], 'beds': BEDS, 'tables': TABLES}, open(f'{OUT}/pool.json', 'w'))
for o in (arch, furn, bulbs):
    m = bpy.data.materials.new(o.name)
    o.data.materials.clear()
    o.data.materials.append(m)
for o in list(scene.objects):
    o.select_set(o in (arch, furn, bulbs))
bpy.ops.export_scene.gltf(filepath=f'{OUT}/pool_raw_scene.glb', use_selection=True, export_yup=True, export_animations=False)
