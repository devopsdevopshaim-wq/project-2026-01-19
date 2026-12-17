"""Free circuits: an editable spec (parts + nets) <-> Circuit. Works for hand-built circuits, KiCad imports,
AI netlists and improved versions of template designs. Detects the power input and configures the lab."""
from __future__ import annotations
import copy
import re
from . import catalog as K
from .model import Circuit

POWER_RE = re.compile(r"^(\+?\d+(?:[.,]\d+)?V\d*(?:_.*)?|\d+V\d+.*|\+V.*|VCC.*|VDD.*|VIN.*|VBAT.*|V\+|PWR.*|\+.+|VOUT.*|\d+V\d*)$", re.I)
GND_RE = re.compile(r"^(GND.*|0|VSS|AGND|DGND|PGND|GROUND)$", re.I)


def is_gnd(n):
    return bool(n) and bool(GND_RE.match(n))


def is_power(n):
    return bool(n) and not is_gnd(n) and bool(POWER_RE.match(n))


def volts_in_name(n):
    # +5V, 12V, 3V3, 3.3V, +9V_D2 ; not the "2" of VIN_D2
    m = re.match(r"^\+?(\d+)(?:[.,](\d+)V|V(\d+)?)", n or "", re.I)
    if not m or not is_power(n):
        return None
    try:
        frac = m.group(2) or m.group(3)
        return float(f"{m.group(1)}.{frac}") if frac else float(m.group(1))
    except ValueError:
        return None


def to_spec(c: Circuit) -> dict:
    """Circuit -> editable spec (keeps the lab and notes)."""
    return {"name": c.name, "title": c.title_he, "description": c.description_he,
            "parts": [{"ref": p.ref, "kind": p.kind, "value": K.value_of(p), "label": p.value if p.kind == "connector" else "",
                       "pin_names": dict(p.pin_names) if p.kind == "connector" else {},
                       **({"nc": p.params["nc_pins"]} if p.params.get("nc_pins") else {})} for p in c.parts],
            "nets": {n: [list(x) for x in conns] for n, conns in c.nets.items()},
            "supply": dict(c.supply), "lab": copy.deepcopy(c.lab), "notes": list(c.notes), "silk": c.silk_title}


def build(spec: dict) -> tuple[Circuit, list[str]]:
    """Spec -> Circuit. Returns the circuit and a list of Hebrew remarks (assumptions / automatic additions)."""
    remarks = []
    parts = []
    refs = set()
    for ps in spec.get("parts", []):
        ref = str(ps.get("ref", "")).strip().upper()
        if not ref or ref in refs:
            raise ValueError(f"מק\"ט כפול או ריק: {ref or '?'}")
        refs.add(ref)
        part = K.make(ps["kind"], ref, ps.get("value", ""), ps.get("label", ""), ps.get("pin_names"))
        if ps.get("nc"):
            part.params["nc_pins"] = [str(x) for x in ps["nc"]]
        parts.append(part)
    nets = {}
    for name, conns in spec.get("nets", {}).items():
        name = str(name).strip()
        if not name:
            continue
        lst = []
        for ref, pin in conns:
            ref, pin = str(ref).upper(), str(pin)
            if ref in refs and (ref, pin) not in lst:
                lst.append((ref, pin))
        if lst:
            nets.setdefault(name, []).extend(x for x in lst if x not in nets.get(name, []))
    # rename the ground net to GND so the whole tool (lab, router, drawings) treats it as ground
    gnds = [n for n in nets if is_gnd(n)]
    if not gnds:
        raise ValueError("אין רשת אדמה (GND) במעגל.")
    for g in gnds:
        if g != "GND":
            nets.setdefault("GND", []).extend(nets.pop(g))
            remarks.append(f"הרשת {g} אוחדה עם GND.")
    pmap = {p.ref: p for p in parts}
    for ref, p in pmap.items():  # unconnected pins of 1-pin-per-net parts: leave for ERC to report
        pass
    c = Circuit(spec.get("name", "free"), spec.get("title") or "מעגל חופשי", spec.get("description", ""), 0, 0, parts, nets,
                notes=list(spec.get("notes", [])), silk_title=(spec.get("silk") or "PCB")[:14])
    c.supply = _supply(c, spec.get("supply"), remarks)
    c.lab = _lab(c, spec.get("lab"))
    return c, remarks


def _next_ref(c, prefix):
    i = 1
    while any(p.ref == f"{prefix}{i}" for p in c.parts):
        i += 1
    return f"{prefix}{i}"


def _supply(c: Circuit, given, remarks):
    if given and given.get("connector") in {p.ref for p in c.parts}:
        j = c.part(given["connector"])
        if c.net_of(j.ref, given.get("pos", "1")) and c.net_of(j.ref, given.get("neg", "2")) == "GND":
            return given
    best = None
    for p in c.parts:
        if p.kind != "connector":
            continue
        pins = [pd.name for pd in p.footprint.pads]
        nets = {pin: c.net_of(p.ref, pin) for pin in pins}
        g = [pin for pin, n in nets.items() if n == "GND"]
        pw = [pin for pin, n in nets.items() if n and n != "GND"]
        if not g or not pw:
            continue
        score = 0
        for pin in pw:
            n = nets[pin]
            s = (3 if is_power(n) else 0) + (2 if any(w in (p.pin_names.get(pin, "") + p.value).upper() for w in ("+V", "VIN", "PWR", "POWER", "VCC", "BAT")) else 0)
            if s > score or best is None:
                score = s
                cand = (score, p.ref, pin, g[0])
                if best is None or cand[0] > best[0]:
                    best = cand
    if best is None:
        # no power connector: add one between the main power net and GND
        pnets = [n for n in c.nets if is_power(n)] or [n for n in c.nets if n != "GND"]
        if not pnets:
            raise ValueError("לא נמצאה רשת הזנה.")
        main = max(pnets, key=lambda n: (is_power(n), len(c.nets[n])))
        ref = _next_ref(c, "J")
        c.parts.insert(0, K.header2(ref, "Power 2-pin", ("+V", "GND")))
        c.nets[main].append((ref, "1")); c.nets["GND"].append((ref, "2"))
        remarks.append(f"למעגל אין מחבר הזנה, ולכן נוסף {ref} בין {main} ל-GND.")
        best = (0, ref, "1", "2")
    _, ref, pos, neg = best
    net = c.net_of(ref, pos)
    v = volts_in_name(net)
    kinds = {p.kind for p in c.parts}
    lo, hi = 0.5, 30.0
    if "ne555" in kinds:
        lo, hi = 4.5, 15.0
    if "regulator" in kinds:
        vo = max(p.params["vout"] for p in c.parts if p.kind == "regulator")
        if c.net_of(next(p.ref for p in c.parts if p.kind == "regulator"), "3") == net:
            lo, hi = vo + 1.2, 15.0
    named = v is not None
    if v is None:
        v = 9.0 if kinds & {"ne555", "regulator"} else 5.0
        remarks.append(f"מתח ההזנה לא צוין, הונח {v:g}V (אפשר לשנות במעבדה).")
    if named or not kinds & {"ne555", "regulator"}:
        # a named rail (+5V, +12V, ...) is a regulated supply: design range +-10%, within the IC limits
        lo, hi = max(lo, round(v * 0.9, 2)), min(hi, round(v * 1.1, 2))
    return {"connector": ref, "pos": pos, "neg": neg, "default_v": v, "min_v": lo, "max_v": hi}


def _lab(c: Circuit, given):
    sup = c.supply
    refs = {p.ref for p in c.parts}
    nets = set(c.nets)
    lab = {"t_end": 0.02, "probes": [], "editable": []}
    if given:  # keep a lab from an earlier version, dropping anything that no longer exists
        lab["probes"] = [p for p in given.get("probes", []) if (p.get("net") in nets if p["type"] == "v" else p.get("ref", "") in refs or p["type"] in ("i_sup", "i_load"))]
        for k in ("t_end", "freq", "signal", "load"):
            if k in given:
                lab[k] = copy.deepcopy(given[k])
        if "freq" in lab and not all(lab["freq"].get(x) in refs for x in ("r1", "r2", "c")):
            lab.pop("freq")
        if "signal" in lab and lab["signal"].get("connector") not in refs:
            lab.pop("signal")
        if "load" in lab and not (lab["load"].get("pos") in nets and lab["load"].get("neg") in nets):
            lab.pop("load")
    pos_net = c.net_of(sup["connector"], sup["pos"])
    # signal input: a non-supply connector with an IN-like pin or net
    if "signal" not in lab:
        for p in c.parts:
            if p.kind != "connector" or p.ref == sup["connector"]:
                continue
            for pd in p.footprint.pads:
                n = c.net_of(p.ref, pd.name)
                nm = (p.pin_names.get(pd.name, "") + " " + (n or "")).upper()
                g = [x.name for x in p.footprint.pads if c.net_of(p.ref, x.name) == "GND"]
                if n and n != "GND" and g and re.search(r"\bIN|SIG|CTRL|PWM|GPIO", nm):
                    lab["signal"] = {"connector": p.ref, "pos": pd.name, "neg": g[0], "kind": "square", "freq": 1.0, "amp": 5.0}
                    break
            if "signal" in lab:
                break
    # load: a non-supply connector carrying an output net
    if "load" not in lab:
        for p in c.parts:
            if p.kind != "connector" or p.ref == sup["connector"] or (lab.get("signal", {}).get("connector") == p.ref):
                continue
            pn = [c.net_of(p.ref, pd.name) for pd in p.footprint.pads]
            out = [n for n in pn if n and n != "GND"]
            if out and "GND" in pn:
                vn = next((r.params["vout"] for r in c.parts if r.kind == "regulator" and c.net_of(r.ref, "2") == out[0]), sup["default_v"] / 2)
                lab["load"] = {"pos": out[0], "neg": "GND", "default_ma": 0, "max_ma": 500, "v_nominal": vn, "label": f"עומס על {p.ref}"}
                break
    # 555 timing for the theory line
    if "freq" not in lab:
        for u in (p for p in c.parts if p.kind == "ne555"):
            vcc, dis, thr = c.net_of(u.ref, "8"), c.net_of(u.ref, "7"), c.net_of(u.ref, "6")
            def two(kind, a, b):
                for p in c.parts:
                    if p.kind == kind and {c.net_of(p.ref, "1"), c.net_of(p.ref, "2")} == {a, b}:
                        return p.ref
            r1, r2, cc = two("resistor", vcc, dis), two("resistor", dis, thr), two("capacitor", thr, "GND")
            if r1 and r2 and cc:
                lab["freq"] = {"probe": c.net_of(u.ref, "3"), "r1": r1, "r2": r2, "c": cc}
    if not lab["probes"]:
        def prio(n):
            score = 0
            for p in c.parts:
                if p.kind == "ne555" and c.net_of(p.ref, "3") == n: score += 5
                if p.kind == "ne555" and c.net_of(p.ref, "6") == n: score += 4
                if p.kind == "regulator" and c.net_of(p.ref, "2") == n: score += 5
                if p.kind == "npn" and c.net_of(p.ref, "3") == n: score += 4
            if lab.get("signal") and c.net_of(lab["signal"]["connector"], lab["signal"]["pos"]) == n: score += 6
            if n == pos_net: score += 1
            return score
        vn = sorted((n for n in c.nets if n != "GND"), key=lambda n: -prio(n))[:6]
        for i, n in enumerate(vn):
            lab["probes"].append({"id": n[:10], "type": "v", "net": n, "label": f"מתח {n}", "on": i < 2})
        for p in c.parts:
            if p.kind == "led":
                lab["probes"].append({"id": f"I_{p.ref}", "type": "i_led", "ref": p.ref, "label": f"זרם {p.ref}"})
        if lab.get("load"):
            lab["probes"].append({"id": "I_LOAD", "type": "i_load", "label": "זרם העומס"})
        lab["probes"].append({"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"})
    if lab.get("freq"):
        lab["freq"]["probe"] = next((p["id"] for p in lab["probes"] if p.get("net") == lab["freq"]["probe"] or p["id"] == lab["freq"]["probe"]), None)
        if lab["freq"]["probe"] is None:
            lab.pop("freq")
    if lab.get("signal") and lab.get("t_end", 0) < 2:
        lab["t_end"] = 3.0
    if lab.get("freq"):
        f = c.part(lab["freq"]["c"]).params["farads"]
        per = 0.693 * (c.part(lab["freq"]["r1"]).params["ohms"] + 2 * c.part(lab["freq"]["r2"]).params["ohms"]) * f
        lab["t_end"] = min(max(4 * per, 0.002), 8.0)
    elif any(p.kind == "ne555" for p in c.parts) and lab["t_end"] < 1:
        lab["t_end"] = 3.0
    lab["editable"] = [[p.ref, "ohms" if p.kind == "resistor" else "farads"] for p in c.parts if p.kind in ("resistor", "capacitor")][:8]
    return lab
