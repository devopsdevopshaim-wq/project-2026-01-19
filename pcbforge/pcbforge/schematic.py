"""Automatic schematic drawing in the net-label style: every part is drawn with its standard symbol and
each pin ends in a short wire with the net's name (pins with the same name are connected).
VCC/VIN/VOUT get a power arrow, GND a ground symbol."""
from __future__ import annotations
from html import escape
from .model import Circuit

INK = "#1d3557"
POWER = {"VCC", "VIN", "VOUT"}
CELL_W, CELL_H = 190, 150


def _label(x, y, net, anchor, dx):
    """Pin stub end at (x, y) with net label; ground/power symbols for supply nets."""
    if net == "GND":
        return (f'<path d="M{x} {y} v10 M{x-9} {y+10} h18 M{x-6} {y+14} h12 M{x-3} {y+18} h6" class="w"/>')
    if net in POWER:
        return (f'<path d="M{x} {y} v-10 M{x-7} {y-10} h14" class="w"/>'
                f'<text x="{x}" y="{y-15}" class="n" text-anchor="middle">{escape(net)}</text>')
    tx = x + dx
    return f'<text x="{tx}" y="{y+4}" class="n" text-anchor="{anchor}">{escape(net or "NC")}</text>'


def _two_pin(sym, ref, value, n1, n2, x, y, vertical=True):
    """Symbol between pin 1 (top) and pin 2 (bottom). Returns svg."""
    s = []
    top, bot = y - 45, y + 45
    s.append(f'<path d="M{x} {top} V{y-20} M{x} {y+20} V{bot}" class="w"/>')
    if sym == "R":
        s.append(f'<rect x="{x-8}" y="{y-20}" width="16" height="40" class="b"/>')
    elif sym == "C":
        s.append(f'<path d="M{x} {y-20} V{y-4} M{x-14} {y-4} h28 M{x-14} {y+4} h28 M{x} {y+4} V{y+20}" class="w"/>')
    elif sym in ("LED", "D"):
        # anode = pin 2 at the top, cathode = pin 1 at the bottom (current flows downwards)
        s.append(f'<path d="M{x} {y-20} V{y-10} M{x} {y+10} V{y+20}" class="w"/><path d="M{x-12} {y-10} H{x+12} L{x} {y+10} Z" class="d"/>'
                 f'<path d="M{x-12} {y+10} h24" class="w"/>')
        if sym == "LED":
            s.append(f'<path d="M{x+16} {y-4} l12 -9 M{x+16} {y+6} l12 -9" class="w"/>')
    s.append(f'<text x="{x+20}" y="{y-26}" class="t">{escape(ref)}</text><text x="{x+20}" y="{y+34}" class="v">{escape(value)}</text>')
    return "".join(s), (x, top), (x, bot)


def schematic_svg(c: Circuit) -> str:
    parts = list(c.parts)
    order = {"connector": 0, "regulator": 1, "ne555": 1, "npn": 2, "resistor": 3, "capacitor": 4, "diode": 4, "led": 5}
    parts.sort(key=lambda p: (order.get(p.kind, 9), p.ref))
    cols = 5 if len(parts) > 8 else 4
    out = []
    for i, p in enumerate(parts):
        col, row = i % cols, i // cols
        x = 90 + col * CELL_W
        y = 95 + row * CELL_H
        net = lambda pin: c.net_of(p.ref, pin)  # noqa: E731
        if p.kind in ("resistor", "capacitor"):
            svg, a, b = _two_pin("R" if p.kind == "resistor" else "C", p.ref, p.value, net("1"), net("2"), x, y)
            out += [svg, _label(*a, net("1"), "middle", 0) if net("1") in POWER | {"GND"} else _tl(a, net("1"), -1),
                    _label(*b, net("2"), "middle", 0) if net("2") in POWER | {"GND"} else _tl(b, net("2"), 1)]
        elif p.kind in ("led", "diode"):
            svg, a, b = _two_pin("LED" if p.kind == "led" else "D", p.ref, p.value, net("2"), net("1"), x, y)
            out += [svg, _label(*a, net("2"), "middle", 0) if net("2") in POWER | {"GND"} else _tl(a, net("2"), -1),
                    _label(*b, net("1"), "middle", 0) if net("1") in POWER | {"GND"} else _tl(b, net("1"), 1)]
        elif p.kind == "npn":
            out.append(f'<circle cx="{x+6}" cy="{y}" r="24" class="b"/><path d="M{x-4} {y-14} V{y+14} M{x-34} {y} H{x-4} '
                       f'M{x-4} {y-6} L{x+14} {y-22} V{y-45} M{x-4} {y+6} L{x+14} {y+22} V{y+45}" class="w"/>'
                       f'<path d="M{x+14} {y+22} l-9 -2 l5 -7 z" class="d"/>'
                       f'<text x="{x+36}" y="{y-4}" class="t">{p.ref}</text><text x="{x+36}" y="{y+12}" class="v">{escape(p.value)}</text>')
            out += [_tl((x - 34, y), net("1"), 0, side="left"), _label(x + 14, y - 45, net("3"), "middle", 0) if net("3") in POWER else _tl((x + 14, y - 45), net("3"), -1),
                    _label(x + 14, y + 45, net("2"), "middle", 0) if net("2") in POWER | {"GND"} else _tl((x + 14, y + 45), net("2"), 1)]
        else:
            pins = [pd.name for pd in p.footprint.pads]
            pins = list(dict.fromkeys(pins))
            n = len(pins)
            h = max(50, 22 * ((n + 1) // 2) + 16)
            w = 70 if p.kind != "connector" else 34
            if p.kind == "connector":
                left, right = [], pins
            else:
                left, right = pins[: (n + 1) // 2], pins[(n + 1) // 2:][::-1]
            out.append(f'<rect x="{x-w/2}" y="{y-h/2}" width="{w}" height="{h}" class="b"/>'
                       f'<text x="{x}" y="{y-h/2-8}" class="t" text-anchor="middle">{p.ref}</text>'
                       f'<text x="{x}" y="{y+h/2+16}" class="v" text-anchor="middle">{escape(p.value)}</text>')
            for side, group in ((-1, left), (1, right)):
                for j, pin in enumerate(group):
                    py = y - h / 2 + 18 + j * 22
                    px = x + side * w / 2
                    ex = px + side * 22
                    nm = p.pin_names.get(pin, pin)
                    out.append(f'<path d="M{px} {py} H{ex}" class="w"/>'
                               f'<text x="{px - side*4}" y="{py+4}" class="p" text-anchor="{"start" if side < 0 else "end"}">{escape(pin)} {escape(nm) if p.kind != "connector" else ""}</text>')
                    out.append(_tl((ex, py), c.net_of(p.ref, pin), 0, side="left" if side < 0 else "right"))
    rows = (len(parts) + cols - 1) // cols
    W, H = 60 + cols * CELL_W, 40 + rows * CELL_H
    style = (f'<style>.w{{stroke:{INK};stroke-width:2;fill:none}}.b{{fill:#fff;stroke:{INK};stroke-width:2}}.d{{fill:{INK}}}'
             f'.t{{fill:{INK};font-weight:700}}.v{{fill:#476072}}.p{{fill:#476072;font-size:10px}}.n{{fill:#c1121f;font-size:12px;font-weight:600}}</style>')
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Consolas,monospace" font-size="13">{style}'
            + "".join(out) + "</svg>")


def _tl(pt, net, vdir, side=None):
    """Net label at a stub end. vdir: -1 above / 1 below (vertical stubs) or side for horizontal."""
    x, y = pt
    if net == "GND":
        return _label(x, y, net, "middle", 0)
    if net in POWER and side is None:
        return _label(x, y, net, "middle", 0)
    if side == "left":
        return f'<text x="{x-4}" y="{y+4}" class="n" text-anchor="end">{escape(net or "NC")}</text>'
    if side == "right":
        return f'<text x="{x+4}" y="{y+4}" class="n" text-anchor="start">{escape(net or "NC")}</text>'
    dy = -6 if vdir < 0 else 16
    return f'<circle cx="{x}" cy="{y}" r="3" class="d"/><text x="{x-6}" y="{y+dy}" class="n" text-anchor="end">{escape(net or "NC")}</text>'
