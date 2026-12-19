"""Field wiring diagram for controller boards: the board (assembly view) in the middle and every external
device (power supply, sensors, camera relay, photocell, button, barrier controller, lamp) drawn next to the
terminal it connects to, with one coloured wire per connection, down to the terminal pin.

The diagram is a list of drawing primitives in mm (y up), the same format assembly.drawing() uses, so it is
rendered both to SVG (Hebrew labels) and to the PDF (English labels)."""
from __future__ import annotations

RED, BLACK, BROWN, BLUE, ORANGE, GREY = "#d0021b", "#222222", "#8b4a1c", "#1f5fbf", "#e07b00", "#777777"
BOX_FILL, BOX_EDGE = "#f3f6fb", "#40506a"

# device kinds: title lines (he, en), pins [(label, terminal pin, wire colour)], short notes (he, en)
DEVICES = {
    "pnp": {"he": ["חיישן קרבה", "PNP ‏12V, 3 חוטים"], "en": ["Proximity sensor", "PNP 12V, 3-wire"],
            "pins": [("BN+", "1", BROWN), ("BK", "2", BLACK), ("BU-", "3", BLUE)],
            "note": ("חום ← +12V, שחור (יציאה) ← SIG, כחול ← GND. חיישן NPN לא מתאים. במקום חיישן אפשר גלאי לולאה: מגע ה-NO שלו בין +12V ל-SIG.",
                     "Brown -> +12V, black (output) -> SIG, blue -> GND. NPN sensors do not fit. A loop detector's NO contact can go between +12V and SIG instead.")},
    "relay_out": {"he": ["מצלמת LPR / קורא", "מגע ממסר ‘מורשה’"], "en": ["LPR camera / reader", "relay contact 'granted'"],
                  "pins": [("COM", "1", RED), ("NO", "2", ORANGE)],
                  "note": ("מגע יבש בלבד: COM ← +12V, NO ← SIG. פין GND לא בשימוש. המצלמה מקבלת הזנה משלה לפי היצרן.",
                           "Dry contact only: COM -> +12V, NO -> SIG. GND pin unused. The camera has its own power supply.")},
    "photocell": {"he": ["תא בטיחות - מקלט", "מגע NC (סגור = קרן פנויה)"], "en": ["Safety photocell RX", "NC contact (closed = clear)"],
                  "pins": [("+", "1", RED), ("COM", "1", RED), ("NC", "2", ORANGE), ("-", "3", BLACK)],
                  "note": ("המקלט מקבל הזנה מ-+12V/GND של אותו מחבר (אם הוא 12V). המגע: COM ← +12V, NC ← SIG. המשדר מקבל הזנה בנפרד. "
                           "חובה לחבר תא בטיחות גם לכניסת הבטיחות של בקר המחסום עצמו.",
                           "Receiver powered from +12V/GND of the same terminal (if it is a 12 V model). Contact: COM -> +12V, NC -> SIG. "
                           "The transmitter is powered separately. Also wire a photocell to the barrier controller's own safety input.")},
    "button": {"he": ["לחצן פתיחה", "NO"], "en": ["Open push button", "NO"],
               "pins": [("1", "1", RED), ("2", "2", ORANGE)],
               "note": ("לחצן רגיל-פתוח בין +12V ל-SIG. פין GND לא בשימוש.", "Normally-open button between +12V and SIG. GND pin unused.")},
    "lamp": {"he": ["נורת LED מהבהבת", "12V, עד 0.5A"], "en": ["LED warning lamp", "12V, max 0.5A"],
             "pins": [("+", "1", RED), ("-", "2", BLACK)],
             "note": ("+ של הנורה ← +, − של הנורה ← −. נורת 230V אסורה. לצופר או לממסר 12V אפשר באותו חיבור (D6 מגן).",
                      "Lamp + -> +, lamp - -> -. Never a 230 V lamp. A 12 V buzzer or relay coil may be used (D6 protects).")},
    "psu": {"he": ["ספק 12V DC", "לפחות 1A"], "en": ["12V DC supply", "at least 1A"],
            "pins": [("+", "1", RED), ("-", "2", BLACK)],
            "note": ("ספק מתח נמוך מבודד (מתאם מוסמך). + ← +12V, − ← GND. הפוך לא שורף (D1 חוסם), אבל הכרטיס לא יעבוד.",
                     "Isolated low-voltage supply (certified adapter). + -> +12V, - -> GND. Reversed does no harm (D1 blocks) but nothing works.")},
}
BARRIER = {"he": ["בקר המחסום המסחרי", "כניסות הלחצנים OPEN / CLOSE"], "en": ["Barrier controller", "push-button inputs OPEN / CLOSE"],
           "note": ("המגע מקוטב (טרנזיסטור של מצמד): COM של הכרטיס ← COM/GND של כניסות הלחצנים בבקר, OPEN/CLOSE ← הכניסה המתאימה. "
                    "מתאים לכניסה שנמשכת למתח חיובי עד 35V. אם הבקר לא מגיב: הפוך את שני החוטים של אותה יציאה. לא ל-230V.",
                    "Polarised (opto transistor): board COM -> the controller's input COM/GND, OPEN/CLOSE -> the matching input. "
                    "Works with inputs pulled up to max 35 V. If the controller does not react, swap the two wires of that output. Never 230 V.")}


def _shift(ops, dx, dy):
    out = []
    for op in ops:
        k = op[0]
        if k == "rect":
            out.append(("rect", op[1] + dx, op[2] + dy) + tuple(op[3:]))
        elif k == "circle":
            out.append(("circle", op[1] + dx, op[2] + dy) + tuple(op[3:]))
        elif k == "line":
            out.append(("line", [(x + dx, y + dy) for x, y in op[1]]) + tuple(op[2:]))
        elif k == "text":
            out.append(("text", op[1] + dx, op[2] + dy) + tuple(op[3:]))
    return out


def _groups(c):
    """[(device kind or 'barrier', [(terminal ref, logic item)])] for every field terminal."""
    m = c.logic or {}
    g = [("psu", [(c.supply["connector"], None)])]
    for x in m.get("inputs", []):
        g.append((x.get("device", "button"), [(x["terminal"], x)]))
    bar = [(o["terminal"], o) for o in m.get("outputs", []) if o.get("device") == "barrier"]
    if bar:
        g.append(("barrier", bar))
    for o in m.get("outputs", []):
        if o.get("device") != "barrier":
            g.append((o.get("device", "lamp"), [(o["terminal"], o)]))
    return g


def wiring_ops(board, lang="he"):
    """Returns (ops, width_mm, height_mm, notes[(title, text)])."""
    from .assembly import drawing
    c = board.circuit
    BX, BY = 56.0, 48.0
    W, H = BX + c.board_w + 14.0, c.board_h + 2 * BY
    ops = [("rect", 0, 0, W, H, None, 0, "#ffffff")]
    ops += _shift(drawing(board), BX, BY)
    wires, notes = [], []
    lane = {"top": 0, "bottom": 0, "left": 0}

    def pin_xy(ref, pin):
        p = c.part(ref)
        x, y, _, _ = p.pad_world(p.pad(pin))
        return x + BX, y + BY

    def box(x0, y0, w, h, lines, size=1.7, top_pad=3.0):
        ops.append(("rect", x0, y0, w, h, BOX_EDGE, 0.3, BOX_FILL))
        for i, ln in enumerate(lines):
            ops.append(("text", x0 + w / 2, y0 + h - top_pad - i * (size + 0.9), ln, size if i == 0 else size * 0.8,
                        "#17231c" if i == 0 else "#40506a", "middle"))

    for kind, items in _groups(c):
        spec = BARRIER if kind == "barrier" else DEVICES.get(kind, DEVICES["button"])
        title = spec["he" if lang == "he" else "en"]
        notes.append((" / ".join(r for r, _ in items) + ": " + title[0], spec["note"][0 if lang == "he" else 1]))
        # (device pin label, target terminal pin xy, colour)
        conns = []
        if kind == "barrier":
            for ref, o in items:
                conns.append(("COM", pin_xy(ref, "1"), BLACK))
                conns.append((o["id"], pin_xy(ref, "2"), ORANGE))
        else:
            ref = items[0][0]
            for lab, tp, col in spec["pins"]:
                conns.append((lab, pin_xy(ref, tp), col))
        tx = [p[0] for _, p, _ in conns]
        ty = [p[1] for _, p, _ in conns]
        side = "left" if kind == "psu" else ("top" if sum(ty) / len(ty) > BY + c.board_h / 2 else "bottom")
        n = len(conns)
        straight = len({round(x, 2) for x in tx}) == n
        if side == "left":
            bw, bh = 30.0, 16.0
            x0, y0 = 10.0, sum(ty) / n - bh / 2
            box(x0, y0, bw, bh, title, top_pad=4.0)
            for i, (lab, (px, py), col) in enumerate(conns):
                dy = py
                ex = x0 + bw
                ops.append(("text", ex - 1.0, dy - 0.7, lab, 1.6, col, "end"))
                wires.append(("line", [(ex, dy), (px - 6, dy), (px - 6, py), (px, py)] if abs(dy - py) > 0.01 else [(ex, dy), (px, py)], col, 0.7))
                wires.append(("circle", px, py, 0.7, None, 0, col))
            continue
        cx = (min(tx) + max(tx)) / 2
        span = max(tx) - min(tx)
        bw = max(span + 8.0, 19.0)
        bh = 15.0
        gap = 20.0
        y0 = BY + c.board_h + gap if side == "top" else BY - gap - bh
        x0 = cx - bw / 2
        box(x0, y0, bw, bh, title, top_pad=3.0 if side == "top" else 6.5)
        edge = y0 if side == "top" else y0 + bh
        for i, (lab, (px, py), col) in enumerate(conns):
            dx = px if straight else x0 + (bw / (n + 1)) * (i + 1)
            ops.append(("text", dx, edge + (1.3 if side == "top" else -2.6), lab, 1.5, col, "middle"))
            if abs(dx - px) < 0.01:
                pts = [(dx, edge), (px, py)]
            else:
                ym = edge + (-1 if side == "top" else 1) * (4.0 + 2.2 * i)
                pts = [(dx, edge), (dx, ym), (px, ym), (px, py)]
            wires.append(("line", pts, col, 0.7))
            wires.append(("circle", dx, edge, 0.6, None, 0, col))
            wires.append(("circle", px, py, 0.7, None, 0, col))
    ops += wires
    head = "חיווט בשטח: מה מחברים לכל מחבר" if lang == "he" else "Field wiring: what goes on each terminal"
    ops.append(("text", W / 2, H - 4.5, head, 3.2, "#17231c", "middle"))
    return ops, W, H, notes


def wiring_svg(board, px_per_mm=6) -> str:
    from .assembly import drawing_svg
    ops, W, H, _ = wiring_ops(board, "he")

    class _C:   # drawing_svg reads board.circuit.board_w/h for its frame
        pass
    fake = _C()
    fake.circuit = _C()
    fake.circuit.board_w, fake.circuit.board_h = W - 4, H - 4
    return drawing_svg(fake, ops=[_shift([o], -2, -2)[0] for o in ops], px_per_mm=px_per_mm)


def wiring_pdf_page(pdf, board):
    """Adds one PDF page with the diagram (English labels) and the per-device notes."""
    from .assembly import _draw_ops_pdf, _para
    ops, W, H, notes = wiring_ops(board, "en")
    PW, PH = pdf.W, pdf.H
    pdf.new_page()
    s = min((PW - 60) / W, (PH * 0.62) / H)
    ox, oy = (PW - W * s) / 2, PH - 40 - H * s
    _draw_ops_pdf(pdf, ops, ox, oy, s)
    y = oy - 16
    for t, txt in notes:
        y = _para(pdf, 40, y, f"{t}: {txt}", 8) - 2
    _para(pdf, 40, y - 4, "Wire colours: red = +12V, black = GND / COM, orange = signal, brown/black/blue = sensor wires. "
          "Low voltage only. Installation, 230 V and barrier safety checks: licensed installer / electrician.", 8, col="#555555")
