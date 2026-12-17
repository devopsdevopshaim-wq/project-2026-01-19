"""Copper objects on the board, shared by router, DRC, Gerber writer and renderer."""
from __future__ import annotations
from dataclasses import dataclass, field
from .model import Circuit


@dataclass
class CopperPad:
    ref: str
    pin: str
    net: str | None
    x: float
    y: float
    w: float
    h: float
    shape: str
    drill: float
    layers: tuple  # ("top",) or ("top", "bottom")


@dataclass
class Track:
    net: str
    layer: str
    width: float
    points: list  # [(x, y), ...]


@dataclass
class Via:
    net: str
    x: float
    y: float
    dia: float
    drill: float


@dataclass
class Board:
    circuit: Circuit
    pads: list[CopperPad]
    tracks: list[Track] = field(default_factory=list)
    vias: list[Via] = field(default_factory=list)
    unrouted: list[str] = field(default_factory=list)


def board_pads(c: Circuit) -> list[CopperPad]:
    out = []
    for p in c.parts:
        for pad in p.footprint.pads:
            x, y, w, h = p.pad_world(pad)
            out.append(CopperPad(p.ref, pad.name, c.net_of(p.ref, pad.name), x, y, w, h, pad.shape, pad.drill,
                                 ("top", "bottom") if pad.tht else ("top",)))
    return out
