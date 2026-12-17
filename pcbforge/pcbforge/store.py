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


def load(name: str, default):
    try:
        with open(_path(name), encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return default


def save(name: str, obj) -> None:
    tmp = _path(name + ".tmp")
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=1)
    os.replace(tmp, _path(name))


def settings() -> dict:
    return load("settings.json", {"provider": "gemini", "gemini_key": "", "claude_key": "", "gemini_model": "", "claude_model": ""})


def public_settings() -> dict:
    s = settings()
    return {"provider": s.get("provider", "gemini"), "has_gemini": bool(s.get("gemini_key")), "has_claude": bool(s.get("claude_key")),
            "gemini_model": s.get("gemini_model", ""), "claude_model": s.get("claude_model", "")}
