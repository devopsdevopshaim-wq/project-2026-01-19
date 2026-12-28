"""
Step 2 of the show villa: bakes the light of its own ceiling lamps into one lightmap.
Usage: python villa_light.py <scratch of villa-dump.cjs> [samples] [size]   (96 samples at 2048: a few minutes on 4 cores)
       python villa_light.py <scratch> png                                   (only light.npy to light.png)
Writes uv1.bin (a second UV for every vertex of the baked meshes, in dump order), light.npy and light.png.
"""
import base64, json, os, sys
import bpy
import numpy as np

OUT = sys.argv[1]
RANGE = 3.0  # light.png is the light divided by this, in sRGB (ShowVilla.tsx multiplies it back)


def png():
    a = np.load(os.path.join(OUT, "light.npy"))
    # single bright grains, then a light blur that keeps edges
    n = np.stack([np.roll(a, (i, j), (0, 1)) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    med = np.median(n, 0)
    a = np.minimum(a, med * 1.5 + 0.02)
    for step in (1, 2, 3):
        top = w = 0
        for i in range(-2, 3):
            for j in range(-2, 3):
                n = np.roll(a, (i * step, j * step), (0, 1))
                k = np.exp(-(((n - a) ** 2).sum(-1, keepdims=True)) / (0.0006 + 0.02 * (a**2).sum(-1, keepdims=True)))
                top = top + n * k
                w = w + k
        a = top / w
    x = np.clip(a / RANGE, 0, 1)
    x = np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)
    size = a.shape[0]
    im = bpy.data.images.new("out", size, size)
    im.colorspace_settings.name = "Non-Color"
    im.pixels.foreach_set(np.concatenate([x, np.ones((size, size, 1))], 2).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(OUT, "light.png")
    im.file_format = "PNG"
    im.save()


if len(sys.argv) > 2 and sys.argv[2] == "png":
    png()
    sys.exit()
SAMPLES = int(sys.argv[2]) if len(sys.argv) > 2 else 96
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
d = json.load(open(os.path.join(OUT, "dump.json")))
BAKED = ("G.full", "F.full", "G", "F")
arr = lambda s: np.frombuffer(base64.b64decode(s), dtype=np.float32)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

mats = {}
for k, m in d["mats"].items():
    mt = bpy.data.materials.new(k)
    mt.use_nodes = True
    nt = mt.node_tree
    bs = nt.nodes["Principled BSDF"]
    c = m["color"]
    if m["map"]:  # the average tone is enough for bounced light
        im = bpy.data.images.load(os.path.join(OUT, m["map"]))
        px = np.array(im.pixels[:]).reshape(-1, 4)[:, :3].mean(0) ** 2.2
        c = px.tolist()
    if m["opacity"] < 1:
        nt.nodes.remove(bs)
        t = nt.nodes.new("ShaderNodeBsdfTransparent")
        nt.links.new(t.outputs[0], nt.nodes["Material Output"].inputs[0])
    else:
        bs.inputs["Base Color"].default_value = (*c, 1)
        bs.inputs["Roughness"].default_value = 0.9
    mats[k] = mt

# three.js (x, up, -north) to Blender (x, north, up)
conv = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)

def mesh_of(name, parts):
    P = np.concatenate([conv(arr(x["p"]).reshape(-1, 3)) for x in parts])
    n = len(P)
    me = bpy.data.meshes.new(name)
    me.vertices.add(n); me.vertices.foreach_set("co", P.ravel())
    me.loops.add(n); me.loops.foreach_set("vertex_index", np.arange(n))
    f = n // 3
    me.polygons.add(f); me.polygons.foreach_set("loop_start", np.arange(f) * 3)
    names = []
    idx = []
    for x in parts:
        if x["m"] not in names:
            names.append(x["m"]); me.materials.append(mats[x["m"]])
        idx.append(np.full(len(arr(x["p"])) // 9, names.index(x["m"])))
    me.polygons.foreach_set("material_index", np.concatenate(idx))
    a = me.attributes.new("orig", "INT", "CORNER"); a.data.foreach_set("value", np.arange(n))
    me.update(calc_edges=True)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o, n

baked = [x for x in d["meshes"] if x["g"] in BAKED and x["m"] != "doorext"]
o, n = mesh_of("villa", baked)
mesh_of("roof", [x for x in d["meshes"] if x["g"] == "R" or (x["m"] == "doorext" and x["g"] == "G.full")])
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=0.0002)
bpy.ops.mesh.select_all(action="SELECT")
o.data.uv_layers.new(name="light")
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0012, area_weight=0, scale_to_bounds=False)
bpy.ops.object.mode_set(mode="OBJECT")
me = o.data
bpy.ops.object.shade_smooth_by_angle(angle=0.7)
L = len(me.loops)
orig = np.empty(L, np.int32); me.attributes["orig"].data.foreach_get("value", orig)
uv = np.empty(L * 2, np.float32); me.uv_layers["light"].data.foreach_get("uv", uv)
full = np.zeros((n, 2), np.float32)
full[orig] = uv.reshape(-1, 2)
print("corners", n, "kept", L)
full.tofile(os.path.join(OUT, "uv1.bin"))

# the lamps of design/villa/lamps.json (plan metres, floor, watts), hung under the ceilings; dump frame: x east, y north, from the centre of the house
CX, CY = d["scene"]["center"]
CEILING = (2.95, 6.2)
LAMPS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../design/villa/lamps.json")
for x, y, floor, watts in json.load(open(LAMPS)):
    l = bpy.data.lights.new("l", "POINT")
    l.shadow_soft_size = 0.14
    l.energy = watts
    l.color = (1, 0.88, 0.73)
    ob = bpy.data.objects.new("l", l)
    ob.location = (x - CX, y - CY, CEILING[floor] - 0.5)
    scene.collection.objects.link(ob)
w = bpy.data.worlds.new("w"); scene.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0, 0, 0, 1)

img = bpy.data.images.new("light", SIZE, SIZE, float_buffer=True)
for mt in o.data.materials:
    t = mt.node_tree.nodes.new("ShaderNodeTexImage"); t.image = img
    mt.node_tree.nodes.active = t
scene.render.engine = "CYCLES"
scene.cycles.device = "CPU"
scene.cycles.samples = SAMPLES
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 4
scene.render.threads_mode = "FIXED"
scene.render.threads = 4
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = False
scene.render.bake.margin = 6
bpy.ops.object.bake(type="DIFFUSE")
px = np.array(img.pixels[:], np.float32).reshape(SIZE, SIZE, 4)
np.save(os.path.join(OUT, "light.npy"), px[:, :, :3])
print("light p50/p95/max", np.percentile(px[:, :, :3], [50, 95, 100]))
png()
