"""Reading a photographed PCB with a vision AI (the user's own Gemini or Claude key).

The AI returns what it sees: parts with their markings and a confidence, the board's likely function, and
the connections it can follow, each marked "seen" (a visible trace / pad joint) or "guess". Nothing here is
trusted: the result is a report plus a draft for the free-circuit editor, where the user checks every
"guess" with a multimeter before building. Parts outside the PCBForge library are listed, not drafted."""
from __future__ import annotations
import re

from .ai import _ask, AIError
from .catalog import KINDS, make

MAX_IMAGES = 4
MAX_B64 = 7_000_000          # per image, about 5 MB of JPEG

PHOTO_SYSTEM = """You are an electronics technician reverse-engineering a printed circuit board from photos
(usually the top side and the bottom side). Be strictly honest: only report what is visible. Never invent a
connection to make the circuit look complete. A connection is "seen" only if you can follow a copper trace,
a shared pad or a solder joint between the pins in the photos; otherwise it is "guess".
Part kinds known to the program (use these names and pin numbers when a part matches one of them):
{kinds}
Anything else (op-amp, other ICs, relay, transformer, crystal, electrolytic capacitor, potentiometer...) gets
kind "other" with what you can read. For SMD codes decode them (e.g. resistor 103 = 10k, 4R7 = 4.7 ohm).
For resistors with colour bands give the value. If a value is unreadable say "?" and lower the confidence.
Reply with JSON only:
{{"function_he": "<Hebrew: what the board most likely does, 1-3 sentences>",
 "summary_he": ["<Hebrew lines: main blocks, supply voltage if marked, connectors>"],
 "photo_quality_he": "<Hebrew: what limits the reading (blur, glare, hidden areas, missing side)>",
 "layers_guess": 2,
 "parts": [{{"ref": "R1", "kind": "resistor|capacitor|led|diode|npn|ne555|regulator|connector|opto|mosfet|nano|other",
            "value": "10k", "marking": "<text printed on the part or the board>", "package": "0805|SOIC-8|THT|...",
            "pins": 2, "confidence": 0.0, "note_he": "<Hebrew, optional>"}}],
 "connections": [{{"net": "GND", "pins": [["R1", "2"], ["C1", "2"]], "evidence": "seen|guess"}}],
 "warnings_he": ["<Hebrew: dangers (mains voltage area, large capacitors), doubts>"]}}
Use the board's own reference designators when printed (R1, C3, U2). Pin numbers follow the kinds above;
for "other" parts number pins as on the datasheet if you know the part, else 1..N."""

USER_TEXT = ("Photos of one PCB. {note}\nRead the board as described. Connections only where you can follow them; "
             "mark the rest as guess. Keep refs consistent between photos.")


def _clean_ref(r):
    return re.sub(r"[^A-Z0-9_]", "", str(r).upper())[:10]


def _conf(x):
    try:
        return max(0.0, min(1.0, float(x)))
    except (TypeError, ValueError):
        return 0.0


def analyze(images: list[tuple[str, str]], note: str, settings: dict) -> dict:
    if not images:
        raise AIError("לא נבחרה תמונה.")
    if len(images) > MAX_IMAGES:
        raise AIError(f"עד {MAX_IMAGES} תמונות.")
    for mt, b64 in images:
        if mt not in ("image/jpeg", "image/png", "image/webp"):
            raise AIError("סוג תמונה לא נתמך (JPEG, PNG או WebP).")
        if len(b64) > MAX_B64:
            raise AIError("תמונה גדולה מדי.")
    out, model = _ask(USER_TEXT.format(note=("User note: " + note[:500]) if note else ""), settings,
                      PHOTO_SYSTEM.format(kinds=_kinds()), 12000, images)
    return to_report(out) | {"model": model}


def _kinds():
    return "\n".join(f"- {k}: pins " + (", ".join(f"{p}={n.split()[0]}" for p, n in v["pins"].items()) if v["pins"] else "1..N")
                     for k, v in KINDS.items())


def to_report(out: dict) -> dict:
    """AI JSON -> {report fields, draft spec for the editor}. Also validates and drops what can't be used."""
    parts, other, issues = [], [], []
    refs = set()
    for p in (out.get("parts") or [])[:80]:
        ref = _clean_ref(p.get("ref", ""))
        kind = str(p.get("kind", "other")).lower()
        if not ref or ref in refs:
            issues.append(f"רכיב בלי מק\"ט או כפול ({ref or '?'}) לא נכלל.")
            continue
        refs.add(ref)
        row = {"ref": ref, "kind": kind, "value": str(p.get("value", ""))[:24], "marking": str(p.get("marking", ""))[:40],
               "package": str(p.get("package", ""))[:20], "confidence": _conf(p.get("confidence")),
               "note": str(p.get("note_he", ""))[:160]}
        if kind in KINDS and kind != "connector":
            try:
                make(kind, ref, row["value"])
            except Exception:
                row["note"] = (row["note"] + " " if row["note"] else "") + f"הערך '{row['value']}' לא מובן, הוכנס ערך ברירת מחדל: בדוק."
                row["value"] = KINDS[kind]["value"]
                row["confidence"] = min(row["confidence"], 0.4)
            parts.append(row)
        elif kind == "connector":
            n = p.get("pins") or re.sub(r"\D", "", row["value"]) or 2
            try:
                n = max(2, min(10, int(n)))
            except (TypeError, ValueError):
                n = 2
            row["value"] = str(n)
            parts.append(row)
        else:
            other.append(row)
    known = {p["ref"]: p for p in parts}

    def pin_ok(ref, pin):
        p = known.get(ref)
        if not p:
            return False
        if p["kind"] == "connector":
            return pin.isdigit() and 1 <= int(pin) <= int(p["value"])
        return pin in KINDS[p["kind"]]["pins"]
    nets, evidence, used = {}, {}, set()
    for c in (out.get("connections") or [])[:200]:
        name = re.sub(r"[^A-Za-z0-9_+\-.]", "_", str(c.get("net", "")).strip())[:16] or f"N{len(nets) + 1}"
        ev = "seen" if str(c.get("evidence", "")).lower() == "seen" else "guess"
        pins = []
        for pr in c.get("pins") or []:
            if not isinstance(pr, (list, tuple)) or len(pr) != 2:
                continue
            ref, pin = _clean_ref(pr[0]), str(pr[1]).strip()
            if ref in known and not pin_ok(ref, pin):
                issues.append(f"{ref}.{pin}: אין פין כזה לרכיב, לא נכלל.")
                continue
            if ref not in known or (ref, pin) in used:
                continue
            used.add((ref, pin)); pins.append([ref, pin])
        if not pins:
            continue
        base, k = name, 2
        while name in nets and evidence[name] != ev:
            name = f"{base}_{k}"; k += 1
        nets.setdefault(name, []).extend(pins)
        evidence[name] = ev
    if not any(re.fullmatch(r"(GND|0V|VSS|AGND|DGND|GROUND)", n, re.I) for n in nets):
        issues.append("לא זוהתה רשת אדמה (GND). בעורך: קבע איזו רשת היא GND.")
    guess = [n for n, e in evidence.items() if e == "guess"]
    spec = {"name": "photo", "title": "פענוח מתמונה", "parts": [
        {"ref": p["ref"], "kind": p["kind"], "value": p["value"], "label": "", "pin_names": {}} for p in parts],
        "nets": nets,
        "notes": ["טיוטה מפענוח תמונה ב-AI. כל חיבור מסומן 'ניחוש' צריך בדיקה במודד לפני בנייה."]
                 + ([f"חיבורים לבדיקה (ניחוש): {', '.join(guess)}"] if guess else [])
                 + ([f"רכיבים שאינם בספרייה ולא נכללו: {', '.join(o['ref'] for o in other)}"] if other else [])}
    n_seen = sum(len(v) for n, v in nets.items() if evidence[n] == "seen")
    n_guess = sum(len(v) for n, v in nets.items() if evidence[n] == "guess")
    return {"ok": True, "function": str(out.get("function_he", ""))[:400],
            "summary": [str(x)[:200] for x in (out.get("summary_he") or [])][:10],
            "quality": str(out.get("photo_quality_he", ""))[:300], "layers_guess": out.get("layers_guess"),
            "parts": parts, "other_parts": other,
            "nets": [{"net": n, "pins": [f"{r}.{p}" for r, p in v], "evidence": evidence[n]} for n, v in nets.items()],
            "warnings": [str(x)[:200] for x in (out.get("warnings_he") or [])][:10], "issues": issues[:20],
            "stats": {"parts": len(parts), "other": len(other), "pins_seen": n_seen, "pins_guess": n_guess},
            "spec": spec}
