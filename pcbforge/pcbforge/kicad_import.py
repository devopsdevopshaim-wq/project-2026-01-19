"""KiCad import -> free-circuit spec.

* Netlist (.net, KiCad 6-9 "Export Netlist"): exact connectivity, recommended.
* Schematic (.kicad_sch, KiCad 6-9): connectivity is rebuilt from wires, junctions, labels and power symbols
  (single sheet). Pin positions come from the symbol definitions embedded in the file.

Parts are mapped onto PCBForge's library by symbol name, footprint and value; anything that cannot be
mapped is reported instead of being guessed."""
from __future__ import annotations
import math
import re


# ------------------------------------------------------------------ S-expressions
def sexp(text: str):
    tokens = re.findall(r'\(|\)|"(?:[^"\\]|\\.)*"|[^\s()"]+', text)
    stack = [[]]
    for t in tokens:
        if t == "(":
            stack.append([])
        elif t == ")":
            if len(stack) < 2:
                raise ValueError("סוגריים לא מאוזנים בקובץ")
            node = stack.pop()
            stack[-1].append(node)
        elif t.startswith('"'):
            stack[-1].append(t[1:-1].replace('\\"', '"').replace("\\\\", "\\"))
        else:
            stack[-1].append(t)
    if len(stack) != 1 or not stack[0]:
        raise ValueError("הקובץ לא בפורמט KiCad")
    return stack[0][0]


def kids(node, name):
    return [x for x in node[1:] if isinstance(x, list) and x and x[0] == name]


def kid(node, name):
    k = kids(node, name)
    return k[0] if k else None


def val(node, name, default=None):
    k = kid(node, name)
    return k[1] if k and len(k) > 1 else default


# ------------------------------------------------------------------ part mapping
def map_part(ref: str, lib: str, value: str, footprint: str, pin_funcs: dict) -> tuple[dict | None, str]:
    """Returns (spec part, pin remap {kicad_pin: our_pin}) or (None, reason)."""
    L, V, F = lib.lower(), value.lower(), footprint.lower()
    name = L.split(":")[-1]
    r = ref.upper()
    def part(kind, value, **kw):
        return {"ref": ref, "kind": kind, "value": value, **kw}
    if name in ("r", "r_small", "r_us") or (r.startswith("R") and ("resistor" in F or name.startswith("r_"))):
        return part("resistor", value), None
    if name in ("c", "c_small", "c_polarized", "cp", "c_polarized_small", "cp_small") or (r.startswith("C") and "capacitor" in F):
        if name.startswith("c_polarized") or name.startswith("cp"):
            return part("capacitor", value, note="קבל אלקטרוליטי הוחלף בקרמי 0805."), {"1": "1", "2": "2"}
        return part("capacitor", value), None
    if name.startswith("led") or "led" in F:
        color = next((c for c in ("red", "green", "blue", "yellow", "white") if c in V or c in F), "red")
        return part("led", color), _by_name(pin_funcs, {"K": "1", "A": "2"}) or {"1": "1", "2": "2"}
    if name.startswith("d") and (name in ("d", "d_small", "d_schottky", "d_schottky_small") or "diode" in F or "1n4148" in V or "ss1" in V):
        model = "SS14" if ("schottky" in name or V.startswith("ss") or "sma" in F) else "1N4148W"
        return part("diode", model), _by_name(pin_funcs, {"K": "1", "A": "2"}) or {"1": "1", "2": "2"}
    if name.startswith("q_npn") or "mmbt3904" in V or "2n3904" in V or "bc547" in V or "s8050" in V or "ss8050" in V or "bc847" in V:
        m = _by_name(pin_funcs, {"B": "1", "E": "2", "C": "3"})
        if m is None:
            order = re.search(r"q_npn_([bce]{3})", name)
            if order:
                m = {str(i + 1): {"B": "1", "E": "2", "C": "3"}[ch.upper()] for i, ch in enumerate(order.group(1))}
        if m is None:
            return None, f"{ref}: לא ידוע סדר הפינים (B/E/C) של {value}"
        return part("npn", "SS8050" if "8050" in V else "MMBT3904"), m
    if "555" in name or "555" in V:
        return part("ne555", "NE555"), {str(i): str(i) for i in range(1, 9)}
    if "ams1117" in name or "ams1117" in V or "lm1117" in V or "ld1117" in V:
        vout = "5" if ("5.0" in V or "-5" in V or "5v" in V) else "3.3"
        m = _by_name(pin_funcs, {"GND": "1", "ADJ": "1", "VO": "2", "VOUT": "2", "OUT": "2", "VI": "3", "VIN": "3", "IN": "3"}) or {"1": "1", "2": "2", "3": "3", "4": "2"}
        return part("regulator", vout), m
    m = re.search(r"conn_01x0?(\d+)", name) or re.search(r"pinheader_1x0?(\d+)", F) or re.search(r"(?:screw_terminal|terminal).*?1x0?(\d+)", F + name)
    if m or name.startswith("conn") or r.startswith("J") or r.startswith("P"):
        n = int(m.group(1)) if m else max(2, len(pin_funcs))
        if n > 10:
            return None, f"{ref}: מחבר עם {n} פינים (עד 10 נתמכים)"
        return part("connector", str(n), label=value or f"Header 1x{n}"), None
    return None, f"{ref} ({value or name}) – רכיב שאין לו מקבילה בספריית PCBForge"


def _by_name(pin_funcs, table):
    if not pin_funcs:
        return None
    out = {}
    for pin, fn in pin_funcs.items():
        key = (fn or "").upper().strip("~{}")
        if key in table:
            out[pin] = table[key]
    return out if len(set(out.values())) == len(set(table.values())) or len(out) == len(pin_funcs) else None


def _finish(comps, nets_raw, source, report):
    """comps: [(ref, lib, value, footprint, {pin: func})], nets_raw: {net: [(ref, pin)]} -> spec"""
    parts, remap, skipped = [], {}, []
    for ref, lib, value, fp, funcs in comps:
        if ref.startswith("#") or lib.lower().startswith("power:"):
            continue
        if ref.upper().startswith(("H", "MH", "TP", "FID", "LOGO", "G")) and not funcs:
            continue  # mounting holes, test points, logos
        p, m = map_part(ref, lib, value, fp, funcs)
        if p is None:
            skipped.append(m)
            continue
        if p.pop("note", None):
            report.append(f"{ref}: קבל אלקטרוליטי הוחלף בקרמי 0805.")
        parts.append(p)
        remap[ref.upper()] = m
    nets = {}
    nc = {}
    for net, nodes in nets_raw.items():
        if net.startswith("unconnected-"):
            for ref, pin in nodes:
                nc.setdefault(ref.upper(), []).append(remap.get(ref.upper(), {}).get(pin, pin) if remap.get(ref.upper()) else pin)
            continue
        name = net.lstrip("/") or net
        name = re.sub(r"^Net-\((.*)\)$", lambda mm: "N_" + re.sub(r"\W+", "_", mm.group(1)), name)[:16]
        lst = []
        for ref, pin in nodes:
            ref = ref.upper()
            if ref not in remap:
                continue
            m = remap[ref]
            our = m.get(pin, pin) if m else pin
            if [ref, our] not in lst:
                lst.append([ref, our])
        if lst:
            nets.setdefault(name, []).extend(lst)
    for p in parts:
        if p["ref"].upper() in nc:
            p["nc"] = nc[p["ref"].upper()]
    if skipped:
        report.append("רכיבים שלא יובאו: " + "; ".join(skipped))
    report.insert(0, f"יובאו {len(parts)} רכיבים ו-{len(nets)} רשתות ({source}).")
    return {"name": "kicad", "title": "מעגל מיובא מ-KiCad", "parts": parts, "nets": nets, "notes": []}, skipped


# ------------------------------------------------------------------ .net
def parse_netlist(text: str):
    root = sexp(text)
    if root[0] != "export":
        raise ValueError("זה לא קובץ Netlist של KiCad (export)")
    comps = []
    funcs = {}
    for n in kids(kid(root, "nets") or [], "net"):
        for nd in kids(n, "node"):
            funcs.setdefault(val(nd, "ref"), {})[val(nd, "pin")] = val(nd, "pinfunction", "")
    for c in kids(kid(root, "components") or [], "comp"):
        ref = val(c, "ref", "?")
        ls = kid(c, "libsource")
        lib = f"{val(ls, 'lib', '')}:{val(ls, 'part', '')}" if ls else ""
        comps.append((ref, lib, val(c, "value", ""), val(c, "footprint", ""), funcs.get(ref, {})))
    nets = {}
    for n in kids(kid(root, "nets") or [], "net"):
        nets[val(n, "name", f"N{val(n, 'code', '')}")] = [(val(nd, "ref"), val(nd, "pin")) for nd in kids(n, "node")]
    report = []
    spec, skipped = _finish(comps, nets, "Netlist", report)
    return spec, report


# ------------------------------------------------------------------ .kicad_sch
def _xf(x, y, at, mirror):
    """Library pin point -> schematic coordinates (schematic y grows downwards)."""
    X, Y, ang = float(at[1]), float(at[2]), float(at[3]) if len(at) > 3 else 0.0
    y = -y  # library y is up
    if mirror == "x":
        y = -y
    elif mirror == "y":
        x = -x
    a = math.radians(-ang)
    xr = x * math.cos(a) - y * math.sin(a)
    yr = x * math.sin(a) + y * math.cos(a)
    return round(X + xr, 3), round(Y + yr, 3)


def parse_schematic(text: str):
    root = sexp(text)
    if root[0] != "kicad_sch":
        raise ValueError("זה לא קובץ שרטוט של KiCad (kicad_sch)")
    report = []
    if kids(root, "sheet"):
        report.append("⚠ לשרטוט יש גיליונות משנה (היררכי). יובא רק הגיליון הראשי. לייבוא מלא השתמש ב-Export Netlist.")
    libs = {}
    for s in kids(kid(root, "lib_symbols") or [], "symbol"):
        pins = {}
        for sub in [s] + kids(s, "symbol"):
            unit = 0
            m = re.search(r"_(\d+)_\d+$", sub[1]) if sub is not s else None
            if m:
                unit = int(m.group(1))
            for p in kids(sub, "pin"):
                at = kid(p, "at")
                num = val(p, "number", "")
                pins.setdefault(unit, []).append((num, float(at[1]), float(at[2]), val(p, "name", ""), p[1] if len(p) > 1 else ""))
        libs[s[1]] = {"pins": pins, "power": kid(s, "power") is not None}
    points = []   # (x, y, kind, data)
    comps = []
    funcs = {}
    for sym in kids(root, "symbol"):
        lib_id = val(sym, "lib_id", "")
        at = kid(sym, "at")
        mirror = val(sym, "mirror")
        unit = int(val(sym, "unit", 1))
        props = {p[1]: p[2] for p in kids(sym, "property") if len(p) > 2}
        ref = props.get("Reference", "?")
        L = libs.get(lib_id, {"pins": {}, "power": False})
        pins = L["pins"].get(0, []) + L["pins"].get(unit, [])
        if L["power"] or lib_id.lower().startswith("power:"):
            for num, px, py, nm, et in pins:
                points.append((*_xf(px, py, at, mirror), "label", props.get("Value", nm)))
            continue
        if ref.startswith("#"):
            continue
        for num, px, py, nm, et in pins:
            points.append((*_xf(px, py, at, mirror), "pin", (ref, num)))
            funcs.setdefault(ref, {})[num] = nm
        if not any(c[0] == ref for c in comps):
            comps.append((ref, lib_id, props.get("Value", ""), props.get("Footprint", ""), funcs.setdefault(ref, {})))
    wires = []
    for w in kids(root, "wire"):
        pts = [(round(float(p[1]), 3), round(float(p[2]), 3)) for p in kids(kid(w, "pts"), "xy")]
        if len(pts) >= 2:
            wires.append((pts[0], pts[-1]))
    for kind in ("label", "global_label", "hierarchical_label"):
        for lb in kids(root, kind):
            a = kid(lb, "at")
            points.append((round(float(a[1]), 3), round(float(a[2]), 3), "label", lb[1]))
    for nc in kids(root, "no_connect"):
        pass
    # union-find over wire ends + points lying on wires
    parent = {}

    def find(k):
        parent.setdefault(k, k)
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    def union(a, b):
        parent[find(a)] = find(b)

    def on_seg(p, a, b):
        (x, y), (x1, y1), (x2, y2) = p, a, b
        if abs((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) > 1e-3:
            return False
        return min(x1, x2) - 1e-3 <= x <= max(x1, x2) + 1e-3 and min(y1, y2) - 1e-3 <= y <= max(y1, y2) + 1e-3
    for a, b in wires:
        union(a, b)
    keypts = {a for w in wires for a in w} | {(x, y) for x, y, _, _ in points}
    for p in keypts:
        for a, b in wires:
            if on_seg(p, a, b):
                union(p, a)
    groups = {}
    names = {}
    for x, y, kind, data in points:
        g = find((x, y))
        if kind == "pin":
            groups.setdefault(g, []).append(data)
        else:
            names.setdefault(g, set()).add(data)
    # same label text on different groups -> same net
    label_root = {}
    for g, ns in names.items():
        for n in ns:
            if n in label_root:
                union(g, label_root[n])
            label_root[n] = find(g)
    nets = {}
    unnamed = 0
    merged = {}
    for g, pins in groups.items():
        merged.setdefault(find(g), []).extend(pins)
    for g in list(names):
        merged.setdefault(find(g), [])
    for g, pins in merged.items():
        ns = set()
        for gg, nn in names.items():
            if find(gg) == g:
                ns |= nn
        if not pins:
            continue
        if ns:
            name = sorted(ns, key=lambda n: (not n.upper().startswith("GND"), len(n)))[0]
        else:
            unnamed += 1
            name = f"N{unnamed}"
        nets.setdefault(name, []).extend(pins)
    lonely = [f"{r}.{p}" for n, pins in nets.items() if len(pins) == 1 for r, p in pins]
    if lonely:
        report.append("פינים שלא נמצא להם חיבור בשרטוט (בדוק שכל חוט נוגע בפין): " + ", ".join(lonely[:12]))
    spec, skipped = _finish(comps, nets, "שרטוט", report)
    return spec, report


def import_file(filename: str, text: str):
    fn = filename.lower()
    if fn.endswith(".net") or text.lstrip().startswith("(export"):
        return parse_netlist(text)
    if fn.endswith(".kicad_sch") or text.lstrip().startswith("(kicad_sch"):
        return parse_schematic(text)
    raise ValueError("סוג קובץ לא נתמך. בחר ‎.net‎ (Export Netlist) או ‎.kicad_sch‎.")
