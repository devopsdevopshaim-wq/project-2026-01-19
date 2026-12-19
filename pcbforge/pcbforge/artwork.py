"""Silkscreen artwork: component outlines, pin-1 marks, reference designators, labels."""
from .font import text_strokes
from .model import Circuit


def silk_lines(c: Circuit):
    """Returns list of polylines (board coords) for the top silkscreen."""
    lines = []
    for p in c.parts:
        bw, bh = p.footprint.body
        hw, hh = bw / 2 + 0.25, bh / 2 + 0.25
        if p.kind in ("resistor", "capacitor", "led", "diode"):
            # draw only the long sides so silk never covers pads
            for sy in (-1, 1):
                lines.append([p.local_to_world(-0.3, sy * (hh + 0.05)), p.local_to_world(0.3, sy * (hh + 0.05))])
        else:
            pts = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh), (-hw, -hh)]
            if p.kind in ("ne555", "npn", "regulator"):
                pts = [(-1.4, -hh), (1.4, -hh), (1.4, hh), (-1.4, hh), (-1.4, -hh)]
            lines.append([p.local_to_world(x, y) for x, y in pts])
        if p.kind in ("opto", "mosfet"):
            pad = next(pd for pd in p.footprint.pads if pd.name == "1")
            x, y, w, h = p.pad_world(pad)
            lx, ly = p.local_to_world(pad.x * 0.55, pad.y + (0.0 if p.kind == "opto" else 0.0))
            lines.append(_circle(lx, ly, 0.3))
        if p.kind == "ne555":
            # pin-1 dot inside the body outline
            mx, my = {"ne555": (-0.8, 1.8), "npn": (-0.2, 1.0), "regulator": (-1.0, 2.6)}[p.kind]
            wx, wy = p.local_to_world(mx, my)
            lines.append(_circle(wx, wy, 0.25))
        elif p.kind in ("led", "diode"):
            # cathode bar on the pad-1 side
            bx = -1.75 if p.kind == "led" else -2.4
            lines.append([p.local_to_world(bx, -0.75), p.local_to_world(bx, 0.75)])
        # reference designator above/beside the part
        tx, ty = _label_pos(p)
        lines += text_strokes(p.ref, tx, ty, 0.9)
    for p in c.parts:
        if p.kind == "nano":
            # every socket pin labelled inside the outline, so the module goes in the right way round
            for pad in p.footprint.pads:
                txt = NANO_SHORT.get(p.pin_names.get(pad.name, ""), p.pin_names.get(pad.name, ""))[:4]
                x, y, w, h = p.pad_world(pad)
                inward = 1 if y < p.y else -1
                if p.rot % 180 == 90:
                    lines += text_strokes(txt, x, y + inward * 2.0 - 0.3, 0.6)
                else:
                    lines += text_strokes(txt, x - inward * 2.6, y - 0.3, 0.6)
            continue
        if p.kind != "connector":
            continue
        for pad in p.footprint.pads:
            txt = p.pin_names.get(pad.name, "")[:4]
            if not txt:
                continue
            x, y, w, h = p.pad_world(pad)
            if p.rot % 180 == 90 and p.params.get("terminal"):
                # pins in a row: label under (bottom edge) or over (top edge) each pad
                below = -1 if p.y > c.board_h / 2 else 1
                lines += text_strokes(txt, x, y + (-(h / 2) - 1.4 if below < 0 else h / 2 + 0.6), 0.8)
                continue
            dx = 1.3 + 0.42 * len(txt)
            side = 1 if p.x < c.board_w / 2 else -1
            lines += text_strokes(txt, x + side * dx, y - 0.4, 0.8)
    title = c.silk_title or c.name.upper()[:12]
    size = min(1.0, (c.board_w - 4) / (0.85 * max(len(title), 1)))
    lines += text_strokes(title, c.board_w / 2, c.board_h - 1.9, size)
    lines += text_strokes("PCBFORGE", c.board_w / 2, 0.9, min(0.7, (c.board_w - 4) / 7))
    return lines


NANO_SHORT = {"D1/TX": "TX", "D0/RX": "RX", "AREF": "REF"}


def _circle(x, y, r, n=12):
    import math
    return [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]


def _label_pos(p):
    bw, bh = p.footprint.body
    if p.rot % 180 == 90:
        bw, bh = bh, bw
    if p.kind == "ne555":
        return p.x, p.y - 0.45
    if p.kind == "regulator":
        return p.x, p.y + 4.0
    if p.kind == "npn":
        return p.x, p.y + 2.2
    if p.kind == "connector":
        return p.x, p.y + bh / 2 + 0.7
    return p.x, p.y + bh / 2 + (0.75 if p.rot % 180 == 90 else 0.55)
