"""Offline understanding of a circuit description (Hebrew or English): picks a template and its parameters
from keywords and numbers, and explains what it understood. No internet or API key needed."""
from __future__ import annotations
import re

COLORS = {"אדום": "red", "אדומה": "red", "red": "red", "ירוק": "green", "ירוקה": "green", "green": "green",
          "כחול": "blue", "כחולה": "blue", "blue": "blue", "צהוב": "yellow", "צהובה": "yellow", "yellow": "yellow",
          "לבן": "white", "לבנה": "white", "white": "white", "אדומים": "red", "אדומות": "red", "ירוקים": "green",
          "ירוקות": "green", "כחולים": "blue", "כחולות": "blue", "צהובים": "yellow", "צהובות": "yellow",
          "לבנים": "white", "לבנות": "white"}
NUM_WORDS = {"אחד": 1, "אחת": 1, "שני": 2, "שתי": 2, "שניים": 2, "שלושה": 3, "שלוש": 3, "ארבעה": 4, "ארבע": 4,
             "חמישה": 5, "חמש": 5, "שישה": 6, "שש": 6, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6}
NUM = r"(\d+(?:[.,]\d+)?)"


def _f(s):
    return float(s.replace(",", "."))


def _voltages(t):
    return [_f(m) for m in re.findall(NUM + r"\s*(?:v\b|וולט|ו'|volt)", t)]


def _has(t, *words):
    return any(w in t for w in words)


def parse(text: str) -> dict:
    """Returns {"template", "params", "understood": [Hebrew lines]} or {"template": None, "reason"}."""
    t = " " + text.lower().replace("״", '"').replace("־", "-") + " "
    und = []
    volts = _voltages(t)
    color = next((COLORS[w] for w in COLORS if re.search(rf"(?<![א-תa-z]){w}(?![א-תa-z])", t)), None)

    def vin_from(default):
        m = re.search(r"(?:מ-?|from\s*|מתח\s*כניסה\s*|כניסה\s*(?:של\s*)?|input\s*)" + NUM + r"\s*(?:v\b|וולט)", t)
        if m:
            return _f(m.group(1))
        m = re.search(r"(?:סוללה|battery)\s*(?:של\s*)?" + NUM, t)
        if m:
            return _f(m.group(1))
        if _has(t, "usb"):
            return 5.0
        return max(volts) if volts else default

    def vout_to():
        m = re.search(r"(?:ל-?|to\s*|יציאה\s*(?:של\s*)?|output\s*)" + NUM + r"\s*(?:v\b|וולט)", t)
        return _f(m.group(1)) if m else None

    # -------- gate / parking barrier controller (checked first: such texts also mention LEDs, sensors, 12V)
    if _has(t, "שער", "מחסום", "חניון", "חניה", "חנייה", "זרוע", "barrier", "gate", "parking", "boom", "בקר חניה"):
        need_auth = _has(t, "מספר רכב", "לוחית", "זיהוי", "מצלמ", "lpr", "anpr", "מורשה", "מורשים", "הרשא", "שלט",
                         "כרטיס", "קורא", "plate", "camera", "authori", "remote", "rfid", "אישור")
        if _has(t, "בלי אישור", "ללא אישור", "כל רכב", "any vehicle", "without auth"):
            need_auth = False
        vi = vin_from(12.0)
        p = {"vin": 12.0, "require_auth": need_auth}
        und += ["בקר שער/מחסום על Arduino Nano: 4 כניסות מבודדות (רכב מתקרב, אישור, תא בטיחות, לחצן), "
                "2 יציאות פקודה מבודדות (OPEN/CLOSE) לבקר המחסום ויציאת נורה 12V.",
                "רכב מתקרב ← חיישן קרבה/לולאה ← " + ("ממתין לאישור (מצלמה/שלט/כרטיס) ← " if need_auth else "")
                + "פתיחה ← מעבר בקרן הבטיחות ← המתנה ← סגירה. חסימה בזמן סגירה פותחת מחדש."]
        if not need_auth:
            und.append("לא ביקשת אישור כניסה, ולכן כל רכב שמתקרב פותח. לשינוי: כתוב 'רק רכבים מורשים' או 'עם מצלמה'.")
        if _has(t, "מספר רכב", "לוחית", "lpr", "anpr", "plate", "מצלמ", "camera"):
            und.append("⚠ הכרטיס לא קורא לוחיות רישוי בעצמו. מצלמת LPR מסחרית מזהה ונותנת מגע ממסר ‘מורשה’, שמתחבר לכניסה AUTH.")
        if vi > 15 or re.search(r"(?<!\d)24\s*(v|וולט)", t):
            und.append("⚠ הכרטיס תוכנן ל-12V (9–15V). למערכת 24V צריך ספק נפרד של 12V לכרטיס; היציאות המבודדות עובדות גם מול בקר 24V (עד 35V).")
        if _has(t, "230", "220", "רשת", "מנוע", "motor"):
            und.append("⚠ הכרטיס לא מפעיל מנוע ולא 230V. הוא נותן פקודות לבקר המחסום המסחרי, שמפעיל את המנוע. חיבור 230V רק על ידי חשמלאי מוסמך.")
        m = re.search(r"(?:אחרי|after)\s*" + NUM + r"\s*(?:שניות|שנ|s\b|sec)", t)
        if m:
            p["close_delay"] = _f(m.group(1))
            und.append(f"סגירה {p['close_delay']:g} שניות אחרי שהרכב עבר.")
        return {"template": "gate", "params": p, "understood": und}

    # -------- regulator
    if _has(t, "מייצב", "רגולטור", "regulator", "ldo", "ams1117", "7805", "ספק כוח", "power supply", "הורדת מתח", "להוריד מתח", "step down", "step-down") \
            or (re.search(r"3[.,]3\s*(v|וולט)", t) and not _has(t, "מחלק", "divider", "לד", "led", "ממסר", "relay")):
        vo = vout_to()
        if vo is None:
            vo = 3.3 if re.search(r"3[.,]3", t) else 5.0 if re.search(r"(?<!\d)5\s*(v|וולט)", t) else 3.3
        vi = vin_from(12.0)
        if abs(vi - vo) < 0.01:
            vi = 12.0
        und += [f"מייצב מתח לינארי: כניסה {vi:g}V, יציאה {vo:g}V."]
        if _has(t, "7805"):
            und.append("ביקשת 7805: הוחלף ב-AMS1117-5.0, שקטן יותר ומיוצר בהרכבה של JLCPCB.")
        return {"template": "regulator", "params": {"vin": vi, "vout": vo, "power_led": not _has(t, "בלי לד", "without led")}, "understood": und}

    # -------- divider
    if _has(t, "מחלק מתח", "divider", "מחלק"):
        vi = vin_from(12.0); vo = vout_to() or (min(volts) if len(volts) > 1 else vi / 2)
        und.append(f"מחלק מתח: {vi:g}V ← {vo:g}V.")
        return {"template": "divider", "params": {"vin": vi, "vout": vo}, "understood": und}

    # -------- transistor switch
    if _has(t, "ממסר", "relay", "מנוע", "motor", "טרנזיסטור", "transistor", "מתג", "switch", "ארדואינו", "arduino",
            "esp32", "esp8266", "raspberry", "רספברי", "מיקרו", "בקר", "mosfet", "מאוורר", "fan", "סולנואיד", "solenoid"):
        load = "relay" if _has(t, "ממסר", "relay", "סולנואיד", "solenoid") else "motor" if _has(t, "מנוע", "motor", "מאוורר", "fan") \
            else "led" if _has(t, "לד", "led", "נורית") else "output"
        if _has(t, "esp", "raspberry", "רספברי", "3.3v", "3,3v", "3.3 v", "pico"):
            vl = 3.3
        else:
            vl = 5.0
        m = re.search(r"(?:אות|לוגיקה|logic|signal)\s*(?:של\s*)?" + NUM, t)
        if m:
            vl = _f(m.group(1))
        others = [v for v in volts if abs(v - vl) > 0.01]
        vin = max(others) if others else 12.0
        m = re.search(NUM + r"\s*(?:ma|מיליאמפר|מ\"א)", t)
        ma = _f(m.group(1)) if m else None
        m2 = re.search(NUM + r"\s*(?:a\b|אמפר)", t)
        if m2 and ma is None:
            ma = _f(m2.group(1)) * 1000
        if ma is None:
            ma = {"relay": 40, "motor": 200, "led": 10, "output": 100}[load]
            und.append(f"לא צוין זרם, הונח {ma:g}mA (טיפוסי ל{'ממסר 12V' if load == 'relay' else 'מנוע קטן' if load == 'motor' else 'עומס'}).")
        what = {"relay": "ממסר", "motor": "מנוע", "led": "לד", "output": "עומס כללי"}[load]
        und.insert(0, f"מתג טרנזיסטור: אות בקרה {vl:g}V מפעיל {what} שמוזן מ-{vin:g}V.")
        p = {"v_logic": vl, "vin": vin, "load": load, "i_load_ma": ma}
        if color:
            p["color"] = color
        return {"template": "npn_switch", "params": p, "understood": und}

    # -------- blinker
    if _has(t, "מהבהב", "הבהוב", "מהבהבים", "להבהב", "blink", "flash", "flasher", "555", "מתנד", "oscillat", "פולסים", "pulse", "לסירוגין", "alternat"):
        freq = None
        m = re.search(NUM + r"\s*(?:hz|הרץ|הרץ)", t)
        if m:
            freq = _f(m.group(1))
        m = re.search(r"(?:כל|every)\s*" + NUM + r"?\s*(?:שניות|שנייה|שניה|seconds?|sec)", t)
        if m and freq is None:
            freq = 1 / _f(m.group(1)) if m.group(1) else 1.0
        m = re.search(NUM + r"\s*(?:פעמים|times)\s*(?:ב|per\s*)(?:שנייה|שניה|second)", t)
        if m and freq is None:
            freq = _f(m.group(1))
        m = re.search(NUM + r"\s*(?:פעמים|times)\s*(?:ב|per\s*)(?:דקה|minute)", t)
        if m and freq is None:
            freq = _f(m.group(1)) / 60
        if freq is None and re.search(r"פעם\s*(?:אחת\s*)?ב(?:כל\s*)?(?:שנייה|שניה)|once\s*(?:a|per)\s*second", t):
            freq = 1.0
        if freq is None and re.search(r"פעמיים\s*ב(?:שנייה|שניה)|twice\s*(?:a|per)\s*second", t):
            freq = 2.0
        if freq is None:
            freq = 2.0 if _has(t, "מהר", "fast") else 0.5 if _has(t, "לאט", "slow") else 1.0
            und.append(f"לא צוין קצב, הונח {freq:g}Hz.")
        vin = vin_from(9.0)
        alt = _has(t, "לסירוגין", "alternat", "שני לדים", "2 לדים", "שתי נוריות", "two led", "2 led")
        und.insert(0, f"מהבהב NE555 בתדר {freq:g}Hz, הזנה {vin:g}V" + (", שני לדים לסירוגין." if alt else "."))
        p = {"freq": freq, "vin": vin, "alternate": alt}
        if color:
            p["color"] = color
        return {"template": "blinker", "params": p, "understood": und}

    # -------- LED indicator
    if _has(t, "לד", "led", "נורית", "נורה", "אור", "light"):
        count = 1
        m = re.search(r"(\d+)\s*(?:לדים|נוריות|leds)", t)
        if m:
            count = int(m.group(1))
        else:
            for w, n in NUM_WORDS.items():
                if re.search(rf"(?<![א-תa-z]){w}\s+(?:לדים|נוריות|leds)", t):
                    count = n
        m = re.search(NUM + r"\s*(?:ma|מיליאמפר)", t)
        ma = _f(m.group(1)) if m else 10
        vin = vin_from(5.0)
        und.append(f"{count} לד{'ים' if count > 1 else ''} עם נגד מגביל, הזנה {vin:g}V, {ma:g}mA.")
        p = {"vin": vin, "count": count, "current_ma": ma}
        if color:
            p["color"] = color
        return {"template": "indicator", "params": p, "understood": und}

    return {"template": None,
            "reason": "לא זיהיתי מעגל מהסוגים שהתוכנה יודעת לתכנן בלי AI: מהבהב לד (555), לד עם נגד, מייצב מתח, "
                      "מתג טרנזיסטור לממסר/מנוע/לד, מחלק מתח, ובקר שער/מחסום חניה (חיישן קרבה, אישור, תא בטיחות). "
                      "נסה לנסח עם אחת המילים האלה, למשל 'בקר לשער חניה עם חיישן קרבה'. "
                      "עם מפתח AI (⚙) התוכנה גם מתכננת מעגל חופשי, אבל רק מהרכיבים שבספרייה."}
