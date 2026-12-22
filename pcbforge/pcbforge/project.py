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
from . import freeform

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
    if d.get("type") == "free":
        c, _ = freeform.build(d["spec"])
    else:
        c = TEMPLATES[d["template"]]["fn"](**d["params"])
    c.schematic_svg = schematic_svg(c)
    return c, "auto"


def spec_of(did: str) -> dict:
    """Editable free-circuit spec of any design (templates and the example included)."""
    d = get_design(did)
    if d.get("type") == "free":
        return d["spec"]
    c, *_ = build(did)
    return freeform.to_spec(c)


def _save_design(d):
    saved = [x for x in store.load("designs.json", []) if x["id"] != d["id"]]
    saved.insert(0, d)
    store.save("designs.json", saved)
    _cache.pop(d["id"], None)


def create_free(spec: dict, text="", source="free", understood=None, parent=None, title=None, changes=None) -> dict:
    """Check a spec (ERC-level errors are returned, not saved) and save it as a design."""
    try:
        c, remarks = freeform.build(spec)
    except (ValueError, KeyError, TypeError) as e:
        return {"ok": False, "reason": str(e)}
    spec = freeform.to_spec(c)
    d = {"id": uuid.uuid4().hex[:8], "type": "free", "spec": spec, "text": text,
         "understood": (understood or []) + remarks, "source": source, "created": time.time(),
         "title": title or c.title_he or "מעגל חופשי", "parent": parent, "changes": changes or []}
    _save_design(d)
    try:
        build(d["id"])
    except Exception as e:
        delete(d["id"])
        return {"ok": False, "reason": f"לא ניתן לבנות את הכרטיס: {e}"}
    return {"ok": True, "id": d["id"], "remarks": remarks}


def import_kicad(filename: str, content: str) -> dict:
    from .kicad_import import import_file
    try:
        spec, report = import_file(filename, content)
    except ValueError as e:
        return {"ok": False, "reason": str(e)}
    spec.setdefault("title", f"ייבוא KiCad: {filename}")
    res = create_free(spec, text=filename, source="kicad", understood=report, title=f"KiCad: {filename}")
    return res | {"report": report}


def _board_builder():
    R = Rules()

    def bb(c):
        board = None
        for spacing in (1.0, 1.6, 2.4):
            if not c.placed:
                place(c, spacing)
            board = route(c, R)
            if not board.unrouted or c.placed:
                break
        return board, run_drc(board, R)
    return bb


def review(did: str, use_ai=False) -> dict:
    from .review import review as rv
    return rv(spec_of(did), use_ai, store.settings())


def apply_recommendations(did: str, recs: list[dict]) -> dict:
    """Apply recommendations chosen by the user -> new design version."""
    from .review import apply_actions
    spec, log = spec_of(did), []
    for r in recs:
        spec, changes = apply_actions(spec, r.get("actions", []))
        log.append({"title": r.get("title", ""), "changes": changes, "kept": True})
    d = get_design(did)
    return create_free(spec, text=d.get("text", ""), source="improved", parent=did,
                       title=(d.get("title") or "") + " (משופר)", changes=log,
                       understood=[f"{e['title']}: " + "; ".join(e["changes"]) for e in log])


def auto_improve(did: str, use_ai=False) -> dict:
    from .review import auto_improve as ai_loop
    d = get_design(did)
    res = ai_loop(spec_of(did), _board_builder(), use_ai, store.settings())
    out = {"before": res["before"], "after": res["after"], "log": res["log"], "changed": res["changed"],
           "remaining": res["remaining"]}
    if res["changed"]:
        kept = [e for e in res["log"] if e.get("kept")]
        made = create_free(res["spec"], text=d.get("text", ""), source="improved", parent=did,
                           title=(d.get("title") or "") + " (שיפור אוטומטי)", changes=res["log"],
                           understood=[f"{e['title']}: " + "; ".join(e.get("changes", [])) for e in kept])
        out |= {"ok": made["ok"], "id": made.get("id"), "reason": made.get("reason")}
    else:
        out |= {"ok": True, "id": None}
    return out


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
            if not c.placed:
                place(c, spacing)
        board = route(c, R)
        if not board.unrouted:
            break
        if mode is None or c.placed:
            break
    erc = c.validate()
    drc = run_drc(board, R)
    _cache[did] = (c, board, erc, drc)
    return _cache[did]


_logic_cache: dict = {}


def _wiring(board):
    if not board.circuit.logic:
        return ""
    from .wiring import wiring_svg
    return wiring_svg(board)


def logic_info(did: str) -> dict | None:
    """Compiled controller logic, its verification and the generated firmware (None for plain circuits)."""
    c = build(did)[0]
    if not c.logic:
        return None
    if did not in _logic_cache:
        from . import logic as L
        try:
            cm = L.compile_machine(c.logic)
            ver = L.verify(cm)
            _logic_cache[did] = {"machine": L.browser_view(cm), "verify": ver, "firmware": L.arduino(cm, c.name),
                                 "safety_ast": L.compile_safety(cm)["safety"], "error": None}
        except L.ExprError as e:
            _logic_cache[did] = {"machine": None, "verify": None, "firmware": "", "error": str(e)}
    return _logic_cache[did]


def summary(did: str = "astable555") -> dict:
    c, board, erc, drc = build(did)
    d = get_design(did)
    R = Rules()
    return {
        "logic": logic_info(did),
        "id": did, "name": c.name, "title": c.title_he, "description": c.description_he, "notes": c.notes,
        "request": d.get("text", ""), "understood": d.get("understood", []), "source": d.get("source", ""),
        "type": d.get("type", "example" if d.get("example") else "template"), "parent": d.get("parent"),
        "changes": d.get("changes", []),
        "board": {"w": c.board_w, "h": c.board_h, "layers": 2},
        "supply": c.supply, "lab": c.lab,
        "parts": [{"ref": p.ref, "kind": p.kind, "value": p.value, "footprint": p.footprint.name, "lcsc": p.lcsc,
                   "basic": p.jlc_basic, "hand_solder": p.hand_solder, "params": p.params} for p in c.parts],
        "nets": {n: [f"{r}.{pin}" for r, pin in conns] for n, conns in c.nets.items()},
        "erc": erc, "drc": drc, "bom": bom_rows(board), "rules": R.__dict__,
        "svg": {"schematic": c.schematic_svg, "top": board_svg(board, "top", led_id="lab-led"),
                "bottom": board_svg(board, "bottom"), "wiring": _wiring(board)},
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
        if res.get("template") is None and use_ai and not info["ai_error"]:
            from .ai import AIError, generate_free
            try:
                g = generate_free(text, store.settings())
            except AIError as e:
                info["ai_error"] = str(e); g = None
            except Exception as e:
                info["ai_error"] = f"תשובת ה-AI לא תקינה ({e})."; g = None
            if g and g.get("spec"):
                made = create_free(g["spec"], text=text, source=f"ai-free:{g.get('model', '')}",
                                   understood=["אין תבנית מתאימה, ולכן ה-AI תכנן מעגל חופשי. המעגל נבדק (ERC, מעבדה) - בדוק את ההערות."] + g.get("understood", []))
                if made["ok"]:
                    return made | info
                info["ai_error"] = "ה-AI הציע מעגל לא תקין: " + made["reason"]
            elif g:
                res = {"template": None, "reason": g.get("reason", ""), "understood": g.get("understood", [])}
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
    store.save("designs.json", saved)
    build(d["id"])
    return {"ok": True, "id": d["id"], **info}


BACKUP_KIND = "pcbforge-designs-backup"


def backup_data() -> dict:
    """Every saved design (not settings: AI keys never leave this computer)."""
    from . import __version__
    return {"kind": BACKUP_KIND, "format": 1, "app_version": __version__, "created": time.time(),
            "designs": store.load("designs.json", [])}


def _valid(d) -> bool:
    if not isinstance(d, dict) or not isinstance(d.get("id"), str) or not d["id"]:
        return False
    try:
        if d.get("type") == "free":
            freeform.build(d["spec"])
        else:
            if d.get("template") not in TEMPLATES:
                return False
            TEMPLATES[d["template"]]["fn"](**(d.get("params") or {}))
        return True
    except Exception:
        return False


def restore(data: dict) -> dict:
    """Adds the designs of a backup. Designs already here (same id) are kept as they are."""
    if not isinstance(data, dict) or data.get("kind") != BACKUP_KIND or not isinstance(data.get("designs"), list):
        return {"ok": False, "reason": "זה לא קובץ גיבוי של PCBForge."}
    saved = store.load("designs.json", [])
    have = {d["id"] for d in saved}
    added = skipped = bad = 0
    for d in data["designs"]:
        if not _valid(d):
            bad += 1
        elif d["id"] in have:
            skipped += 1
        else:
            saved.append(d); have.add(d["id"]); added += 1
    if added:
        store.save("designs.json", saved)
    return {"ok": True, "added": added, "skipped": skipped, "invalid": bad, "total": len(saved)}


def delete(did: str) -> None:
    saved = [d for d in store.load("designs.json", []) if d["id"] != did]
    store.save("designs.json", saved)
    _cache.pop(did, None)
    _logic_cache.pop(did, None)
