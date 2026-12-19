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


# ---------------------------------------------------------------- gate / parking barrier controller
GATE_INPUTS = [
    {"id": "VEHICLE", "he": "רכב מתקרב (חיישן קרבה / לולאה)", "pin": "A3", "wiring": "NO", "device": "pnp",
     "desc": "חיישן קרבה 3 חוטים PNP ‏12V, או מגע יבש של גלאי לולאה", "desc_en": "vehicle presence: PNP proximity sensor or loop detector contact"},
    {"id": "AUTH", "he": "אישור כניסה (מצלמת LPR / שלט / קורא כרטיסים)", "pin": "A2", "wiring": "NO", "device": "relay_out",
     "desc": "מגע יבש (ממסר) מהמצלמה או מהקורא: נסגר כשהרכב מורשה", "desc_en": "access granted: relay contact from LPR camera / remote / card reader"},
    {"id": "BLOCKED", "he": "מכשול מתחת לזרוע (תא פוטואלקטרי)", "pin": "A1", "wiring": "NC", "device": "photocell",
     "desc": "מגע NC של תא בטיחות: פתוח = קרן חסומה. כבל קטוע נקרא כחסימה (בטוח)", "desc_en": "safety photocell NC contact (open = beam blocked; a cut cable reads as blocked)"},
    {"id": "BUTTON", "he": "לחצן פתיחה ידני", "pin": "A0", "wiring": "NO", "device": "button",
     "desc": "לחצן NO בעמדת השומר", "desc_en": "manual open push button (NO)"},
]
GATE_OUTPUTS = [
    {"id": "OPEN", "he": "פקודת פתיחה למחסום", "pin": "5", "kind": "opto", "device": "barrier",
     "desc": "מגע מבודד (אופטו) לכניסת OPEN של בקר המחסום", "desc_en": "isolated contact to the barrier controller OPEN input"},
    {"id": "CLOSE", "he": "פקודת סגירה למחסום", "pin": "6", "kind": "opto", "device": "barrier",
     "desc": "מגע מבודד (אופטו) לכניסת CLOSE של בקר המחסום", "desc_en": "isolated contact to the barrier controller CLOSE input"},
    {"id": "LAMP", "he": "נורת אזהרה מהבהבת", "pin": "9", "kind": "mosfet", "device": "lamp",
     "desc": "‏12V עד 0.5A לנורת LED מהבהבת או לרמזור", "desc_en": "12 V warning lamp / traffic light, up to 0.5 A"},
]


def gate_machine(require_auth=True, travel_time=6.0, close_delay=3.0, max_open=60.0, pulse_s=1.0):
    ok_in = "VEHICLE and (AUTH or require_auth == 0)"
    m = {
        "inputs": GATE_INPUTS, "outputs": GATE_OUTPUTS,
        "params": {
            "require_auth": {"v": 1 if require_auth else 0, "he": "נדרש אישור כניסה (1 כן, 0 לא)", "en": "1 = vehicle needs AUTH", "unit": ""},
            "travel_time": {"v": travel_time, "he": "זמן תנועת הזרוע", "en": "arm travel time", "unit": "s"},
            "pulse_s": {"v": pulse_s, "he": "אורך פולס הפקודה", "en": "command pulse length", "unit": "s"},
            "close_delay": {"v": close_delay, "he": "המתנה אחרי שהרכב עבר", "en": "delay after the vehicle has passed", "unit": "s"},
            "max_open": {"v": max_open, "he": "סגירה אוטומטית אם אף רכב לא עבר", "en": "auto close if nobody passed", "unit": "s"},
        },
        "initial": "CLOSED",
        "states": {
            "CLOSED": {"he": "סגור, ממתין", "desc": "הזרוע למטה. כל היציאות כבויות.",
                       "go": [[ok_in, "OPENING", "רכב זוהה ומורשה", "vehicle detected and allowed"],
                              ["BUTTON", "OPENING", "לחצן ידני", "manual button"],
                              ["VEHICLE", "AUTH_WAIT", "רכב זוהה, ממתין לאישור", "vehicle waiting for AUTH"]]},
            "AUTH_WAIT": {"he": "רכב ממתין לאישור", "desc": "יש רכב מול השער ואין עדיין אישור. הזרוע נשארת סגורה.",
                          "go": [["AUTH", "OPENING", "התקבל אישור", "AUTH received"],
                                 ["BUTTON", "OPENING", "לחצן ידני", "manual button"],
                                 ["not VEHICLE", "CLOSED", "הרכב עזב בלי אישור", "vehicle left without AUTH"]]},
            "OPENING": {"he": "נפתח", "desc": "פולס OPEN לבקר המחסום, הנורה מהבהבת עד סוף זמן התנועה.",
                        "steady": {"LAMP": "flash"}, "pulse": [["OPEN", "pulse_s"]],
                        "go": [["t >= travel_time", "OPEN", "הזרוע סיימה לעלות", "arm is up"]]},
            "OPEN": {"he": "פתוח, ממתין למעבר", "desc": "הזרוע למעלה, הנורה דולקת. ממתין שהרכב יעבור בקרן הבטיחות.",
                     "steady": {"LAMP": "on"},
                     "go": [["BLOCKED", "PASSING", "הרכב נכנס לאזור הזרוע", "vehicle under the arm"],
                            ["t >= max_open and not VEHICLE", "CLOSING", "אף רכב לא עבר, סגירה אוטומטית", "nobody passed, auto close"]]},
            "PASSING": {"he": "רכב עובר מתחת לזרוע", "desc": "הקרן חסומה. אסור לסגור. נשאר כאן כל זמן שהקרן חסומה (גם אם הכבל נקטע).",
                        "steady": {"LAMP": "on"},
                        "go": [["not BLOCKED", "CLEAR_WAIT", "הקרן התפנתה", "beam clear"]]},
            "CLEAR_WAIT": {"he": "הרכב עבר, המתנה לפני סגירה", "desc": "הקרן פנויה. המתנה קצרה למקרה שעוד משהו נכנס.",
                           "steady": {"LAMP": "on"},
                           "go": [["BLOCKED", "PASSING", "שוב משהו מתחת לזרוע", "beam blocked again"],
                                  ["t >= close_delay", "CLOSING", "זמן ההמתנה עבר", "delay over"]]},
            "CLOSING": {"he": "נסגר", "desc": "פולס CLOSE, הנורה מהבהבת. כל חסימה של הקרן פותחת מחדש מיד.",
                        "steady": {"LAMP": "flash"}, "pulse": [["CLOSE", "pulse_s"]],
                        "go": [["BLOCKED", "OPENING", "בטיחות: מכשול מתחת לזרוע, פתיחה מחדש", "SAFETY: obstacle, reopen"],
                               ["BUTTON", "OPENING", "לחצן ידני", "manual button"],
                               [ok_in, "OPENING", "רכב מורשה נוסף", "another allowed vehicle"],
                               ["t >= travel_time", "CLOSED", "הזרוע ירדה", "arm is down"]]},
        },
        "safety_rules": [
            {"he": "אסור לתת פקודת סגירה כשיש מכשול מתחת לזרוע", "bad": "out_CLOSE and BLOCKED"},
            {"he": "אסור לתת פתיחה וסגירה באותו זמן", "bad": "out_OPEN and out_CLOSE"},
        ],
        "settle_s": max_open + 2 * travel_time + close_delay + 20,
        "scenarios": [
            {"id": "entry", "he": "רכב מורשה נכנס",
             "events": [[1, "VEHICLE", True], [2, "AUTH", True], [2.5, "AUTH", False], [9, "VEHICLE", False],
                        [9, "BLOCKED", True], [11, "BLOCKED", False]], "t_end": 30,
             "expect_final": "CLOSED", "expect_visit": (["AUTH_WAIT"] if require_auth else []) + ["OPENING", "OPEN", "PASSING", "CLOSING"],
             "expect_he": "נפתח אחרי האישור, נסגר 3 שניות אחרי שהרכב עבר"},
            {"id": "denied", "he": "רכב לא מורשה",
             "events": [[1, "VEHICLE", True], [15, "VEHICLE", False]], "t_end": 25,
             "expect_final": "CLOSED", "expect_never": ["OPENING"], "expect_he": "הזרוע לא נפתחת"},
            {"id": "person", "he": "אדם נכנס מתחת לזרוע בזמן סגירה",
             "events": [[1, "VEHICLE", True], [2, "AUTH", True], [2.5, "AUTH", False], [9, "VEHICLE", False],
                        [9, "BLOCKED", True], [11, "BLOCKED", False], [16, "BLOCKED", True], [18, "BLOCKED", False]],
             "t_end": 40, "expect_visit": ["CLOSING", "OPENING"],
             "expect_he": "הסגירה נעצרת והזרוע עולה מיד. אין פקודת CLOSE כשהקרן חסומה"},
            {"id": "stuck", "he": "רכב נעצר מתחת לזרוע",
             "events": [[1, "VEHICLE", True], [2, "AUTH", True], [2.5, "AUTH", False], [9, "VEHICLE", False],
                        [9, "BLOCKED", True]], "t_end": 120,
             "expect_final": "PASSING", "expect_never": ["CLOSING"], "expect_he": "הזרוע נשארת פתוחה כל זמן שהרכב שם"},
            {"id": "button", "he": "לחצן ידני",
             "events": [[1, "BUTTON", True], [1.3, "BUTTON", False]], "t_end": 2 * travel_time + max_open + 10,
             "expect_final": "CLOSED", "expect_visit": ["OPENING", "OPEN", "CLOSING"],
             "expect_he": "נפתח, ואם אף רכב לא עבר נסגר אחרי הזמן המרבי"},
            {"id": "cut", "he": "כבל תא הבטיחות נקטע כשהשער פתוח",
             "events": [[1, "VEHICLE", True], [2, "AUTH", True], [2.5, "AUTH", False], [9, "BLOCKED", True]], "t_end": 150,
             "expect_never": ["CLOSING"], "expect_he": "השער לא נסגר (כשל בטוח). צריך לתקן את הכבל"},
        ],
    }
    if not require_auth:
        m["scenarios"] = [x for x in m["scenarios"] if x["id"] != "denied"]
    return m


def gate(vin: float = 12.0, require_auth: bool = True, travel_time: float = 6.0, close_delay: float = 3.0,
         max_open: float = 60.0, lamp_ma: float = 300) -> Circuit:
    """Controller for a parking gate / barrier: 4 opto-isolated inputs, 2 isolated command outputs and a
    12 V lamp output, around a plug-in Arduino Nano. The parts are placed by hand (fixed layout)."""
    notes = []
    vin = _clamp(vin, 9.0, 15.0, notes, "מתח ההזנה")
    travel_time = _clamp(float(travel_time), 1.0, 30.0, notes, "זמן תנועת הזרוע")
    close_delay = _clamp(float(close_delay), 0.5, 30.0, notes, "המתנה לפני סגירה")
    max_open = _clamp(float(max_open), 10.0, 600.0, notes, "זמן פתיחה מרבי")
    lamp_ma = _clamp(float(lamp_ma), 10, 500, notes, "זרם הנורה (mA)")
    vr = vin - 0.42
    r_in = K.nearest((vr - 1.2) / 0.005)
    notes.append(f"כניסות: ‏R = ({vr:.1f}V − 1.2V) / 5mA ← {K.fmt(r_in)}Ω. ‏PC817 מבודד את החיישן מהבקר: "
                 "רעש או קצר בכבל של 20 מטר לא מגיעים ל-Nano.")
    notes.append("דיודה הפוכה על כל לד של מצמד מגינה מפני חיבור הפוך של החיישן.")
    notes.append("יציאות OPEN/CLOSE: ‏330Ω נותן כ-11mA ללד של המצמד (פין ה-Nano עד 20mA), ולכן המגע מבודד מעביר לפחות 5mA ועד 35V. מתאים לכניסת לחצן של בקר מחסום מסחרי, לא לסליל ממסר.")
    notes.append("D1 (SS14) בטור להזנה: חיבור הפוך של ספק לא שורף את הכרטיס.")
    notes.append("⚠ תא הבטיחות חייב להיות מחובר גם ישירות לכניסת הבטיחות של בקר המחסום עצמו. "
                 "הכרטיס הזה הוא שכבה נוספת, לא תחליף לבטיחות של המחסום (EN 12453).")
    parts, nets = [], {}

    def add(p, x, y, rot=0):
        p.x, p.y, p.rot = x, y, rot
        parts.append(p)
        return p

    def con(net, *pins):
        nets.setdefault(net, []).extend(pins)
    W, H = 100.0, 80.0
    P = K.NANO_PIN_NO
    add(K.terminal("J1", 2, "Power 12V", {"1": "+12V", "2": "GND"}), 5.2, 40.0)
    add(K.diode("D1", "SS14"), 14.0, 45.0, 180)
    add(K.capacitor("C1", 100e-9, 50), 21.0, 41.0, 90)
    add(K.capacitor("C2", 1e-6, 50), 24.5, 41.0, 90)
    add(K.resistor("R13", 4.7e3), 15.0, 33.0, 0)
    add(K.led("D10", "green"), 20.0, 33.0, 180)
    u = add(K.nano("U1"), 50.0, 40.0, 90)
    con("VIN_RAW", ("J1", "1"), ("D1", "2"))
    con("+12V", ("D1", "1"), ("C1", "2"), ("C2", "2"), ("U1", P["VIN"]), ("R13", "2"))
    con("GND", ("J1", "2"), ("C1", "1"), ("C2", "1"), ("U1", P["GND"]), ("D10", "1"))
    con("PWR_LED", ("R13", "1"), ("D10", "2"))
    used = {P["VIN"], P["GND"]}
    # inputs along the top edge
    for i, (inp, x) in enumerate(zip(GATE_INPUTS, (16.0, 38.0, 60.0, 82.0))):
        n = i + 2
        j, r, o, d = f"J{n}", f"R{n - 1}", f"U{n}", f"D{n}"
        add(K.terminal(j, 3, f"IN{i + 1} {inp['id']}", {"1": "+12V", "2": "SIG", "3": "GND"}), x, 74.5, 90)
        add(K.resistor(r, r_in), x + 1.27, 67.0, 90)
        add(K.opto(o), x, 59.0, 270)
        add(K.diode(d), x - 3.6, 66.0, 180)
        pin = P[inp["pin"]]
        used.add(pin)
        con("+12V", (j, "1"))
        con("GND", (j, "3"), (o, "2"), (o, "3"), (d, "2"))
        con(f"IN{i + 1}", (j, "2"), (r, "2"))
        con(f"IN{i + 1}_A", (r, "1"), (o, "1"), (d, "1"))
        con(inp["pin"], (o, "4"), ("U1", pin))
    # isolated command outputs along the bottom edge
    for k, (out, x) in enumerate(zip(GATE_OUTPUTS[:2], (36.0, 58.0))):
        o, r, j = f"U{6 + k}", f"R{5 + k}", f"J{6 + k}"
        pin = P["D" + out["pin"]]
        used.add(pin)
        add(K.resistor(r, 330), x + 1.27, 25.0, 90)
        add(K.opto(o), x, 17.0, 270)
        add(K.terminal(j, 2, f"OUT {out['id']}", {"1": "COM", "2": out["id"]}), x, 5.2, 90)
        con("D" + out["pin"], ("U1", pin), (r, "2"))
        con(f"{out['id']}_A", (r, "1"), (o, "1"))
        con("GND", (o, "2"))
        con(f"{out['id']}_E", (o, "3"), (j, "1"))
        con(f"{out['id']}_C", (o, "4"), (j, "2"))
    # lamp output (low-side MOSFET)
    pin = P["D9"]
    used.add(pin)
    add(K.resistor("R7", 100), 78.0, 24.0, 0)
    add(K.resistor("R8", 10e3), 75.0, 17.0, 90)
    add(K.mosfet("Q1"), 81.0, 17.0, 0)
    add(K.diode("D6", "SS14"), 91.0, 14.0, 90)
    add(K.terminal("J8", 2, "LAMP 12V", {"1": "+", "2": "-"}), 84.0, 5.2, 90)
    con("D9", ("U1", pin), ("R7", "2"))
    con("GATE", ("R7", "1"), ("R8", "2"), ("Q1", "1"))
    con("GND", ("R8", "1"), ("Q1", "2"))
    con("LAMP", ("Q1", "3"), ("D6", "2"), ("J8", "2"))
    con("+12V", ("D6", "1"), ("J8", "1"))
    u.params = {**u.params, "nc_pins": [str(i) for i in range(1, 31) if str(i) not in used]}
    notes.append(f"נורה: ‏AO3400A מדליק עד 0.5A (מתוכנן {lamp_ma:.0f}mA, חום {(lamp_ma/1000)**2*45:.0f}mW). "
                 "‏D6 מגן כשמחברים צופר או ממסר במקום נורה.")
    m = gate_machine(require_auth, travel_time, close_delay, max_open)
    io = [{"terminal": f"J{i + 2}", "pin": x["pin"], **x} for i, x in enumerate(GATE_INPUTS)]
    outs = [{"terminal": t, **x} for t, x in zip(("J6", "J7", "J8"), GATE_OUTPUTS)]
    m["inputs"], m["outputs"] = io, outs
    probes = [{"id": "I_SUP", "type": "i_sup", "label": "זרם מהספק"}]
    lab = {"mode": "logic", "t_end": 0.0, "probes": probes, "editable": [],
           "signal": {"inputs": None, "outputs": None},
           "load": {"pos": "+12V", "neg": "LAMP", "default_ma": lamp_ma, "max_ma": 1000, "v_nominal": vin, "label": "נורת אזהרה"}}
    c = Circuit("gate", "בקר שער חניה / מחסום",
                "רכב מתקרב ← חיישן קרבה ← אישור (מצלמה/שלט) ← פתיחה, נורה מהבהבת, מעבר בטוח וסגירה אוטומטית.",
                W, H, parts, nets, supply=_supply(vin, 9.0, 15.0) | {"max_v": 15.0}, notes=notes,
                silk_title="GATE CTRL", lab=lab, placed=True, logic=m)
    return c


TEMPLATES = {
    "blinker": {"fn": blinker, "he": "מהבהב לד עם NE555", "params": {"freq": "תדר Hz", "vin": "מתח הזנה V", "color": "צבע לד", "alternate": "שני לדים לסירוגין"}},
    "indicator": {"fn": indicator, "he": "לד עם נגד", "params": {"vin": "מתח V", "color": "צבע", "current_ma": "זרם mA", "count": "מספר לדים"}},
    "regulator": {"fn": regulator, "he": "מייצב מתח AMS1117", "params": {"vin": "כניסה V", "vout": "יציאה 3.3/5V", "power_led": "לד הפעלה"}},
    "npn_switch": {"fn": npn_switch, "he": "מתג טרנזיסטור (ממסר/מנוע/לד)", "params": {"v_logic": "מתח אות בקרה V", "vin": "מתח העומס V", "load": "relay|motor|led|output", "i_load_ma": "זרם עומס mA", "color": "צבע לד"}},
    "divider": {"fn": divider, "he": "מחלק מתח", "params": {"vin": "כניסה V", "vout": "יציאה V"}},
    "gate": {"fn": gate, "he": "בקר שער חניה / מחסום (Arduino Nano)", "params": {"vin": "מתח הזנה V", "require_auth": "נדרש אישור כניסה", "travel_time": "זמן תנועת זרוע s", "close_delay": "המתנה לפני סגירה s", "max_open": "זמן פתיחה מרבי s", "lamp_ma": "זרם נורה mA"}},
}
