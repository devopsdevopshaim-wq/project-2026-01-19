"""SVG preview of the board (what the manufactured board will look like)."""
from __future__ import annotations
from .artwork import silk_lines
from .geometry import Board

S = 20  # px per mm


def board_svg(board: Board, side: str = "top", led_id: str | None = None) -> str:
    c = board.circuit
    W, H = c.board_w, c.board_h
    m = 1.0

    def X(x):
        return (x + m) * S if side == "top" else (W - x + m) * S

    def Y(y):
        return (H - y + m) * S
    parts = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {(W + 2 * m) * S:.0f} {(H + 2 * m) * S:.0f}" class="board">',
             f'<rect x="{X(0) if side=="top" else X(W):.1f}" y="{Y(H):.1f}" width="{W*S:.1f}" height="{H*S:.1f}" rx="6" fill="#1f5f3a" stroke="#c9a227" stroke-width="2"/>']
    other = "bottom" if side == "top" else "top"
    for layer, col, op in ((other, "#5f8f4f", 0.45), (side, "#d4a64a", 1.0)):
        for t in board.tracks:
            if t.layer == layer:
                d = " ".join(("M" if i == 0 else "L") + f"{X(x):.1f},{Y(y):.1f}" for i, (x, y) in enumerate(t.points))
                parts.append(f'<path d="{d}" stroke="{col}" stroke-opacity="{op}" stroke-width="{t.width*S:.1f}" fill="none" stroke-linecap="round" stroke-linejoin="round" data-net="{t.net}"/>')
    for p in board.pads:
        if side in p.layers:
            col = "#e8e8e8" if p.layers == ("top",) or p.drill else "#e8e8e8"
            if p.shape == "circle":
                parts.append(f'<circle cx="{X(p.x):.1f}" cy="{Y(p.y):.1f}" r="{p.w/2*S:.1f}" fill="{col}" data-net="{p.net}"/>')
            else:
                parts.append(f'<rect x="{X(p.x)-p.w/2*S:.1f}" y="{Y(p.y)-p.h/2*S:.1f}" width="{p.w*S:.1f}" height="{p.h*S:.1f}" rx="1.5" fill="{col}" data-net="{p.net}"/>')
            if p.drill:
                parts.append(f'<circle cx="{X(p.x):.1f}" cy="{Y(p.y):.1f}" r="{p.drill/2*S:.1f}" fill="#111"/>')
    for v in board.vias:
        parts.append(f'<circle cx="{X(v.x):.1f}" cy="{Y(v.y):.1f}" r="{v.dia/2*S:.1f}" fill="#c9a227"/><circle cx="{X(v.x):.1f}" cy="{Y(v.y):.1f}" r="{v.drill/2*S:.1f}" fill="#111"/>')
    if side == "top":
        # component bodies (as assembled) – drawn translucent so pads stay visible
        for p in c.parts:
            bw, bh = p.footprint.body
            if p.rot % 180 == 90:
                bw, bh = bh, bw
            fill = {"ne555": "#222", "resistor": "#2b2b2b", "capacitor": "#b08d57", "connector": "#111", "npn": "#222",
                    "regulator": "#222", "diode": "#333",
                    "led": {"red": "#ff3b30", "green": "#2ecc40", "blue": "#2f80ff", "yellow": "#ffd60a", "white": "#f4f4f4"}.get(p.params.get("color", "red"), "#ff3b30")}.get(p.kind, "#333")
            if p.kind in ("resistor", "capacitor", "led", "diode"):
                bw *= 0.55
            extra = f' id="{led_id}-{p.ref}" data-led="{p.ref}"' if led_id and p.kind == "led" else ""
            parts.append(f'<rect{extra} x="{X(p.x)-bw/2*S:.1f}" y="{Y(p.y)-bh/2*S:.1f}" width="{bw*S:.1f}" height="{bh*S:.1f}" rx="2" fill="{fill}" opacity="0.85" class="body body-{p.kind}" data-ref="{p.ref}"/>')
        for pl in silk_lines(c):
            d = " ".join(("M" if i == 0 else "L") + f"{X(x):.1f},{Y(y):.1f}" for i, (x, y) in enumerate(pl))
            parts.append(f'<path d="{d}" stroke="#f2f2f2" stroke-width="{0.15*S:.1f}" fill="none" stroke-linecap="round"/>')
    parts.append("</svg>")
    return "\n".join(parts)
