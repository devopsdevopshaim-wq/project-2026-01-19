// Blender bridge: a Python script that imports the exported GLB and sets up a
// photoreal Cycles render (sky, sun, camera matched to the studio view).
import { LIGHTING } from './scene3d.js';

export function blenderScript(studio, { samples = 256, width = 1920, height = 1080, glbName = 'archi-scene.glb', matchViewport = true } = {}) {
  const L = LIGHTING[studio.lighting];
  // always the 3D camera (also when the 2D plan is showing)
  const persp = studio.plan && studio._persp;
  const cam = studio.camera, t = persp ? studio._persp.t : studio.controls.target;
  const camPos = persp ? studio._persp.p : cam.position;
  // same frame as the viewport: height from the viewport aspect, so nothing is cropped
  if (matchViewport && cam.aspect > 0) height = Math.round(width / cam.aspect / 2) * 2;
  // exact lens match: three.js fov is vertical; with a 24 mm vertical sensor, f = (24/2) / tan(fov/2)
  const vfov = cam.fov * Math.PI / 180;
  const lens = 12 / Math.tan(vfov / 2);
  // three.js (Y up) -> Blender (Z up): (x, y, z) -> (x, -z, y)
  const b = (v) => `(${v.x.toFixed(3)}, ${(-v.z).toFixed(3)}, ${v.y.toFixed(3)})`;
  const sunDir = studio.sun.position.clone().normalize();
  const elev = Math.asin(sunDir.y);
  const azim = Math.atan2(sunDir.x, sunDir.z);
  const sunStrength = { day: 4, golden: 3.5, overcast: 1.2, evening: 0.3, night: 0.05 }[studio.lighting] ?? 3;
  const skyStrength = { day: 1, golden: 0.7, overcast: 0.8, evening: 0.15, night: 0.02 }[studio.lighting] ?? 1;
  const lampBoost = { day: 0.3, golden: 0.7, overcast: 0.4, evening: 1.5, night: 2.5 }[studio.lighting] ?? 1;
  return `# ARCHI Studio -> Blender 4.0+ (also runs on 3.6)  |  ${new Date().toISOString().slice(0, 10)}
# Camera: vertical FOV ${cam.fov.toFixed(2)} deg = ${lens.toFixed(2)} mm lens on a 24 mm vertical sensor, ${width}x${height}
# 1) Put this script and "${glbName}" in the same folder.
# 2) Blender > Scripting tab > Open this file > Run Script (Alt+P).
# 3) F12 renders. Lighting preset: ${L.en}
import bpy, os, math
from mathutils import Vector

BLENDER_4 = bpy.app.version >= (4, 0, 0)

def set_input(node, names, value):
    """Set the first input that exists: Blender 4.x renamed many Principled BSDF sockets
    (Emission -> Emission Color, Transmission -> Transmission Weight, Specular -> Specular IOR Level,
    Clearcoat -> Coat Weight, Sheen -> Sheen Weight, Subsurface -> Subsurface Weight)."""
    for n in names:
        sock = node.inputs.get(n)
        if sock is not None:
            sock.default_value = value
            return True
    return False

def principled(mat):
    for n in mat.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED':
            return n
    return None

def set_transparent(mat):
    # Blender 4.2+ uses surface_render_method; older versions use blend_method
    if hasattr(mat, 'surface_render_method'):
        mat.surface_render_method = 'DITHERED'
    elif hasattr(mat, 'blend_method'):
        mat.blend_method = 'HASHED'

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
            bsdf = principled(m)
            if not bsdf: continue
            name = m.name.lower()
            if 'light_warm' in name:
                set_input(bsdf, ('Emission Color', 'Emission'), (1.0, 0.78, 0.5, 1.0))
                set_input(bsdf, ('Emission Strength',), 8 * ${lampBoost})
            if name.startswith('glass'):
                set_input(bsdf, ('Transmission Weight', 'Transmission'), 1.0)
                set_input(bsdf, ('Roughness',), 0.02)
                set_input(bsdf, ('IOR',), 1.5)
                set_input(bsdf, ('Alpha',), 1.0)
                set_transparent(m)
            if 'marble' in name or 'lacquer' in name or 'polished' in name:
                set_input(bsdf, ('Coat Weight', 'Clearcoat'), 0.5)
                set_input(bsdf, ('Coat Roughness', 'Clearcoat Roughness'), 0.05)
            if 'boucle' in name or 'velvet' in name or 'linen' in name or 'fabric' in name:
                set_input(bsdf, ('Sheen Weight', 'Sheen'), 0.6)
                set_input(bsdf, ('Specular IOR Level', 'Specular'), 0.3)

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
for st in ('NISHITA', 'MULTIPLE_SCATTERING', 'SINGLE_SCATTERING'):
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
cam_data.sensor_height = 24.0
cam_data.sensor_width = 36.0
cam_data.lens_unit = 'MILLIMETERS'
cam_data.lens = ${lens.toFixed(4)}  # = vertical FOV ${cam.fov.toFixed(3)} deg, same as the browser view
cam_data.clip_start = 0.05
cam_data.clip_end = 200
cam = bpy.data.objects.new("Camera", cam_data)
scene.collection.objects.link(cam)
cam.location = ${b(camPos)}
target = Vector(${b(t)})
cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
scene.camera = cam

print("ARCHI Studio scene ready (Blender %d.%d) - lens %.2f mm, press F12 to render" % (bpy.app.version[0], bpy.app.version[1], cam_data.lens))
`;
}

function hexToRGB(h) {
  const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return v.map((x) => x.toFixed(3)).join(', ');
}
