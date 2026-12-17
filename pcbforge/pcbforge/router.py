"""Grid maze router: A* over two copper layers with vias, 8-direction moves, net-by-net with rip-up retries.

Every foreign copper object is rasterised into the grid inflated by (its own size + clearance + half
of the trace width), so a trace centreline on a free cell always keeps clearance. DRC re-checks the
final geometry exactly afterwards."""
from __future__ import annotations
import heapq
import itertools
import math
import random
import numpy as np
from .geometry import Board, Track, Via, board_pads
from .model import Circuit
from .rules import Rules

LAYERS = ("top", "bottom")
FREE = -1
MULTI = -2
SAFETY = 0.03


class Grid:
    def __init__(self, w: float, h: float, step: float):
        self.step = step
        self.nx = int(round(w / step)) + 1
        self.ny = int(round(h / step)) + 1
        self.owner = np.full((2, self.ny, self.nx), FREE, dtype=np.int32)
        xs = np.arange(self.nx) * step
        ys = np.arange(self.ny) * step
        self.X, self.Y = np.meshgrid(xs, ys)

    def to_cell(self, x, y):
        return int(round(y / self.step)), int(round(x / self.step))

    def to_xy(self, r, c):
        return c * self.step, r * self.step

    def _window(self, x0, y0, x1, y1):
        c0 = max(0, int(math.floor(x0 / self.step))); c1 = min(self.nx - 1, int(math.ceil(x1 / self.step)))
        r0 = max(0, int(math.floor(y0 / self.step))); r1 = min(self.ny - 1, int(math.ceil(y1 / self.step)))
        return r0, r1, c0, c1

    def _mark(self, layer, mask, r0, c0, net_id):
        sub = self.owner[layer, r0:r0 + mask.shape[0], c0:c0 + mask.shape[1]]
        cur = sub[mask]
        new = np.where(cur == FREE, net_id, np.where(cur == net_id, net_id, MULTI))
        sub[mask] = new

    def mark_rect(self, layer, cx, cy, w, h, infl, net_id):
        r0, r1, c0, c1 = self._window(cx - w / 2 - infl, cy - h / 2 - infl, cx + w / 2 + infl, cy + h / 2 + infl)
        X = self.X[r0:r1 + 1, c0:c1 + 1]; Y = self.Y[r0:r1 + 1, c0:c1 + 1]
        dx = np.maximum(np.abs(X - cx) - w / 2, 0); dy = np.maximum(np.abs(Y - cy) - h / 2, 0)
        self._mark(layer, dx * dx + dy * dy <= infl * infl, r0, c0, net_id)

    def mark_circle(self, layer, cx, cy, rad, net_id):
        self.mark_rect(layer, cx, cy, 0, 0, rad, net_id)

    def mark_segment(self, layer, a, b, rad, net_id):
        (ax, ay), (bx, by) = a, b
        r0, r1, c0, c1 = self._window(min(ax, bx) - rad, min(ay, by) - rad, max(ax, bx) + rad, max(ay, by) + rad)
        X = self.X[r0:r1 + 1, c0:c1 + 1]; Y = self.Y[r0:r1 + 1, c0:c1 + 1]
        vx, vy = bx - ax, by - ay
        L2 = vx * vx + vy * vy
        t = np.clip(((X - ax) * vx + (Y - ay) * vy) / L2, 0, 1) if L2 > 0 else np.zeros_like(X)
        dx = X - (ax + t * vx); dy = Y - (ay + t * vy)
        self._mark(layer, dx * dx + dy * dy <= rad * rad, r0, c0, net_id)


def _simplify(cells):
    """Merge collinear grid steps into corner points. cells: [(layer, r, c)]"""
    out = [cells[0]]
    for i in range(1, len(cells) - 1):
        l0, r0, c0 = out[-1]; l1, r1, c1 = cells[i]; l2, r2, c2 = cells[i + 1]
        if l0 == l1 == l2 and (r1 - r0, c1 - c0) != (0, 0):
            d1 = (np.sign(r1 - r0), np.sign(c1 - c0)); d2 = (np.sign(r2 - r1), np.sign(c2 - c1))
            if d1 == d2:
                continue
        out.append(cells[i])
    out.append(cells[-1])
    return out


class Router:
    def __init__(self, circuit: Circuit, rules: Rules | None = None):
        self.c = circuit
        self.rules = rules or Rules()

    def _base_grid(self, pads, net_ids, net_order):
        R = self.rules
        g = Grid(self.c.board_w, self.c.board_h, R.grid)
        # Board edge keep-out
        e = R.edge_clearance + R.power_trace_w / 2
        for li in range(2):
            m = (g.X < e) | (g.X > self.c.board_w - e) | (g.Y < e) | (g.Y > self.c.board_h - e)
            g.owner[li][m] = MULTI
        return g

    def _obstacle_infl(self, net):
        R = self.rules
        return R.clearance + R.width(net) / 2 + SAFETY

    def route(self, tries: int = 40, seed: int = 1) -> Board:
        pads = board_pads(self.c)
        nets = [n for n in self.c.nets]
        net_ids = {n: i for i, n in enumerate(nets)}
        rng = random.Random(seed)
        # Initial order: fewer pins & shorter span first, power nets last.
        def span(n):
            ps = [p for p in pads if p.net == n]
            xs = [p.x for p in ps]; ys = [p.y for p in ps]
            return (max(xs) - min(xs)) + (max(ys) - min(ys))
        order = sorted(nets, key=lambda n: (n in self.rules.power_nets, span(n)))
        best = None
        for attempt in range(tries):
            board = self._route_order(pads, order, net_ids)
            score = (len(board.unrouted), len(board.vias), sum(_track_len(t) for t in board.tracks))
            if best is None or score < best[0]:
                best = (score, board)
            if not board.unrouted and attempt >= 1:
                break
            # promote failed nets to the front, shuffle the rest a little
            failed = board.unrouted
            rest = [n for n in order if n not in failed]
            if rng.random() < 0.5:
                rng.shuffle(rest)
            order = failed + rest
        return best[1]

    def _route_order(self, pads, order, net_ids) -> Board:
        R = self.rules
        board = Board(self.c, pads)
        # Static obstacles are pads, inflated per routed net width; we keep the max inflation and
        # rely on a per-net offset: inflate by clearance + max trace half-width (conservative).
        g = self._base_grid(pads, net_ids, order)
        infl_static = R.clearance + max(R.trace_w, R.power_trace_w) / 2 + SAFETY
        for p in pads:
            nid = net_ids.get(p.net, MULTI) if p.net else MULTI
            for layer in p.layers:
                li = LAYERS.index(layer)
                if p.shape == "circle":
                    g.mark_circle(li, p.x, p.y, p.w / 2 + infl_static, nid)
                else:
                    g.mark_rect(li, p.x, p.y, p.w, p.h, infl_static, nid)
        for net in order:
            nid = net_ids[net]
            ok = self._route_net(g, board, net, nid, [p for p in pads if p.net == net])
            if not ok:
                board.unrouted.append(net)
        return board

    def _route_net(self, g, board, net, nid, net_pads):
        R = self.rules
        w = R.width(net)
        # pad cells: cells inside each pad
        def pad_cells(p):
            cells = set()
            r0, r1, c0, c1 = g._window(p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2)
            for r in range(r0, r1 + 1):
                for c in range(c0, c1 + 1):
                    x, y = g.to_xy(r, c)
                    if abs(x - p.x) <= p.w / 2 - w / 2 + 1e-9 and abs(y - p.y) <= p.h / 2 - w / 2 + 1e-9:
                        for layer in p.layers:
                            cells.add((LAYERS.index(layer), r, c))
            if not cells:
                r, c = g.to_cell(p.x, p.y)
                for layer in p.layers:
                    cells.add((LAYERS.index(layer), r, c))
            return cells
        # pads with the same (ref, pin) are joined inside the part (e.g. SOT-223 tab): route to one of them
        first = net_pads[0]
        tree = set()
        for p in net_pads:
            if (p.ref, p.pin) == (first.ref, first.pin):
                tree |= pad_cells(p)
        seen = {(first.ref, first.pin)}
        remaining = []
        for p in net_pads[1:]:
            if (p.ref, p.pin) not in seen:
                seen.add((p.ref, p.pin)); remaining.append(p)
        new_tracks, new_vias = [], []
        while remaining:
            # nearest remaining pad to the tree
            tx = [g.to_xy(r, c) for _, r, c in tree]
            def dist(p):
                return min(math.hypot(p.x - x, p.y - y) for x, y in tx)
            remaining.sort(key=dist)
            target_pad = remaining.pop(0)
            targets = set()
            for p in net_pads:
                if (p.ref, p.pin) == (target_pad.ref, target_pad.pin):
                    targets |= pad_cells(p)
            path = self._astar(g, tree, targets, nid, w)
            if path is None:
                return False
            tr, vi = self._commit(g, path, net, nid, w)
            new_tracks += tr; new_vias += vi
            tree |= set(path) | targets
        board.tracks += new_tracks
        board.vias += new_vias
        return True

    def _via_ok(self, g, r, c, nid):
        R = self.rules
        rad = R.via_dia / 2 - R.trace_w / 2
        k = int(math.ceil(rad / g.step))
        r0, r1 = max(0, r - k), min(g.ny - 1, r + k); c0, c1 = max(0, c - k), min(g.nx - 1, c + k)
        for li in range(2):
            sub = g.owner[li, r0:r1 + 1, c0:c1 + 1]
            X = g.X[r0:r1 + 1, c0:c1 + 1]; Y = g.Y[r0:r1 + 1, c0:c1 + 1]
            x, y = g.to_xy(r, c)
            m = (X - x) ** 2 + (Y - y) ** 2 <= rad * rad
            if np.any((sub[m] != FREE) & (sub[m] != nid)):
                return False
        return True

    def _astar(self, g, sources, targets, nid, w):
        own = g.owner
        tlist = list(targets)
        tr = np.array([t[1] for t in tlist]); tc = np.array([t[2] for t in tlist])
        tset = set(targets)

        def h(r, c):
            return float(np.min(np.hypot(tr - r, tc - c)))

        moves = [(0, 1, 1.0), (1, 0, 1.0), (0, -1, 1.0), (-1, 0, 1.0),
                 (1, 1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (-1, -1, 1.414)]
        layer_cost = (1.0, 1.15)
        via_cost = 12.0
        turn_cost = 0.4
        counter = itertools.count()
        openh = []
        g_cost = {}
        parent = {}
        for s in sources:
            key = (s, None)
            g_cost[key] = 0.0
            heapq.heappush(openh, (h(s[1], s[2]), next(counter), s, None))
        via_cache = {}
        expanded = 0
        while openh:
            f, _, cur, d = heapq.heappop(openh)
            key = (cur, d)
            gc = g_cost[key]
            if cur in tset:
                # rebuild
                path = [cur]
                k = key
                while k in parent:
                    k = parent[k]
                    path.append(k[0])
                return path[::-1]
            expanded += 1
            if expanded > 400000:
                return None
            l, r, c = cur
            for dr, dc, cost in moves:
                nr, nc = r + dr, c + dc
                if not (0 <= nr < g.ny and 0 <= nc < g.nx):
                    continue
                o = own[l, nr, nc]
                if o != FREE and o != nid:
                    continue
                if dr and dc:  # diagonal: both orthogonal neighbours must be free (no corner cutting)
                    o1 = own[l, r, nc]; o2 = own[l, nr, c]
                    if (o1 != FREE and o1 != nid) or (o2 != FREE and o2 != nid):
                        continue
                nd = (dr, dc)
                ncost = gc + cost * layer_cost[l] + (turn_cost if d is not None and d != nd else 0)
                nxt = (l, nr, nc)
                nk = (nxt, nd)
                if ncost < g_cost.get(nk, 1e18):
                    g_cost[nk] = ncost; parent[nk] = key
                    heapq.heappush(openh, (ncost + h(nr, nc), next(counter), nxt, nd))
            # via
            nl = 1 - l
            o = own[nl, r, c]
            if o == FREE or o == nid:
                vk = (r, c)
                if vk not in via_cache:
                    via_cache[vk] = self._via_ok(g, r, c, nid)
                if via_cache[vk]:
                    nxt = (nl, r, c); nk = (nxt, None)
                    ncost = gc + via_cost
                    if ncost < g_cost.get(nk, 1e18):
                        g_cost[nk] = ncost; parent[nk] = key
                        heapq.heappush(openh, (ncost + h(r, c), next(counter), nxt, None))
        return None

    def _commit(self, g, path, net, nid, w):
        R = self.rules
        tracks, vias = [], []
        pts = _simplify(path)
        cur_layer = pts[0][0]
        seg = [g.to_xy(pts[0][1], pts[0][2])]
        for i in range(1, len(pts)):
            l, r, c = pts[i]
            xy = g.to_xy(r, c)
            if l != cur_layer:
                if len(seg) > 1:
                    tracks.append(Track(net, LAYERS[cur_layer], w, seg))
                vias.append(Via(net, xy[0], xy[1], R.via_dia, R.via_drill))
                cur_layer = l
                seg = [xy]
            else:
                seg.append(xy)
        if len(seg) > 1:
            tracks.append(Track(net, LAYERS[cur_layer], w, seg))
        # Mark new copper as obstacles for other nets (inflated by the widest foreign trace).
        infl = R.clearance + max(R.trace_w, R.power_trace_w) / 2 + SAFETY
        for t in tracks:
            li = LAYERS.index(t.layer)
            for a, b in zip(t.points, t.points[1:]):
                g.mark_segment(li, a, b, t.width / 2 + infl, nid)
        for v in vias:
            for li in range(2):
                g.mark_circle(li, v.x, v.y, v.dia / 2 + infl, nid)
        return tracks, vias


def _track_len(t):
    return sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(t.points, t.points[1:]))


def route(circuit: Circuit, rules: Rules | None = None) -> Board:
    return Router(circuit, rules).route()
