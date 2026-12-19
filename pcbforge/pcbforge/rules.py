"""Design rules. Defaults sit comfortably inside JLCPCB's standard 2-layer capabilities
(min trace/space 0.127 mm, min via drill 0.3 mm, min annular ring 0.13 mm)."""
from dataclasses import dataclass


@dataclass
class Rules:
    trace_w: float = 0.3
    power_trace_w: float = 0.5
    clearance: float = 0.2
    via_drill: float = 0.4
    via_dia: float = 0.8
    edge_clearance: float = 0.5
    grid: float = 0.25
    mask_expansion: float = 0.05
    silk_w: float = 0.15
    power_nets: tuple = ("VCC", "GND", "VIN", "VOUT", "LOADN", "LAMP")

    def width(self, net: str) -> float:
        from .freeform import is_gnd, is_power
        return self.power_trace_w if (net in self.power_nets or is_gnd(net) or is_power(net)) else self.trace_w
