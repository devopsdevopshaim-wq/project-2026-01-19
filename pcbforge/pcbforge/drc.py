"""Design-rule check on exact geometry (shapely): clearances, board edge, and net connectivity."""
from __future__ import annotations
from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union
from .geometry import Board
from .rules import Rules


def _pad_geom(p):
    if p.shape == "circle":
        return Point(p.x, p.y).buffer(p.w / 2, 32)
    return box(p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2)


def copper_items(board: Board):
    """[(net, layer, geometry, label)]"""
    items = []
    for p in board.pads:
        g = _pad_geom(p)
        for layer in p.layers:
            items.append((p.net, layer, g, f"{p.ref}.{p.pin}"))
    for t in board.tracks:
        items.append((t.net, t.layer, LineString(t.points).buffer(t.width / 2, 16), f"מסלול {t.net}"))
    for v in board.vias:
        g = Point(v.x, v.y).buffer(v.dia / 2, 32)
        for layer in ("top", "bottom"):
            items.append((v.net, layer, g, f"ויה {v.net}"))
    return items


def run_drc(board: Board, rules: Rules | None = None) -> dict:
    R = rules or Rules()
    c = board.circuit
    items = copper_items(board)
    violations = []
    eps = 1e-3
    for i in range(len(items)):
        n1, l1, g1, lab1 = items[i]
        for j in range(i + 1, len(items)):
            n2, l2, g2, lab2 = items[j]
            if l1 != l2 or (n1 == n2 and n1 is not None):
                continue
            d = g1.distance(g2)
            if d < R.clearance - eps:
                violations.append({"type": "clearance", "layer": l1, "a": lab1, "b": lab2, "distance": round(d, 3),
                                   "msg": f"מרווח {d:.3f} מ\"מ בין {lab1} ל-{lab2} (מינימום {R.clearance})"})
    inner = box(R.edge_clearance - 0.25, R.edge_clearance - 0.25, c.board_w - R.edge_clearance + 0.25, c.board_h - R.edge_clearance + 0.25)
    for n, l, g, lab in items:
        if not inner.contains(g):
            violations.append({"type": "edge", "layer": l, "a": lab, "msg": f"{lab} קרוב מדי לשפת הכרטיס"})
    # Connectivity: union-find over same-net items that touch on the same layer, plus layer links (THT pads, vias).
    unconnected = []
    for net, conns in c.nets.items():
        nodes = [(l, g, lab) for n, l, g, lab in items if n == net]
        parent = list(range(len(nodes)))

        def find(a):
            while parent[a] != a:
                parent[a] = parent[parent[a]]
                a = parent[a]
            return a
        for i in range(len(nodes)):
            for j in range(i + 1, len(nodes)):
                li, gi, labi = nodes[i]; lj, gj, labj = nodes[j]
                same_obj = labi == labj and ("." in labi or gi.equals(gj))  # same pin (multi-pad) or THT pad on both layers
                if (li == lj and gi.distance(gj) < 1e-6) or same_obj:
                    parent[find(i)] = find(j)
        groups = {}
        for i, (l, g, lab) in enumerate(nodes):
            groups.setdefault(find(i), set()).add(lab)
        pad_groups = {k: {x for x in v if "." in x} for k, v in groups.items()}
        pad_groups = {k: v for k, v in pad_groups.items() if v}
        if len(pad_groups) > 1:
            unconnected.append({"net": net, "groups": [sorted(v) for v in pad_groups.values()]})
    for u in unconnected:
        violations.append({"type": "unconnected", "a": u["net"], "msg": f"הרשת {u['net']} לא מחוברת במלואה: " +
                           " | ".join(", ".join(gp) for gp in u["groups"])})
    return {"ok": not violations, "violations": violations, "unrouted": board.unrouted,
            "stats": {"tracks": len(board.tracks), "vias": len(board.vias),
                      "length_mm": round(sum(LineString(t.points).length for t in board.tracks), 1)}}
