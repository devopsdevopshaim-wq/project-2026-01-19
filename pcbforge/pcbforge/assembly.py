"""Assembly documentation that goes into the fabrication package:

* ASSEMBLY_<name>.pdf  - assembly drawing (where every part sits, pin 1 / cathode / supply polarity,
                          what JLCPCB places and what is hand-soldered) + parts table + bench-test table.
                          Written with a tiny built-in PDF writer (no extra dependency). The PDF text is English
                          because the PDF base fonts have no Hebrew glyphs.
* GUIDE_<name>_he.html  - Hebrew step-by-step guide: ordering, inspection, hand soldering, first power-up with the
                          voltages and currents the lab simulation expects, troubleshooting. Opens in any browser
                          and prints to PDF.

The drawing is built once as a list of primitives in board millimetres and rendered to both PDF and SVG, so the
two documents always show the same thing."""
from __future__ import annotations
import html
import math
import zlib
import numpy as np
from .geometry import Board
from .sim import simulate

KIND_EN = {"resistor": "Resistor", "capacitor": "Capacitor (ceramic)", "led": "LED", "diode": "Diode", "npn": "NPN transistor",
           "ne555": "NE555 timer", "regulator": "AMS1117 regulator", "connector": "Pin header",
           "opto": "PC817 optocoupler", "mosfet": "N-MOSFET", "nano": "Arduino Nano socket"}
KIND_HE = {"resistor": "נגד", "capacitor": "קבל קרמי", "led": "לד", "diode": "דיודה", "npn": "טרנזיסטור NPN",
           "ne555": "טיימר NE555", "regulator": "מייצב AMS1117", "connector": "מחבר פינים",
           "opto": "מצמד אופטי PC817", "mosfet": "MOSFET N", "nano": "שקע ל-Arduino Nano"}
JLC_FILL, HAND_FILL, RED = "#d6e6fb", "#fbdcb4", "#d0021b"


# ------------------------------------------------------------------ facts about the board
def _pad1_side(p):
    """Local x sign of pad 1 (LED/diode cathode side)."""
    pad = next(pd for pd in p.footprint.pads if pd.name == "1")
    return -1 if pad.x < 0 else 1


def orientation(p, c) -> tuple[str, str]:
    """(English, Hebrew) note on how the part must be oriented."""
    if p.kind == "led":
        return ("Polarized: cathode (K) at the red bar",
                "מקוטב: הקתודה (K, פד 1) בצד הפס האדום. על הלד עצמו הקתודה מסומנת בדרך כלל בירוק או בחץ")
    if p.kind == "diode":
        return ("Polarized: body band (cathode) at the red bar",
                "מקוטב: הפס על גוף הדיודה הוא הקתודה, והוא צריך להיות בצד הפס האדום")
    if p.kind == "ne555":
        return ("Pin 1 (dot/notch on chip) at the red dot", "פין 1 (נקודה או חריץ על השבב) ליד הנקודה האדומה")
    if p.kind in ("npn", "regulator"):
        return ("Fits one way only (pin 1 at the red dot)", "נכנס רק בכיוון אחד (פין 1 ליד הנקודה האדומה)")
    if p.kind == "opto":
        return ("Pin 1 (dot on the body) at the red dot", "פין 1 (נקודה על גוף הרכיב) ליד הנקודה האדומה")
    if p.kind == "mosfet":
        return ("Fits one way only (pin 1 = gate at the red dot)", "נכנס רק בכיוון אחד (פין 1 = Gate ליד הנקודה האדומה)")
    if p.kind == "nano":
        return ("Two 15-pin female headers. Insert the Nano with its VIN pin on the VIN mark (red)",
                "שני פסי שקע של 15 פינים. ה-Nano נכנס כשהפין VIN שלו על הסימון VIN (אדום). הפוך = Nano שרוף")
    if p.kind == "connector":
        names = ", ".join(f"{k}={v}" for k, v in p.pin_names.items() if v)
        sup = c.supply
        extra = " (POWER IN, + pin in red)" if p.ref == sup.get("connector") else ""
        return (f"Pins: {names}{extra}", f"פינים: {names}" + (" - כניסת הזנה, שים לב לקוטביות" if extra else ""))
    return ("Not polarized", "לא מקוטב")


def value_en(p) -> str:
    """Value text for the PDF (base fonts are Latin-only)."""
    v = str(p.value)
    try:
        v.replace("Ω", "").replace("µ", "").encode("latin-1")
        return v
    except UnicodeEncodeError:
        return f"Header {len(p.footprint.pads)}-pin" if p.kind == "connector" else KIND_EN.get(p.kind, p.kind)


def load_note(c) -> tuple[str, str] | None:
    L = (c.lab or {}).get("load")
    if not L or c.logic:
        return None
    conn = lambda n: {r for r, _ in c.nets.get(n, []) if c.part(r).kind == "connector"} - {c.supply["connector"]}
    both = conn(L.get("pos")) & conn(L.get("neg"))
    where = sorted(both or conn(L.get("neg")) or conn(L.get("pos")) or [""])[0]
    ma = L.get("default_ma", 0)
    return (f"Values with the load connected{' at ' + where if where else ''} (about {ma:g} mA).",
            f"הערכים הם עם עומס מחובר{' ל-' + where if where else ''} (כ-{ma:g}mA). בלי עומס הזרם יהיה קטן יותר.")


def measure_point(c, net) -> str:
    """A convenient pad for a probe: connector pin first, then a 2-pin part, then anything."""
    conns = c.nets.get(net, [])
    for pref in ("connector", "resistor", "capacitor"):
        for ref, pin in conns:
            if c.part(ref).kind == pref:
                return f"{ref}.{pin}"
    return f"{conns[0][0]}.{conns[0][1]}" if conns else "-"


def dc_resistance(c) -> float | None:
    """Ohmmeter reading between the supply pins with the board unpowered, counting resistors only
    (capacitors charge up, semiconductors are off). None = no resistive path (meter shows OL / rises slowly)."""
    sup = c.supply
    pos = c.net_of(sup["connector"], sup["pos"])
    nets = [n for n in c.nets if n != "GND"]
    if pos not in nets:
        return None
    ix = {n: i for i, n in enumerate(nets)}
    G = np.zeros((len(nets), len(nets)))
    for p in c.parts:
        if p.kind != "resistor":
            continue
        a, b = c.net_of(p.ref, "1"), c.net_of(p.ref, "2")
        g = 1.0 / p.params["ohms"]
        for x, y in ((a, b), (b, a)):
            if x in ix:
                G[ix[x], ix[x]] += g
                if y in ix:
                    G[ix[x], ix[y]] -= g
    # keep only nets resistively connected to pos
    seen, todo = {ix[pos]}, [ix[pos]]
    while todo:
        i = todo.pop()
        for j in np.nonzero(G[i])[0]:
            if j not in seen and j != i:
                seen.add(j); todo.append(j)
    keep = sorted(seen)
    Gs = G[np.ix_(keep, keep)]
    try:
        b = np.zeros(len(keep)); b[keep.index(ix[pos])] = 1.0
        v = np.linalg.solve(Gs + np.eye(len(keep)) * 1e-15, b)
        r = float(v[keep.index(ix[pos])])
    except np.linalg.LinAlgError:
        return None
    return r if r < 1e9 else None


def bench_data(c) -> dict:
    """Expected bench readings from the lab simulation at the nominal supply voltage."""
    sup = c.supply
    lab = c.lab or {}
    cases = []
    from .ctrl import electrical, is_controller
    if is_controller(c):
        v = sup["default_v"]
        cases.append(("idle", "Nano בשקע, כניסות פתוחות", "idle, inputs open", electrical(c, v, sensor_ma=0, lamp_ma=0)))
        cases.append(("in_on", "כל כניסה מגושרת: פין +12V לפין SIG", "inputs bridged +12V-SIG",
                      electrical(c, v, inputs_on=True, sensor_ma=0, lamp_ma=0)))
    elif lab.get("signal"):
        s = lab["signal"]
        cases.append(("in_high", f"כניסה {s['connector']}.{s['pos']} מחוברת ל-{s.get('amp', 5):g}V", "input HIGH",
                      simulate(c, sup["default_v"], signal={"kind": "dc"}, max_points=400)))
        cases.append(("in_low", f"כניסה {s['connector']}.{s['pos']} מחוברת ל-GND", "input LOW",
                      simulate(c, sup["default_v"], signal={"kind": "off"}, max_points=400)))
    else:
        cases.append(("run", "פעולה רגילה", "normal operation", simulate(c, sup["default_v"], max_points=400)))
    nets = [n for n in c.nets if n != "GND"]
    imax = max((r["i_sup_max_ma"] for *_, r in cases if r.get("ok")), default=0.0)
    limit = max(20, int(math.ceil(imax * 1.5 / 10.0)) * 10)
    return {"cases": cases, "nets": nets, "limit_ma": limit, "r_dc": dc_resistance(c)}


# ------------------------------------------------------------------ drawing primitives (board mm, y up)
def drawing(board: Board) -> list[tuple]:
    c = board.circuit
    ops = [("rect", 0, 0, c.board_w, c.board_h, "#000000", 0.25, "#ffffff")]
    for pad in board.pads:
        if "top" not in pad.layers:
            continue
        if pad.shape == "circle":
            ops.append(("circle", pad.x, pad.y, pad.w / 2, None, 0, "#b5b5b5"))
        else:
            ops.append(("rect", pad.x - pad.w / 2, pad.y - pad.h / 2, pad.w, pad.h, None, 0, "#b5b5b5"))
        if pad.drill:
            ops.append(("circle", pad.x, pad.y, pad.drill / 2, None, 0, "#ffffff"))
    sup = c.supply
    for p in c.parts:
        bw, bh = p.footprint.body
        if p.rot % 180 == 90:
            bw, bh = bh, bw
        fill = HAND_FILL if p.hand_solder else JLC_FILL
        ops.append(("rect", p.x - bw / 2, p.y - bh / 2, bw, bh, "#333333", 0.12, fill))
        if p.kind in ("led", "diode"):
            lw = p.footprint.body[0] / 2
            sx = _pad1_side(p) * lw
            ops.append(("line", [p.local_to_world(sx, -p.footprint.body[1] / 2), p.local_to_world(sx, p.footprint.body[1] / 2)], RED, 0.35))
        elif p.kind == "nano":
            for pad in p.footprint.pads:
                x, y, w, h = p.pad_world(pad)
                nm = p.pin_names.get(pad.name, "")
                if nm in ("VIN", "GND", "5V", "D12", "D13", "A0", "D1/TX"):
                    inward = 1 if y < p.y else -1
                    ops.append(("text", x, y + inward * 2.2, nm, 0.9, RED if nm == "VIN" else "#000000", "middle"))
                if nm == "VIN":
                    ops.append(("rect", x - w / 2 - 0.2, y - h / 2 - 0.2, w + 0.4, h + 0.4, RED, 0.15, None))
        elif p.kind in ("ne555", "npn", "regulator", "opto", "mosfet"):
            pad = next(pd for pd in p.footprint.pads if pd.name == "1")
            x, y, w, h = p.pad_world(pad)
            ops.append(("circle", x, y, max(w, h) / 2 + 0.35, RED, 0.15, None))
            ops.append(("circle", x, y, 0.28, None, 0, RED))
        elif p.kind == "connector":
            for pad in p.footprint.pads:
                x, y, w, h = p.pad_world(pad)
                name = p.pin_names.get(pad.name, "")[:5]
                col = RED if (p.ref == sup.get("connector") and pad.name == sup.get("pos")) else "#000000"
                side = 1 if p.x < c.board_w / 2 else -1
                ops.append(("text", x + side * (w / 2 + 0.5), y, name, 0.9, col, "start" if side > 0 else "end"))
                if col == RED:
                    ops.append(("rect", x - w / 2 - 0.2, y - h / 2 - 0.2, w + 0.4, h + 0.4, RED, 0.15, None))
        size = max(0.6, min(1.1, min(bw, bh) * 0.55, bw / max(len(p.ref), 1) * 1.3))
        ops.append(("text", p.x, p.y, p.ref, size, "#000000", "middle"))
    return ops


# ------------------------------------------------------------------ SVG renderer
def drawing_svg(board: Board, ops=None, px_per_mm=22) -> str:
    c = board.circuit
    ops = ops or drawing(board)
    m = 2.0
    W, H = c.board_w + 2 * m, c.board_h + 2 * m

    def X(x): return (x + m)
    def Y(y): return (c.board_h - y + m)
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.2f} {H:.2f}" width="{W*px_per_mm:.0f}" '
           f'style="max-width:100%;height:auto;direction:ltr" font-family="Arial, Helvetica, sans-serif" font-weight="700">']
    for op in ops:
        k = op[0]
        if k == "rect":
            _, x, y, w, h, st, sw, fill = op
            out.append(f'<rect x="{X(x):.3f}" y="{Y(y + h):.3f}" width="{w:.3f}" height="{h:.3f}" fill="{fill or "none"}"'
                       + (f' stroke="{st}" stroke-width="{sw}"' if st else "") + "/>")
        elif k == "circle":
            _, x, y, r, st, sw, fill = op
            out.append(f'<circle cx="{X(x):.3f}" cy="{Y(y):.3f}" r="{r:.3f}" fill="{fill or "none"}"'
                       + (f' stroke="{st}" stroke-width="{sw}"' if st else "") + "/>")
        elif k == "line":
            _, pts, st, sw = op
            d = " ".join(("M" if i == 0 else "L") + f"{X(a):.3f},{Y(b):.3f}" for i, (a, b) in enumerate(pts))
            out.append(f'<path d="{d}" stroke="{st}" stroke-width="{sw}" fill="none" stroke-linecap="round"/>')
        elif k == "text":
            _, x, y, s, size, col, anchor = op
            rtl = any("\u0590" <= ch <= "\u05ff" for ch in s)
            if rtl and anchor != "middle":   # in an rtl text run start/end swap sides
                anchor = "end" if anchor == "start" else "start"
            out.append(f'<text x="{X(x):.3f}" y="{Y(y) + size * 0.36:.3f}" font-size="{size:.2f}" fill="{col}" '
                       f'text-anchor="{anchor}"' + (' direction="rtl" unicode-bidi="embed"' if rtl else "") + f'>{html.escape(s)}</text>')
    out.append("</svg>")
    return "".join(out)


# ------------------------------------------------------------------ minimal PDF writer
def _pdf_str(s: str) -> str:
    s = s.replace("Ω", "ohm").replace("µ", "u").replace("°", " deg").replace("–", "-").replace("→", "->")
    s = s.encode("latin-1", "replace").decode("latin-1")
    return "(" + s.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)") + ")"


def _text_w(s: str, size: float, bold=False) -> float:
    w = 0.0
    for ch in s:
        if ch in "il.,:;|!'I":
            w += 0.28
        elif ch.isdigit():
            w += 0.556
        elif ch.isupper() or ch in "mwMW":
            w += 0.70 if bold else 0.667
        elif ch == " ":
            w += 0.278
        else:
            w += 0.556
    return w * size


def _rgb(col: str) -> str:
    col = col.lstrip("#")
    return " ".join(f"{int(col[i:i + 2], 16) / 255:.3f}" for i in (0, 2, 4))


class PDF:
    W, H = 595.28, 841.89   # A4 portrait, points

    def __init__(self):
        self.pages: list[list[str]] = []
        self.new_page()

    def new_page(self):
        self.pages.append([])
        self.cur = self.pages[-1]

    def raw(self, s): self.cur.append(s)

    def text(self, x, y, s, size=10, bold=False, col="#000000", anchor="start"):
        if anchor != "start":
            w = _text_w(s, size, bold)
            x -= w if anchor == "end" else w / 2
        self.raw(f"BT /{'F2' if bold else 'F1'} {size:.2f} Tf {_rgb(col)} rg {x:.2f} {y:.2f} Td {_pdf_str(s)} Tj ET")

    def rect(self, x, y, w, h, stroke=None, sw=0.5, fill=None):
        ops = []
        if fill:
            ops.append(f"{_rgb(fill)} rg")
        if stroke:
            ops.append(f"{_rgb(stroke)} RG {sw:.2f} w")
        ops.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re " + ("B" if fill and stroke else "f" if fill else "S"))
        self.raw(" ".join(ops))

    def line(self, pts, stroke="#000000", sw=0.5):
        d = " ".join(f"{x:.2f} {y:.2f} " + ("m" if i == 0 else "l") for i, (x, y) in enumerate(pts))
        self.raw(f"{_rgb(stroke)} RG {sw:.2f} w 1 J {d} S")

    def circle(self, cx, cy, r, stroke=None, sw=0.5, fill=None):
        k = 0.5523 * r
        d = (f"{cx + r:.2f} {cy:.2f} m {cx + r:.2f} {cy + k:.2f} {cx + k:.2f} {cy + r:.2f} {cx:.2f} {cy + r:.2f} c "
             f"{cx - k:.2f} {cy + r:.2f} {cx - r:.2f} {cy + k:.2f} {cx - r:.2f} {cy:.2f} c "
             f"{cx - r:.2f} {cy - k:.2f} {cx - k:.2f} {cy - r:.2f} {cx:.2f} {cy - r:.2f} c "
             f"{cx + k:.2f} {cy - r:.2f} {cx + r:.2f} {cy - k:.2f} {cx + r:.2f} {cy:.2f} c")
        pre = (f"{_rgb(fill)} rg " if fill else "") + (f"{_rgb(stroke)} RG {sw:.2f} w " if stroke else "")
        self.raw(pre + d + (" B" if fill and stroke else " f" if fill else " S"))

    def build(self) -> bytes:
        objs = []   # index 0 -> object 1
        objs.append(b"<< /Type /Catalog /Pages 2 0 R >>")
        objs.append(None)   # pages, filled later
        objs.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>")
        objs.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>")
        kids = []
        for content in self.pages:
            data = zlib.compress("\n".join(content).encode("latin-1"))
            objs.append(b"<< /Length %d /Filter /FlateDecode >>\nstream\n" % len(data) + data + b"\nendstream")
            cid = len(objs)
            objs.append((f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {self.W} {self.H}] "
                         f"/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents {cid} 0 R >>").encode())
            kids.append(len(objs))
        objs[1] = f"<< /Type /Pages /Kids [{' '.join(f'{k} 0 R' for k in kids)}] /Count {len(kids)} >>".encode()
        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offs = []
        for i, o in enumerate(objs, 1):
            offs.append(len(out))
            out += f"{i} 0 obj\n".encode() + o + b"\nendobj\n"
        xref = len(out)
        out += f"xref\n0 {len(objs) + 1}\n0000000000 65535 f \n".encode()
        out += "".join(f"{o:010d} 00000 n \n" for o in offs).encode()
        out += f"trailer\n<< /Size {len(objs) + 1} /Root 1 0 R /Info << /Producer (PCBForge) >> >>\nstartxref\n{xref}\n%%EOF\n".encode()
        return bytes(out)


def _para(pdf: PDF, x, y, text, size=9, width=515, lead=1.45, bold=False, col="#000000"):
    """Word-wrapped paragraph; returns y below it."""
    line = ""
    for word in text.split():
        trial = (line + " " + word).strip()
        if _text_w(trial, size, bold) > width and line:
            pdf.text(x, y, line, size, bold, col); y -= size * lead; line = word
        else:
            line = trial
    if line:
        pdf.text(x, y, line, size, bold, col); y -= size * lead
    return y


def _draw_ops_pdf(pdf: PDF, ops, ox, oy, s):
    for op in ops:
        k = op[0]
        if k == "rect":
            _, x, y, w, h, st, sw, fill = op
            pdf.rect(ox + x * s, oy + y * s, w * s, h * s, st, sw * s, fill)
        elif k == "circle":
            _, x, y, r, st, sw, fill = op
            pdf.circle(ox + x * s, oy + y * s, r * s, st, sw * s, fill)
        elif k == "line":
            _, pts, st, sw = op
            pdf.line([(ox + a * s, oy + b * s) for a, b in pts], st, sw * s)
        elif k == "text":
            _, x, y, txt, size, col, anchor = op
            pdf.text(ox + x * s, oy + y * s - size * s * 0.36, txt, size * s, True, col, anchor)


def _table(pdf: PDF, y, cols, rows, widths, size=8.5, header_fill="#e8eee9"):
    """Draw a table from y downwards; returns the new y. Breaks pages as needed."""
    x0, rh = 40, size * 2.0

    def header(y):
        pdf.rect(x0, y - rh + 3, sum(widths), rh, None, 0, header_fill)
        x = x0
        for c_, w in zip(cols, widths):
            pdf.text(x + 4, y - rh + 3 + size * 0.7, c_, size, True)
            x += w
        return y - rh
    y = header(y)
    for r in rows:
        if y < 60:
            pdf.new_page(); y = header(PDF.H - 50)
        x = x0
        for val, w in zip(r, widths):
            txt = str(val)
            while txt and _text_w(txt, size) > w - 8:
                txt = txt[:-2] + "…" if len(txt) > 2 else txt[:-1]
            pdf.text(x + 4, y - rh + 3 + size * 0.7, txt.replace("…", "..."), size)
            x += w
        pdf.line([(x0, y - rh + 3), (x0 + sum(widths), y - rh + 3)], "#cccccc", 0.4)
        y -= rh
    return y - 10


def assembly_pdf(board: Board, bench: dict | None = None) -> bytes:
    c = board.circuit
    bench = bench or bench_data(c)
    pdf = PDF()
    W, H = PDF.W, PDF.H
    pdf.text(40, H - 50, f"PCBForge assembly drawing - {c.name}", 16, True)
    hand = [p for p in c.parts if p.hand_solder]
    pdf.text(40, H - 68, f"Board {c.board_w:g} x {c.board_h:g} mm, 2 layers, top side. {len(c.parts)} parts: "
                         f"{len(c.parts) - len(hand)} placed by JLCPCB, {len(hand)} hand-soldered.", 9.5)
    pdf.text(40, H - 81, f"Supply: {c.supply['default_v']:g} V (design range {c.supply.get('min_v', 0):g}-{c.supply.get('max_v', 0):g} V) "
                         f"on {c.supply['connector']} pin {c.supply['pos']} (+) / pin {c.supply['neg']} (GND).", 9.5)
    # drawing area
    box_w, box_h = W - 80, H * 0.52
    s = min(box_w / (c.board_w + 6), box_h / (c.board_h + 6))
    ox = 40 + (box_w - c.board_w * s) / 2
    oy = H - 100 - box_h + (box_h - c.board_h * s) / 2
    ops = drawing(board)
    _draw_ops_pdf(pdf, ops, ox, oy, s)
    pdf.text(ox, oy - 14, f"View: top side, scale {s / 2.835:.1f}:1. Board origin bottom-left.", 8, False, "#555555")
    # legend
    ly = H - 120 - box_h
    items = [("rect", JLC_FILL, "Placed by JLCPCB (SMT)"), ("rect", HAND_FILL, "Hand solder after delivery"),
             ("bar", RED, "LED / diode cathode (K)"), ("dot", RED, "Pin 1 of IC / transistor / regulator"),
             ("box", RED, "Supply + pin")]
    x = 40
    for kind, col, label in items:
        if x + 22 + _text_w(label, 8) > W - 40:
            x, ly = 40, ly - 16
        if kind == "rect":
            pdf.rect(x, ly - 2, 12, 9, "#333333", 0.5, col)
        elif kind == "bar":
            pdf.line([(x + 6, ly - 3), (x + 6, ly + 8)], col, 2.5)
        elif kind == "dot":
            pdf.circle(x + 6, ly + 2.5, 4.5, col, 1.0); pdf.circle(x + 6, ly + 2.5, 1.6, None, 0, col)
        else:
            pdf.rect(x + 1, ly - 2, 10, 9, col, 1.0)
        pdf.text(x + 16, ly, label, 8)
        x += 22 + _text_w(label, 8)
    # parts table
    y = ly - 26
    pdf.text(40, y, "Parts", 12, True)
    rows = []
    for p in c.parts:
        rows.append([p.ref, value_en(p), p.footprint.name, p.lcsc or "-", "HAND" if p.hand_solder else "JLCPCB",
                     orientation(p, c)[0]])
    y = _table(pdf, y - 8, ["Ref", "Value", "Package", "LCSC", "Assembly", "Orientation"], rows, [38, 78, 72, 58, 52, 217])
    # bench test
    pdf.new_page()
    y = H - 50
    pdf.text(40, y, "First power-up (bench test)", 14, True)
    y -= 20
    r = bench["r_dc"]
    lines = [
        f"1. Unpowered, ohmmeter between {c.supply['connector']}.{c.supply['pos']} and GND: "
        + (f"about {_fmt_ohm(r)} (resistors only). Below 10 ohm = short, do not power." if r else
           "no resistive path: the meter shows OL or a slowly rising value (capacitors charging). 0 ohm = short."),
        f"2. Bench supply {c.supply['default_v']:g} V, current limit {bench['limit_ma']} mA, then connect.",
    ]
    cur = "; ".join(f"{en}: average {res['i_sup_avg_ma']:.1f} mA, peak {res['i_sup_max_ma']:.1f} mA"
                    for _, _, en, res in bench["cases"] if res.get("ok"))
    lines.append(f"3. Expected supply current - {cur}." + (" " + load_note(c)[0] if load_note(c) else ""))
    for ln in lines:
        y = _para(pdf, 40, y, ln, 9) - 3
    y -= 6
    pdf.text(40, y, "Expected voltages to GND (lab simulation at the nominal supply, steady state)", 11, True)
    y -= 6
    cols, widths = ["Net", "Measure at"], [90, 80]
    for _, _, en, _ in bench["cases"]:
        cols.append(f"V ({en})"); widths.append(170 if len(bench["cases"]) == 1 else 172)
    rows = []
    for n in bench["nets"]:
        row = [n, measure_point(c, n)]
        for *_, res in bench["cases"]:
            v = res.get("net_v", {}).get(n) if res.get("ok") else None
            row.append(_fmt_v(v) if v else "-")
        rows.append(row)
    y = _table(pdf, y, cols, rows, widths)
    y = _para(pdf, 40, y, "A swing such as 0.0-7.2 V means the net switches; a multimeter shows a changing or average value. "
              "Simulated values: real parts differ by their tolerance (resistors 1%, capacitors 10-20%, LED Vf). "
              "J1.1 = pin 1 of J1. Full Hebrew guide with troubleshooting: GUIDE_" + c.name + "_he.html.", 8, col="#555555")
    if c.logic:
        from .wiring import wiring_pdf_page
        wiring_pdf_page(pdf, board)
        pdf.new_page()
        y = H - 50
        pdf.text(40, y, "Inputs and outputs (field wiring)", 14, True)
        y -= 14
        rows = [[d, t, pins, en, pin, w] for d, t, pins, _, en, pin, w in io_rows(c)]
        y = _table(pdf, y, ["Dir", "Terminal", "Pins", "Meaning", "Nano", "Type"], rows, [30, 50, 110, 220, 40, 65])
        for ln in ("3-wire PNP 12 V proximity sensor: brown = pin 1 (+12V), blue = pin 3 (GND), black = pin 2 (SIG).",
                   "Dry contact (LPR relay, loop detector, button, photocell): between pin 1 (+12V) and pin 2 (SIG).",
                   "NC input: open contact or a cut cable reads as the event (fail-safe).",
                   "OPEN/CLOSE: isolated opto contact, max 35 V, at least 5 mA. Connect in place of the barrier controller's push button. "
                   "Never 230 V, never a relay coil.",
                   "The barrier's safety photocell must ALSO be wired to the barrier controller's own safety input.",
                   f"Firmware: firmware/{c.name}/{c.name}.ino (Arduino IDE, board Arduino Nano, ATmega328P)."):
            y = _para(pdf, 40, y, ln, 9) - 3
    return pdf.build()


def _fmt_ohm(r):
    return f"{r / 1e6:.2f} Mohm" if r >= 1e6 else f"{r / 1e3:.2f} kohm" if r >= 1e3 else f"{r:.0f} ohm"


def _fmt_v(v):
    if v["max"] - v["min"] < 0.05:
        return f"{v['avg']:.2f} V"
    return f"{v['min']:.2f} - {v['max']:.2f} V (avg {v['avg']:.2f})"


# ------------------------------------------------------------------ controller logic (I/O, states, scenarios)
def io_rows(c):
    """[(direction, terminal, pins text, meaning he, meaning en, mcu pin, wiring)] for a controller board."""
    m = c.logic or {}
    rows = []
    for x in m.get("inputs", []):
        p = c.part(x["terminal"])
        pins = ", ".join(f"{k}={v}" for k, v in p.pin_names.items() if v)
        rows.append(("IN", x["terminal"], pins, x["he"], x["desc_en"], x["pin"], x["wiring"]))
    for o in m.get("outputs", []):
        p = c.part(o["terminal"])
        pins = ", ".join(f"{k}={v}" for k, v in p.pin_names.items() if v)
        rows.append(("OUT", o["terminal"], pins, o["he"], o["desc_en"], ("D" + o["pin"]), o["kind"]))
    return rows


def logic_html(c, board=None) -> str:
    if not c.logic:
        return ""
    from . import logic as L
    from .wiring import wiring_ops, wiring_svg
    if board is None:
        from .router import route
        board = route(c)
    wnotes = "".join(f"<tr><td><b>{html.escape(t)}</b></td><td>{html.escape(n)}</td></tr>" for t, n in wiring_ops(board, "he")[3])
    e = html.escape
    try:
        cm = L.compile_machine(c.logic)
        ver = L.verify(cm)
    except L.ExprError as err:
        return f"<h2>8. לוגיקה</h2><div class='danger'>הלוגיקה לא תקינה: {e(str(err))}</div>"
    m = c.logic
    io = "".join(f"<tr><td>{'כניסה' if d == 'IN' else 'יציאה'}</td><td class='m'><b>{e(t)}</b></td><td class='m'>{e(pins)}</td>"
                 f"<td>{e(he)}</td><td class='m'>{e(pin)}</td><td>{e(w)}</td></tr>" for d, t, pins, he, _, pin, w in io_rows(c))
    wiring = "".join(f"<li><b class='m'>{e(x['terminal'])}</b> {e(x['he'])}: {e(x['desc'])}.</li>" for x in m["inputs"] + m["outputs"])
    prm = "".join(f"<tr><td>{e(v['he'])}</td><td class='m'>{e(k)}</td><td class='m'>{v['v']:g} {e(v.get('unit', ''))}</td></tr>"
                  for k, v in m["params"].items())
    st = ""
    for sid, s_ in cm["states"].items():
        outs = [f"{o}: {'מהבהב' if md == 'flash' else 'דולק'}" for o, md in s_.get("steady", {}).items()]
        outs += [f"{o}: פולס {m['params'][pr]['v']:g}s" for o, pr in s_.get("pulse", [])]
        go = "<br>".join(f"<span class='m'>{e(g['cond'])}</span> ← <b>{e(cm['states'][g['to']]['he'])}</b> ({e(g['reason'])})" for g in s_["go"])
        st += (f"<tr><td><b>{e(s_['he'])}</b><div class='muted m'>{e(sid)}</div></td><td>{e(s_.get('desc', ''))}</td>"
               f"<td>{e(', '.join(outs) or 'הכול כבוי')}</td><td>{go}</td></tr>")
    sc = "".join(f"<tr><td>{'✅' if r['ok'] else '❌'}</td><td><b>{e(r['he'])}</b></td><td>{e(r['expect'])}</td>"
                 f"<td>{e(r['final_he'])}</td></tr>" for r in ver["scenarios"])
    rules = "".join(f"<li>{e(r['he'])}</li>" for r in m.get("safety_rules", []))
    return f"""
<h2>8. כניסות, יציאות ולוגיקה</h2>
<h3>שרטוט חיווט: איך מחברים כל רכיב חיצוני</h3>
<div class="drawing">{wiring_svg(board)}</div>
<table><tr><th>מחבר ורכיב</th><th>איך מחברים</th></tr>{wnotes}</table>
<p class="muted">צבעי החוטים: אדום = +12V, שחור = GND/COM, כתום = אות, חום/שחור/כחול = חוטי החיישן. הקו מגיע בדיוק לפין במהדק.</p>
<table><tr><th>כיוון</th><th>מחבר</th><th>פינים</th><th>משמעות</th><th>פין ב-Nano</th><th>חיווט</th></tr>{io}</table>
<p class="muted">NO = מגע פתוח במנוחה, נסגר באירוע. NC = סגור במנוחה: מגע פתוח <b>או כבל קטוע</b> נקראים כאירוע (כשל בטוח).</p>
<h3>חיבור בשטח</h3>
<ul>
<li><b>חיישן קרבה 3 חוטים PNP ‏12V</b>: חום ← פין 1 (+12V), כחול ← פין 3 (GND), שחור (אות) ← פין 2 (SIG). חיישן NPN לא מתאים לכניסות האלה.</li>
<li><b>מגע יבש</b> (ממסר של מצלמת LPR, גלאי לולאה, לחצן, תא בטיחות): בין פין 1 (+12V) לפין 2 (SIG). פין 3 לא בשימוש.</li>
<li><b>יציאות OPEN/CLOSE</b>: מגע מבודד בין COM ליציאה. מחברים במקום לחצן OPEN / CLOSE של בקר המחסום, COM לצד ה-COM של הבקר. עד 35V ו-5mA לפחות. לא לסליל ממסר ולא ל-230V.</li>
<li><b>נורה</b>: נורת LED ‏12V עד 0.5A בין + ל-−.</li>
{wiring}
</ul>
<h3>פרמטרים</h3>
<table><tr><th>פרמטר</th><th>שם בקוד</th><th>ערך</th></tr>{prm}</table>
<h3>מצבים ומעברים</h3>
<table><tr><th>מצב</th><th>מה קורה</th><th>יציאות</th><th>מעברים (תנאי ← מצב הבא)</th></tr>{st}</table>
<h3>אימות אוטומטי</h3>
<p>כללי בטיחות שנבדקו:</p><ul>{rules}</ul>
<table><tr><th></th><th>תרחיש</th><th>מה צריך לקרות</th><th>מצב בסוף</th></tr>{sc}</table>
<p>{ver['random_runs']} ריצות אקראיות של כל הכניסות: {'אין אף הפרה של כלל בטיחות' if not ver['n_violation_runs'] else f"<b>{ver['n_violation_runs']} ריצות עם הפרה</b>"},
{'וכולן חזרו למצב סגור כשהכניסות נרגעו' if not ver['stuck_runs'] else f"<b>{ver['stuck_runs']} ריצות לא חזרו למנוחה</b>"}.</p>
<p class="muted">האימות בודק את הלוגיקה בסימולציה, לא את המחסום ולא את החיישנים בפועל. לפני שימוש עם רכבים ואנשים: בדיקה בשטח של כל תרחיש, ובפרט של תא הבטיחות.</p>
<h3>העלאת הקוד ל-Nano</h3>
<ol>
<li>התקן Arduino IDE. פתח את <span class="m">firmware/{e(c.name)}/{e(c.name)}.ino</span> מהחבילה.</li>
<li>Tools ← Board: <b>Arduino Nano</b>, Processor: <b>ATmega328P</b> (בחיקויים זולים: <b>Old Bootloader</b>), Port: היציאה של ה-Nano.</li>
<li>Upload. אחרי ההעלאה: Serial Monitor ב-9600. כל מעבר מצב מודפס עם הסיבה.</li>
<li>הכנס את ה-Nano לשקע לפי הכיתוב: פין VIN של ה-Nano על VIN בכרטיס, GND על GND. הפוך = Nano שרוף.</li>
<li>בדיקה בלי מחסום: גשר כל כניסה (פין 1 לפין 2) ובדוק במודד את מגע היציאה ואת הנורה, לפי טבלת התרחישים.</li>
</ol>"""


# ------------------------------------------------------------------ Hebrew HTML guide
def _troubleshooting(c):
    rows = [
        ("הזרם קופץ מיד לגבול שהוגדר, או שהספק נכנס להגבלה", "קצר או רכיב הפוך",
         "נתק מיד. בדוק בזכוכית מגדלת גשרי בדיל בין פינים, את כיוון הרכיבים לפי השרטוט ואת קוטביות ההזנה."),
        ("אין זרם בכלל (0mA)", "אין חיבור",
         f"בדוק את הלחמת {c.supply['connector']} ואת קוטביות החוטים."
         + (" אם יש דיודת הגנה, חיבור הפוך פשוט לא יעבוד, וזה תקין." if any(p.kind == "diode" and p.value.upper().startswith("SS") for p in c.parts) else "")),
    ]
    kinds = {p.kind for p in c.parts}
    if "led" in kinds:
        rows.append(("הלד לא נדלק", "לד הפוך או נגד לא נכון",
                     "מדוד מתח על הלד: מעל 2.5V בלי אור פירושו לד הפוך. בדוק את ערך הנגד שבטור לפי ה-BOM."))
    if "ne555" in kinds:
        rows.append(("ה-555 לא מהבהב", "טיימר לא מתנדנד",
                     "מדוד את פין 8 (VCC) ואת פין 4 (RESET): שניהם צריכים להיות במתח ההזנה. על פין 6 המתח צריך לנוע בין שליש לשני שלישים ממתח ההזנה. אם הוא תקוע, בדוק את C1 ואת פין 1 של השבב."))
    if "regulator" in kinds:
        rows.append(("אין מתח ביציאת המייצב, או שהיציאה שווה לכניסה", "מייצב, קבל או מתח כניסה",
                     "מתח הכניסה צריך להיות לפחות 1.2V מעל היציאה. בדוק את הלחמת הפד הגדול (TAB) ואת קבל היציאה."))
        rows.append(("המייצב חם מאוד", "הספק גבוה",
                     "המייצב שורף את הפרש המתחים כפול הזרם. בזרם גבוה, מתח כניסה נמוך יותר או מייצב ממותג."))
    if "npn" in kinds:
        rows.append(("העומס לא נדלק כשהכניסה גבוהה", "טרנזיסטור לא נפתח",
                     "מדוד בין הבסיס לאמיטר: צריך להיות כ-0.7V. בין הקולקטור לאמיטר כשהוא דולק: פחות מ-0.3V. אם Vce גבוה, הטרנזיסטור לא ברוויה."))
    return rows


def guide_html(board: Board, bench: dict | None = None, drc: dict | None = None) -> str:
    c = board.circuit
    bench = bench or bench_data(c)
    e = html.escape
    sup = c.supply
    hand = [p for p in c.parts if p.hand_solder]
    jlc = [p for p in c.parts if not p.hand_solder]
    r = bench["r_dc"]
    svg = drawing_svg(board)
    # parts
    def orient_html(p):
        if p.kind != "connector":
            return e(orientation(p, c)[1])
        pins = ", ".join(f"<span class='m'>{e(k)}={e(v)}</span>" for k, v in p.pin_names.items() if v)
        return "פינים: " + pins + (" · <b>כניסת הזנה, שים לב לקוטביות</b>" if p.ref == sup.get("connector") else "")
    part_rows = "".join(
        f"<tr><td class='m'>{e(p.ref)}</td><td>{e(KIND_HE.get(p.kind, p.kind))}</td><td class='m'>{e(p.value)}</td>"
        f"<td class='m'>{e(p.footprint.name)}</td><td class='m'>{e(p.lcsc or '-')}</td>"
        f"<td>{'<b class=hand>הלחמה ידנית</b>' if p.hand_solder else 'JLCPCB'}</td><td>{orient_html(p)}</td></tr>"
        for p in c.parts)
    # hand solder steps
    hs = ""
    for p in hand:
        pins = ", ".join(f"פין {e(k)} = <span class='m'>{e(v)}</span>" for k, v in p.pin_names.items() if v)
        is_sup = p.ref == sup["connector"]
        hs += (f"<li><b class='m'>{e(p.ref)}</b> ({e(p.value)}, {e(p.footprint.name)}): מכניסים את המחבר מהצד העליון (הצד עם הכיתוב), "
               f"הופכים את הכרטיס ומלחימים מלמטה. מתחילים מפין אחד, מיישרים את המחבר ורק אז מלחימים את השאר. {pins}."
               + (f" <b>זו כניסת ההזנה: פין {e(sup['pos'])} הוא הפלוס (מסומן באדום בשרטוט), פין {e(sup['neg'])} הוא GND.</b>" if is_sup else "")
               + "</li>")
    # bench
    cases = bench["cases"]
    cur = "".join(f"<li>{e(he)}: ממוצע <b>{res['i_sup_avg_ma']:.1f}mA</b>, שיא {res['i_sup_max_ma']:.1f}mA.</li>"
                  for _, he, _, res in cases if res.get("ok"))
    head = "".join(f"<th>{e(he)}</th>" for _, he, _, _ in cases)
    vrows = ""
    for n in bench["nets"]:
        cells = ""
        for *_, res in cases:
            v = res.get("net_v", {}).get(n) if res.get("ok") else None
            cells += f"<td class='m'>{e(_fmt_v(v)) if v else '-'}</td>"
        vrows += f"<tr><td class='m'><b>{e(n)}</b></td><td class='m'>{e(measure_point(c, n))}</td>{cells}</tr>"
    behave = ""
    for _, he, _, res in cases:
        if not res.get("ok"):
            continue
        ms = {m["label"]: m for m in res["measurements"]}
        items = []
        if "תדר נמדד" in ms:
            items.append(f"תדר {ms['תדר נמדד']['value']}Hz (מחזור {ms.get('מחזור', {}).get('value', '?')}s), duty {ms.get('Duty נמדד', {}).get('value', '?')}%")
        for d, pk in (res.get("led_peak") or {}).items():
            items.append(f"{d} {'נדלק' if pk > 0.5 else 'כבוי'} ({pk:.1f}mA בשיא)")
        for m in res["measurements"]:
            if m["label"].startswith(("Vce", "מתח יציאה", "טמפ'")):
                items.append(f"{m['label']}: {m['value']} {m['unit']}")
        warns = [w["msg"] for w in res.get("warnings", [])]
        behave += f"<li><b>{e(he)}:</b> {e(' · '.join(items) or 'ראה טבלת המתחים')}" + \
                  "".join(f"<div class='warn'>⚠ {e(w)}</div>" for w in warns) + "</li>"
    trouble = "".join(f"<tr><td>{e(a)}</td><td>{e(b)}</td><td>{e(d)}</td></tr>" for a, b, d in _troubleshooting(c))
    rcheck = (f"צריך להראות בערך <b class='m'>{_fmt_ohm(r)}</b> (רק הנגדים נספרים). קריאה נמוכה מ-10Ω היא קצר: אל תחבר מתח."
              if r else "אין מסלול דרך נגדים, ולכן המודד יראה OL או ערך שעולה לאט (הקבלים נטענים). קריאה של 0Ω היא קצר: אל תחבר מתח.")
    sig = ""
    if c.lab.get("signal", {}).get("connector"):
        s = c.lab["signal"]
        sig = (f"<li>הכניסה <b class='m'>{e(s['connector'])}.{e(s['pos'])}</b>: לבדיקה, חבר אותה פעם ל-{s.get('amp', 5):g}V "
               f"(דרך היציאה של המיקרו-בקר, או ישירות מהספק אם הוא {s.get('amp', 5):g}V) ופעם ל-GND. אל תשאיר אותה צפה בזמן המדידה.</li>")
    return f"""<!DOCTYPE html>
<html lang="he" dir="rtl"><head><meta charset="utf-8"><title>מדריך הרכבה ובדיקה - {e(c.name)}</title>
<style>
body{{font-family:"Segoe UI",Arial,sans-serif;max-width:960px;margin:24px auto;padding:0 18px;color:#17231c;line-height:1.55}}
h1{{font-size:22px;margin-bottom:4px}} h2{{font-size:17px;margin-top:28px;border-bottom:2px solid #1f6f47;padding-bottom:3px}}
table{{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0}} td,th{{border:1px solid #d6ddd5;padding:5px 7px;text-align:start;vertical-align:top}}
th{{background:#eef3ee}} .m{{font-family:Consolas,monospace;direction:ltr;unicode-bidi:isolate}}
.hand{{color:#9a5b00}} .box{{background:#f4f7f3;border:1px solid #d6ddd5;border-radius:8px;padding:10px 14px}}
.warn{{color:#9a3b00;font-size:13px}} .danger{{background:#fde7e5;color:#b3261e;padding:8px 12px;border-radius:6px}}
.drawing{{border:1px solid #d6ddd5;border-radius:8px;padding:8px;text-align:center;background:#fff}}
.legend span{{display:inline-block;margin-inline-end:16px;font-size:13px}} .sw{{display:inline-block;width:14px;height:10px;border:1px solid #333;vertical-align:middle;margin-inline-end:4px}}
ol li,ul li{{margin-bottom:6px}} .muted{{color:#5d6b62;font-size:12.5px}}
@media print{{body{{margin:0;max-width:none}} h2{{break-after:avoid}} table,.drawing{{break-inside:avoid}} .noprint{{display:none}}}}
</style></head><body>
<p class="noprint"><button onclick="print()">🖨 הדפס / שמור כ-PDF</button></p>
<h1>מדריך הרכבה ובדיקה: {e(c.title_he or c.name)}</h1>
<p class="muted">כרטיס {c.board_w:g}×{c.board_h:g} מ"מ, 2 שכבות · {len(c.parts)} רכיבים: {len(jlc)} מורכבים ב-JLCPCB, {len(hand)} בהלחמה ידנית ·
הזנה {sup['default_v']:g}V (טווח תכנון {sup.get('min_v', 0):g}–{sup.get('max_v', 0):g}V) · DRC {'עבר' if (drc or {}).get('ok', True) else 'נכשל'}</p>
<div class="danger">⚠ הכרטיס מיועד למתח נמוך בלבד (עד {sup.get('max_v', 0):g}V DC). לעולם לא לחבר למתח רשת (230V).</div>

<h2>1. שרטוט הרכבה</h2>
<div class="drawing">{svg}</div>
<p class="legend"><span><i class="sw" style="background:{JLC_FILL}"></i>מורכב ב-JLCPCB</span><span><i class="sw" style="background:{HAND_FILL}"></i>הלחמה ידנית</span>
<span><b style="color:{RED}">▌</b> קתודה של לד/דיודה</span><span><b style="color:{RED}">◉</b> פין 1</span><span><b style="color:{RED}">▢</b> פין הפלוס של ההזנה</span></p>
<p class="muted">מבט מלמעלה. אותו שרטוט נמצא גם בקובץ ASSEMBLY_{e(c.name)}.pdf שבחבילה.</p>

<h2>2. רשימת רכיבים וכיוון</h2>
<table><tr><th>מק"ט</th><th>סוג</th><th>ערך</th><th>מארז</th><th>LCSC</th><th>הרכבה</th><th>כיוון</th></tr>{part_rows}</table>
<p class="muted">מק"טי LCSC לא אומתו מול המלאי. בדוק כל אחד בספריית החלקים של JLCPCB לפני תשלום.</p>

<h2>3. הזמנה מ-JLCPCB</h2>
<ol>
<li>ב-jlcpcb.com: Order now ← Add gerber file ← <span class="m">gerbers_{e(c.name)}.zip</span>. השאר 2 שכבות, 1.6mm, HASL.</li>
<li>הפעל <b>PCB Assembly</b>, צד <b>Top</b>, ובחר כמות להרכבה.</li>
<li>העלה את <span class="m">BOM_{e(c.name)}_JLCPCB.csv</span> ואת <span class="m">CPL_{e(c.name)}_JLCPCB.csv</span>.</li>
<li>בתצוגת ההרכבה (Placement preview) השווה לשרטוט שלמעלה: פין 1 של כל שבב ליד הנקודה האדומה, וצד הקתודה של כל לד ודיודה בצד הפס האדום. אם רכיב מסובב, תקן שם את הסיבוב.</li>
<li>הרכיבים להלחמה ידנית לא נמצאים בקובצי ההרכבה. מזמינים אותם בנפרד: {e(', '.join(f'{p.ref} ({p.value})' for p in hand) or 'אין')}.</li>
</ol>

<h2>4. כשהכרטיס מגיע: בדיקה בעין</h2>
<ol>
<li>בזכוכית מגדלת: אין גשרי בדיל בין פינים סמוכים, במיוחד ברגליים של השבבים.</li>
<li>כיוון: השווה כל רכיב מקוטב לשרטוט (פין 1, קתודות).</li>
<li>אין רכיב חסר או עקום (כל מק"ט מהטבלה במקומו).</li>
</ol>

<h2>5. הלחמה ידנית</h2>
<ol>{hs or '<li>אין רכיבים להלחמה ידנית.</li>'}
<li>אחרי ההלחמה: נקה שאריות פלקס באלכוהול איזופרופילי ובדוק שאין גשר בין פיני המחבר.</li></ol>

<h2>6. הדלקה ראשונה</h2>
<div class="box"><ol>
<li><b>לפני מתח: בדיקת קצר.</b> מודד במצב התנגדות בין <span class="m">{e(sup['connector'])}.{e(sup['pos'])}</span> (+) ל-GND (<span class="m">{e(sup['connector'])}.{e(sup['neg'])}</span>): {rcheck}</li>
<li>כוון ספק מעבדה ל-<b>{sup['default_v']:g}V</b> עם <b>הגבלת זרם {bench['limit_ma']}mA</b>. בלי ספק עם הגבלה: סוללה או ספק קטן, ויד על המתג.</li>
{sig}
<li>חבר: פלוס ל-<span class="m">{e(sup['connector'])}.{e(sup['pos'])}</span>, מינוס ל-<span class="m">{e(sup['connector'])}.{e(sup['neg'])}</span>. הזרם הצפוי:<ul>{cur}</ul>
אם הזרם גבוה פי 2 מזה או שהספק נכנס להגבלה: נתק מיד וראה סעיף 7.</li>
{f"<li>{e(load_note(c)[1])}</li>" if load_note(c) else ""}
<li>מה אמור לקרות:<ul>{behave}</ul></li>
<li>מדידת מתחים: חוד שחור על GND, חוד אדום על נקודת המדידה.</li>
</ol></div>
<table><tr><th>רשת</th><th>נקודת מדידה</th>{head}</tr>{vrows}</table>
<p class="muted">הערכים מהמעבדה (סימולציה) במתח הנומינלי, אחרי שהמעגל התייצב. טווח כמו 0.00–7.22V פירושו שהרשת מתחלפת: מודד רגיל יראה ערך זז או ממוצע.
רכיבים אמיתיים שונים בטולרנס שלהם (נגדים 1%, קבלים 10–20%, מתח הלד), ולכן סטייה של כמה אחוזים תקינה. "J1.1" פירושו פין 1 של J1.</p>

<h2>7. אם משהו לא עובד</h2>
<table><tr><th>מה רואים</th><th>סיבה סבירה</th><th>מה לבדוק</th></tr>{trouble}</table>
{logic_html(c, board)}
<p class="muted">נוצר ב-PCBForge. המדריך מבוסס על התכנון ועל הסימולציה, ואינו מחליף שיקול דעת ובדיקה זהירה.</p>
</body></html>"""
