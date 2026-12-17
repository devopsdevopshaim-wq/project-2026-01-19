"""Silkscreen artwork: component outlines, pin-1 marks, reference designators, labels."""
from .font import text_strokes
from .model import Circuit


def silk_lines(c: Circuit):
    """Returns list of polylines (board coords) for the top silkscreen."""
    lines = []
    for p in c.parts:
        bw, bh = p.footprint.body
        hw, hh = bw / 2 + 0.25, bh / 2 + 0.25
        if p.kind in ("resistor", "capacitor", "led"):
            # draw only the long sides so silk never covers pads
            for sy in (-1, 1):
                lines.append([p.local_to_world(-0.3, sy * (hh + 0.05)), p.local_to_world(0.3, sy * (hh + 0.05))])
        else:
            pts = [(-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh), (-hw, -hh)]
            if p.kind == "ne555":
                pts = [(-1.4, -hh), (1.4, -hh), (1.4, hh), (-1.4, hh), (-1.4, -hh)]
            lines.append([p.local_to_world(x, y) for x, y in pts])
        if p.kind == "ne555":
            # pin-1 dot inside the body outline
            wx, wy = p.local_to_world(-0.8, 1.8)
            lines.append(_circle(wx, wy, 0.25))
        elif p.kind == "led":
            # cathode bar on the pad-1 side
            lines.append([p.local_to_world(-1.75, -0.75), p.local_to_world(-1.75, 0.75)])
        # reference designator above/beside the part
        tx, ty = _label_pos(p)
        lines += text_strokes(p.ref, tx, ty, 0.9)
    if c.supply:
        j = c.part(c.supply["connector"])
        for pin, txt in ((c.supply["pos"], "+"), (c.supply["neg"], "-")):
            x, y, w, h = j.pad_world(j.pad(pin))
            lines += text_strokes(txt, x + 1.9, y - 0.45, 0.9)
    lines += text_strokes("555 BLINK", c.board_w / 2 + 3, c.board_h - 2.0, 1.0)
    lines += text_strokes("PCBFORGE V1", c.board_w / 2 + 3, 1.0, 0.8)
    return lines


def _circle(x, y, r, n=12):
    import math
    return [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n)) for i in range(n + 1)]


def _label_pos(p):
    bw, bh = p.footprint.body
    if p.rot % 180 == 90:
        bw, bh = bh, bw
    if p.kind == "ne555":
        return p.x, p.y - 0.45
    if p.kind == "connector":
        return p.x, p.y + bh / 2 + 0.7
    return p.x, p.y + bh / 2 + (0.75 if p.rot % 180 == 90 else 0.55)
