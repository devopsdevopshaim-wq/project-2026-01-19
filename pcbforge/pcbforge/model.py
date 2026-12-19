"""Circuit data model. All units are millimetres; board coordinates are y-up (Gerber convention)."""
from __future__ import annotations
from dataclasses import dataclass, field


@dataclass
class Pad:
    name: str            # pin number as string, e.g. "1"
    x: float             # relative to footprint origin, rotation 0
    y: float
    w: float
    h: float
    shape: str = "rect"  # rect | circle | oval
    drill: float = 0.0   # >0 means through-hole (copper on both layers)

    @property
    def tht(self) -> bool:
        return self.drill > 0


@dataclass
class Footprint:
    name: str                      # JLCPCB-style package name for the BOM
    pads: list[Pad]
    body: tuple[float, float]      # silkscreen body outline w,h
    pin1_mark: tuple[float, float] | None = None


@dataclass
class Part:
    ref: str            # R1, U1 ...
    kind: str           # resistor | capacitor | led | ne555 | connector
    value: str          # human value "10k", "10uF"
    footprint: Footprint
    lcsc: str = ""      # LCSC part number for JLCPCB assembly
    jlc_basic: bool = False
    x: float = 0.0
    y: float = 0.0
    rot: int = 0        # 0/90/180/270, counter-clockwise
    params: dict = field(default_factory=dict)   # simulation parameters (ohms, farads ...)
    pin_names: dict = field(default_factory=dict)
    hand_solder: bool = False   # not assembled by JLC (e.g. connectors)

    def pad_world(self, pad: Pad) -> tuple[float, float, float, float]:
        """World centre and size of a pad after rotation (multiples of 90 deg)."""
        r = self.rot % 360
        x, y, w, h = pad.x, pad.y, pad.w, pad.h
        if r == 90:
            x, y, w, h = -y, x, h, w
        elif r == 180:
            x, y = -x, -y
        elif r == 270:
            x, y, w, h = y, -x, h, w
        return self.x + x, self.y + y, w, h

    def local_to_world(self, x: float, y: float) -> tuple[float, float]:
        r = self.rot % 360
        if r == 90:
            x, y = -y, x
        elif r == 180:
            x, y = -x, -y
        elif r == 270:
            x, y = y, -x
        return self.x + x, self.y + y

    def pad(self, name: str) -> Pad:
        for p in self.footprint.pads:
            if p.name == name:
                return p
        raise KeyError(f"{self.ref} has no pad {name}")


@dataclass
class Circuit:
    name: str
    title_he: str
    description_he: str
    board_w: float
    board_h: float
    parts: list[Part]
    nets: dict[str, list[tuple[str, str]]]     # net name -> [(ref, pin)]
    supply: dict = field(default_factory=dict) # {"connector": "J1", "pos": "1", "neg": "2", "default_v": 9, "min_v":.., "max_v":..}
    schematic_svg: str = ""
    lab: dict = field(default_factory=dict)        # lab bench configuration (probes, signal, load, editable values)
    notes: list = field(default_factory=list)      # design calculations / assumptions, Hebrew
    silk_title: str = ""
    placed: bool = False                     # True: the template placed every part, skip auto placement
    logic: dict | None = None                # controller logic (see logic.py) for boards with a microcontroller

    def part(self, ref: str) -> Part:
        for p in self.parts:
            if p.ref == ref:
                return p
        raise KeyError(ref)

    def net_of(self, ref: str, pin: str) -> str | None:
        for n, conns in self.nets.items():
            if (ref, pin) in conns:
                return n
        return None

    def validate(self) -> list[str]:
        """Basic ERC: every pin referenced exists, no pin in two nets, nets have >= 2 pins."""
        errors = []
        seen = {}
        for n, conns in self.nets.items():
            if len(conns) < 2:
                errors.append(f"רשת {n} מחוברת לפין אחד בלבד")
            for ref, pin in conns:
                try:
                    self.part(ref).pad(pin)
                except KeyError:
                    errors.append(f"הפין {ref}.{pin} לא קיים")
                if (ref, pin) in seen:
                    errors.append(f"הפין {ref}.{pin} מחובר גם ל-{seen[(ref, pin)]} וגם ל-{n}")
                seen[(ref, pin)] = n
        for p in self.parts:
            for pad in p.footprint.pads:
                if (p.ref, pad.name) not in seen and pad.name not in p.params.get("nc_pins", []):
                    errors.append(f"הפין {p.ref}.{pad.name} לא מחובר לשום רשת")
        return errors
