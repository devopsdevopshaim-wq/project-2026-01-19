"""Connects the LMOVIE illustration studio (lmovie.py) to the Lmovie editor server.

People in photos are never animated as photos: they are first redrawn as illustrated characters,
and only the illustration is animated.
"""
import base64
import os
import random
import subprocess
import sys
import threading
import uuid
from pathlib import Path

HERE = Path(__file__).resolve().parent
PORT = int(os.environ.get("LM_STUDIO_PORT", "8766"))
os.environ["LMOVIE_PORT"] = str(PORT)
sys.path.insert(0, str(HERE / "studio-ai"))
import lmovie  # noqa: E402
import localai  # noqa: E402

NOWIN = 0x08000000 if os.name == "nt" else 0
NO_PEOPLE = ("scene", "pspin", "ppush", "plight")
KEEP = (" Keep the same illustrated characters, art style, clothing and background as in the picture. It stays a clearly"
        " illustrated animation, never photorealistic. Natural smooth motion, no morphing of faces, no extra people, no text.")
_server, _guard = None, threading.Lock()


def _start_engine():
    """Use the ComfyUI that is already open; otherwise start the one Lmovie installed, if there is one."""
    try:
        return lmovie.comfy_url()
    except lmovie.UserError:
        if not localai.comfy_ok():
            raise
    localai.start_server()
    return lmovie.comfy_url()


def open_studio():
    global _server
    with _guard:
        if _server is None:
            _server = lmovie.Server(("127.0.0.1", PORT), lmovie.Handler)
            threading.Thread(target=lmovie.worker, daemon=True).start()
            threading.Thread(target=_server.serve_forever, daemon=True).start()
    threading.Thread(target=_quietly, args=(_start_engine,), daemon=True).start()
    return f"http://127.0.0.1:{PORT}/"


def _quietly(action):
    try:
        action()
    except Exception as err:  # noqa: BLE001 - the studio page itself shows that ComfyUI is closed
        print("illus:", err)


def busy():
    return bool(lmovie.JOB["label"]) or not lmovie.jobs.empty() or lmovie.DOWNLOAD["active"]


def items():
    found = []
    for number, scene in enumerate(lmovie.STATE["scenes"], 1):
        name = scene["clip"] or scene["image"]
        if name:
            found.append({"file": name, "name": f"איור {number}", "video": bool(scene["clip"])})
    return found


def media(name):
    path = lmovie.MEDIA / Path(name).name
    return path if path.is_file() and any(path.name in (s["clip"], s["image"]) for s in lmovie.STATE["scenes"]) else None


def make(body):
    """A photo from the editor becomes a new studio scene; returns its id."""
    raw = base64.b64decode(str(body.get("img", "")).split(",", 1)[-1])
    if raw[:3] != b"\xff\xd8\xff":
        raise ValueError("הקובץ אינו תמונה תקינה")
    open_studio()
    name = f"photo_{uuid.uuid4().hex[:8]}.jpg"
    (lmovie.MEDIA / name).write_bytes(raw)
    created = lmovie.new_scene("photo", name)
    lmovie.update_scene(dict(id=created["id"], style=body.get("style", "human"), motion=body.get("motion", "alive"),
                             camera="still", desc=body.get("desc", "")))
    lmovie.update_settings({"format": "tall" if body.get("tall") else "wide"})
    lmovie.save()
    return created["id"]


def _find(scene_id):
    return next((s for s in lmovie.STATE["scenes"] if s["id"] == scene_id), None)


def scene(scene_id):
    found = _find(scene_id)
    if not found:
        return None
    # while a scene is at work its clip may still be the raw one, before the NVIDIA finish
    return {key: found[key] for key in ("status", "error", "need", "image")} | {"clip": "" if found["status"] else found["clip"]}


def run(scene_id):
    """The next step of a scene: the illustration first, then its animation."""
    open_studio()
    found = _find(scene_id)
    if found is None:
        raise ValueError("הסצנה נמחקה מהסטודיו")
    lmovie.enqueue("animate" if found["image"] else "illustrate", found)


def _thumb(path):
    done = subprocess.run([lmovie.ffmpeg(), "-v", "error", "-i", str(path), "-vf", "scale=24:24,format=rgb24", "-frames:v", "1",
                           "-f", "rawvideo", "-"], capture_output=True, creationflags=NOWIN, timeout=60)
    return done.stdout


def _already_illustrated(path):
    small = _thumb(path)
    for old in lmovie.MEDIA.glob("*_image_*"):
        other = _thumb(old)
        if small and len(small) == len(other) and sum(abs(a - b) for a, b in zip(small, other)) / len(small) < 6:
            return True
    return False


def needs_illustration(job):
    return job.get("preset") not in NO_PEOPLE or bool((job.get("text") or "").strip())


def illustrate(path, width, height):
    """Photo file -> new illustrated picture file. A picture this studio drew is returned as it is."""
    path = Path(path)
    if _already_illustrated(path):
        return path
    _start_engine()
    names = lmovie.need_models("image")
    scale = (590000 / (width * height)) ** 0.5
    size = tuple(max(256, round(side * scale / 16) * 16) for side in (width, height))
    prompt = lmovie.photo_prompt(lmovie.STYLES["human"][1], "")
    graph = lmovie.image_graph(names, prompt, size, random.getrandbits(48), lmovie.upload_image(path))
    return lmovie.MEDIA / lmovie.run_graph(graph, "editor_image_" + uuid.uuid4().hex[:4])


def prepare(job):
    """Called before every AI animation of the editor: people become illustrated characters first."""
    if not needs_illustration(job):
        return
    job["state"] = "illustrate"
    for key in ("img", "img2"):
        if job.get(key):
            picture = illustrate(job[key], job["w"], job["h"])
            if picture != Path(job[key]):
                subprocess.run([lmovie.ffmpeg(), "-y", "-v", "error", "-i", str(picture), "-vf",
                                f"scale={job['w']}:{job['h']}:force_original_aspect_ratio=increase,crop={job['w']}:{job['h']}",
                                "-q:v", "2", str(job[key])], check=True, creationflags=NOWIN, timeout=120)


def animation_prompt(text):
    for old, new in (("in the photo", "in the picture"), ("like real video of them", "like a finished animated film"),
                     ("as if filmed a moment after the photo was taken", "as in an animated film"),
                     ("The people", "The illustrated characters"), ("The person", "The illustrated character"),
                     ("the people", "the illustrated characters")):
        text = text.replace(old, new)
    return text + KEEP


def message(err):
    if isinstance(err, lmovie.MissingModels):
        return "כדי להנפיש אנשים צריך להוריד פעם אחת את מודל האיור: כפתור '🎨 סטודיו איורים' למעלה, ואז 'הורד מודלים'."
    return str(err) or type(err).__name__
