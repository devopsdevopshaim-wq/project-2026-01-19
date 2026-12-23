"""Installs the video skills and Claude Code plugins next to this file, for Claude Code opened in this folder.

Video skills are downloaded from their own GitHub pages, each at the version that was reviewed.
Plugins are installed with the `claude` command. Nothing is installed for other folders on the computer.
"""
import io
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent
SKILLS = ROOT / ".claude" / "skills"
PROJECTS = ROOT / "projects"

# repository, reviewed commit, {folder in the repository: skill name}. "*" = every folder inside.
VIDEO = [
    ("kajisho5/ffmpeg-skill", "6e452fe4f3f1d15787a02c061e4a7736bf1fa2b6", {"": "ffmpeg-skill"}),
    ("remotion-dev/skills", "2d814248b8204fd4ee081ec67a8d334f020a3b88", {"skills/*": ""}),
    ("Vincentwei1021/video-shotcraft", "91678a4e27c034be1143b043f92bb5b7b56951ed", {"": "video-shotcraft"}),
    ("mromidev/claude-animated-shorts", "e3b817b6afc6cd413466d43f11ba31209e034bbf", {"": "cartoon-3d-short"}),
    ("Vincentwei1021/anything2explainer", "107d6dc8d94584129e8c3c6fb2ae57b88d959ae9", {"": "anything2explainer"}),
    ("bangtutorial/bang-motion", "c1aa65e921c970d858705fcb4a53a8294d1a4131", {"": "bang-motion"}),
    ("Vincentwei1021/video-talkcraft", "0ff1699cdf63a4936cc816192771ba11c37a1c61", {"": "video-talkcraft"}),
]
# Not needed to run a skill; some of it would even be read as extra skills.
SKIP = {"site", "tests", ".github", ".claude", ".git", "publish"}
HYPERFRAMES = ("heygen-com/hyperframes", "0893f0af047c34b04ab274dd30bd582482f41f52")
# Complete projects that are opened in their own folder.
FULL = [
    ("OpenMontageInc/OpenMontage", "4daa0566053be270ee6109dee0b0c940bcce7301"),
    ("nateherkai/herk-edit-kit", "10511e5af86fc47756ea89803b397422e2d89284"),
]
PLUGINS = [
    ("obra/superpowers", ["superpowers@superpowers-dev"]),
    ("nextlevelbuilder/ui-ux-pro-max-skill", ["ui-ux-pro-max@ui-ux-pro-max-skill"]),
    ("upstash/context7", ["context7@context7-marketplace"]),
    ("coreyhaines31/marketingskills", ["marketing-skills@marketingskills"]),
    ("wshobson/agents", ["motion-design@claude-code-workflows", "content-marketing@claude-code-workflows"]),
    ("AgriciDaniel/claude-seo", ["claude-seo@agricidaniel-claude-seo"]),
    ("eyaltoledano/claude-task-master", ["taskmaster@taskmaster"]),
]
MEMORY = ("thedotmack/claude-mem", ["claude-mem@thedotmack"])


def download(url):
    for attempt in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "lmovie"}), timeout=60) as reply:
                return reply.read()
        except OSError:
            if attempt == 3:
                raise
    return b""


def write(base, relative, data):
    target = base / relative
    if not target.resolve().is_relative_to(base.resolve()):
        raise ValueError("unsafe path in archive: " + str(relative))
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(data)


def place(base, files):
    """Write {relative path: bytes getter} to a new folder and swap it in only when it is complete."""
    temp = base.with_name(base.name + ".new")
    shutil.rmtree(temp, ignore_errors=True)
    for relative, read in files.items():
        write(temp, relative, read())
    shutil.rmtree(base, ignore_errors=True)
    temp.rename(base)


def archive(repo, commit):
    pack = zipfile.ZipFile(io.BytesIO(download(f"https://codeload.github.com/{repo}/zip/{commit}")))
    names = {n.split("/", 1)[1]: n for n in pack.namelist() if not n.endswith("/")}
    return pack, names


def video_skill(repo, commit, folders):
    pack, names = archive(repo, commit)
    groups = {}
    for path, full in names.items():
        parts = PurePosixPath(path).parts
        for source, skill in folders.items():
            if source.endswith("/*"):
                top = source[:-2]
                if parts[0] == top and len(parts) > 2:
                    groups.setdefault(parts[1], {})["/".join(parts[2:])] = full
            elif parts[0] not in SKIP:
                groups.setdefault(skill, {})[path] = full
    for skill, files in groups.items():
        place(SKILLS / skill, {rel: (lambda n=full: pack.read(n)) for rel, full in files.items()})
    return len(groups)


def hyperframes():
    """The repository is over 300 MB, so only the skill files are downloaded."""
    repo, commit = HYPERFRAMES
    paths = (ROOT / "hyperframes.files").read_text("utf-8").split("\n")
    paths = [p for p in paths if p]
    with ThreadPoolExecutor(12) as pool:
        bodies = list(pool.map(lambda p: download(f"https://raw.githubusercontent.com/{repo}/{commit}/{p}"), paths))
    files = dict(zip(paths, bodies))
    folders = {str(PurePosixPath(p).parent) for p in paths if p.endswith("/SKILL.md")}
    for folder in folders:
        place(SKILLS / PurePosixPath(folder).name,
              {p[len(folder) + 1:]: (lambda b=body: b) for p, body in files.items() if p.startswith(folder + "/")})
    return len(folders)


def project(repo, commit):
    base = PROJECTS / repo.split("/")[1]
    if base.exists():
        return  # the user may already have videos in it
    pack, names = archive(repo, commit)
    place(base, {rel: (lambda n=full: pack.read(n)) for rel, full in names.items()})


def claude(*args):
    done = subprocess.run([shutil.which("claude"), "plugin", *args], cwd=ROOT, capture_output=True, text=True,
                          encoding="utf-8", errors="replace", stdin=subprocess.DEVNULL, timeout=600)
    if done.returncode:
        raise RuntimeError((done.stderr or done.stdout).strip().splitlines()[-1][:300])


def plugin(repo, names):
    claude("marketplace", "add", repo, "--scope", "project")
    for name in names:
        claude("install", name, "--scope", "project")


def ask_memory():
    print("\nclaude-mem records what you do in Claude Code and brings it back in later sessions.\n"
          "It runs in the background on every action, sends anonymous usage statistics by default\n"
          "and updates itself. The other tools work without it.")
    try:
        return input("Install claude-mem? [y/N] ").strip().lower() == "y"
    except EOFError:
        return False


def main():
    failed = []

    def step(name, action, *args):
        print(f"  {name} ... ", end="", flush=True)
        try:
            action(*args)
            print("OK", flush=True)
        except Exception as err:  # noqa: BLE001 - one failure must not stop the rest
            failed.append(name)
            print("FAILED:", str(err).encode("ascii", "replace").decode(), flush=True)

    SKILLS.mkdir(parents=True, exist_ok=True)
    PROJECTS.mkdir(exist_ok=True)
    print("Video skills:")
    step("hyperframes", hyperframes)
    for repo, commit, folders in VIDEO:
        step(repo.split("/")[1], video_skill, repo, commit, folders)
    print("Complete projects:")
    for repo, commit in FULL:
        step(repo.split("/")[1], project, repo, commit)
    print("Claude Code plugins:")
    missing = [name for name in ("claude", "git") if not shutil.which(name)]
    if missing:
        print(f"  Skipped: {' and '.join(missing)} not found on this computer. Install, then run install-skills.bat again.\n"
              "  Claude Code: https://code.claude.com/docs/en/setup     Git: https://git-scm.com/download/win")
        failed.append("plugins")
    else:
        for repo, names in PLUGINS:
            step(repo.split("/")[1], plugin, repo, names)
        if "--no-questions" not in sys.argv and ask_memory():
            step("claude-mem", plugin, *MEMORY)
    print("\nNot installed: " + ", ".join(failed) if failed else "\nAll skills are installed.")
    return bool(failed)


if __name__ == "__main__":
    sys.exit(main())
