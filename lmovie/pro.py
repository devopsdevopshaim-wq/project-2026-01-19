"""Professional animation tools of LMOVIE: WanGP (Wan2GP) as the animation engine, NVIDIA RTX Video as the finish, Blender for 3D.

WanGP is a separate program by DeepBeepMeep (WanGP Community License). LMOVIE does not include it; it runs the copy
installed on this computer. Run this file directly to install what is missing.
"""
import json
import os
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NVIDIA = ROOT / "nvidia"
WINDOWS = os.name == "nt"
NOWIN = 0x08000000 if WINDOWS else 0
REPO = "https://github.com/deepbeepmeep/Wan2GP.git"
MODEL = "ti2v_2_2_fastwan"  # Wan 2.2 5B FastWan: 3 steps, fits 6GB
INSTALL = {"name": "", "error": ""}


class ProError(Exception):
    """A problem to show the user as is."""


# ---------------------------------------------------------------- finding what is installed
def wan_root(chosen=""):
    home = Path.home()
    places = [chosen, os.environ.get("WAN2GP_DIR", "")] if chosen else [os.environ.get("WAN2GP_DIR", "")]
    if not chosen:
        for base in (home, home / "Desktop", home / "Documents", home / "Downloads", Path("C:/"), Path("D:/"), Path("C:/AI"), Path("D:/AI")):
            places += [base / "Wan2GP", base / "WanGP"]
        places += [Path("C:/pinokio/api/wan.git/app"), Path("C:/pinokio/api/wan2gp.git/app")]
    return next((Path(p) for p in places if p and (Path(p) / "wgp.py").is_file()), None)


def wan_python(root):
    """The Python that WanGP itself uses: the active one in envs.json, or an environment folder beside wgp.py."""
    folders = []
    try:
        saved = json.loads((root / "envs.json").read_text("utf-8"))
        active = saved.get("envs", {}).get(saved.get("active"), {})
        if active.get("path"):
            folders.append(root / active["path"])
    except (OSError, ValueError, AttributeError):
        pass
    folders += [root / name for name in ("venv", ".venv", "env", "env_uv")]
    folders += [Path.home() / kind / "envs" / "wan2gp" for kind in ("miniconda3", "anaconda3")]
    names = ("Scripts/python.exe", "python.exe") if WINDOWS else ("bin/python",)
    return next((folder / name for folder in folders for name in names if (folder / name).is_file()), None)


def wan(chosen=""):
    root = wan_root(chosen)
    if not root:
        raise ProError("Wan2GP לא נמצא. הדבק את התיקייה שלו בהגדרות החיבור, למשל C:\\Users\\user\\Wan2GP, או לחץ על התקנה.")
    python = wan_python(root)
    if not python:
        raise ProError(f"Wan2GP נמצא ב־{root}, אבל סביבת Python שלו חסרה. הפעל שם את scripts\\install.bat.")
    return root, python


def rtx_ready():
    return (NVIDIA / "nvvfx").is_dir()


def blender():
    """The Blender helper of the Lmovie editor; not available when the studio runs on its own."""
    try:
        import b3d
        return b3d
    except ImportError:
        return None


def status(chosen=""):
    try:
        found = dict(ok=True, text=str(wan(chosen)[0]))
    except ProError as err:
        found = dict(ok=False, text=str(err))
    tools = dict(wan2gp=found, nvidia=dict(ok=rtx_ready(), text=""))
    helper = blender()
    if helper:
        # Only looks for the file here: starting Blender to ask its version is too slow for a page that refreshes.
        tools["blender"] = dict(ok=bool(helper._candidates(None)), text="")
    return tools


# ---------------------------------------------------------------- running
def stop(process):
    """Stops the program this module started, with the programs it started itself."""
    if WINDOWS:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(process.pid)], capture_output=True, creationflags=NOWIN)
    else:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass
    process.wait()


def run(command, cwd, cancel, progress, env=None, limit=3600):
    """Runs a program, passes on its progress lines and returns its exit code and output."""
    process = subprocess.Popen([str(part) for part in command], cwd=cwd, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT, env={**os.environ, "PYTHONUTF8": "1", "PYTHONUNBUFFERED": "1", **(env or {})},
                               creationflags=NOWIN, start_new_session=not WINDOWS)
    text = bytearray()

    def read():
        while data := process.stdout.read1(4096):
            text.extend(data)
            last = re.split(r"[\r\n]+", bytes(text[-600:]).decode("utf-8", "replace").strip())[-1].strip()
            if last:
                progress(last)
    reader = threading.Thread(target=read, daemon=True)
    reader.start()
    end = time.time() + limit
    while process.poll() is None:
        if cancel.is_set() or time.time() > end:
            stop(process)
            raise ProError("בוטל" if cancel.is_set() else "הפעולה נמשכה יותר משעה ונעצרה")
        time.sleep(0.3)
    reader.join(5)
    return process.returncode, bytes(text).decode("utf-8", "replace")


def explain(output):
    low = output.lower()
    if "out of memory" in low or "outofmemory" in low:
        return "אין מספיק זיכרון גרפי. סגור את החלון של Wan2GP ותוכנות אחרות, או בחר פחות שניות."
    if "driver" in low and "cuda" in low:
        return "דרייבר NVIDIA ישן מדי ל־Wan2GP. עדכן אותו מאתר NVIDIA והפעל מחדש את המחשב."
    errors = [row.strip() for row in output.splitlines() if "error" in row.lower() or "[SKIP]" in row]
    return (errors[-1] if errors else output.strip()[-300:])[:300] or "סיבה לא ידועה"


def animate(chosen, picture, prompt, negative, size, seconds, seed, target, cancel, progress):
    """An illustration -> a clip, made by the WanGP installed on this computer, without opening its window."""
    root, python = wan(chosen)
    with tempfile.TemporaryDirectory(prefix="lmovie_") as work:
        out = Path(work) / "out"
        out.mkdir()
        settings = dict(model_type=MODEL, prompt=prompt, negative_prompt=negative, resolution=f"{size[0]}x{size[1]}",
                        video_length=seconds * 24 + 1, num_inference_steps=3, guidance_scale=1, flow_shift=3,
                        seed=seed % 2**31, repeat_generation=1, image_start=str(picture))
        (Path(work) / "scene.json").write_text(json.dumps(settings), "utf-8")
        code, output = run([python, "wgp.py", "--process", Path(work) / "scene.json", "--output-dir", out], root, cancel, progress)
        clips = sorted(out.rglob("*.mp4"), key=lambda file: file.stat().st_mtime)
        if code or not clips:
            print(output[-4000:], file=sys.stderr)
            raise ProError("Wan2GP נכשל: " + explain(output))
        shutil.move(clips[-1], target)


def finish(chosen, ffmpeg, source, target, size, cancel, progress):
    """NVIDIA RTX Video: full HD, and in-between frames for clips under 20 frames per second."""
    _, python = wan(chosen)
    code, output = run([python, ROOT / "rtx.py", ffmpeg, source, target, *size], ROOT, cancel, progress,
                       env={"PYTHONPATH": str(NVIDIA)}, limit=900)
    if code or not Path(target).is_file():
        print(output[-4000:], file=sys.stderr)
        Path(target).unlink(missing_ok=True)
        raise ProError("הגימור של NVIDIA נכשל: " + explain(output))


# ---------------------------------------------------------------- installing
def install_nvidia(chosen=""):
    _, python = wan(chosen)
    version = subprocess.run([python, "-c", "import sys;print('%d.%d'%sys.version_info[:2])"], capture_output=True, text=True,
                             creationflags=NOWIN, check=True).stdout.strip()
    fresh = NVIDIA.with_name("nvidia_new")
    shutil.rmtree(fresh, ignore_errors=True)
    done = subprocess.run([sys.executable, "-m", "pip", "install", "--disable-pip-version-check", "--no-deps", "--only-binary=:all:",
                           "--python-version", version, "--target", str(fresh), "--index-url", "https://pypi.nvidia.com",
                           "nvidia-vfx>=0.2"], capture_output=True, text=True, encoding="utf-8", errors="replace", creationflags=NOWIN)
    if done.returncode or not (fresh / "nvvfx").is_dir():
        shutil.rmtree(fresh, ignore_errors=True)
        raise ProError("התקנת NVIDIA RTX Video נכשלה: " + (done.stderr or done.stdout).strip()[-300:])
    shutil.rmtree(NVIDIA, ignore_errors=True)
    fresh.rename(NVIDIA)


def install_wan2gp(chosen=""):
    """Downloads WanGP and opens its own installer in a window; nothing happens when it is already here."""
    if wan_root(chosen):
        wan(chosen)
        return
    if not WINDOWS or not shutil.which("git"):
        raise ProError("כדי להתקין את Wan2GP צריך קודם Git: https://git-scm.com/download/win")
    root = Path.home() / "Wan2GP"
    done = subprocess.run(["git", "clone", "--depth", "1", REPO, str(root)], capture_output=True, text=True, encoding="utf-8",
                          errors="replace", creationflags=NOWIN)
    if done.returncode:
        raise ProError("ההורדה של Wan2GP נכשלה: " + done.stderr.strip()[-300:])
    subprocess.Popen(["cmd", "/c", str(root / "scripts" / "install.bat")], cwd=root, creationflags=0x10)  # its own console window


def install_blender(chosen=""):
    helper = blender()
    if helper is None:
        raise ProError("Blender מותקן דרך לשונית ה־3D של העורך")
    if helper._candidates(None):
        return
    try:
        helper.install()
    except RuntimeError as err:
        raise ProError(str(err)) from None
    time.sleep(1)
    while helper.INSTALL["state"] == "running":
        time.sleep(1)
    if helper.INSTALL["state"] == "error":
        raise ProError(helper.INSTALL["msg"])


INSTALLERS = {"wan2gp": install_wan2gp, "nvidia": install_nvidia, "blender": install_blender}


def start_install(name, chosen=""):
    if name not in INSTALLERS:
        raise ProError("רכיב לא מוכר")
    if INSTALL["name"]:
        raise ProError("התקנה כבר פעילה")
    INSTALL.update(name=name, error="")

    def work():
        try:
            INSTALLERS[name](chosen)
        except Exception as err:  # noqa: BLE001 - shown in the page
            INSTALL["error"] = str(err) or type(err).__name__
        finally:
            INSTALL["name"] = ""
    threading.Thread(target=work, daemon=True).start()


def main():
    sys.path.insert(0, str(ROOT.parent))  # b3d.py of the editor
    chosen = ""
    try:
        chosen = json.loads((ROOT / "data" / "project.json").read_text("utf-8")).get("wan_dir", "")
    except (OSError, ValueError):
        pass
    failed = False
    for name, title in (("wan2gp", "Wan2GP"), ("nvidia", "NVIDIA RTX Video"), ("blender", "Blender")):
        if name == "nvidia" and rtx_ready():
            print(f"{title}: OK", flush=True)
            continue
        print(f"{title}...", flush=True)
        try:
            INSTALLERS[name](chosen)
            print(f"  {title}: OK", flush=True)
        except Exception as err:  # noqa: BLE001 - one failed part must not stop the others
            failed = True
            print(f"  {title}: {err}", flush=True)
    return failed


if __name__ == "__main__":
    sys.exit(main())
