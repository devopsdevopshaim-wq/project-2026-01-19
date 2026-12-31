"""LMOVIE - local studio: photos -> AI illustrations -> animated clips -> movie.

Runs a small web app on this computer only and drives a local ComfyUI.
Standard library only; ffmpeg comes from imageio-ffmpeg or PATH.
"""
import argparse
import json
import mimetypes
import os
import queue
import random
import re
import shutil
import subprocess
import sys
import threading
import time
import traceback
import urllib.error
import urllib.parse
import urllib.request
import uuid
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pro

ROOT = Path(__file__).resolve().parent
DATA = Path(os.environ.get("LMOVIE_DATA", ROOT / "data"))
MEDIA = DATA / "media"
STATE_FILE = DATA / "project.json"
PORT = int(os.environ.get("LMOVIE_PORT", "8765"))
MIME = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".mp4": "video/mp4", ".webm": "video/webm"}
MAX_UPLOAD = 200 * 1024 * 1024

HF = "https://huggingface.co/"
WAN21 = HF + "Comfy-Org/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files/"
WAN22 = HF + "Comfy-Org/Wan_2.2_ComfyUI_Repackaged/resolve/main/split_files/"

# pack -> what it is for. Sizes in GB are approximate, for display only.
MODELS = [
    dict(file="flux-2-klein-4b-fp8.safetensors", dir="diffusion_models", gb=4.1, pack="image",
         url=HF + "black-forest-labs/FLUX.2-klein-4b-fp8/resolve/main/flux-2-klein-4b-fp8.safetensors"),
    dict(file="qwen_3_4b_fp8_mixed.safetensors", dir="text_encoders", gb=5.3, pack="image",
         url=HF + "Comfy-Org/z_image_turbo/resolve/main/split_files/text_encoders/qwen_3_4b_fp8_mixed.safetensors"),
    dict(file="flux2-vae.safetensors", dir="vae", gb=0.3, pack="image",
         url=HF + "Comfy-Org/flux2-dev/resolve/main/split_files/vae/flux2-vae.safetensors"),
    dict(file="umt5_xxl_fp8_e4m3fn_scaled.safetensors", dir="text_encoders", gb=6.7, pack="light quality",
         url=WAN21 + "text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors"),
    dict(file="wan2.1_fun_inp_1.3B_bf16.safetensors", dir="diffusion_models", gb=3.1, pack="light",
         url=WAN21 + "diffusion_models/wan2.1_fun_inp_1.3B_bf16.safetensors"),
    dict(file="wan_2.1_vae.safetensors", dir="vae", gb=0.3, pack="light",
         url=WAN21 + "vae/wan_2.1_vae.safetensors"),
    dict(file="clip_vision_h.safetensors", dir="clip_vision", gb=1.3, pack="light",
         url=WAN21 + "clip_vision/clip_vision_h.safetensors"),
    dict(file="wan2.2_ti2v_5B_fp16.safetensors", dir="diffusion_models", gb=10.0, pack="quality",
         url=WAN22 + "diffusion_models/wan2.2_ti2v_5B_fp16.safetensors"),
    dict(file="wan2.2_vae.safetensors", dir="vae", gb=1.4, pack="quality",
         url=WAN22 + "vae/wan2.2_vae.safetensors"),
]
LOADERS = {"diffusion_models": ("UNETLoader", "unet_name"), "text_encoders": ("CLIPLoader", "clip_name"),
           "vae": ("VAELoader", "vae_name"), "clip_vision": ("CLIPVisionLoader", "clip_name")}

# Photos of people are always redrawn: every style offered for a photo is a drawn one.
STYLES = {
    "human": ("איור אנושי, פרופורציות טבעיות", "hand-painted digital illustration for an animated drama, natural human proportions, "
              "normal-sized eyes, believable subtle faces, rich painted light, clearly visible brush strokes, not a cartoon caricature"),
    "3d": ("אנימציה תלת־ממדית", "polished stylized 3D animated family film, rounded sculpted cartoon characters, large expressive eyes, soft global illumination"),
    "anime": ("אנימה", "hand-drawn 2D anime film, clean ink lines, cel shading, painted background"),
    "watercolor": ("צבעי מים", "watercolor children's book illustration, soft washes, visible paper texture, delicate ink outlines"),
    "comic": ("קומיקס", "bold comic book illustration, thick ink outlines, halftone shading, vivid flat colors"),
    "clay": ("פלסטלינה", "clay stop-motion animation, handmade plasticine characters, visible fingerprints, miniature set"),
    "oil": ("ציור שמן", "expressive oil painting, thick visible brush strokes, rich palette"),
    "noir": ("נואר מאויר", "graphic novel noir illustration, high contrast black ink, dramatic shadows, one accent color"),
}
FICTION_STYLES = {"cinema": ("קולנוע ריאליסטי", "cinematic film still, 35mm film look, shallow depth of field, natural film grain, motivated dramatic lighting")}

MOTIONS = {
    "alive": ("חי ועדין (הכי יציב)", "the characters breathe, blink and shift their weight slightly, a small smile grows, hair and clothes "
              "follow the movement with a soft delay"),
    "laugh": ("צחוק משותף", "the characters share a gentle laugh, shoulders bounce lightly, eyes narrow with joy, then they settle into a smile"),
    "hero": ("רגע קולנועי", "the characters stand proudly and breathe deeply, light slowly sweeps across their faces, hair and clothes "
             "ripple in the breeze"),
    "smile": ("חיוך ומצמוץ", "the characters blink, breathe naturally and break into a warm smile"),
    "wave": ("נפנוף לשלום", "the characters smile and wave one hand at the viewer"),
    "talk": ("שיחה", "the characters chat with each other, lively gestures, mouths moving"),
    "walk": ("הליכה", "the characters walk forward side by side at a relaxed pace"),
    "dance": ("ריקוד", "the characters dance happily to the rhythm"),
    "wind": ("רוח ואווירה", "the characters stay calm while hair and clothes move in the wind and light shifts"),
}
CAMERAS = {
    "still": ("מצלמה יציבה", "static locked-off camera"),
    "in": ("התקרבות איטית", "slow smooth push in"),
    "out": ("התרחקות איטית", "slow smooth pull back"),
    "pan": ("תנועה לצד", "slow smooth camera pan to the right"),
    "orbit": ("סיבוב סביב הדמות", "slow cinematic orbit around the characters"),
}
NEGATIVE = ("static, still picture, blurry, low quality, jpeg artifacts, subtitles, text, watermark, deformed, "
            "disfigured, extra fingers, extra limbs, fused fingers, bad hands, bad face, flicker, nude, naked, nudity, underwear, revealing clothes, sexual, gore")
# Large head turns and fast hands are what small video models get wrong most often.
DIRECTION = ("Professional film direction: movement eases in and out, natural weight, faces keep their exact features and stay toward the camera, "
             "consistent characters.")
ENGINES = {
    "wan2gp": dict(label="Wan2GP (מומלץ, המהיר ביותר)", pack="", fps=24, size=(832, 480), steps=3),
    "draft": dict(label="טיוטה מהירה", pack="light", fps=16, size=(512, 288), steps=12),
    "light": dict(label="רגיל (מומלץ ל־6GB)", pack="light", fps=16, size=(832, 480), steps=20),
    "quality": dict(label="איכות גבוהה (איטי, ניסיוני ב־6GB)", pack="quality", fps=24, size=(960, 544), steps=20),
}
STILL = (1024, 576)


class UserError(Exception):
    """A problem to show the user as is."""


class MissingModels(UserError):
    def __init__(self, pack, files):
        super().__init__("חסרים מודלים: " + ", ".join(files))
        self.pack = pack


# ---------------------------------------------------------------- state
lock = threading.RLock()


def default_state():
    return dict(comfy_url="", models_dir="", format="wide", engine="light", look="film", music="", movie="", wan_dir="", rtx=True, scenes=[])


def load_state():
    state = default_state()
    saved = {}
    if STATE_FILE.exists():
        try:
            saved = json.loads(STATE_FILE.read_text("utf-8"))
            state.update(saved)
        except ValueError:
            shutil.copy(STATE_FILE, STATE_FILE.with_suffix(".broken.json"))
    if "rtx" not in saved and pro.status()["wan2gp"]["ok"]:  # first start of a version that knows Wan2GP
        state["engine"] = "wan2gp"
    for scene in state["scenes"]:
        if scene.get("status") in ("queued", "working"):
            scene["status"] = ""
        scene.setdefault("need", "")
        scene.setdefault("retry", "")
    return state


MEDIA.mkdir(parents=True, exist_ok=True)
STATE = load_state()


def replace(source, target):
    """os.replace, patient with antivirus software that briefly locks new files on Windows."""
    for attempt in range(20):
        try:
            return os.replace(source, target)
        except PermissionError:
            if attempt == 19:
                raise
            time.sleep(0.5)


def save():
    with lock:
        tmp = STATE_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(STATE, ensure_ascii=False, indent=1), "utf-8")
        replace(tmp, STATE_FILE)


def scene_by_id(scene_id):
    for scene in STATE["scenes"]:
        if scene["id"] == scene_id:
            return scene
    raise UserError("הסצנה לא נמצאה")


def new_scene(kind, photo=""):
    scene = dict(id=uuid.uuid4().hex[:8], kind=kind, photo=photo, desc="", style="human", motion="alive", camera="in",
                 motion_text="", seconds=3, image="", clip="", status="", error="", need="", retry="")
    with lock:
        STATE["scenes"].append(scene)
        save()
    return scene


def frame(size):
    return size if STATE["format"] == "wide" else (size[1], size[0])


# ---------------------------------------------------------------- ComfyUI
def http(url, data=None, headers=None, timeout=30):
    return urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers or {}), timeout=timeout)


def comfy_json(path, payload=None, timeout=30):
    data = None if payload is None else json.dumps(payload).encode()
    with http(comfy_url() + ("" if path.startswith("/internal") else "/api") + path, data, {"Content-Type": "application/json"}, timeout) as reply:
        return json.loads(reply.read() or b"null")


_found = {"url": "", "at": 0.0}


def comfy_url():
    if _found["url"] and time.time() - _found["at"] < 15:
        return _found["url"]
    saved = STATE["comfy_url"].rstrip("/")
    candidates = [saved] if saved else []
    candidates += [f"http://127.0.0.1:{port}" for port in (8188, 8000, 8001, 8189, 8190)]
    known = _found["url"]
    if known:
        candidates.insert(0, known)
    for url in candidates:
        try:
            with http(url + "/api/system_stats", timeout=15 if url == known else 1.5) as reply:
                if "system" in json.loads(reply.read()):
                    _found.update(url=url, at=time.time())
                    return url
        except (OSError, ValueError):
            continue
    _found["url"] = ""
    raise UserError("ComfyUI לא פתוח. פתח אותו והמתן שיעלה.")


_models = {"at": 0.0, "url": "", "names": {}}


def installed_models(max_age=0):
    """{(folder, file name): the name ComfyUI knows it by}"""
    if _models["names"] and _models["url"] == comfy_url() and time.time() - _models["at"] < max_age:
        return _models["names"]
    names = {}
    for folder, (node, field) in LOADERS.items():
        info = comfy_json("/object_info/" + node).get(node, {})
        spec = info.get("input", {}).get("required", {}).get(field, [[]])
        options = spec[0] if isinstance(spec[0], list) else (spec[1].get("options", []) if len(spec) > 1 else [])
        for name in options:
            names[(folder, re.split(r"[\\/]", name)[-1])] = name
    _models.update(at=time.time(), url=comfy_url(), names=names)
    return names


def check_nodes(graph):
    """Name the real problem when ComfyUI is too old for these workflows."""
    absent = []
    for kind in sorted({part["class_type"] for part in graph.values()}):
        try:
            if not comfy_json("/object_info/" + kind).get(kind):
                absent.append(kind)
        except urllib.error.HTTPError:
            absent.append(kind)
    if absent:
        raise UserError("גרסת ComfyUI ישנה מדי. עדכן אותה ונסה שוב. חסר: " + ", ".join(absent))


def models_folder(kind):
    if STATE["models_dir"]:
        base = Path(STATE["models_dir"])
        if not base.is_dir():
            raise UserError(f"התיקייה לא קיימת: {base}")
        return base / kind
    try:
        paths = comfy_json("/internal/folder_paths").get(kind, [])
    except (OSError, ValueError, AttributeError):
        paths = []
    paths = [p for p in paths if Path(p).is_dir()] or paths
    if not paths:
        raise UserError("לא זוהתה תיקיית המודלים. הדבק את הנתיב שלה בהגדרות.")
    return Path(next((p for p in paths if Path(p).name == kind), paths[0]))


def need_models(pack):
    have = installed_models()
    missing = [m["file"] for m in MODELS if pack in m["pack"].split() and (m["dir"], m["file"]) not in have]
    if missing:
        raise MissingModels(pack, missing)
    return {name: known for (_, name), known in have.items()}


def upload_image(path):
    boundary = uuid.uuid4().hex
    mime = mimetypes.guess_type(path.name)[0] or "image/png"
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="overwrite"\r\n\r\ntrue\r\n'
            f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="lmovie_{path.name}"\r\n'
            f"Content-Type: {mime}\r\n\r\n").encode() + path.read_bytes() + f"\r\n--{boundary}--\r\n".encode()
    with http(comfy_url() + "/api/upload/image", body, {"Content-Type": f"multipart/form-data; boundary={boundary}"}) as reply:
        info = json.loads(reply.read())
    return f'{info["subfolder"]}/{info["name"]}' if info.get("subfolder") else info["name"]


def node(kind, **inputs):
    return {"class_type": kind, "inputs": inputs}


def image_graph(names, prompt, size, seed, photo=None):
    """FLUX.2 Klein 4B distilled; with a photo it redraws it, without one it draws from text."""
    width, height = size
    graph = {
        "unet": node("UNETLoader", unet_name=names["flux-2-klein-4b-fp8.safetensors"], weight_dtype="default"),
        "clip": node("CLIPLoader", clip_name=names["qwen_3_4b_fp8_mixed.safetensors"], type="flux2", device="default"),
        "vae": node("VAELoader", vae_name=names["flux2-vae.safetensors"]),
        "text": node("CLIPTextEncode", clip=["clip", 0], text=prompt),
        "zero": node("ConditioningZeroOut", conditioning=["text", 0]),
        "latent": node("EmptyFlux2LatentImage", width=width, height=height, batch_size=1),
        "sampler": node("KSamplerSelect", sampler_name="euler"),
        "sigmas": node("Flux2Scheduler", steps=4, width=width, height=height),
        "noise": node("RandomNoise", noise_seed=seed),
        "guider": node("CFGGuider", model=["unet", 0], positive=["text", 0], negative=["zero", 0], cfg=1.0),
        "sample": node("SamplerCustomAdvanced", noise=["noise", 0], guider=["guider", 0], sampler=["sampler", 0],
                       sigmas=["sigmas", 0], latent_image=["latent", 0]),
        "decode": node("VAEDecode", samples=["sample", 0], vae=["vae", 0]),
        "save": node("SaveImage", images=["decode", 0], filename_prefix="LMOVIE/image"),
    }
    if photo:
        graph.update({
            "photo": node("LoadImage", image=photo),
            "scaled": node("ImageScaleToTotalPixels", image=["photo", 0], upscale_method="lanczos", megapixels=1.0,
                           resolution_steps=16),
            "encoded": node("VAEEncode", pixels=["scaled", 0], vae=["vae", 0]),
            "ref": node("ReferenceLatent", conditioning=["text", 0], latent=["encoded", 0]),
            "refzero": node("ReferenceLatent", conditioning=["zero", 0], latent=["encoded", 0]),
        })
        graph["guider"]["inputs"].update(positive=["ref", 0], negative=["refzero", 0])
    return graph


def video_graph(names, engine, prompt, size, seconds, seed, image):
    cfg = ENGINES[engine]
    width, height = size
    length = int(seconds) * cfg["fps"] + 1
    graph = {
        "clip": node("CLIPLoader", clip_name=names["umt5_xxl_fp8_e4m3fn_scaled.safetensors"], type="wan", device="default"),
        "pos": node("CLIPTextEncode", clip=["clip", 0], text=prompt),
        "neg": node("CLIPTextEncode", clip=["clip", 0], text=NEGATIVE),
        "image": node("LoadImage", image=image),
        "video": node("CreateVideo", images=["decode", 0], fps=float(cfg["fps"])),
        "save": node("SaveVideo", video=["video", 0], filename_prefix="LMOVIE/clip", format="mp4", codec="h264"),
    }
    sampler = dict(seed=seed, steps=cfg["steps"], sampler_name="uni_pc", scheduler="simple", denoise=1.0)
    if cfg["pack"] == "light":
        graph.update({
            "unet": node("UNETLoader", unet_name=names["wan2.1_fun_inp_1.3B_bf16.safetensors"], weight_dtype="default"),
            "vae": node("VAELoader", vae_name=names["wan_2.1_vae.safetensors"]),
            "vision": node("CLIPVisionLoader", clip_name=names["clip_vision_h.safetensors"]),
            "seen": node("CLIPVisionEncode", clip_vision=["vision", 0], image=["image", 0], crop="none"),
            "cond": node("WanFunInpaintToVideo", positive=["pos", 0], negative=["neg", 0], vae=["vae", 0], width=width,
                         height=height, length=length, batch_size=1, clip_vision_output=["seen", 0], start_image=["image", 0]),
            "shift": node("ModelSamplingSD3", model=["unet", 0], shift=5.0),
            "zerostar": node("CFGZeroStar", model=["shift", 0]),
            "sample": node("KSampler", model=["zerostar", 0], positive=["cond", 0], negative=["cond", 1],
                           latent_image=["cond", 2], cfg=6.0, **sampler),
        })
    else:
        graph.update({
            "unet": node("UNETLoader", unet_name=names["wan2.2_ti2v_5B_fp16.safetensors"], weight_dtype="default"),
            "vae": node("VAELoader", vae_name=names["wan2.2_vae.safetensors"]),
            "latent": node("Wan22ImageToVideoLatent", vae=["vae", 0], width=width, height=height, length=length,
                           batch_size=1, start_image=["image", 0]),
            "shift": node("ModelSamplingSD3", model=["unet", 0], shift=8.0),
            "sample": node("KSampler", model=["shift", 0], positive=["pos", 0], negative=["neg", 0],
                           latent_image=["latent", 0], cfg=5.0, **sampler),
        })
    # Tiled decode keeps the last step inside a small GPU's memory.
    graph["decode"] = node("VAEDecodeTiled", samples=["sample", 0], vae=["vae", 0], tile_size=256, overlap=64,
                           temporal_size=64, temporal_overlap=8)
    return graph


cancel = threading.Event()


def run_graph(graph, target_stem):
    """Queue a graph, wait for it and copy its first output file into MEDIA."""
    try:
        reply = comfy_json("/prompt", {"prompt": graph, "client_id": "lmovie"})
    except urllib.error.HTTPError as err:
        detail = err.read().decode("utf-8", "replace")
        check_nodes(graph)
        print("ComfyUI refused the job:", detail, file=sys.stderr)
        raise UserError("ComfyUI דחה את העבודה. עדכן את ComfyUI לגרסה האחרונה. פרטים: " + detail[:400]) from None
    prompt_id = reply["prompt_id"]
    lost = 0
    while True:
        if cancel.is_set():
            comfy_json("/queue", {"delete": [prompt_id]})
            comfy_json("/interrupt", {"prompt_id": prompt_id})
            raise UserError("בוטל")
        try:
            entry = comfy_json("/history/" + prompt_id).get(prompt_id)
            lost = 0
        except (OSError, ValueError, UserError):
            entry, lost = None, lost + 1
            if lost > 30:
                raise UserError("החיבור ל־ComfyUI נותק. ייתכן שנגמר הזיכרון; נסה טיוטה מהירה.") from None
        if entry:
            status = entry.get("status", {})
            if status.get("status_str") == "error":
                message = next((m[1].get("exception_message", "") for m in status.get("messages", [])
                                if m[0] == "execution_error"), "")
                if "memory" in message.lower():
                    raise UserError("אין מספיק זיכרון גרפי. בחר טיוטה מהירה או פחות שניות, וסגור תוכנות אחרות.")
                raise UserError("ComfyUI נכשל: " + (message[:300] or "עבודה בוטלה"))
            files = [f for out in entry.get("outputs", {}).values() for value in out.values() if isinstance(value, list)
                     for f in value if isinstance(f, dict) and "filename" in f and f.get("type") == "output"]
            if files:
                query = urllib.parse.urlencode({k: files[0].get(k, "") for k in ("filename", "subfolder", "type")})
                name = f"{target_stem}_{uuid.uuid4().hex[:6]}{Path(files[0]['filename']).suffix}"
                with http(comfy_url() + "/api/view?" + query, timeout=120) as src, open(MEDIA / name, "wb") as dst:
                    shutil.copyfileobj(src, dst)
                return name
            if status.get("completed"):
                raise UserError("ComfyUI סיים בלי קובץ תוצאה")
        time.sleep(1)


# ---------------------------------------------------------------- jobs
def styles_for(scene):
    return STYLES if scene["kind"] == "photo" else {**STYLES, **FICTION_STYLES}


def photo_prompt(style, people):
    who = f" The people in the photo: {people}. Draw each of them exactly as described." if people else ""
    # Naming features here (glasses, grey hair) makes the model add them, so the wording stays general.
    return (f"Redraw this photo as a clearly illustrated picture in this style: {style}.{who} Every person becomes an "
            "illustrated character who is still recognizable: a woman stays a woman, a man stays a man, a child stays a child. "
            "Keep each person's own face shape, age, build, hairstyle and exact hair color, and everything they wear, exactly as "
            "in the photo. Add nothing that is not in the photo. Same poses, positions and number of people. Keep the same place "
            "and extend the background naturally to fill the frame. Heads fully visible. Not a photograph, no text.")


def illustrate(scene):
    names = need_models("image")
    style = styles_for(scene)[scene["style"]][1]
    extra = "" if scene["kind"] == "photo" else scene["desc"].strip()  # photos of people: fixed looks only
    if scene["kind"] == "photo":
        prompt = photo_prompt(style, extra)
        graph = image_graph(names, prompt, frame(STILL), random.getrandbits(48), upload_image(MEDIA / scene["photo"]))
    else:
        if not extra:
            raise UserError("כתוב תיאור לסצנה")
        graph = image_graph(names, f"{extra}. Fictional characters. Style: {style}. No text.", frame(STILL), random.getrandbits(48))
    name = run_graph(graph, scene["id"] + "_image")
    with lock:
        scene.update(image=name, clip="")


def animate(scene):
    # Only pictures made here are animated; an uploaded photo never reaches the video model.
    if not scene["image"]:
        raise UserError("קודם צור איור, ואז אפשר להנפיש אותו")
    engine = STATE["engine"]
    action = (scene["motion_text"].strip() if scene["kind"] != "photo" else "") or MOTIONS[scene["motion"]][1]
    prompt = f"{styles_for(scene)[scene['style']][1]}. {action}. {CAMERAS[scene['camera']][1]}. {DIRECTION}"
    if engine == "wan2gp":
        return animate_wan(scene, prompt)
    names = need_models(ENGINES[engine]["pack"])
    graph = video_graph(names, engine, prompt, frame(ENGINES[engine]["size"]), scene["seconds"], random.getrandbits(48),
                        upload_image(MEDIA / scene["image"]))
    keep_clip(scene, run_graph(graph, scene["id"] + "_clip"))


def progress(line):
    JOB["detail"] = line[:90]


def free_comfy():
    """ComfyUI keeps its models in the graphics memory; WanGP needs that memory."""
    try:
        http(comfy_url() + "/api/free", json.dumps({"unload_models": True, "free_memory": True}).encode(),
             {"Content-Type": "application/json"}).close()
    except (OSError, UserError):
        pass


def animate_wan(scene, prompt):
    free_comfy()
    name = f"{scene['id']}_clip_{uuid.uuid4().hex[:6]}.mp4"
    pro.animate(STATE["wan_dir"], MEDIA / scene["image"], prompt, NEGATIVE, frame(ENGINES["wan2gp"]["size"]), scene["seconds"],
                random.getrandbits(31), MEDIA / name, cancel, progress)
    keep_clip(scene, name)


def keep_clip(scene, name):
    """The raw clip counts as the result before the NVIDIA finish, so a failed finish loses nothing."""
    with lock:
        scene["clip"] = name
    if STATE["rtx"] and pro.rtx_ready():
        free_comfy()
        JOB.update(label=LABELS["finish"], detail="")
        better = f"{Path(name).stem}_rtx.mp4"
        pro.finish(STATE["wan_dir"], ffmpeg(), MEDIA / name, MEDIA / better, frame((1920, 1080)), cancel, progress)
        with lock:
            scene["clip"] = better


def professional(scene):
    """One click: the illustration if there is none yet, then the animation and the NVIDIA finish."""
    if not scene["image"]:
        JOB["label"] = LABELS["illustrate"]
        illustrate(scene)
        JOB["label"] = LABELS["animate"]
    animate(scene)


def ffmpeg():
    found = shutil.which("ffmpeg")
    if found:
        return found
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        raise UserError("חסר ffmpeg. סגור את החלון והפעל שוב את start.bat.") from None


def movie_command(exe, clips, music, size, look, target):
    width, height = size
    cmd, parts = [exe, "-y", "-v", "error"], []
    for index, clip in enumerate(clips):
        cmd += ["-i", str(clip)]
        parts.append(f"[{index}:v]scale={width}:{height}:force_original_aspect_ratio=increase:flags=lanczos,"
                     f"crop={width}:{height},setsar=1,fps=24,format=yuv420p[v{index}]")
    final = "".join(f"[v{i}]" for i in range(len(clips))) + f"concat=n={len(clips)}:v=1:a=0"
    if look == "film":
        final += ",eq=contrast=1.06:saturation=1.05,noise=alls=5:allf=t,vignette=PI/6"
        if width > height:
            bar = round((height - width / 2.39) / 2)
            final += f",drawbox=0:0:iw:{bar}:black:fill,drawbox=0:ih-{bar}:iw:{bar}:black:fill"
    parts.append(final + ",format=yuv420p[out]")
    if music:
        cmd += ["-stream_loop", "-1", "-i", str(music)]
    cmd += ["-filter_complex", ";".join(parts), "-map", "[out]"]
    if music:
        cmd += ["-map", f"{len(clips)}:a", "-c:a", "aac", "-b:a", "192k", "-shortest"]
    return cmd + ["-c:v", "libx264", "-crf", "18", "-preset", "medium", "-movflags", "+faststart", str(target)]


def make_movie():
    clips = [MEDIA / s["clip"] for s in STATE["scenes"] if s["clip"]]
    if not clips:
        raise UserError("אין עדיין סצנות מונפשות")
    name = f"movie_{time.strftime('%Y%m%d_%H%M%S')}.mp4"
    music = MEDIA / STATE["music"] if STATE["music"] else None
    cmd = movie_command(ffmpeg(), clips, music, frame((1920, 1080)), STATE["look"], MEDIA / name)
    result = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if result.returncode:
        raise UserError("יצירת הסרט נכשלה: " + result.stderr[-300:])
    with lock:
        STATE["movie"] = name


jobs = queue.Queue()
JOB = {"label": "", "started": 0, "error": "", "detail": ""}
LABELS = {"illustrate": "יוצר איור", "animate": "מנפיש", "movie": "מרכיב סרט", "pro": "הנפשה מקצועית", "finish": "גימור NVIDIA"}


def enqueue(kind, scene=None):
    if scene is not None:
        if scene["status"]:
            raise UserError("הסצנה כבר בעבודה")
        scene.update(status="queued", error="", need="", retry="")
    jobs.put((kind, scene))


def worker():
    while True:
        kind, scene = jobs.get()
        if cancel.is_set() and jobs.empty():
            cancel.clear()
        JOB.update(label=LABELS[kind], started=time.time(), error="", detail="")
        try:
            if scene is not None and scene not in STATE["scenes"]:
                continue
            if scene is not None:
                scene["status"] = "working"
            {"illustrate": illustrate, "animate": animate, "pro": professional}[kind](scene) if scene is not None else make_movie()
        except Exception as err:  # noqa: BLE001 - the worker must survive any failed job
            if not isinstance(err, (UserError, pro.ProError)):
                traceback.print_exc()
            text = str(err) or type(err).__name__
            if scene is not None:
                scene["error"] = text
                if isinstance(err, MissingModels):
                    scene.update(need=err.pack, retry=kind)
            else:
                JOB["error"] = text
        finally:
            cancel.clear()
            if scene is not None:
                scene["status"] = ""
            JOB.update(label="", detail="")
            save()


def cancel_all():
    while True:
        try:
            _, scene = jobs.get_nowait()
        except queue.Empty:
            break
        if scene is not None:
            scene["status"] = ""
    if JOB["label"]:
        cancel.set()


# ---------------------------------------------------------------- model download
DOWNLOAD = {"active": False, "file": "", "done": 0, "total": 0, "error": ""}


def fetch(url, target):
    """Download with resume; the file gets its real name only when complete."""
    target.parent.mkdir(parents=True, exist_ok=True)
    part = target.with_name(target.name + ".part")
    for attempt in range(12):
        have = part.stat().st_size if part.exists() else 0
        headers = {"User-Agent": "lmovie"}
        if have:
            headers["Range"] = f"bytes={have}-"
        try:
            with http(url, headers=headers, timeout=60) as reply:
                if have and reply.status != 206:
                    have = 0
                total = have + int(reply.headers.get("Content-Length") or 0)
                if shutil.disk_usage(target.parent).free < total - have + 10**9:
                    raise UserError("אין מספיק מקום פנוי בדיסק")
                DOWNLOAD.update(done=have, total=total)
                with open(part, "ab" if have else "wb") as out:
                    while chunk := reply.read(1 << 20):
                        out.write(chunk)
                        DOWNLOAD["done"] += len(chunk)
            if total and part.stat().st_size != total:
                raise OSError("incomplete download")
            replace(part, target)
            return
        except urllib.error.HTTPError as err:
            if err.code == 416:
                part.unlink(missing_ok=True)
            elif err.code in (401, 403):
                raise UserError(f"ההורדה דורשת אישור רישיון באתר: {url}") from None
            elif err.code == 404:
                raise UserError(f"הקובץ לא נמצא: {url}") from None
            error = err
        except OSError as err:
            error = err
        time.sleep(min(2 ** attempt, 20))
    raise UserError(f"ההורדה נכשלה: {error}")


def download_pack(pack):
    try:
        have = installed_models()
        for model in MODELS:
            if pack in model["pack"].split() and (model["dir"], model["file"]) not in have:
                target = models_folder(model["dir"]) / model["file"]
                if not target.exists():
                    DOWNLOAD.update(file=model["file"], done=0, total=0)
                    fetch(model["url"], target)
        have = installed_models()
        hidden = [m for m in MODELS if pack in m["pack"].split() and (m["dir"], m["file"]) not in have]
        if hidden:
            raise UserError(f"הקבצים נשמרו ב־{models_folder(hidden[0]['dir']).parent}, אבל ComfyUI לא רואה אותם. "
                            "הפעל אותו מחדש, או הדבק את תיקיית models שלו בהגדרות החיבור.")
        with lock:  # carry on with whatever was waiting for these models
            for scene in STATE["scenes"]:
                if scene["need"] == pack and not scene["status"]:
                    enqueue(scene["retry"], scene)
            save()
    except Exception as err:  # noqa: BLE001 - shown in the page
        if not isinstance(err, UserError):
            traceback.print_exc()
        DOWNLOAD["error"] = str(err) or type(err).__name__
    finally:
        DOWNLOAD.update(active=False, file="")


# ---------------------------------------------------------------- web
def public_state():
    comfy = dict(ok=False, url="", error="", missing={})
    try:
        have = installed_models(max_age=6)
        comfy.update(ok=True, url=comfy_url())
        for pack in ("image", "light", "quality"):
            comfy["missing"][pack] = [dict(file=m["file"], gb=m["gb"]) for m in MODELS
                                      if pack in m["pack"].split() and (m["dir"], m["file"]) not in have]
    except (UserError, OSError, ValueError) as err:
        comfy["error"] = str(err) if isinstance(err, UserError) else "אין תשובה מ־ComfyUI"
    with lock:
        return dict(state=STATE, comfy=comfy, download=DOWNLOAD, waiting=jobs.qsize(), pro=pro.status(STATE["wan_dir"]), installing=pro.INSTALL,
                    job={**JOB, "seconds": int(time.time() - JOB["started"]) if JOB["label"] else 0},
                    options=dict(styles={k: v[0] for k, v in STYLES.items()},
                                 fiction={k: v[0] for k, v in FICTION_STYLES.items()},
                                 motions={k: v[0] for k, v in MOTIONS.items()}, cameras={k: v[0] for k, v in CAMERAS.items()},
                                 engines={k: v["label"] for k, v in ENGINES.items()}))


def update_scene(body):
    scene = scene_by_id(body["id"])
    allowed = dict(style=styles_for(scene), motion=MOTIONS, camera=CAMERAS)
    for key, options in allowed.items():
        if key in body:
            if body[key] not in options:
                raise UserError("בחירה לא מוכרת")
            scene[key] = body[key]
    for key in ("desc", "motion_text"):
        if key in body:
            scene[key] = str(body[key])[:1500]
    if "seconds" in body:
        scene["seconds"] = max(2, min(5, int(body["seconds"])))


def update_settings(body):
    for key, options in dict(format=("wide", "tall"), engine=ENGINES, look=("film", "clean")).items():
        if key in body:
            if body[key] not in options:
                raise UserError("בחירה לא מוכרת")
            STATE[key] = body[key]
    if "comfy_url" in body:
        url = str(body["comfy_url"]).strip()
        if url and not re.fullmatch(r"http://(127\.0\.0\.1|localhost):\d{2,5}/?", url):
            raise UserError("הכתובת צריכה להיות מקומית, למשל http://127.0.0.1:8188")
        STATE["comfy_url"] = url
        _found["url"] = ""
    if "models_dir" in body:
        STATE["models_dir"] = str(body["models_dir"]).strip().strip('"')
    if "wan_dir" in body:
        STATE["wan_dir"] = str(body["wan_dir"]).strip().strip('"')
    if "rtx" in body:
        STATE["rtx"] = bool(body["rtx"])
    if body.get("music") == "":
        STATE["music"] = ""


def handle_action(path, body):
    if path == "/api/scene/new":
        new_scene("text")
    elif path == "/api/scene/update":
        update_scene(body)
    elif path == "/api/scene/remove":
        STATE["scenes"].remove(scene_by_id(body["id"]))
    elif path == "/api/scene/move":
        scenes, scene = STATE["scenes"], scene_by_id(body["id"])
        index = scenes.index(scene)
        scenes.insert(max(0, index + (1 if body.get("by", 0) > 0 else -1)), scenes.pop(index))
    elif path == "/api/settings":
        update_settings(body)
    elif path in ("/api/illustrate", "/api/animate", "/api/pro"):
        enqueue(path.rsplit("/", 1)[1], scene_by_id(body["id"]))
    elif path == "/api/movie":
        enqueue("movie")
    elif path == "/api/all":  # everything that is still missing, then the movie
        for scene in STATE["scenes"]:
            if not scene["clip"] and not scene["status"]:
                enqueue("pro", scene)
        enqueue("movie")
    elif path == "/api/install":
        pro.start_install(body.get("name"), STATE["wan_dir"])
    elif path == "/api/cancel":
        cancel_all()
    elif path == "/api/download":
        if DOWNLOAD["active"]:
            raise UserError("הורדה כבר פעילה")
        if body.get("pack") not in ("image", "light", "quality"):
            raise UserError("חבילה לא מוכרת")
        DOWNLOAD.update(active=True, error="")
        threading.Thread(target=download_pack, args=(body["pack"],), daemon=True).start()
    else:
        return False
    save()
    return True


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def reply(self, code, body, kind="application/json; charset=utf-8", extra=None):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        for key, value in {"Content-Type": kind, "Content-Length": str(len(body)), "Cache-Control": "no-store",
                           "X-Content-Type-Options": "nosniff", **(extra or {})}.items():
            self.send_header(key, value)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def local_only(self):
        """Refuse other web sites that try to reach this server through the browser."""
        host = self.headers.get("Host", "").rsplit(":", 1)[0]
        return host in ("127.0.0.1", "localhost")

    def do_GET(self):
        if not self.local_only():
            return self.reply(403, {"error": "local only"})
        path = urllib.parse.unquote(urllib.parse.urlsplit(self.path).path)
        if path == "/":
            return self.reply(200, (ROOT / "ui.html").read_bytes(), "text/html; charset=utf-8")
        if path == "/api/state":
            return self.reply(200, public_state())
        if path.startswith("/media/"):
            return self.media(path[7:])
        return self.reply(404, {"error": "not found"})

    def media(self, name):
        file = MEDIA / Path(name.replace("\\", "/")).name
        if not file.is_file():
            return self.reply(404, {"error": "not found"})
        size, start, code, extra = file.stat().st_size, 0, 200, {"Accept-Ranges": "bytes"}
        end = size - 1
        match = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))
        if match and int(match[1]) < size:
            start, end, code = int(match[1]), min(int(match[2] or end), end), 206
            extra["Content-Range"] = f"bytes {start}-{end}/{size}"
        with open(file, "rb") as src:
            src.seek(start)
            self.reply(code, src.read(end - start + 1), MIME.get(file.suffix.lower(), "application/octet-stream"), extra)

    def do_POST(self):
        length = int(self.headers.get("Content-Length") or 0)
        if not self.local_only() or self.headers.get("X-LMovie") != "1" or length > MAX_UPLOAD:
            self.close_connection = True
            return self.reply(403, {"error": "הבקשה נדחתה"})
        raw = self.rfile.read(length)
        path = urllib.parse.urlsplit(self.path).path
        try:
            if path == "/api/photo":
                if raw[:3] != b"\xff\xd8\xff":
                    raise UserError("הקובץ אינו תמונה תקינה")
                name = f"photo_{uuid.uuid4().hex[:8]}.jpg"
                (MEDIA / name).write_bytes(raw)
                new_scene("photo", name)
            elif path == "/api/music":
                suffix = Path(urllib.parse.unquote(self.headers.get("X-Name", ""))).suffix.lower()
                if suffix not in (".mp3", ".wav", ".m4a", ".ogg", ".flac"):
                    raise UserError("סוג קובץ מוזיקה לא נתמך")
                STATE["music"] = f"music_{uuid.uuid4().hex[:8]}{suffix}"
                (MEDIA / STATE["music"]).write_bytes(raw)
                save()
            else:
                with lock:
                    if not handle_action(path, json.loads(raw or b"{}")):
                        return self.reply(404, {"error": "not found"})
            return self.reply(200, {"ok": True})
        except (UserError, pro.ProError) as err:
            return self.reply(400, {"error": str(err)})
        except (KeyError, ValueError, TypeError) as err:
            return self.reply(400, {"error": f"בקשה לא תקינה: {err}"})


class Server(ThreadingHTTPServer):
    def handle_error(self, request, client_address):
        # Browsers drop video requests all the time; only real faults are worth printing.
        if not isinstance(sys.exc_info()[1], ConnectionError):
            super().handle_error(request, client_address)


def serve(open_browser=True):
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(errors="replace")  # Hebrew must not crash an old Windows console
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        sys.exit(f"Port {PORT} is busy. LMOVIE may already be open: http://127.0.0.1:{PORT}")
    threading.Thread(target=worker, daemon=True).start()
    address = f"http://127.0.0.1:{PORT}"
    print(f"LMOVIE is running: {address}\nKeep this window open. Close it to stop.")
    if open_browser:
        threading.Timer(0.8, webbrowser.open, [address]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


def command_line():
    parser = argparse.ArgumentParser(description="LMOVIE")
    sub = parser.add_subparsers(dest="cmd")
    sub.add_parser("serve").add_argument("--no-browser", action="store_true")
    sub.add_parser("check", help="show whether ComfyUI and the models are ready")
    make = sub.add_parser("make", help="one photo or description -> one animated clip")
    source = make.add_mutually_exclusive_group(required=True)
    source.add_argument("--photo", help="JPG or PNG; people in it become illustrated characters")
    source.add_argument("--text", help="description of a fictional scene")
    make.add_argument("--people", default="", help="who is in the photo, in English; improves likeness")
    make.add_argument("--style", default="human", choices=[*STYLES, *FICTION_STYLES])
    make.add_argument("--motion", default="alive", choices=list(MOTIONS))
    make.add_argument("--motion-text", default="")
    make.add_argument("--camera", default="in", choices=list(CAMERAS))
    make.add_argument("--seconds", type=int, default=3, choices=range(2, 6))
    make.add_argument("--image-only", action="store_true")
    args = parser.parse_args()
    if args.cmd in (None, "serve"):
        return serve(not getattr(args, "no_browser", False))
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    try:
        if args.cmd == "check":
            info = public_state()["comfy"]
            print(json.dumps(info, ensure_ascii=False, indent=1))
            return None
        scene = dict(id=uuid.uuid4().hex[:8], kind="text", photo="", desc=args.text or args.people, style=args.style, motion=args.motion,
                     motion_text=args.motion_text, camera=args.camera, seconds=args.seconds, image="", clip="")
        if args.photo:
            source = Path(args.photo)
            if source.suffix.lower() not in (".jpg", ".jpeg", ".png") or not source.is_file():
                raise UserError("צריך קובץ JPG או PNG קיים")
            scene.update(kind="photo", photo=f"photo_{scene['id']}{source.suffix.lower()}")
            shutil.copy(source, MEDIA / scene["photo"])
        if args.style not in styles_for(scene):
            raise UserError("הסגנון הזה זמין רק לדמויות בדיוניות מתיאור כתוב")
        illustrate(scene)
        print("image:", MEDIA / scene["image"])
        if not args.image_only:
            animate(scene)
            print("clip:", MEDIA / scene["clip"])
    except MissingModels as err:
        sys.exit(f"{err}\nפתח את LMOVIE ולחץ על הורדת המודלים.")
    except (UserError, pro.ProError) as err:
        sys.exit(str(err))
    return None


if __name__ == "__main__":
    command_line()
