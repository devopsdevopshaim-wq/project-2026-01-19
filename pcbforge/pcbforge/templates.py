"""Parametric circuit generators. Each one designs real component values from the requested behaviour,
explains its calculations (Hebrew notes) and configures the lab bench. Placement is automatic."""
from __future__ import annotations
from . import catalog as K
from .model import Circuit

COLOR_HE = {"red": "אדום", "green": "ירוק", "blue": "כחול", "yellow": "צהוב", "white": "לבן"}


def _clamp(v, lo, hi, notes, what):
    if v < lo:
        notes.append(f"⚠ {what} {v:g} נמוך מדי, הוגדר ל-{lo:g}.")
        return lo
    if v > hi:
        notes.append(f"⚠ {what} {v:g} גבוה מדי, הוגדר ל-{hi:g}.")
        return hi
    return v


def _supply(vin, lo, hi):
    """lo/hi are the parts' absolute limits; the design range is the nominal input +-15% within them."""
    return {"connector": "J1", "pos": "1", "neg": "2", "default_v": vin,
            "min_v": round(max(lo, vin * 0.85), 2), "max_v": round(min(hi, vin * 1.15), 2), "abs_max": hi}


def _led_resistor(v_drive, vf, i_target, notes, ref):
    r = K.nearest(max((v_drive - vf) / i_target, 10), mode="up")
    i = (v_drive - vf) / r
    p = i * i * r
    if p > 0.1:
        r = K.nearest((v_drive - vf) ** 2 / 0.08, mode="up")
        i = (v_drive - vf) / r
        notes.append(f"{ref} הוגדל כדי שההספק עליו יישאר מתחת ל-80mW.")
    notes.append(f"{ref} = ({v_drive:.1f}V − {vf:.1f}V) / {i_target*1000:.0f}mA ← {K.fmt(r)}Ω (ערך תקני E12), זרם בפועל {i*1000:.1f}mA.")
    return r


# ---------------------------------------------------------------- 555 blinker
def blinker(freq: float = 0.7, vin: float = 9.0, color: str = "red", alternate: bool = False) -> Circuit:
    notes = []
    vin = _clamp(vin, 5.0, 15.0, notes, "מתח ההזנה")
    freq = _clamp(freq, 0.05, 50000, notes, "התדר")
    r1 = 4.7e3
    c1 = r2 = None
    for c in (10e-6, 1e-6, 100e-9, 10e-9, 1e-9):
        r = (1.44 / (freq * c) - r1) / 2
        if 10e3 <= r <= 470e3:
            c1, r2 = c, K.nearest(r)
            break
    if c1 is None:
        c1 = 10e-6 if freq < 1 else 1e-9
        r2 = K.nearest(min(max((1.44 / (freq * c1) - r1) / 2, 10e3), 1e6))
    f_real = 1.44 / ((r1 + 2 * r2) * c1)
    notes.append(f"תדר: f = 1.44 / ((R1 + 2·R2)·C1). עם R1=4.7k, C1={K.fmt(c1,'F')} מתקבל R2={K.fmt(r2)}Ω ← f = {f_real:.3g}Hz.")
    if freq > 25:
        notes.append("מעל ~25Hz העין לא רואה הבהוב: הלד ייראה דולק כל הזמן. באוסצילוסקופ במעבדה רואים את האות.")
    vf = K.LED_COLORS.get(color, K.LED_COLORS["red"])[1]
    if vin - 1.7 - vf < 0.8:
        notes.append(f"⚠ לד {COLOR_HE.get(color, color)} צריך כ-{vf}V, ויציאת ה-555 נותנת כ-{vin-1.7:.1f}V. הלד יהיה חלש מאוד. כדאי מתח גבוה יותר.")
    r3 = _led_resistor(vin - 1.7, vf, 0.008, notes, "R3")
    parts = [K.header2("J1", "Power 2-pin", ("+V", "GND")), K.ne555("U1"),
             K.resistor("R1", r1), K.resistor("R2", r2), K.capacitor("C1", c1), K.capacitor("C2", 100e-9),
             K.capacitor("C3", 10e-9), K.resistor("R3", r3), K.led("D1", color)]
    nets = {"VCC": [("J1", "1"), ("U1", "8"), ("U1", "4"), ("R1", "1"), ("C2", "1")],
            "GND": [("J1", "2"), ("U1", "1"), ("C1", "2"), ("C2", "2"), ("C3", "2"), ("D1", "1")],
            "DIS": [("U1", "7"), ("R1", "2"), ("R2", "1")],
            "THR": [("U1", "6"), ("U1", "2"), ("R2", "2"), ("C1", "1")],
            "CV": [("U1", "5"), ("C3", "1")], "OUT": [("U1", "3"), ("R3", "2")], "LED": [("R3", "1"), ("D1", "2")]}
    probes = [{"id": "OUT", "type": "v", "net": "OUT", "label": "OUT – יציאת 555", "on": True},
              {"id": "THR", "type": "v", "net": "THR", "label": "קבל תזמון C1", "on": True},
              {"id": "VCC", "type": "v", "net": "VCC", "label": "מתח הזנה"},
              {"id": "I_D1", "type": "i_led", "ref": "D1", "label": "זרם D1"}]
    if alternate:
        r4 = _led_resistor(vin - 0.1, vf, 0.008, notes, "R4")
        parts += [K.resistor("R4", r4), K.led("D2", color)]
        nets["VCC"].append(("R4", "1"))
        nets["LED2"] = [("R4", "2"), ("D2", "2")]
        nets["OUT"].append(("D2", "1"))
        notes.append("D2 מחובר בין VCC ליציאה: דולק כשהיציאה נמוכה, ולכן הלדים מתחלפים.")
        probes.append({"id": "I_D2", "type": "i_led", "ref": "D2", "label": "זרם D2"})
    probes.append({"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"})
    period = 1 / f_real
    title = f"מהבהב {'שני לדים לסירוגין' if alternate else 'לד'} {f_real:.3g}Hz עם NE555"
    return Circuit("blink555", title,
                   f"לד {COLOR_HE.get(color, color)}, הזנה {vin:g}V (טווח 5–15V), מחזור {period:.3g} שניות.",
                   0, 0, parts, nets, supply=_supply(vin, 5.0, 15.0), notes=notes, silk_title="555 BLINK",
                   lab={"t_end": min(max(4 * period, 0.002), 8.0), "probes": probes,
                        "editable": [["R1", "ohms"], ["R2", "ohms"], ["C1", "farads"], ["R3", "ohms"]],
                        "freq": {"probe": "OUT", "r1": "R1", "r2": "R2", "c": "C1"}})


# ---------------------------------------------------------------- LED indicator
def indicator(vin: float = 5.0, color: str = "red", current_ma: float = 10, count: int = 1) -> Circuit:
    notes = []
    vin = _clamp(vin, 2.5, 30.0, notes, "מתח ההזנה")
    count = int(_clamp(count, 1, 6, notes, "מספר הלדים"))
    i = _clamp(current_ma, 1, 20, notes, "זרם הלד (mA)") / 1000
    vf = K.LED_COLORS.get(color, K.LED_COLORS["red"])[1]
    if vin < vf + 0.3:
        notes.append(f"⚠ {vin:g}V לא מספיק ללד {COLOR_HE.get(color, color)} (צריך יותר מ-{vf}V).")
    parts = [K.header2("J1", "Power 2-pin", ("+V", "GND"))]
    nets = {"VCC": [("J1", "1")], "GND": [("J1", "2")]}
    probes = [{"id": "VCC", "type": "v", "net": "VCC", "label": "מתח הזנה", "on": True}]
    for n in range(1, count + 1):
        r = _led_resistor(vin, vf, i, notes, f"R{n}") if n == 1 else K.nearest(max((vin - vf) / i, 10), mode="up")
        parts += [K.resistor(f"R{n}", r), K.led(f"D{n}", color)]
        nets["VCC"].append((f"R{n}", "1"))
        nets[f"A{n}"] = [(f"R{n}", "2"), (f"D{n}", "2")]
        nets["GND"].append((f"D{n}", "1"))
        probes.append({"id": f"I_D{n}", "type": "i_led", "ref": f"D{n}", "label": f"זרם D{n}", "on": n == 1})
    probes.append({"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"})
    if count > 1:
        notes.append(f"לכל לד נגד משלו (לא נגד משותף), כדי שהזרם יתחלק שווה. סה\"כ {count*i*1000:.0f}mA.")
    return Circuit("led", f"{count} לד{'ים' if count > 1 else ''} {COLOR_HE.get(color, color)} עם נגד", f"הזנה {vin:g}V, {i*1000:.0f}mA ללד.",
                   0, 0, parts, nets, supply=_supply(vin, vf + 0.5, 30.0), notes=notes, silk_title="LED",
                   lab={"t_end": 0.02, "probes": probes, "editable": [[f"R{n}", "ohms"] for n in range(1, count + 1)]})


# ---------------------------------------------------------------- linear regulator
def regulator(vin: float = 12.0, vout: float = 3.3, power_led: bool = True) -> Circuit:
    notes = []
    vo = min((3.3, 5.0), key=lambda v: abs(v - vout))
    if abs(vo - vout) > 0.05:
        notes.append(f"⚠ ביקשת {vout:g}V. AMS1117 קיים בגרסאות קבועות של 3.3V ו-5V, ונבחר {vo:g}V.")
    vin = _clamp(vin, vo + 1.2, 15.0, notes, "מתח הכניסה")
    notes.append(f"AMS1117-{vo:g}: צריך לפחות {vo+1.1:.1f}V בכניסה (נפילת מתח 1.1V), ומקסימום 15V.")
    notes.append(f"הספק חום ≈ ({vin:g} − {vo:g}) × I. ב-100mA זה {(vin-vo)*0.1:.2f}W. מעל ~0.8W במארז SOT-223 צריך שטח נחושת או מייצב ממותג.")
    notes.append("קבל יציאה 22µF: לפי דף הנתונים עדיף טנטלום. קרמי עובד ברוב המקרים, אבל יציבות לא מובטחת.")
    parts = [K.header2("J1", "Input 2-pin", ("VIN", "GND")), K.ams1117("U1", vo), K.capacitor("C1", 10e-6),
             K.capacitor("C2", 22e-6), K.header2("J2", "Output 2-pin", ("VOUT", "GND"))]
    nets = {"VIN": [("J1", "1"), ("U1", "3"), ("C1", "1")], "VOUT": [("U1", "2"), ("C2", "1"), ("J2", "1")],
            "GND": [("J1", "2"), ("U1", "1"), ("C1", "2"), ("C2", "2"), ("J2", "2")]}
    probes = [{"id": "VIN", "type": "v", "net": "VIN", "label": "כניסה", "on": True},
              {"id": "VOUT", "type": "v", "net": "VOUT", "label": "יציאה", "on": True},
              {"id": "I_LOAD", "type": "i_load", "label": "זרם העומס", "on": False},
              {"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"}]
    if power_led:
        r = _led_resistor(vo, 2.0, 0.002, notes, "R1")
        parts += [K.resistor("R1", r), K.led("D1", "green")]
        nets["VOUT"].append(("R1", "1")); nets["LEDA"] = [("R1", "2"), ("D1", "2")]; nets["GND"].append(("D1", "1"))
        probes.insert(2, {"id": "I_D1", "type": "i_led", "ref": "D1", "label": "לד הפעלה"})
    return Circuit("reg", f"מייצב מתח {vo:g}V עם AMS1117", f"כניסה {vin:g}V, יציאה {vo:g}V עד ~0.8A (מוגבל בחום).",
                   0, 0, parts, nets, supply=_supply(vin, vo + 1.1, 15.0), notes=notes, silk_title=f"{vo:g}V REG",
                   lab={"t_end": 0.02, "probes": probes, "editable": [],
                        "load": {"pos": "VOUT", "neg": "GND", "default_ma": 100, "max_ma": 1000, "v_nominal": vo}})


# ---------------------------------------------------------------- transistor switch
def npn_switch(v_logic: float = 5.0, vin: float = 12.0, load: str = "relay", i_load_ma: float = 40,
               color: str = "red") -> Circuit:
    notes = []
    vin = _clamp(vin, 3.0, 24.0, notes, "מתח ההזנה")
    v_logic = _clamp(v_logic, 1.8, 12.0, notes, "מתח אות הבקרה")
    if load == "led":
        i_load_ma = 10
    i_load = _clamp(i_load_ma, 1, 800, notes, "זרם העומס (mA)") / 1000
    q = K.npn("Q1", i_load)
    notes.append(f"טרנזיסטור {q.value}: עד {q.params['ic_max']*1000:.0f}mA, עומס מתוכנן {i_load*1000:.0f}mA.")
    ib = max(i_load / 10, 0.0005)
    rb = K.nearest((v_logic - 0.75) / ib, mode="down")
    notes.append(f"נגד בסיס: הרוויה מובטחת עם Ib ≈ Ic/10. ‏R1 = ({v_logic:g} − 0.75) / {ib*1000:.1f}mA ← {K.fmt(rb)}Ω.")
    notes.append("R2 10k מושך את הבסיס לאדמה, כדי שהעומס יהיה כבוי כשהכניסה לא מחוברת.")
    parts = [K.header2("J1", "Power 2-pin", ("+V", "GND")), K.header2("J2", "Control in", ("IN", "GND")),
             K.resistor("R1", rb), K.resistor("R2", 10e3), q]
    nets = {"VIN": [("J1", "1")], "GND": [("J1", "2"), ("J2", "2"), ("R2", "2"), ("Q1", "2")],
            "IN": [("J2", "1"), ("R1", "1")], "BASE": [("R1", "2"), ("R2", "1"), ("Q1", "1")],
            "LOADN": [("Q1", "3")]}
    probes = [{"id": "IN", "type": "v", "net": "IN", "label": "אות בקרה (כניסה)", "on": True},
              {"id": "LOADN", "type": "v", "net": "LOADN", "label": "קולקטור Q1", "on": True},
              {"id": "BASE", "type": "v", "net": "BASE", "label": "בסיס Q1"}]
    lab = {"t_end": 3.0, "editable": [["R1", "ohms"]],
           "signal": {"connector": "J2", "pos": "1", "neg": "2", "kind": "square", "freq": 1.0, "amp": v_logic}}
    if load == "led":
        r = _led_resistor(vin - 0.1, K.LED_COLORS.get(color, K.LED_COLORS["red"])[1], 0.01, notes, "R3")
        parts += [K.resistor("R3", r), K.led("D1", color)]
        nets["VIN"].append(("R3", "1")); nets["LEDA"] = [("R3", "2"), ("D1", "2")]; nets["LOADN"].append(("D1", "1"))
        probes.append({"id": "I_D1", "type": "i_led", "ref": "D1", "label": "זרם הלד"})
        silk, what = "NPN LED", "לד"
    else:
        what = {"relay": "ממסר", "motor": "מנוע", "output": "עומס"}.get(load, "עומס")
        parts += [K.diode("D1"), K.header2("J3", f"{what} 2-pin", ("L+", "L-"))]
        nets["VIN"] += [("J3", "1"), ("D1", "1")]; nets["LOADN"] += [("J3", "2"), ("D1", "2")]
        notes.append(f"D1 (1N4148W) מגן מפני קפיצת מתח כשה{what} נכבה (סליל). הוא מחובר הפוך, במקביל לעומס.")
        if i_load > 0.3:
            notes.append("⚠ מעל 300mA החלף את D1 בדיודת שוטקי SS14 (מארז SMA).")
        lab["load"] = {"pos": "VIN", "neg": "LOADN", "default_ma": i_load * 1000, "max_ma": 1000, "v_nominal": vin,
                       "label": f"{what} (התנגדות סליל)"}
        probes.append({"id": "I_LOAD", "type": "i_load", "label": f"זרם ה{what}"})
        silk = "NPN SWITCH"
        notes.append("המעבדה מדמה את העומס כנגד. השראות הסליל לא מודלת, ולכן קפיצת המתח בכיבוי לא מוצגת.")
    probes.append({"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"})
    lab["probes"] = probes
    return Circuit("npnsw", f"מתג טרנזיסטור ל{what} ({v_logic:g}V → {vin:g}V)",
                   f"אות {v_logic:g}V (למשל מבקר) מדליק {what} שמוזן מ-{vin:g}V.", 0, 0, parts, nets,
                   supply=_supply(vin, 3.0, 24.0), notes=notes, silk_title=silk, lab=lab)


# ---------------------------------------------------------------- voltage divider
def divider(vin: float = 12.0, vout: float = 3.3) -> Circuit:
    notes = []
    vin = _clamp(vin, 1.0, 50.0, notes, "מתח הכניסה")
    if vout >= vin:
        notes.append("⚠ מחלק מתח רק מוריד מתח. היציאה הוגדרה לחצי מהכניסה.")
        vout = vin / 2
    best = None
    for d1 in (1e3, 1e4, 1e5):
        for m1 in K.E24:
            for d2 in (1e3, 1e4, 1e5):
                for m2 in K.E24:
                    a, b = m1 * d1, m2 * d2
                    tot = a + b
                    if not (10e3 <= tot <= 1e6):
                        continue
                    err = abs(vin * b / tot - vout)
                    score = err + abs(tot - 50e3) * 1e-7
                    if best is None or score < best[0]:
                        best = (score, a, b)
    _, r1, r2 = best
    vreal = vin * r2 / (r1 + r2)
    notes.append(f"Vout = Vin × R2/(R1+R2) = {vin:g} × {K.fmt(r2)}/({K.fmt(r1)}+{K.fmt(r2)}) = {vreal:.3f}V (סטייה {abs(vreal-vout)/vout*100:.1f}%).")
    notes.append(f"התנגדות היציאה {K.fmt(r1*r2/(r1+r2))}Ω: מתאים לכניסת ADC או למדידה, לא להזנת רכיבים. לזה צריך מייצב.")
    parts = [K.header2("J1", "Input 2-pin", ("VIN", "GND")), K.resistor("R1", r1), K.resistor("R2", r2),
             K.capacitor("C1", 100e-9), K.header2("J2", "Output 2-pin", ("OUT", "GND"))]
    nets = {"VIN": [("J1", "1"), ("R1", "1")], "OUT": [("R1", "2"), ("R2", "1"), ("C1", "1"), ("J2", "1")],
            "GND": [("J1", "2"), ("R2", "2"), ("C1", "2"), ("J2", "2")]}
    notes.append("C1 100nF ביציאה מסנן רעש (למשל לפני ADC). הנגדים מסדרת E24 (1%) לדיוק טוב יותר.")
    probes = [{"id": "VIN", "type": "v", "net": "VIN", "label": "כניסה", "on": True},
              {"id": "OUT", "type": "v", "net": "OUT", "label": "יציאה", "on": True},
              {"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"}]
    return Circuit("divider", f"מחלק מתח {vin:g}V ← {vreal:.2f}V", f"R1={K.fmt(r1)}Ω, R2={K.fmt(r2)}Ω.", 0, 0, parts, nets,
                   supply=_supply(vin, 0.5, 50.0), notes=notes, silk_title="DIVIDER",
                   lab={"t_end": 0.02, "probes": probes, "editable": [["R1", "ohms"], ["R2", "ohms"]],
                        "load": {"pos": "OUT", "neg": "GND", "default_ma": 0, "max_ma": 5, "v_nominal": vreal}})


TEMPLATES = {
    "blinker": {"fn": blinker, "he": "מהבהב לד עם NE555", "params": {"freq": "תדר Hz", "vin": "מתח הזנה V", "color": "צבע לד", "alternate": "שני לדים לסירוגין"}},
    "indicator": {"fn": indicator, "he": "לד עם נגד", "params": {"vin": "מתח V", "color": "צבע", "current_ma": "זרם mA", "count": "מספר לדים"}},
    "regulator": {"fn": regulator, "he": "מייצב מתח AMS1117", "params": {"vin": "כניסה V", "vout": "יציאה 3.3/5V", "power_led": "לד הפעלה"}},
    "npn_switch": {"fn": npn_switch, "he": "מתג טרנזיסטור (ממסר/מנוע/לד)", "params": {"v_logic": "מתח אות בקרה V", "vin": "מתח העומס V", "load": "relay|motor|led|output", "i_load_ma": "זרם עומס mA", "color": "צבע לד"}},
    "divider": {"fn": divider, "he": "מחלק מתח", "params": {"vin": "כניסה V", "vout": "יציאה V"}},
}
