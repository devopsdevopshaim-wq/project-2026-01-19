"""
Pool motions, keyframed in Blender on the Rocketbox (Biped) skeleton: a cannonball jump, a dive,
front crawl, treading water and lying on a sunbed. The motion library has no such clips.

A pose is written as the direction each limb points in, in the body's own frame (forward, left,
up); Blender turns it into bone rotations, parents first, and interpolates between the keys. The
flight itself (height, distance, the body's pitch) is driven by the page, not by the clip.

Usage: <python with bpy> pool_clips.py <raw avatar .glb from prepare-rocketbox> <out dir> [preview.png]
"""
import math
import sys

import bpy
from mathutils import Matrix, Quaternion, Vector

SRC, OUT = sys.argv[1], sys.argv[2]
PREVIEW = sys.argv[3] if len(sys.argv) > 3 else None
FPS = 30

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC, bone_heuristic='BLENDER')
scene = bpy.context.scene
scene.render.fps = FPS
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
bones = arm.data.bones
B = 'Bip01 '
W = arm.matrix_world.to_3x3().normalized()
# the avatar's own frame at rest, in Blender's world: it looks down -X, its left is -Y
FRAME = Matrix(((-1, 0, 0), (0, -1, 0), (0, 0, 1)))  # columns: forward, left, up


def head(name):
    return arm.matrix_world @ bones[B + name].head_local


CHILD = {'Spine': 'Spine1', 'Spine1': 'Spine2', 'Spine2': 'Neck', 'Neck': 'Head'}
for s in 'LR':
    CHILD.update({f'{s} Clavicle': f'{s} UpperArm', f'{s} UpperArm': f'{s} Forearm', f'{s} Forearm': f'{s} Hand', f'{s} Hand': f'{s} Finger2',
                  f'{s} Thigh': f'{s} Calf', f'{s} Calf': f'{s} Foot', f'{s} Foot': f'{s} Toe0'})
REST = {b: (head(c) - head(b)).normalized() for b, c in CHILD.items()}
REST['Head'] = Vector((0, 0, 1))
ORDER = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot')]


def apply(pose, frame):
    """pose: {bone: (forward, left, up)}; bones left out keep their rest direction against the parent."""
    world = {}
    for name in ORDER:
        pb = arm.pose.bones[B + name]
        p = pb.parent
        pn = p.name[len(B):] if p else None
        up = world.get(pn, Quaternion())
        # fingers and clavicles hang on bones we did not touch: walk up to one we did
        while p and pn not in world and p.parent:
            p = p.parent
            pn = p.name[len(B):]
            up = world.get(pn, Quaternion())
        want = pose.get(name)
        if want is None:
            d = up
        else:
            t = (FRAME @ Vector(want)).normalized()
            d = (up @ REST[name]).rotation_difference(t) @ up
        world[name] = d
        # world delta -> the bone's own basis: undo the parent's delta, seen in the bone's rest axes
        r = (W @ pb.bone.matrix_local.to_3x3()).to_quaternion()
        pb.rotation_mode = 'QUATERNION'
        q = r.inverted() @ up.inverted() @ d @ r
        if q.dot(last.get(name, q)) < 0:
            q.negate()
        last[name] = q.copy()
        pb.rotation_quaternion = q
        pb.keyframe_insert('rotation_quaternion', frame=frame)


last = {}
S = lambda f, l, u: (f, l, u)


def both(**k):
    """The same limb directions on both sides, mirrored left-right."""
    out = {}
    for b, (f, l, u) in k.items():
        out[f'L {b}'] = (f, l, u)
        out[f'R {b}'] = (f, -l, u)
    return out


def torso(lean=0.0, curl=0.0, look=0.0):
    a = [lean, lean + curl * 0.4, lean + curl * 0.8, lean + curl]
    d = [S(math.sin(x), 0, math.cos(x)) for x in a]
    h = lean + curl - look
    return {'Spine': d[0], 'Spine1': d[1], 'Spine2': d[2], 'Neck': d[3], 'Head': S(math.sin(h), 0, math.cos(h))}


def leg(hip, knee, out=0.08, toe=0.0):
    """hip: thigh lifted forward from straight down; knee: how far the shin folds back (radians)."""
    t = S(math.sin(hip), out, -math.cos(hip))
    c = hip - knee
    f = c + math.pi / 2 - toe
    return dict(Thigh=t, Calf=S(math.sin(c), out * 0.6, -math.cos(c)), Foot=S(math.sin(f), out, -math.cos(f)))


STAND = {**torso(0.03, 0.02), **both(Clavicle=S(0, 1, 0.05), UpperArm=S(0.02, 0.22, -1), Forearm=S(0.2, 0.16, -1), Hand=S(0.25, 0.08, -1), **leg(0.02, 0.05))}
CROUCH = {**torso(0.55, 0.25, 0.5), **both(Clavicle=S(0, 1, 0), UpperArm=S(-0.85, 0.3, -0.6), Forearm=S(-0.7, 0.22, -0.75), Hand=S(-0.7, 0.2, -0.7), **leg(1.05, 1.45))}
LEAP = {**torso(0.02, -0.12, 0.05), **both(Clavicle=S(0, 1, 0.5), UpperArm=S(0.35, 0.45, 1), Forearm=S(0.35, 0.2, 1), Hand=S(0.3, 0.1, 1), **leg(-0.05, 0.1, toe=1.1))}
TUCK = {**torso(0.35, 0.75, 0.1), **both(Clavicle=S(0.3, 1, 0), UpperArm=S(0.85, 0.42, -0.45), Forearm=S(0.75, -0.3, -0.6), Hand=S(0.3, -1, -0.3), **leg(2.05, 2.25, 0.16, 0.5))}
STAR = {**torso(-0.05, 0.05, 0.1), **both(Clavicle=S(0, 1, 0.3), UpperArm=S(0.1, 1, 0.55), Forearm=S(0.2, 0.8, 0.8), Hand=S(0.2, 0.6, 1), **leg(0.35, 0.6, 0.42, 0.6))}
PIKE = {**torso(0.75, 0.3, -0.1), **both(Clavicle=S(0.3, 0.8, 0.6), UpperArm=S(0.9, 0.16, 0.75), Forearm=S(0.95, -0.06, 0.6), Hand=S(1, -0.1, 0.5), **leg(0.55, 0.12, 0.03, 1.2))}
ARROW = {**torso(0.0, 0.0, -0.2), **both(Clavicle=S(0.05, 0.7, 0.75), UpperArm=S(0.08, 0.2, 1), Forearm=S(0.08, -0.16, 1), Hand=S(0.05, -0.12, 1), **leg(0.0, 0.03, 0.02, 1.45))}
UNDER = {**torso(0.1, 0.2, 0.2), **both(Clavicle=S(0.1, 1, 0.2), UpperArm=S(0.5, 0.8, 0.2), Forearm=S(0.7, 0.5, 0.2), Hand=S(0.7, 0.3, 0.1), **leg(0.7, 1.1, 0.15, 0.9))}


def crawl(p):
    """Front crawl, upright frame (the page lays the body flat): up is ahead, forward is down."""
    out = {**torso(-0.04, 0.0, 0.25)}
    for s, ph in (('L', 0.0), ('R', math.pi)):
        k = 1 if s == 'L' else -1
        a = p + ph  # the arm turns over once a cycle: ahead, down through the water, back, over
        f, u = math.sin(a), math.cos(a)
        over = max(0.0, -f)  # above the water: the elbow is high and bent
        ub = Vector((f, k * (0.18 + 0.35 * over), u)).normalized()
        ahead = a - 0.55 * over * math.pi * 0.5 - 0.35 * max(0.0, f)
        fb = Vector((math.sin(ahead) + over * 0.75, k * 0.1, math.cos(ahead) + over * 0.35)).normalized()
        out[f'{s} Clavicle'] = S(0.1, k, 0.35 + 0.3 * u)
        out[f'{s} UpperArm'], out[f'{s} Forearm'], out[f'{s} Hand'] = tuple(ub), tuple(fb), tuple(fb)
        kick = math.sin(p * 3 + ph) * 0.22
        for b, d in leg(0.05 + kick, 0.12 + max(0, -kick) * 0.9, 0.05, 1.35).items():
            out[f'{s} {b}'] = (d[0], k * d[1], d[2])
    roll = math.sin(p) * 0.22  # the chest rolls with the arms
    for b in ('Spine1', 'Spine2'):
        f, l, u = out[b]
        out[b] = (f, l + roll * 0.4, u)
    return out


def tread(p):
    out = {**torso(0.08, 0.06 + 0.03 * math.sin(p), 0.1)}
    for s, k in (('L', 1), ('R', -1)):
        a = math.sin(p + (0 if k > 0 else 0.5))
        out[f'{s} Clavicle'] = S(0.1, k, 0.1)
        out[f'{s} UpperArm'] = S(0.55, k * (0.75 + 0.2 * a), -0.5)
        out[f'{s} Forearm'] = S(0.8, k * (0.1 + 0.75 * a), -0.12 + 0.12 * math.cos(p))
        out[f'{s} Hand'] = S(0.8, k * (0.1 + 0.9 * a), -0.2)
        h = 0.75 + 0.35 * math.sin(p + (0 if k > 0 else math.pi))
        for b, d in leg(h, h + 0.35 + 0.3 * math.cos(p + (0 if k > 0 else math.pi)), 0.28, 0.8).items():
            out[f'{s} {b}'] = (d[0], k * d[1], d[2])
    return out


def lounge(p):
    """On a sunbed with its back raised: the page lays the hips on the bed, legs ahead."""
    b = math.sin(p) * 0.012
    out = {**torso(-0.72 + b, 0.06, -0.28)}
    out.update({'L Clavicle': S(0, 1, 0.1), 'L UpperArm': S(0.35, 0.42, -0.75), 'L Forearm': S(0.85, -0.05, -0.35), 'L Hand': S(0.9, -0.2, -0.3),
                'R Clavicle': S(0, -1, 0.5), 'R UpperArm': S(-0.5, -0.8, 0.75), 'R Forearm': S(-0.35, 0.75, 0.45), 'R Hand': S(-0.2, 1, 0.1),
                'L Thigh': S(1, 0.1, 0.02), 'L Calf': S(1, 0.03, -0.06), 'L Foot': S(0.35, 0.3, 1),
                'R Thigh': S(0.8, -0.1, 0.6), 'R Calf': S(0.62, -0.02, -0.78), 'R Foot': S(1, -0.12, -0.2)})
    return out


# seconds -> pose; the page takes off at 0.62 s in both jumps
JUMPS = {
    'bomb': [(0, STAND), (0.4, CROUCH), (0.62, LEAP), (0.95, TUCK), (1.5, TUCK), (1.9, UNDER), (2.6, tread(0))],
    'star': [(0, STAND), (0.4, CROUCH), (0.62, LEAP), (0.9, STAR), (1.2, STAR), (1.42, LEAP), (1.9, UNDER), (2.6, tread(0))],
    'dive': [(0, STAND), (0.4, CROUCH), (0.62, LEAP), (0.88, PIKE), (1.2, ARROW), (1.7, ARROW), (2.6, crawl(0))],
}
LOOPS = {'crawl': (crawl, 1.5, 15), 'tread': (tread, 1.9, 12), 'lounge': (lounge, 4.0, 8)}

actions = {}
arm.animation_data_create()
for name, keys in JUMPS.items():
    last.clear()
    arm.animation_data.action = bpy.data.actions.new(name)
    for t, pose in keys:
        apply(pose, t * FPS)
    actions[name] = arm.animation_data.action
for name, (fn, sec, n) in LOOPS.items():
    last.clear()
    arm.animation_data.action = bpy.data.actions.new(name)
    for k in range(n + 1):
        apply(fn(2 * math.pi * k / n), k / n * sec * FPS)
    actions[name] = arm.animation_data.action

if PREVIEW:
    shots = [('bomb', 0), ('bomb', 12), ('bomb', 19), ('bomb', 32), ('star', 30), ('dive', 26), ('dive', 38), ('crawl', 0), ('crawl', 11), ('crawl', 22), ('crawl', 34), ('tread', 0), ('tread', 14), ('lounge', 0)]
    bpy.data.objects['Icosphere'].hide_render = True
    mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Icosphere')
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.type, cam.data.ortho_scale = 'ORTHO', 2.7
    scene.collection.objects.link(cam)
    c = head('Pelvis')
    d = Vector((-1.6, -3.2, 0.9))
    cam.location = c + d
    cam.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    scene.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy, sun.rotation_euler = 3, (0.6, -0.5, 0)
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new('w')
    scene.world.color = (0.5, 0.55, 0.6)
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 6
    scene.view_settings.view_transform = 'Standard'
    scene.render.resolution_x, scene.render.resolution_y = 260, 300
    for i, (a, f) in enumerate(shots):
        arm.animation_data.action = actions[a]
        scene.frame_set(int(f))
        scene.render.filepath = f'{PREVIEW}_{i:02d}.png'
        bpy.ops.render.render(write_still=True)

for o in list(bpy.data.objects):
    if o.type != 'ARMATURE':
        bpy.data.objects.remove(o)
arm.animation_data.action = None
for name, act in actions.items():
    tr = arm.animation_data.nla_tracks.new()
    tr.name = name
    tr.strips.new(name, 0, act)
bpy.ops.export_scene.gltf(filepath=f'{OUT}/pool_raw.glb', export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_frame_range=False, export_yup=True, export_rest_position_armature=True)
print('ok', {n: tuple(a.frame_range) for n, a in actions.items()})
