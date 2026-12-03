// Blender bridge: a Python script that imports the exported GLB and sets up a
// photoreal Cycles render (sky, sun, camera matched to the studio view).
import { LIGHTING } from './scene3d.js';

export function blenderScript(studio, { samples = 256, width = 1920, height = 1080, glbName = 'archi-scene.glb' } = {}) {
  const L = LIGHTING[studio.lighting];
  const cam = studio.camera, t = studio.controls.target;
  // three.js (Y up) -> Blender (Z up): (x, y, z) -> (x, -z, y)
  const b = (v) => `(${v.x.toFixed(3)}, ${(-v.z).toFixed(3)}, ${v.y.toFixed(3)})`;
  const sunDir = studio.sun.position.clone().normalize();
  const elev = Math.asin(sunDir.y);
  const azim = Math.atan2(sunDir.x, sunDir.z);
  const sunStrength = { day: 4, golden: 3.5, overcast: 1.2, evening: 0.3, night: 0.05 }[studio.lighting] ?? 3;
  const skyStrength = { day: 1, golden: 0.7, overcast: 0.8, evening: 0.15, night: 0.02 }[studio.lighting] ?? 1;
  const lampBoost = { day: 0.3, golden: 0.7, overcast: 0.4, evening: 1.5, night: 2.5 }[studio.lighting] ?? 1;
  return `# ARCHI Studio -> Blender (4.x)  |  ${new Date().toISOString().slice(0, 10)}
# 1) Put this script and "${glbName}" in the same folder.
# 2) Blender > Scripting tab > Open this file > Run Script (Alt+P).
# 3) F12 renders. Lighting preset: ${L.en}
import bpy, os, math
from mathutils import Vector

def find_glb():
    dirs = []
    try:
        dirs.append(os.path.dirname(bpy.path.abspath(bpy.context.space_data.text.filepath)))
    except Exception:
        pass
    for t in bpy.data.texts:
        if t.filepath:
            dirs.append(os.path.dirname(bpy.path.abspath(t.filepath)))
    if bpy.data.filepath:
        dirs.append(os.path.dirname(bpy.data.filepath))
    dirs += [os.getcwd(), os.path.expanduser("~/Downloads"), os.path.expanduser("~/Desktop")]
    for d in dirs:
        p = os.path.join(d, "${glbName}")
        if os.path.exists(p):
            return p
    raise FileNotFoundError("${glbName} not found next to this script or in Downloads")

GLB = find_glb()

# --- clean scene (keep this script's text block) ---
for ob in list(bpy.data.objects):
    bpy.data.objects.remove(ob, do_unlink=True)
scene = bpy.context.scene

# --- import model ---
bpy.ops.import_scene.gltf(filepath=GLB)

# glTF lights come in very dim/bright depending on version: normalise them
for ob in scene.objects:
    if ob.type == 'LIGHT':
        ob.data.energy = 60 * ${lampBoost}
        ob.data.shadow_soft_size = 0.15
        ob.data.color = (1.0, 0.82, 0.6)
    if ob.type == 'MESH':
        for slot in ob.material_slots:
            m = slot.material
            if not m or not m.use_nodes: continue
            bsdf = m.node_tree.nodes.get('Principled BSDF')
            if not bsdf: continue
            name = m.name.lower()
            if 'light_warm' in name:
                bsdf.inputs['Emission Strength'].default_value = 8 * ${lampBoost}
            if name.startswith('glass'):
                bsdf.inputs['Transmission Weight'].default_value = 1.0
                bsdf.inputs['Roughness'].default_value = 0.02
                bsdf.inputs['Alpha'].default_value = 1.0
                try:
                    m.blend_method = 'HASHED'
                except Exception:
                    pass

# --- render engine ---
scene.render.engine = 'CYCLES'
scene.cycles.samples = ${samples}
scene.cycles.use_denoising = True
try:
    scene.cycles.device = 'GPU'
except Exception:
    pass
scene.render.resolution_x = ${width}
scene.render.resolution_y = ${height}
for vt in ('AgX', 'Filmic'):
    try:
        scene.view_settings.view_transform = vt
        break
    except Exception:
        pass
scene.view_settings.look = 'None'
scene.view_settings.exposure = ${(Math.log2(L.exposure)).toFixed(2)}

# --- world: physical sky ---
world = bpy.data.worlds.new("Sky")
scene.world = world
world.use_nodes = True
nt = world.node_tree
nt.nodes.clear()
sky = nt.nodes.new('ShaderNodeTexSky')
for st in ('NISHITA', 'MULTIPLE_SCATTERING'):
    try:
        sky.sky_type = st
        break
    except Exception:
        pass
try:
    sky.sun_elevation = ${elev.toFixed(4)}
    sky.sun_rotation = ${azim.toFixed(4)}
except Exception:
    pass
bg = nt.nodes.new('ShaderNodeBackground')
bg.inputs['Strength'].default_value = ${skyStrength}
out = nt.nodes.new('ShaderNodeOutputWorld')
nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

# --- sun ---
sun_data = bpy.data.lights.new("Sun", type='SUN')
sun_data.energy = ${sunStrength}
sun_data.angle = math.radians(1.2)
sun_data.color = (${hexToRGB(L.sunColor)})
sun = bpy.data.objects.new("Sun", sun_data)
scene.collection.objects.link(sun)
d = Vector(${b(sunDir)})
sun.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()

# --- camera matched to the studio view ---
cam_data = bpy.data.cameras.new("Camera")
cam_data.sensor_fit = 'VERTICAL'
cam_data.angle_y = math.radians(${cam.fov.toFixed(2)})
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
cam.location = ${b(cam.position)}
target = Vector(${b(t)})
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

print("ARCHI Studio scene ready – press F12 to render")
`;
}

function hexToRGB(h) {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return v.map((x) => x.toFixed(3)).join(', ');
}
