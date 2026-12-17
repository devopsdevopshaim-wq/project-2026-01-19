"""Pipeline: example circuit -> ERC -> routed board -> DRC -> previews / fabrication package."""
from __future__ import annotations
from functools import lru_cache
from .drc import run_drc
from .examples import astable555
from .fab import bom_rows, fab_zip
from .render import board_svg
from .router import route
from .rules import Rules

EXAMPLES = {"astable555": astable555.build}


@lru_cache(maxsize=8)
def build(name: str = "astable555"):
    c = EXAMPLES[name]()
    erc = c.validate()
    board = route(c, Rules())
    drc = run_drc(board, Rules())
    return c, board, erc, drc


def summary(name: str = "astable555") -> dict:
    c, board, erc, drc = build(name)
    R = Rules()
    return {
        "name": c.name, "title": c.title_he, "description": c.description_he,
        "board": {"w": c.board_w, "h": c.board_h, "layers": 2},
        "supply": c.supply,
        "parts": [{"ref": p.ref, "kind": p.kind, "value": p.value, "footprint": p.footprint.name, "lcsc": p.lcsc,
                   "basic": p.jlc_basic, "hand_solder": p.hand_solder, "params": p.params,
                   "pins": {pd.name: {"name": p.pin_names.get(pd.name, pd.name), "net": c.net_of(p.ref, pd.name)}
                            for pd in p.footprint.pads}} for p in c.parts],
        "nets": {n: [f"{r}.{pin}" for r, pin in conns] for n, conns in c.nets.items()},
        "erc": erc, "drc": drc, "bom": bom_rows(board),
        "rules": R.__dict__,
        "svg": {"schematic": c.schematic_svg, "top": board_svg(board, "top", led_id="lab-led"),
                "bottom": board_svg(board, "bottom")},
    }


def fabrication(name: str = "astable555") -> bytes:
    c, board, erc, drc = build(name)
    return fab_zip(board, drc, Rules())
