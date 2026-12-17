"""Parts library: footprint, JLCPCB/LCSC number, ratings and simulation parameters for every part kind
the generator may use. LCSC numbers are common JLCPCB library parts and must be checked for stock before
ordering; values without a known number are left blank so JLCPCB's BOM matcher asks for a choice."""
from __future__ import annotations
import math
import re
from .footprints import chip_0805, header_1x2, header_1xn, led_0805, sma, soic8, sod123, sot223, sot23
from .model import Part

E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2]
E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1]
E6 = [1.0, 1.5, 2.2, 3.3, 4.7, 6.8]

# value (ohms / farads) -> LCSC, all 0805
R_LCSC = {1e3: "C17513", 4.7e3: "C17673", 10e3: "C17414", 100e3: "C17407", 680: "C17798", 470: "C17710",
          220: "C17557", 330: "C17630", 1.5e3: "C4310", 2.2e3: "C17520", 3.3e3: "C26010", 47e3: "C17713"}
C_LCSC = {10e-6: "C15850", 100e-9: "C49678", 10e-9: "C1710", 1e-6: "C28323", 22e-6: "C45783", 4.7e-6: "C1779"}
C_RATING = {10e-6: 25, 22e-6: 25, 4.7e-6: 25, 1e-6: 50}
LED_COLORS = {"red": ("C84256", 2.0, "Red"), "green": ("C2297", 2.1, "Green"), "blue": ("C84259", 3.0, "Blue"),
              "yellow": ("C2296", 2.0, "Yellow"), "white": ("C34499", 3.0, "White")}


def nearest(value: float, series=E12, mode: str = "near") -> float:
    """Nearest standard value. mode: near | up | down"""
    exp = math.floor(math.log10(value))
    cands = [m * 10 ** e for e in (exp - 1, exp, exp + 1) for m in series]
    if mode == "up":
        cands = [c for c in cands if c >= value * 0.999] or cands
        return min(cands)
    if mode == "down":
        cands = [c for c in cands if c <= value * 1.001] or cands
        return max(cands)
    return min(cands, key=lambda c: abs(math.log(c / value)))


def fmt(v: float, unit: str = "") -> str:
    for m, p in ((1e6, "M"), (1e3, "k"), (1, ""), (1e-3, "m"), (1e-6, "u"), (1e-9, "n"), (1e-12, "p")):
        if v >= m * 0.999:
            s = f"{v / m:.3g}"
            return f"{s}{p}{unit}" if unit or p else s
    return f"{v:g}{unit}"


def _key(d, v):
    for k in d:
        if abs(k - v) / k < 1e-6:
            return k
    return None


def resistor(ref, ohms) -> Part:
    k = _key(R_LCSC, ohms)
    return Part(ref, "resistor", fmt(ohms), chip_0805(), lcsc=R_LCSC.get(k, ""), jlc_basic=k is not None,
                params={"ohms": ohms, "p_max": 0.125})


def capacitor(ref, farads, v_rating=None) -> Part:
    k = _key(C_LCSC, farads)
    vr = v_rating or C_RATING.get(k, 50)
    return Part(ref, "capacitor", fmt(farads, "F"), chip_0805(), lcsc=C_LCSC.get(k, ""), jlc_basic=k is not None,
                params={"farads": farads, "v_rating": vr})


def led(ref, color="red") -> Part:
    lcsc, vf, name = LED_COLORS.get(color, LED_COLORS["red"])
    return Part(ref, "led", f"{name} LED", led_0805(), lcsc=lcsc, jlc_basic=True,
                params={"vf": vf, "imax": 0.02, "color": color}, pin_names={"1": "K", "2": "A"})


def ne555(ref) -> Part:
    return Part(ref, "ne555", "NE555", soic8(), lcsc="C7593",
                pin_names={"1": "GND", "2": "TRIG", "3": "OUT", "4": "RESET", "5": "CV", "6": "THR", "7": "DIS", "8": "VCC"},
                params={"vcc_max": 16.0, "vcc_min": 4.5})


def npn(ref, ic_needed=0.1) -> Part:
    if ic_needed <= 0.15:
        return Part(ref, "npn", "MMBT3904", sot23(), lcsc="C20526", jlc_basic=True,
                    pin_names={"1": "B", "2": "E", "3": "C"}, params={"beta": 150, "ic_max": 0.2, "vce_max": 40, "p_max": 0.3})
    return Part(ref, "npn", "SS8050", sot23(), lcsc="C2150", jlc_basic=True,
                pin_names={"1": "B", "2": "E", "3": "C"}, params={"beta": 200, "ic_max": 1.5, "vce_max": 25, "p_max": 0.3})


def diode(ref, model="1N4148W") -> Part:
    if str(model).upper().startswith("SS"):
        return Part(ref, "diode", "SS14", sma(), lcsc="C2480", jlc_basic=True, pin_names={"1": "K", "2": "A"},
                    params={"if_max": 1.0, "vr_max": 40, "model": "SS14", "schottky": True})
    return Part(ref, "diode", "1N4148W", sod123(), lcsc="C81598", jlc_basic=True,
                pin_names={"1": "K", "2": "A"}, params={"if_max": 0.3, "vr_max": 75, "model": "1N4148W"})


def ams1117(ref, vout=3.3) -> Part:
    lcsc = {3.3: "C6186", 5.0: "C6187"}[vout]
    return Part(ref, "regulator", f"AMS1117-{vout:g}", sot223(), lcsc=lcsc, jlc_basic=True,
                pin_names={"1": "GND", "2": "VOUT", "3": "VIN"},
                params={"vout": vout, "dropout": 1.1, "vin_max": 15.0, "i_max": 1.0, "iq": 0.005, "theta_ja": 90.0})


def header2(ref, label, names=("+", "-")) -> Part:
    return Part(ref, "connector", label, header_1x2(), lcsc="C49257", hand_solder=True,
                pin_names={"1": names[0], "2": names[1]})


def header(ref, n, label="", names=None) -> Part:
    n = max(1, min(int(n), 10))
    names = names or {}
    return Part(ref, "connector", label or f"Header 1x{n}", header_1xn(n) if n > 1 else header_1xn(2), lcsc="C49257" if n == 2 else "",
                hand_solder=True, pin_names={str(i + 1): names.get(str(i + 1), "") for i in range(max(n, 2))})


# ------------------------------------------------------------------ generic access (free circuits, import, AI)
KINDS = {
    "resistor": {"he": "נגד", "pins": {"1": "1", "2": "2"}, "value": "10k"},
    "capacitor": {"he": "קבל", "pins": {"1": "1", "2": "2"}, "value": "100nF"},
    "led": {"he": "לד", "pins": {"1": "K (קתודה)", "2": "A (אנודה)"}, "value": "red"},
    "diode": {"he": "דיודה", "pins": {"1": "K (קתודה)", "2": "A (אנודה)"}, "value": "1N4148W", "values": ["1N4148W", "SS14"]},
    "npn": {"he": "טרנזיסטור NPN", "pins": {"1": "B", "2": "E", "3": "C"}, "value": "MMBT3904", "values": ["MMBT3904", "SS8050"]},
    "ne555": {"he": "טיימר NE555", "pins": {"1": "GND", "2": "TRIG", "3": "OUT", "4": "RESET", "5": "CV", "6": "THR", "7": "DIS", "8": "VCC"}, "value": "NE555"},
    "regulator": {"he": "מייצב AMS1117", "pins": {"1": "GND", "2": "VOUT", "3": "VIN"}, "value": "3.3", "values": ["3.3", "5"]},
    "connector": {"he": "מחבר פינים", "pins": None, "value": "2"},
}
_PREFIX = {"m": 1e-3, "u": 1e-6, "µ": 1e-6, "n": 1e-9, "p": 1e-12, "k": 1e3, "K": 1e3, "M": 1e6, "R": 1.0, "r": 1.0}


def parse_value(text, unit="") -> float:
    """'4.7k', '4k7', '10uF', '100n', '470R', '1M' -> float."""
    s = str(text).strip().replace(" ", "").replace("Ω", "").replace("ohm", "").replace("Ohm", "")
    s = re.sub(r"[Ff]$", "", s) if unit == "F" else s
    m = re.fullmatch(r"(\d+)([kKMRrmunpµ])(\d+)", s)
    if m:
        return float(f"{m.group(1)}.{m.group(3)}") * _PREFIX[m.group(2)]
    m = re.fullmatch(r"(\d+(?:\.\d+)?)([kKMRrmunpµ]?)", s)
    if not m:
        raise ValueError(f"ערך לא מובן: {text}")
    return float(m.group(1)) * _PREFIX.get(m.group(2), 1.0)


def make(kind: str, ref: str, value="", label="", pin_names=None) -> Part:
    v = str(value or KINDS.get(kind, {}).get("value", ""))
    if kind == "resistor":
        return resistor(ref, parse_value(v))
    if kind == "capacitor":
        return capacitor(ref, parse_value(v, "F"))
    if kind == "led":
        c = v.lower()
        c = {"אדום": "red", "ירוק": "green", "כחול": "blue", "צהוב": "yellow", "לבן": "white"}.get(c, c)
        return led(ref, c if c in LED_COLORS else "red")
    if kind == "diode":
        return diode(ref, v)
    if kind == "npn":
        return npn(ref, 0.5 if "8050" in v else 0.1)
    if kind == "ne555":
        return ne555(ref)
    if kind == "regulator":
        return ams1117(ref, 5.0 if v.strip().startswith("5") else 3.3)
    if kind == "connector":
        n = int(re.sub(r"\D", "", v) or 2)
        return header(ref, n, label, pin_names)
    raise ValueError(f"סוג רכיב לא נתמך: {kind}")


def value_of(p: Part) -> str:
    """Inverse of make(): the value string for a part."""
    if p.kind == "resistor":
        return fmt(p.params["ohms"])
    if p.kind == "capacitor":
        return fmt(p.params["farads"], "F")
    if p.kind == "led":
        return p.params.get("color", "red")
    if p.kind == "diode":
        return p.params.get("model", p.value)
    if p.kind == "npn":
        return p.value
    if p.kind == "regulator":
        return f"{p.params['vout']:g}"
    if p.kind == "connector":
        return str(len({pd.name for pd in p.footprint.pads}))
    return p.value
