"""Electrical check of controller boards (microcontroller + opto inputs + opto / MOSFET outputs).
The transient simulator has no model of a microcontroller, so these boards get a static DC analysis:
every input and output stage is found from the netlist and its currents and voltages are calculated for
a given supply voltage and input/output state. Same result shape as sim.simulate()."""
from __future__ import annotations

SENSOR_MA = 30.0     # typical 3-wire proximity / photo sensor supply current
LAMP_MA = 300.0      # default warning lamp (LED beacon) current


def _other(c, ref, net):
    p = c.part(ref)
    pins = [pd.name for pd in p.footprint.pads]
    return [c.net_of(ref, x) for x in pins if c.net_of(ref, x) != net]


def stages(c):
    """Finds the board's stages from the netlist."""
    nano = next((p for p in c.parts if p.kind == "nano"), None)
    nano_nets = {c.net_of(nano.ref, pd.name): nano.pin_names[pd.name] for pd in nano.footprint.pads
                 if c.net_of(nano.ref, pd.name)} if nano else {}
    sup = c.supply
    raw = c.net_of(sup["connector"], sup["pos"])
    rail, series_d = raw, None
    for d in c.parts:
        if d.kind == "diode" and c.net_of(d.ref, "2") == raw:
            rail, series_d = c.net_of(d.ref, "1"), d
    res = [p for p in c.parts if p.kind == "resistor"]

    def r_between(a, b):
        for r in res:
            if {c.net_of(r.ref, "1"), c.net_of(r.ref, "2")} == {a, b}:
                return r
        return None

    def r_from(net):
        return [r for r in res if net in (c.net_of(r.ref, "1"), c.net_of(r.ref, "2"))]
    ins, outs, fets = [], [], []
    for u in (p for p in c.parts if p.kind == "opto"):
        a, col = c.net_of(u.ref, "1"), c.net_of(u.ref, "4")
        if col in nano_nets:
            # input: SIG -> R -> anode ; collector -> MCU pin
            r = next((r for r in r_from(a)), None)
            sig = next((n for n in (c.net_of(r.ref, "1"), c.net_of(r.ref, "2")) if n != a), None) if r else None
            term = next((ref for ref, _ in c.nets.get(sig, []) if c.part(ref).kind == "connector"), None)
            ins.append({"opto": u, "r": r, "sig": sig, "anode": a, "mcu_net": col, "mcu_pin": nano_nets[col], "terminal": term})
        else:
            r = next((r for r in r_from(a)), None)
            drv = next((n for n in (c.net_of(r.ref, "1"), c.net_of(r.ref, "2")) if n != a), None) if r else None
            term = next((ref for ref, _ in c.nets.get(col, []) if c.part(ref).kind == "connector"), None)
            outs.append({"opto": u, "r": r, "drive_net": drv, "mcu_pin": nano_nets.get(drv), "anode": a, "terminal": term,
                         "c_net": col, "e_net": c.net_of(u.ref, "3")})
    for q in (p for p in c.parts if p.kind == "mosfet"):
        g, d = c.net_of(q.ref, "1"), c.net_of(q.ref, "3")
        rg = next((r for r in r_from(g) if any(n in nano_nets for n in (c.net_of(r.ref, "1"), c.net_of(r.ref, "2")))), None)
        drv = next((n for n in (c.net_of(rg.ref, "1"), c.net_of(rg.ref, "2")) if n != g), None) if rg else None
        term = next((ref for ref, _ in c.nets.get(d, []) if c.part(ref).kind == "connector"), None)
        fly = next((x for x in c.parts if x.kind == "diode" and c.net_of(x.ref, "2") == d), None)
        pd_ = r_between(g, "GND")
        fets.append({"q": q, "rg": rg, "pulldown": pd_, "gate": g, "drain": d, "drive_net": drv,
                     "mcu_pin": nano_nets.get(drv), "terminal": term, "flyback": fly})
    leds = []
    for led in (p for p in c.parts if p.kind == "led"):
        a = c.net_of(led.ref, "2")
        r = next((r for r in r_from(a)), None)
        top = next((n for n in (c.net_of(r.ref, "1"), c.net_of(r.ref, "2")) if n != a), None) if r else None
        leds.append({"led": led, "r": r, "top": top})
    return {"nano": nano, "nano_nets": nano_nets, "raw": raw, "rail": rail, "series_diode": series_d,
            "inputs": ins, "outputs": outs, "fets": fets, "leds": leds}


def electrical(c, v_supply=None, inputs_on=None, outputs_on=None, lamp_ma=None, sensor_ma=None) -> dict:
    """inputs_on / outputs_on: None = idle (all off), True = all on, or {terminal_ref: bool}."""
    sup = c.supply
    v = sup["default_v"] if v_supply is None else float(v_supply)
    S = stages(c)
    warnings, meas = [], []
    lamp_ma = LAMP_MA if lamp_ma is None else float(lamp_ma)
    sensor_ma = SENSOR_MA if sensor_ma is None else float(sensor_ma)

    def m(label, value, unit=""):
        meas.append({"label": label, "value": round(float(value), 3), "unit": unit})

    def on(spec, key):
        if spec is None:
            return False
        if spec is True:
            return True
        return bool(spec.get(key))
    if v < 0:
        if S["series_diode"]:
            return {"ok": True, "t": [], "series": {}, "probes": [], "measurements": [{"label": "זרם מהספק", "value": 0.0, "unit": "mA"}],
                    "warnings": [{"level": "warn", "msg": f"מתח הפוך: הדיודה {S['series_diode'].ref} חוסמת, הכרטיס כבוי ולא נפגע."}],
                    "v_supply": v, "leds": {}, "led_peak": {}, "net_v": {}, "i_sup_avg_ma": 0.0, "i_sup_max_ma": 0.0, "static": True}
        return {"ok": False, "warnings": [{"level": "danger", "msg": "מתח הפוך בלי דיודת הגנה: הבקר והרכיבים ייפגעו."}]}
    vd = 0.42 if S["series_diode"] else 0.0
    vr = max(v - vd, 0.0)
    nano = S["nano"]
    net_v = {S["raw"]: v, S["rail"]: vr, "GND": 0.0}
    i_rail = 0.0
    i_5v = 0.0
    if nano:
        p = nano.params
        net_v["_5V"] = 5.0 if vr >= 6.5 else max(vr - 1.2, 0)
        i_rail += p["i_self"]
        if vr < p["vin_min"]:
            warnings.append({"level": "danger" if vr < 6.0 else "warn",
                             "msg": f"VIN של ה-Nano מקבל {vr:.1f}V: מתחת ל-{p['vin_min']:g}V הייצוב של 5V לא מובטח, והבקר עלול להתאפס."})
        if vr > p["vin_abs"]:
            warnings.append({"level": "danger", "msg": f"{vr:.1f}V מעל המקסימום המוחלט של VIN ב-Nano ({p['vin_abs']:g}V)."})
        elif vr > p["vin_max"] + 0.6:
            warnings.append({"level": "warn", "msg": f"{vr:.1f}V על VIN: המייצב של ה-Nano יתחמם. מומלץ 9–12V."})
    for st in S["inputs"]:
        u, r = st["opto"], st["r"]
        active = on(inputs_on, st["terminal"])
        if not r:
            warnings.append({"level": "danger", "msg": f"לכניסה של {u.ref} אין נגד בטור ללד של המצמד."}); continue
        i_led = max(vr - u.params["vf"], 0) / r.params["ohms"]
        label = f"{st['terminal']} → {st['mcu_pin']}"
        m(f"זרם כניסה {label} (כשפעילה)", i_led * 1000, "mA")
        if i_led < 0.0015:
            warnings.append({"level": "warn", "msg": f"כניסה {label}: רק {i_led*1000:.1f}mA בלד של {u.ref}. ייתכן שהבקר לא יזהה אותה."})
        if i_led > u.params["if_max"]:
            warnings.append({"level": "danger", "msg": f"כניסה {label}: {i_led*1000:.0f}mA, מעל {u.params['if_max']*1000:.0f}mA של {u.ref}."})
        pr = i_led ** 2 * r.params["ohms"]
        if pr > r.params["p_max"]:
            warnings.append({"level": "danger", "msg": f"{r.ref} מפזר {pr*1000:.0f}mW, מעל 125mW לנגד 0805."})
        if st["terminal"]:
            i_rail += sensor_ma / 1000
        if active:
            i_rail += i_led
        net_v[st["sig"]] = vr if active else 0.0
        net_v[st["anode"]] = u.params["vf"] if active else 0.0
        net_v[st["mcu_net"]] = 0.1 if active else 5.0
    for st in S["outputs"]:
        u, r = st["opto"], st["r"]
        active = on(outputs_on, st["terminal"])
        if not r:
            continue
        i_led = max(5.0 - 0.2 - u.params["vf"], 0) / r.params["ohms"]
        i_out = i_led * u.params["ctr_min"]
        m(f"יציאה {st['terminal']} ({st['mcu_pin']}): כושר מיתוג מובטח", min(i_out, u.params["ic_max"]) * 1000, "mA")
        if i_led > 0.02:
            warnings.append({"level": "warn", "msg": f"{st['mcu_pin']} מספק {i_led*1000:.0f}mA ללד של {u.ref}: מעל 20mA המומלצים לפין."})
        if active:
            i_5v += i_led
        net_v[st["drive_net"]] = 5.0 if active else 0.0
        net_v[st["anode"]] = u.params["vf"] if active else 0.0
    for st in S["fets"]:
        q = st["q"]
        active = on(outputs_on, st["terminal"])
        il = lamp_ma / 1000
        m(f"יציאת עומס {st['terminal']} ({st['mcu_pin']}): עומס מתוכנן", lamp_ma, "mA")
        p_fet = il ** 2 * q.params["rds_on"]
        m(f"חום ב-{q.ref} כשדולק", p_fet * 1000, "mW")
        if il > 1.0:
            warnings.append({"level": "danger", "msg": f"עומס {lamp_ma:.0f}mA על {st['terminal']}: מעל 1A, הגבול של דיודת ההגנה בכניסה ושל המסלולים."})
        elif il > 0.5:
            warnings.append({"level": "warn", "msg": f"עומס {lamp_ma:.0f}mA על {st['terminal']}: מומלץ עד 0.5A בכרטיס הזה."})
        if not st["flyback"]:
            warnings.append({"level": "warn", "msg": f"ל-{st['terminal']} אין דיודת flyback: עומס סלילי (ממסר, צופר) יפגע ב-{q.ref}."})
        if not st["pulldown"]:
            warnings.append({"level": "warn", "msg": f"לשער של {q.ref} אין נגד למטה: בזמן אתחול הבקר העומס עלול להידלק לרגע."})
        if active:
            i_rail += il
        net_v[st["drive_net"]] = 5.0 if active else 0.0
        net_v[st["gate"]] = 5.0 if active else 0.0
        net_v[st["drain"]] = il * q.params["rds_on"] if active else vr
    for st in S["leds"]:
        if st["r"] and st["top"] in net_v:
            led = st["led"]
            i = max(net_v[st["top"]] - led.params["vf"], 0) / st["r"].params["ohms"]
            i_rail += i
            m(f"זרם {led.ref}", i * 1000, "mA")
            net_v[c.net_of(led.ref, "2")] = led.params["vf"] if i > 0 else 0.0
    i_rail += i_5v
    if nano:
        p_reg = (vr - 5.0) * (nano.params["i_self"] + i_5v)
        m("חום במייצב של ה-Nano", max(p_reg, 0) * 1000, "mW")
        if p_reg > 0.6:
            warnings.append({"level": "warn", "msg": f"המייצב של ה-Nano מפזר כ-{p_reg:.2f}W. הורד את מתח ההזנה."})
    i_tot = i_rail
    m("זרם מהספק", i_tot * 1000, "mA")
    if S["series_diode"] and i_tot > S["series_diode"].params["if_max"]:
        warnings.append({"level": "danger", "msg": f"{i_tot:.2f}A מעל 1A של {S['series_diode'].ref}."})
    if v > sup.get("max_v", 1e9):
        warnings.append({"level": "warn", "msg": f"{v:.1f}V מעל טווח התכנון של הכרטיס ({sup['max_v']:g}V)."})
    nv = {n: {"min": round(x, 3), "avg": round(x, 3), "max": round(x, 3)} for n, x in net_v.items() if not n.startswith("_")}
    return {"ok": True, "t": [], "series": {}, "probes": [], "measurements": meas, "warnings": warnings, "v_supply": v,
            "leds": {}, "led_peak": {}, "net_v": nv, "i_sup_avg_ma": round(i_tot * 1000, 2), "i_sup_max_ma": round(i_tot * 1000, 2),
            "static": True, "rail_v": round(vr, 2)}


def is_controller(c) -> bool:
    return any(p.kind in ("nano", "opto", "mosfet") for p in c.parts)
