"""User data: settings (AI keys) and saved designs, in %APPDATA%\\PCBForge (Windows) or ~/.pcbforge."""
from __future__ import annotations
import json
import os


def data_dir() -> str:
    base = os.environ.get("APPDATA") or os.path.expanduser("~")
    d = os.path.join(base, "PCBForge" if os.environ.get("APPDATA") else ".pcbforge")
    d = os.environ.get("PCBFORGE_HOME", d)
    os.makedirs(d, exist_ok=True)
    return d


def _path(name):
    return os.path.join(data_dir(), name)


def _read(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def load(name: str, default):
    """A missing file gives the default. A damaged file is never treated as empty (the next save would
    overwrite everything): it is moved aside as <name>.damaged-<time> and the previous copy (<name>.bak)
    is used instead."""
    path = _path(name)
    try:
        return _read(path)
    except FileNotFoundError:
        return default
    except (OSError, ValueError):
        import time
        try:
            os.replace(path, f"{path}.damaged-{int(time.time())}")
        except OSError:
            pass
        try:
            data = _read(path + ".bak")
            save(name, data)
            return data
        except (OSError, ValueError):
            return default


def save(name: str, obj) -> None:
    """Atomic write; the previous version is kept as <name>.bak."""
    path = _path(name)
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
        f.flush()
        os.fsync(f.fileno())
    if os.path.exists(path):
        try:
            _read(path)                      # only a readable file becomes the backup
            os.replace(path, path + ".bak")
        except (OSError, ValueError):
            pass
    os.replace(tmp, path)


def settings() -> dict:
    return load("settings.json", {"provider": "gemini", "gemini_key": "", "claude_key": "", "gemini_model": "", "claude_model": ""})


def public_settings() -> dict:
    s = settings()
    return {"provider": s.get("provider", "gemini"), "has_gemini": bool(s.get("gemini_key")), "has_claude": bool(s.get("claude_key")),
            "gemini_model": s.get("gemini_model", ""), "claude_model": s.get("claude_model", "")}
