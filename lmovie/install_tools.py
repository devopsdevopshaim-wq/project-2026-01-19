"""Installs yt-dlp, editly and video-use inside the LMOVIE folder. Changes nothing else on the computer."""
import hashlib
import os
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
TOOLS = ROOT / "tools"
SKILL = ROOT / ".claude" / "skills" / "video-use"
# editly's native parts have ready-made Windows files for Node 20, not for newer versions.
NODE = "node-v20.20.2-win-x64"
NODE_SHA = "dc3700fdd57a63eedb8fd7e3c7baaa32e6a740a1b904167ff4204bc68ed8bf77"
EDITLY = "editly@0.15.0-rc.1"
FFMPEG = "https://github.com/yt-dlp/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip"
VIDEO_USE = "43cfc566833548093455c9d4a46bd69913b7e552"  # reviewed version


def get_zip(url, target, sha=""):
    """Download and unpack a zip whose content sits in one top folder; target appears only when complete."""
    TOOLS.mkdir(exist_ok=True)
    pack, temp = TOOLS / "download.zip", TOOLS / "unpack"
    shutil.rmtree(temp, ignore_errors=True)
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "lmovie"}), timeout=60) as src:
        with open(pack, "wb") as dst:
            shutil.copyfileobj(src, dst, 1 << 20)
    if sha and hashlib.sha256(pack.read_bytes()).hexdigest() != sha:
        raise RuntimeError("the downloaded file does not match its checksum: " + url)
    with zipfile.ZipFile(pack) as archive:
        archive.extractall(temp)
    pack.unlink()
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(next(temp.iterdir()), target)
    temp.rmdir()


def run(*command, cwd=None, env=None):
    subprocess.run([str(part) for part in command], cwd=cwd, env=env, check=True)


def pip(*packages):
    run(sys.executable, "-m", "pip", "install", "--quiet", *packages)


def ffmpeg():
    if not (TOOLS / "ffmpeg" / "bin" / "ffprobe.exe").exists():
        get_zip(FFMPEG, TOOLS / "ffmpeg")


def ytdlp():
    pip("--upgrade", "yt-dlp[default]")


def video_use():
    if not (SKILL / "SKILL.md").exists():
        get_zip(f"https://github.com/browser-use/video-use/archive/{VIDEO_USE}.zip", SKILL)
    if not (SKILL / ".env").exists():
        shutil.copy(SKILL / ".env.example", SKILL / ".env")
    pip("requests", "librosa", "matplotlib", "pillow", "numpy")


def editly():
    node = TOOLS / "node"
    if not (node / "node.exe").exists():
        get_zip(f"https://nodejs.org/dist/v20.20.2/{NODE}.zip", node, NODE_SHA)
    home = TOOLS / "editly"
    home.mkdir(exist_ok=True)
    (home / "package.json").write_text('{"private": true}', "utf-8")
    env = {**os.environ, "PATH": str(node) + os.pathsep + os.environ["PATH"]}
    run(node / "node.exe", node / "node_modules" / "npm" / "bin" / "npm-cli.js", "install", "--no-audit", "--no-fund", EDITLY,
        cwd=home, env=env)


def main():
    failed = []
    for name, step in (("ffmpeg", ffmpeg), ("yt-dlp", ytdlp), ("video-use", video_use), ("editly", editly)):
        print(f"Installing {name}...", flush=True)
        try:
            step()
            print(f"  {name}: OK", flush=True)
        except Exception as err:  # noqa: BLE001 - one failed tool must not stop the others
            failed.append(name)
            print(f"  {name}: FAILED - {err}", flush=True)
    print("\nFailed: " + ", ".join(failed) + ". Run install-skills.bat again." if failed
          else "\nAll tools are ready. They open with tools-shell.bat")
    return bool(failed)


if __name__ == "__main__":
    sys.exit(main())
