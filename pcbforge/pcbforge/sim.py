"""Virtual test bench: transient simulation by modified nodal analysis (backward Euler, Newton iterations).

Device models: resistor, capacitor, LED / diode (Shockley + series resistance), NPN (Ebers-Moll),
NE555 (behavioural: 5k/5k/5k divider, comparators, SR latch, output stage, discharge transistor),
AMS1117 (behavioural: regulation, dropout, quiescent current), bench supply, signal generator, load."""
from __future__ import annotations
import math
import numpy as np
from .model import Circuit

VT = 0.02585
NE555 = {"vout_drop": 1.7, "r_out": 10.0, "r_dis": 15.0, "iq_r": 1800.0}
LED_N, LED_RS = 2.0, 8.0
DIODE = {"is": 2.5e-9, "n": 1.9, "rs": 0.6}
BJT = {"is": 1e-14, "br": 3.0}


def _led_is(vf=2.0, i_ref=0.01, n=LED_N):
    return i_ref / math.exp(vf / (n * VT))


def jexp(v, Is, nvt):
    """Junction current and conductance, exponential up to ~1 A then linear (keeps Newton stable)."""
    vmax = nvt * math.log(1.0 / Is)
    if v <= vmax:
        e = math.exp(v / nvt)
        return Is * (e - 1), Is * e / nvt + 1e-12
    e = math.exp(vmax / nvt)
    g = Is * e / nvt
    return Is * (e - 1) + g * (v - vmax), g


class Net:
    def __init__(self):
        self.n = 0

    def new(self):
        self.n += 1
        return self.n - 1


def simulate(c: Circuit, v_supply: float | None = None, values: dict | None = None, t_end: float | None = None,
             signal: dict | None = None, load_ma: float | None = None, max_points: int = 1500) -> dict:
    from .ctrl import electrical, is_controller
    if is_controller(c):   # microcontroller boards: static DC analysis (no transient model of the MCU)
        s = signal or {}
        return electrical(c, v_supply, inputs_on=s.get("inputs"), outputs_on=s.get("outputs"),
                          lamp_ma=load_ma, sensor_ma=s.get("sensor_ma"))
    values = values or {}
    lab = c.lab or {}
    sup = c.supply
    v_supply = sup["default_v"] if v_supply is None else float(v_supply)
    t_end = float(t_end or lab.get("t_end", 1.0))
    warnings = []
    has_ic = any(p.kind in ("ne555", "regulator", "npn") for p in c.parts)
    if v_supply < 0:
        if has_ic:
            return {"ok": False, "warnings": [{"level": "danger",
                    "msg": "מתח הפוך! לכרטיס אין הגנת קוטביות, והרכיבים הפעילים ייפגעו. הוסף דיודה בכניסה או חבר נכון."}]}
        warnings.append({"level": "warn", "msg": "מתח הפוך: הלדים חסומים ולא יידלקו (לד עמיד עד כ-5V הפוך)."})
    if v_supply > sup.get("max_v", 1e9):
        warnings.append({"level": "warn", "msg": f"{v_supply:.1f}V מעל טווח התכנון של הכרטיס ({sup['max_v']:g}V)."})

    nodes = Net()
    idx = {n: nodes.new() for n in c.nets if n != "GND"}

    def node(ref, pin):
        n = c.net_of(ref, pin)
        return idx[n] if n in idx else -1

    def val(ref, key):
        return float(values[ref]) if ref in values else c.part(ref).params[key]

    res, caps, juncs, bjts, u555, regs = [], [], [], [], [], []
    for p in c.parts:
        if p.kind == "resistor":
            res.append([p.ref, node(p.ref, "1"), node(p.ref, "2"), val(p.ref, "ohms")])
        elif p.kind == "capacitor":
            caps.append((p.ref, node(p.ref, "1"), node(p.ref, "2"), val(p.ref, "farads")))
        elif p.kind in ("led", "diode"):
            jn = nodes.new()
            if p.kind == "led":
                Is, n, rs = _led_is(p.params.get("vf", 2.0)), LED_N, LED_RS
            else:
                Is, n, rs = DIODE["is"], DIODE["n"], DIODE["rs"]
            res.append([f"_rs_{p.ref}", node(p.ref, "2"), jn, rs])
            juncs.append({"ref": p.ref, "a": node(p.ref, "2"), "j": jn, "k": node(p.ref, "1"), "is": Is, "n": n, "rs": rs,
                          "imax": p.params.get("imax", p.params.get("if_max", 0.02)), "kind": p.kind})
        elif p.kind == "npn":
            bjts.append({"ref": p.ref, "b": node(p.ref, "1"), "e": node(p.ref, "2"), "c": node(p.ref, "3"),
                         "bf": p.params.get("beta", 150), "p": p.params})
        elif p.kind == "ne555":
            pins = {}
            for pin in "12345678":
                if c.net_of(p.ref, pin) is None and pin != "1":   # unconnected pin: private node, not ground
                    pins[pin] = nodes.new()
                    res.append([f"_gmin_{p.ref}_{pin}", pins[pin], -1, 1e9])
                else:
                    pins[pin] = node(p.ref, pin)
            u555.append(pins | {"ref": p.ref, "params": p.params})
        elif p.kind == "regulator":
            regs.append({"ref": p.ref, "gnd": node(p.ref, "1"), "out": node(p.ref, "2"), "in": node(p.ref, "3"), "p": p.params})

    sources = []   # (node+, node-, waveform(t), series R, name)
    src_node = nodes.new()
    res.append(["_Rsup", src_node, idx[c.net_of(sup["connector"], sup["pos"])], 0.05])
    sources.append({"name": "sup", "p": src_node, "n": node(sup["connector"], sup["neg"]), "v": lambda t, vs=v_supply: vs})
    sig_cfg = None
    if lab.get("signal"):
        sig_cfg = dict(lab["signal"]); sig_cfg.update(signal or {})
        sn = nodes.new()
        res.append(["_Rsig", sn, node(sig_cfg["connector"], sig_cfg["pos"]), 50.0])
        f, a = float(sig_cfg.get("freq", 1.0)), float(sig_cfg.get("amp", 5.0))
        kind = sig_cfg.get("kind", "square")
        if kind == "dc":
            def wave(t, a=a): return a
        elif kind == "off":
            def wave(t): return 0.0
        else:
            def wave(t, a=a, f=f): return a if (t * f) % 1.0 < 0.5 else 0.0
        sources.append({"name": "sig", "p": sn, "n": node(sig_cfg["connector"], sig_cfg["neg"]), "v": wave})
    load_r = None
    if lab.get("load"):
        L = lab["load"]
        ma = L.get("default_ma", 0) if load_ma is None else float(load_ma)
        if ma > 0:
            load_r = max(L.get("v_nominal", 5.0) / (ma / 1000.0), 0.5)
            res.append(["_Rload", idx[L["pos"]] if L["pos"] in idx else -1, idx[L["neg"]] if L["neg"] in idx else -1, load_r])

    NV = nodes.n
    N = NV + len(sources)
    for s_i, s in enumerate(sources):
        s["br"] = NV + s_i

    # time step
    dt_hint = []
    if u555 and lab.get("freq"):
        fr = lab["freq"]
        dt_hint.append(0.693 * (val(fr["r1"], "ohms") + 2 * val(fr["r2"], "ohms")) * val(fr["c"], "farads") / 500)
    if sig_cfg and sig_cfg.get("kind", "square") == "square":
        dt_hint.append(1 / float(sig_cfg.get("freq", 1.0)) / 400)
    dt_hint.append(t_end / 4000)
    dt = max(min(dt_hint), 1e-7, t_end / 60000)
    steps = int(round(t_end / dt))

    probes = lab.get("probes") or [{"id": n, "type": "v", "net": n} for n in idx]
    rec_every = max(1, steps // max_points)
    T, rec = [], {p["id"]: [] for p in probes}
    stats = {"i_sup_sum": 0.0, "n": 0, "j_peak": {}, "r_peak": {}, "bjt": {}, "reg_p": {}, "reg_drop": {}, "edges": [],
             "net_v": {}, "i_sup_max": 0.0}
    q555 = {u["ref"]: 1 for u in u555}
    v_prev = np.zeros(N)
    nonconv = 0
    prev_high = None
    freq_probe = (lab.get("freq") or {}).get("probe")

    def g_stamp(A, a, b, g):
        if a >= 0: A[a, a] += g
        if b >= 0: A[b, b] += g
        if a >= 0 and b >= 0:
            A[a, b] -= g; A[b, a] -= g

    def i_stamp(B, a, b, i):   # current i flows a -> b through the element
        if a >= 0: B[a] -= i
        if b >= 0: B[b] += i

    def V(v, n):
        return v[n] if n >= 0 else 0.0

    for k in range(steps + 1):
        t = k * dt
        for u in u555:
            vcc, vcv = V(v_prev, u["8"]), V(v_prev, u["5"])
            if vcc < 1.0 or V(v_prev, u["4"]) < 0.7:
                q555[u["ref"]] = 0
            elif V(v_prev, u["2"]) < vcv / 2:
                q555[u["ref"]] = 1
            elif V(v_prev, u["6"]) > vcv:
                q555[u["ref"]] = 0
        vi = v_prev.copy()
        for it in range(60):
            A = np.zeros((N, N)); B = np.zeros(N)
            for _, a, b, r in res:
                g_stamp(A, a, b, 1.0 / r)
            for _, a, b, cap in caps:
                g = cap / dt
                g_stamp(A, a, b, g)
                i_stamp(B, b, a, g * (V(v_prev, a) - V(v_prev, b)))
            for d in juncs:
                vd = V(vi, d["j"]) - V(vi, d["k"])
                idd, gd = jexp(vd, d["is"], d["n"] * VT)
                g_stamp(A, d["j"], d["k"], gd)
                i_stamp(B, d["j"], d["k"], idd - gd * vd)
            for q in bjts:
                vbe = V(vi, q["b"]) - V(vi, q["e"]); vbc = V(vi, q["b"]) - V(vi, q["c"])
                Is, bf, br = BJT["is"], q["bf"], BJT["br"]
                If, gf = jexp(vbe, Is, VT)
                Ir, gr = jexp(vbc, Is, VT)
                Ic = If - Ir - Ir / br
                Ib = If / bf + Ir / br
                dIc = (gf, -(gr + gr / br))           # d/dVbe, d/dVbc
                dIb = (gf / bf, gr / br)
                for term, I0, (d1, d2) in (("c", Ic, dIc), ("b", Ib, dIb)):
                    row = q[term]
                    if row < 0:
                        continue
                    jac = {q["b"]: d1 + d2, q["e"]: -d1, q["c"]: -d2}
                    lin = I0
                    for col, gval in jac.items():
                        if col >= 0:
                            A[row, col] += gval
                            lin -= gval * V(vi, col)
                    B[row] -= lin
                row = q["e"]
                if row >= 0:   # emitter current = -(Ic + Ib)
                    jac = {q["b"]: -(dIc[0] + dIc[1] + dIb[0] + dIb[1]), q["e"]: dIc[0] + dIb[0], q["c"]: dIc[1] + dIb[1]}
                    lin = -(Ic + Ib)
                    for col, gval in jac.items():
                        if col >= 0:
                            A[row, col] += gval
                            lin -= gval * V(vi, col)
                    B[row] -= lin
            for u in u555:
                VCC, OUT, DIS, CV = u["8"], u["3"], u["7"], u["5"]
                g_stamp(A, VCC, CV, 1 / 5000.0); g_stamp(A, CV, u["1"], 1 / 10000.0)
                g_stamp(A, VCC, u["1"], 1 / NE555["iq_r"])
                go = 1 / NE555["r_out"]
                if q555[u["ref"]]:
                    g_stamp(A, VCC, OUT, go); i_stamp(B, OUT, VCC, go * NE555["vout_drop"])
                    g_stamp(A, DIS, u["1"], 1e-9)
                else:
                    g_stamp(A, OUT, u["1"], go); g_stamp(A, DIS, u["1"], 1 / NE555["r_dis"])
            for r in regs:
                vin = V(vi, r["in"]) - V(vi, r["gnd"])
                vt = max(0.0, min(r["p"]["vout"], vin - r["p"]["dropout"])) + V(vi, r["gnd"])
                G = 20.0
                if G * (vt - V(vi, r["out"])) > 0:     # regulator sources current only
                    # I = G*(vt - Vout) from IN to OUT
                    if r["out"] >= 0: A[r["out"], r["out"]] += G; B[r["out"]] += G * vt
                    if r["in"] >= 0: A[r["in"], r["out"]] -= G; B[r["in"]] -= G * vt
                if vin > 1.0 and r["in"] >= 0:
                    i_stamp(B, r["in"], r["gnd"], r["p"]["iq"])
            for s in sources:
                br = s["br"]
                if s["p"] >= 0: A[s["p"], br] += 1; A[br, s["p"]] += 1
                if s["n"] >= 0: A[s["n"], br] -= 1; A[br, s["n"]] -= 1
                B[br] = s["v"](t)
            A[np.arange(NV), np.arange(NV)] += 1e-12
            v_new = np.linalg.solve(A, B)
            delta = v_new - vi
            if np.max(np.abs(delta[:NV])) < 1e-6:
                vi = v_new
                break
            vi = vi + np.clip(delta, -0.5, 0.5)
        else:
            nonconv += 1
        v = vi
        # --- bookkeeping
        i_sup = -v[sources[0]["br"]]
        stats["i_sup_sum"] += i_sup; stats["n"] += 1
        stats["i_sup_max"] = max(stats["i_sup_max"], i_sup)
        if k >= steps // 2:   # steady state: per-net min / sum / max for the bench-test table
            for net, ni in idx.items():
                x = v[ni]
                st = stats["net_v"].get(net)
                if st is None:
                    stats["net_v"][net] = [x, x, x, 1]
                else:
                    st[0] = min(st[0], x); st[1] += x; st[2] = max(st[2], x); st[3] += 1
        jcur = {}
        for d in juncs:
            ii = (V(v, d["a"]) - V(v, d["j"])) / d["rs"]
            jcur[d["ref"]] = max(ii, 0.0)
            stats["j_peak"][d["ref"]] = max(stats["j_peak"].get(d["ref"], 0.0), ii)
        for ref, a, b, r in res:
            if not ref.startswith("_"):
                vr = V(v, a) - V(v, b)
                stats["r_peak"][ref] = max(stats["r_peak"].get(ref, 0.0), vr * vr / r)
        for q in bjts:
            vbe = V(v, q["b"]) - V(v, q["e"]); vbc = V(v, q["b"]) - V(v, q["c"])
            If, _ = jexp(vbe, BJT["is"], VT); Ir, _ = jexp(vbc, BJT["is"], VT)
            ic = If - Ir - Ir / BJT["br"]
            vce = V(v, q["c"]) - V(v, q["e"])
            st = stats["bjt"].setdefault(q["ref"], {"ic": 0.0, "p": 0.0, "vce_on": None})
            st["ic"] = max(st["ic"], ic); st["p"] = max(st["p"], ic * vce)
            if ic > 1e-3:
                st["vce_on"] = vce if st["vce_on"] is None else max(st["vce_on"], vce)
        i_load = 0.0
        if load_r:
            L = lab["load"]
            i_load = (V(v, idx.get(L["pos"], -1)) - V(v, idx.get(L["neg"], -1))) / load_r
        for r in regs:
            vin = V(v, r["in"]) - V(v, r["gnd"]); vout = V(v, r["out"]) - V(v, r["gnd"])
            iout = max(0.0, i_sup - r["p"]["iq"])
            if k > steps // 2:
                stats["reg_p"][r["ref"]] = max(stats["reg_p"].get(r["ref"], 0.0), (vin - vout) * iout + vin * r["p"]["iq"])
            stats["reg_drop"][r["ref"]] = vin - r["p"]["dropout"] < r["p"]["vout"] - 0.02
        if freq_probe:
            pr = next(p for p in probes if p["id"] == freq_probe)
            hi = V(v, idx[pr["net"]]) > V(v, idx[c.net_of(sup["connector"], sup["pos"])]) / 2
            if prev_high is not None and hi and not prev_high:
                stats["edges"].append(t)
            prev_high = hi
        if k % rec_every == 0:
            T.append(round(t, 7))
            for p in probes:
                if p["type"] == "v":
                    x = V(v, idx[p["net"]]) if p["net"] in idx else 0.0
                elif p["type"] == "i_led":
                    x = jcur.get(p["ref"], 0.0) * 1000
                elif p["type"] == "i_load":
                    x = i_load * 1000
                else:
                    x = i_sup * 1000
                rec[p["id"]].append(round(float(x), 4))
        v_prev = v.copy()

    # ---- measurements & checks
    meas = []
    def m(label, value, unit=""):
        meas.append({"label": label, "value": float(value), "unit": unit})
    half = len(T) // 2
    for p in probes:
        if p["type"] == "v" and p.get("on"):
            d = rec[p["id"]][half:]
            if d and max(d) - min(d) < 0.05 * max(abs(max(d)), 1e-3):
                m(f"{p['label']} (ממוצע)", round(sum(d) / len(d), 3), "V")
    fr = lab.get("freq")
    if fr:
        e = stats["edges"]
        if len(e) >= 3:
            per = float(np.mean(np.diff(e[1:])))
            m("תדר נמדד", round(1 / per, 4), "Hz"); m("מחזור", round(per, 4), "s")
            pr = rec[fr["probe"]]; vv = rec[probes[[q["id"] for q in probes].index(fr["probe"])]["id"]]
            tt = np.array(T); oo = np.array(pr); vs = np.array(rec.get("VCC", [v_supply] * len(T)))
            mk = tt > e[1]
            m("Duty נמדד", round(float(np.mean(oo[mk] > vs[mk] / 2)) * 100, 1), "%")
        r1, r2, cc = val(fr["r1"], "ohms"), val(fr["r2"], "ohms"), val(fr["c"], "farads")
        m("תדר מחושב", round(1.44 / ((r1 + 2 * r2) * cc), 4), "Hz")
        m("Duty מחושב", round((r1 + r2) / (r1 + 2 * r2) * 100, 1), "%")
        if r1 < 1000:
            warnings.append({"level": "warn", "msg": f"{fr['r1']} קטן מ-1k: זרם גבוה דרך טרנזיסטור הפריקה של ה-555."})
    for d in juncs:
        pk = stats["j_peak"].get(d["ref"], 0.0)
        m(f"זרם {d['ref']} (שיא)", round(pk * 1000, 2), "mA")
        if pk > d["imax"]:
            warnings.append({"level": "danger", "msg": f"זרם {d['ref']} {pk*1000:.1f}mA מעל המקסימום ({d['imax']*1000:.0f}mA)."})
        elif d["kind"] == "led" and pk < 0.0012 and v_supply > 0:
            warnings.append({"level": "warn", "msg": f"זרם הלד {d['ref']} {pk*1000:.2f}mA: הלד כמעט לא יידלק."})
    for ref, pw in stats["r_peak"].items():
        lim = c.part(ref).params.get("p_max", 0.125)
        if pw > lim:
            warnings.append({"level": "danger", "msg": f"{ref} מפזר {pw*1000:.0f}mW, מעל {lim*1000:.0f}mW לנגד 0805."})
    for q in bjts:
        st = stats["bjt"].get(q["ref"], {})
        m(f"זרם קולקטור {q['ref']} (שיא)", round(st.get("ic", 0) * 1000, 1), "mA")
        if st.get("vce_on") is not None:
            m(f"Vce של {q['ref']} כשדולק", round(st["vce_on"], 3), "V")
            if st["vce_on"] > 0.5:
                warnings.append({"level": "warn", "msg": f"{q['ref']} לא נכנס לרוויה (Vce={st['vce_on']:.2f}V) ומתחמם. הקטן את נגד הבסיס."})
        if st.get("ic", 0) > q["p"]["ic_max"]:
            warnings.append({"level": "danger", "msg": f"{q['ref']}: זרם {st['ic']*1000:.0f}mA מעל המקסימום ({q['p']['ic_max']*1000:.0f}mA)."})
        if st.get("p", 0) > q["p"]["p_max"]:
            warnings.append({"level": "danger", "msg": f"{q['ref']} מפזר {st['p']*1000:.0f}mW, מעל {q['p']['p_max']*1000:.0f}mW."})
        if v_supply > q["p"]["vce_max"]:
            warnings.append({"level": "danger", "msg": f"{v_supply:g}V מעל Vce המקסימלי של {q['ref']} ({q['p']['vce_max']}V)."})
    for u in u555:
        if v_supply > u["params"].get("vcc_max", 16.0):
            warnings.append({"level": "danger", "msg": f"{v_supply:.1f}V מעל המקסימום של NE555 (16V). הרכיב יישרף בכרטיס אמיתי."})
        elif v_supply < u["params"].get("vcc_min", 4.5):
            warnings.append({"level": "warn", "msg": f"{v_supply:.1f}V מתחת למינימום של NE555 (4.5V). הפעולה לא מובטחת."})
    for r in regs:
        pw = stats["reg_p"].get(r["ref"], 0.0)
        tj = 25 + pw * r["p"]["theta_ja"]
        m(f"חום ב-{r['ref']}", round(pw, 3), "W"); m(f"טמפ' משוערת {r['ref']}", round(tj), "°C")
        if v_supply > r["p"]["vin_max"]:
            warnings.append({"level": "danger", "msg": f"{v_supply:g}V מעל מתח הכניסה המקסימלי של AMS1117 (15V)."})
        if stats["reg_drop"].get(r["ref"]):
            warnings.append({"level": "warn", "msg": f"מתח הכניסה נמוך מדי: {r['ref']} לא מייצב (צריך לפחות {r['p']['vout']+r['p']['dropout']:.1f}V)."})
        if tj > 125:
            warnings.append({"level": "danger", "msg": f"{r['ref']} יגיע לכ-{tj:.0f}°C ויכבה (הגנת חום). הקטן את הזרם או את מתח הכניסה."})
        elif tj > 90:
            warnings.append({"level": "warn", "msg": f"{r['ref']} חם (כ-{tj:.0f}°C). כדאי להוסיף שטח נחושת לקירור."})
    for p in c.parts:
        vr = p.params.get("v_rating")
        if vr and v_supply > vr:
            warnings.append({"level": "danger", "msg": f"{p.ref} מדורג ל-{vr}V בלבד."})
    if load_r:
        m("עומס מחובר", round(load_r, 1), "Ω")
    m("זרם ממוצע מהספק", round(stats["i_sup_sum"] / max(stats["n"], 1) * 1000, 2), "mA")
    m("הספק מהספק", round(v_supply * stats["i_sup_sum"] / max(stats["n"], 1) * 1000, 1), "mW")
    led_series = {d["ref"]: rec[p["id"]] for d in juncs if d["kind"] == "led" for p in probes if p.get("ref") == d["ref"]}
    return {"ok": True, "t": T, "series": rec, "probes": probes, "measurements": meas, "warnings": warnings,
            "v_supply": v_supply, "dt": dt, "nonconverged": nonconv, "leds": led_series,
            "led_peak": {k: round(stats["j_peak"].get(k, 0) * 1000, 3) for k in led_series},
            "net_v": {n: {"min": round(a, 3), "avg": round(b / cnt, 3), "max": round(m_, 3)}
                      for n, (a, b, m_, cnt) in stats["net_v"].items()} | {"GND": {"min": 0.0, "avg": 0.0, "max": 0.0}},
            "i_sup_avg_ma": round(stats["i_sup_sum"] / max(stats["n"], 1) * 1000, 3),
            "i_sup_max_ma": round(stats["i_sup_max"] * 1000, 3)}


def measurement(res: dict, label_prefix: str):
    for x in res.get("measurements", []):
        if x["label"].startswith(label_prefix):
            return x["value"]
    return None
