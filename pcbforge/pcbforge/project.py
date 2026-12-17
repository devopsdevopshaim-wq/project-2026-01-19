"""Designs: the built-in example plus circuits generated from descriptions. Pipeline per design:
template -> ERC -> auto placement -> routing (retries with more spacing) -> DRC -> previews / fab package."""
from __future__ import annotations
import time
import uuid
from . import store
from .autoplace import place
from .drc import run_drc
from .examples import astable555
from .fab import bom_rows, fab_zip
from .nlp import parse
from .render import board_svg
from .router import route
from .rules import Rules
from .schematic import schematic_svg
from .templates import TEMPLATES

EXAMPLE = {"id": "astable555", "example": True, "title": "דוגמה: מהבהב לד עם NE555", "text": "", "created": 0}
_cache: dict = {}


def designs() -> list[dict]:
    return [EXAMPLE] + store.load("designs.json", [])


def get_design(did: str) -> dict:
    for d in designs():
        if d["id"] == did:
            return d
    raise KeyError(did)


def _make(d):
    if d.get("example"):
        return astable555.build(), None
    c = TEMPLATES[d["template"]]["fn"](**d["params"])
    c.schematic_svg = schematic_svg(c)
    return c, "auto"


def build(did: str = "astable555"):
    if did in _cache:
        return _cache[did]
    d = get_design(did)
    R = Rules()
    c, mode = _make(d)
    board = None
    for spacing in (1.0, 1.6, 2.4):
        if mode == "auto":
            c, _ = _make(d)
            place(c, spacing)
        board = route(c, R)
        if not board.unrouted:
            break
        if mode is None:
            break
    erc = c.validate()
    drc = run_drc(board, R)
    _cache[did] = (c, board, erc, drc)
    return _cache[did]


def summary(did: str = "astable555") -> dict:
    c, board, erc, drc = build(did)
    d = get_design(did)
    R = Rules()
    return {
        "id": did, "name": c.name, "title": c.title_he, "description": c.description_he, "notes": c.notes,
        "request": d.get("text", ""), "understood": d.get("understood", []), "source": d.get("source", ""),
        "board": {"w": c.board_w, "h": c.board_h, "layers": 2},
        "supply": c.supply, "lab": c.lab,
        "parts": [{"ref": p.ref, "kind": p.kind, "value": p.value, "footprint": p.footprint.name, "lcsc": p.lcsc,
                   "basic": p.jlc_basic, "hand_solder": p.hand_solder, "params": p.params} for p in c.parts],
        "nets": {n: [f"{r}.{pin}" for r, pin in conns] for n, conns in c.nets.items()},
        "erc": erc, "drc": drc, "bom": bom_rows(board), "rules": R.__dict__,
        "svg": {"schematic": c.schematic_svg, "top": board_svg(board, "top", led_id="lab-led"),
                "bottom": board_svg(board, "bottom")},
    }


def fabrication(did: str = "astable555") -> bytes:
    c, board, erc, drc = build(did)
    return fab_zip(board, drc, Rules())


def create(text: str = "", template: str | None = None, params: dict | None = None, use_ai: bool = False) -> dict:
    """Make a new design from a description (offline parser, optionally AI) or from an explicit template."""
    info = {"ai_error": None}
    if template:
        res = {"template": template, "params": params or {}, "understood": ["נבנה מתבנית שנבחרה ידנית."]}
        source = "template"
    else:
        res, source = None, "offline"
        if use_ai:
            from .ai import AIError, interpret
            try:
                res = interpret(text, store.settings())
                source = f"ai:{res.get('model', '')}"
            except AIError as e:
                info["ai_error"] = str(e)
            except Exception as e:  # malformed reply etc.
                info["ai_error"] = f"תשובת ה-AI לא תקינה ({e})."
        if res is None or (res.get("template") is None and not use_ai):
            res = parse(text)
            source = "offline"
        if res.get("template") is None:
            return {"ok": False, "reason": res.get("reason", ""), "understood": res.get("understood", []), **info}
    if res["template"] not in TEMPLATES:
        return {"ok": False, "reason": "תבנית לא מוכרת"}
    d = {"id": uuid.uuid4().hex[:8], "template": res["template"], "params": res["params"], "text": text,
         "understood": res.get("understood", []), "source": source, "created": time.time()}
    try:
        c, *_ = TEMPLATES[d["template"]]["fn"](**d["params"]), None
    except TypeError as e:
        return {"ok": False, "reason": f"פרמטר לא תקין: {e}", **info}
    d["title"] = c.title_he
    saved = store.load("designs.json", [])
    saved.insert(0, d)
    store.save("designs.json", saved[:50])
    build(d["id"])
    return {"ok": True, "id": d["id"], **info}


def delete(did: str) -> None:
    saved = [d for d in store.load("designs.json", []) if d["id"] != did]
    store.save("designs.json", saved)
    _cache.pop(did, None)
