"""Automatic placement: connectors on the board edges, the main IC in the middle, passives greedily placed
next to the pins they connect to, then the board is shrunk to fit. Rotations: 0/90."""
from __future__ import annotations
import math
from .model import Circuit, Part

OUT_NETS = {"VOUT", "OUT", "LOADN"}


def courtyard(p: Part, spacing: float):
    xs, ys = [], []
    for pad in p.footprint.pads:
        x, y, w, h = p.pad_world(pad)
        xs += [x - w / 2, x + w / 2]; ys += [y - h / 2, y + h / 2]
    bw, bh = p.footprint.body
    if p.rot % 180 == 90:
        bw, bh = bh, bw
    xs += [p.x - bw / 2, p.x + bw / 2]; ys += [p.y - bh / 2, p.y + bh / 2]
    extra_x = 2.6 if p.kind == "connector" else 0
    return (min(xs) - spacing - extra_x, min(ys) - spacing, max(xs) + spacing + extra_x, max(ys) + spacing + 1.3)


def _overlap(a, b):
    return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def place(c: Circuit, spacing: float = 1.0) -> None:
    parts = c.parts
    area = sum((courtyard(p, spacing)[2] - courtyard(p, spacing)[0]) * (courtyard(p, spacing)[3] - courtyard(p, spacing)[1]) for p in parts)
    W = max(26.0, math.sqrt(area * 4.0 * 1.4)); H = max(20.0, area * 4.0 / W)
    placed: list[Part] = []
    boxes = []

    def pads_of(p):
        for pad in p.footprint.pads:
            x, y, _, _ = p.pad_world(pad)
            yield c.net_of(p.ref, pad.name), x, y

    def put(p, x, y, rot):
        p.x, p.y, p.rot = x, y, rot
        placed.append(p); boxes.append(courtyard(p, spacing))

    conns = [p for p in parts if p.kind == "connector"]
    left = [p for p in conns if p.ref == c.supply.get("connector") or (c.lab.get("signal", {}).get("connector") == p.ref)]
    right = [p for p in conns if p not in left]
    n = len(left)
    for i, p in enumerate(left):
        put(p, 3.0, H / 2 + (i - (n - 1) / 2) * 9.0, 0)
    others = [p for p in parts if p.kind != "connector"]
    others.sort(key=lambda p: -len(p.footprint.pads))
    if others and len(others[0].footprint.pads) > 2:
        main = others.pop(0)
        main.x, main.y, main.rot = 0, 0, 0
        cb = courtyard(main, spacing)
        put(main, (max(b[2] for b in boxes) if boxes else 0) + 7.0 - cb[0], H / 2, 0)
    nets_of = {p.ref: {c.net_of(p.ref, pd.name) for pd in p.footprint.pads} for p in parts}

    def link(p):
        placed_nets = set().union(*(nets_of[q.ref] for q in placed)) if placed else set()
        return len(nets_of[p.ref] & placed_nets - {"GND"}) * 2 + len(nets_of[p.ref] & placed_nets)
    while others:
        others.sort(key=lambda p: -link(p))
        p = others.pop(0)
        best = None
        for rot in (0, 90):
            p.rot = rot
            for gx in range(int(W / 0.5)):
                for gy in range(int(H / 0.5)):
                    x, y = gx * 0.5, gy * 0.5
                    p.x, p.y = x, y
                    box = courtyard(p, spacing)
                    if box[0] < 0 or box[1] < 0 or box[2] > W or box[3] > H:
                        continue
                    if any(_overlap(box, b) for b in boxes):
                        continue
                    cost = 0.0
                    for net, px, py in pads_of(p):
                        ds = [math.hypot(px - qx, py - qy) for q in placed for qn, qx, qy in pads_of(q) if qn == net]
                        cost += (min(ds) * (0.35 if net == "GND" else 1.0)) if ds else 0.0
                    cost += 0.04 * x + 0.02 * abs(y - H / 2)   # keep the board compact
                    if best is None or cost < best[0]:
                        best = (cost, x, y, rot)
        if best is None:
            W += 6; H += 4
            others.insert(0, p)
            continue
        put(p, best[1], best[2], best[3])
    # output connectors go just right of the circuit, level with what they connect to
    for p in right:
        p.rot = 0
        x_edge = max(b[2] for b in boxes)
        p.x = x_edge + 0.1
        bx = courtyard(p, spacing)
        p.x += x_edge - bx[0] + 0.1
        ys = [qy for q in placed if q.kind != "connector" for qn, qx, qy in pads_of(q)
              if qn in nets_of[p.ref] and qn != "GND"]
        y = sum(ys) / len(ys) if ys else H / 2
        for _ in range(60):
            p.y = y
            if not any(_overlap(courtyard(p, spacing), b) for b in boxes):
                break
            y += 1.0
        put(p, p.x, p.y, 0)
    # shrink board around the parts
    x0 = min(b[0] for b in boxes); y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes); y1 = max(b[3] for b in boxes)
    m = 1.2
    for p in parts:
        p.x = round(p.x - x0 + m, 3); p.y = round(p.y - y0 + m + 1.6, 3)
    c.board_w = round(x1 - x0 + 2 * m, 1)
    c.board_h = round(y1 - y0 + 2 * m + 1.6 + 2.6, 1)
