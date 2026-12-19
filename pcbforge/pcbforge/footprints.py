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


def sot23() -> Footprint:
    # KiCad SOT-23: pads 1,2 on the left (x=-1.1375, y=+-0.95), pad 3 on the right; 1.325 x 0.6 mm
    return Footprint("SOT-23", [Pad("1", -1.1375, 0.95, 1.325, 0.6), Pad("2", -1.1375, -0.95, 1.325, 0.6),
                                Pad("3", 1.1375, 0, 1.325, 0.6)], body=(1.4, 2.9), pin1_mark=(-1.9, 1.6))


def sod123() -> Footprint:
    # KiCad D_SOD-123: pad 1 = cathode, pads at +-1.65 mm, 0.9 x 1.2 mm
    return Footprint("SOD-123", [Pad("1", -1.65, 0, 0.9, 1.2), Pad("2", 1.65, 0, 0.9, 1.2)], body=(2.7, 1.6))


def sot223() -> Footprint:
    # KiCad SOT-223-3_TabPin2: pins 1..3 on the left at 2.3 mm pitch, tab (pin 2) on the right
    return Footprint("SOT-223", [Pad("1", -3.15, 2.3, 2.0, 1.5), Pad("2", -3.15, 0, 2.0, 1.5),
                                 Pad("3", -3.15, -2.3, 2.0, 1.5), Pad("2", 3.15, 0, 2.0, 3.8)],
                     body=(3.5, 6.5), pin1_mark=(-4.6, 3.3))


def header_1xn(n: int) -> Footprint:
    """1xN 2.54 mm pin header, pin 1 square at the top."""
    if n == 2:
        return header_1x2()
    pads = [Pad(str(i + 1), 0, (n - 1) * 1.27 - i * 2.54, 1.7, 1.7, "rect" if i == 0 else "circle", 1.0) for i in range(n)]
    return Footprint(f"HDR-1x{n}-2.54", pads, body=(2.54, 2.54 * n), pin1_mark=(-1.9, (n - 1) * 1.27))


def sma() -> Footprint:
    # KiCad D_SMA: pad 1 = cathode, pads at +-2.0 mm, 2.5 x 1.7 mm
    return Footprint("SMA", [Pad("1", -2.0, 0, 2.5, 1.7), Pad("2", 2.0, 0, 2.5, 1.7)], body=(4.3, 2.6))


def terminal_5mm(n: int) -> Footprint:
    """Screw terminal block, 5.08 mm pitch (KF301 / DG301 style), 1.3 mm drill, pin 1 square at the top."""
    pads = [Pad(str(i + 1), 0, (n - 1) * 2.54 - i * 5.08, 2.6, 2.6, "rect" if i == 0 else "circle", 1.3) for i in range(n)]
    return Footprint(f"TERMINAL-1x{n}-5.08", pads, body=(7.6, 5.08 * n), pin1_mark=(-4.6, (n - 1) * 2.54))


def smdip4() -> Footprint:
    """4-pin SMD optocoupler (PC817 SMD, 'SMD-4'): 2.54 mm pitch, gull-wing span about 10 mm.
    Pin 1 anode, 2 cathode, 3 emitter, 4 collector (counter-clockwise from the top left)."""
    return Footprint("SMD-4_PC817", [Pad("1", -4.75, 1.27, 2.0, 1.4), Pad("2", -4.75, -1.27, 2.0, 1.4),
                                     Pad("3", 4.75, -1.27, 2.0, 1.4), Pad("4", 4.75, 1.27, 2.0, 1.4)],
                     body=(6.5, 4.6), pin1_mark=(-6.3, 2.2))


# Arduino Nano pin names in DIP order (pin 1 = TX1 ... pin 15 = D12, pin 16 = D13 ... pin 30 = VIN)
NANO_PINS = ["D1/TX", "D0/RX", "RST", "GND", "D2", "D3", "D4", "D5", "D6", "D7", "D8", "D9", "D10", "D11", "D12",
             "D13", "3V3", "AREF", "A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "5V", "RST", "GND", "VIN"]


def nano_socket() -> Footprint:
    """Two 1x15 female headers 2.54 mm, rows 15.24 mm apart (0.6") for a plug-in Arduino Nano.
    Pins 1-15 on the left row top to bottom, 16-30 on the right row bottom to top (like a DIP)."""
    pads = []
    for i in range(15):
        pads.append(Pad(str(i + 1), -7.62, 17.78 - i * 2.54, 1.7, 1.7, "rect" if i == 0 else "circle", 1.0))
    for i in range(15):
        pads.append(Pad(str(16 + i), 7.62, -17.78 + i * 2.54, 1.7, 1.7, "circle", 1.0))
    return Footprint("ARDUINO-NANO-SOCKET", pads, body=(18.0, 43.2), pin1_mark=(-9.6, 17.78))
