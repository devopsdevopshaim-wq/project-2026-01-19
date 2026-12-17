"""Footprints matching the JLCPCB/KiCad standard packages (dimensions from KiCad libraries, rotation 0)."""
from .model import Footprint, Pad


def chip_0805() -> Footprint:
    # KiCad R_0805_2012Metric: pads at +-0.9125 mm, 1.025 x 1.4 mm
    return Footprint("0805", [Pad("1", -0.9125, 0, 1.025, 1.4), Pad("2", 0.9125, 0, 1.025, 1.4)], body=(2.0, 1.25))


def led_0805() -> Footprint:
    # KiCad LED_0805_2012Metric: pad 1 = cathode (left)
    fp = chip_0805()
    return Footprint("LED_0805", fp.pads, body=(2.0, 1.25), pin1_mark=(-1.9, 0))


def soic8() -> Footprint:
    # KiCad SOIC-8_3.9x4.9mm_P1.27mm: pad centres at x = +-2.475, 1.95 x 0.6 mm
    pads = []
    for i in range(4):
        pads.append(Pad(str(i + 1), -2.475, 1.905 - i * 1.27, 1.95, 0.6))
    for i in range(4):
        pads.append(Pad(str(5 + i), 2.475, -1.905 + i * 1.27, 1.95, 0.6))
    return Footprint("SOIC-8", pads, body=(3.9, 4.9), pin1_mark=(-3.9, 2.6))


def header_1x2() -> Footprint:
    # 2.54 mm pin header, 1.0 mm drill, pad 1 square
    return Footprint("HDR-1x2-2.54", [
        Pad("1", 0, 1.27, 1.7, 1.7, "rect", 1.0),
        Pad("2", 0, -1.27, 1.7, 1.7, "circle", 1.0),
    ], body=(2.54, 5.08), pin1_mark=(-1.9, 1.27))
