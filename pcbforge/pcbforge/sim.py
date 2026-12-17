"""Virtual test bench: transient circuit simulation (modified nodal analysis, backward Euler, Newton for diodes).

Models: resistor, capacitor, LED (Shockley + series R), bench supply with internal resistance, and a
behavioural NE555 (internal 5k/5k/5k divider, two comparators, SR flip-flop, totem-pole output with
~1.7 V high-side drop, open-collector discharge transistor, supply current)."""
from __future__ import annotations
import math
import numpy as np
from .model import Circuit

VT = 0.02585
NE555 = {"vcc_max": 16.0, "vcc_min": 4.5, "vout_drop": 1.7, "r_out": 10.0, "r_dis": 15.0, "iq_r": 1800.0}
LED = {"n": 2.0, "rs": 8.0}
R_0805_POWER = 0.125


def _led_is(vf=2.0, i_ref=0.01, n=LED["n"]):
    return i_ref / math.exp(vf / (n * VT))


def simulate(c: Circuit, v_supply: float | None = None, values: dict | None = None,
             t_end: float = 6.0, i_limit: float = 0.5, max_points: int = 1500) -> dict:
    values = values or {}
    sup = c.supply
    v_supply = sup["default_v"] if v_supply is None else float(v_supply)
    warnings = []
    if v_supply < 0:
        return {"ok": False, "warnings": [{"level": "danger",
                "msg": "מתח הפוך! למעגל אין הגנת קוטביות: ה-NE555 ייפגע. הוסף דיודה בכניסה או חבר נכון."}]}
    if v_supply > sup.get("max_v", 99) and v_supply <= NE555["vcc_max"]:
        warnings.append({"level": "warn", "msg": f"{v_supply:.1f}V מעל טווח התכנון של הכרטיס ({sup['max_v']:.0f}V)."})
    if v_supply > NE555["vcc_max"]:
        warnings.append({"level": "danger", "msg": f"{v_supply:.1f}V מעל המקסימום של NE555 (16V). הרכיב יישרף בכרטיס אמיתי."})
    elif v_supply < NE555["vcc_min"]:
        warnings.append({"level": "warn", "msg": f"{v_supply:.1f}V מתחת למינימום של NE555 (4.5V). הפעולה לא מובטחת."})

    nets = [n for n in c.nets if n != "GND"]
    idx = {n: i for i, n in enumerate(nets)}
    pos_net = c.net_of(sup["connector"], sup["pos"])
    n_nodes = len(nets)
    # extra internal nodes: supply source (ideal) node, 555 internal divider node X (trigger reference)
    SRC = n_nodes; n_nodes += 1
    led_nodes = []
    for p in c.parts:
        if p.kind == "led":
            led_nodes.append(n_nodes); n_nodes += 1
    N = n_nodes + 1  # + one branch current for the ideal source
    def val(ref, key, default):
        if ref in values:
            return float(values[ref])
        return c.part(ref).params.get(key, default)

    res, caps, leds, u555 = [], [], [], []
    for p in c.parts:
        conns = {pin: c.net_of(p.ref, pin) for pin in (pd.name for pd in p.footprint.pads)}
        node = {pin: (idx[n] if n in idx else -1) for pin, n in conns.items()}
        if p.kind == "resistor":
            res.append((p.ref, node["1"], node["2"], val(p.ref, "ohms", 1e3)))
        elif p.kind == "capacitor":
            caps.append((p.ref, node["1"], node["2"], val(p.ref, "farads", 1e-6)))
        elif p.kind == "led":
            vf = p.params.get("vf", 2.0)
            jn = led_nodes[len(leds)]
            res.append((f"_Rs_{p.ref}", node["2"], jn, LED["rs"]))
            leds.append((p.ref, node["2"], jn, node["1"], _led_is(vf), p.params.get("imax", 0.02)))  # anode, junction, cathode
        elif p.kind == "ne555":
            u555.append((p.ref, node))
    R_INT = 0.05
    res.append(("_Rsrc", SRC, idx[pos_net], R_INT))
    u = u555[0][1] if u555 else None

    # timing from the example values
    period_guess = 1.0
    if u555:
        try:
            r1, r2, c1 = val("R1", "ohms", 4.7e3), val("R2", "ohms", 1e5), val("C1", "farads", 1e-5)
            period_guess = 0.693 * (r1 + 2 * r2) * c1
        except KeyError:
            pass
    dt = max(min(period_guess / 600, 0.002), 2e-6)
    steps = int(t_end / dt)
    if steps > 60000:
        dt = t_end / 60000; steps = 60000

    v = np.zeros(N)
    q = 1   # flip-flop starts set (cap empty -> trigger active)
    rec_every = max(1, steps // max_points)
    T, rec = [], {k: [] for k in ("VCC", "THR", "OUT", "DIS", "CV", "I_LED", "I_SUP")}
    led_peak = 0.0
    p_res_peak = {}
    i_sup_sum = 0.0
    out_edges = []
    prev_out_high = None

    def stamp_g(A, a, b, g):
        if a >= 0: A[a, a] += g
        if b >= 0: A[b, b] += g
        if a >= 0 and b >= 0:
            A[a, b] -= g; A[b, a] -= g

    def stamp_i(B, a, b, i):  # current i flowing from a to b through the element (injected into b)
        if a >= 0: B[a] -= i
        if b >= 0: B[b] += i

    v_prev = v.copy()
    for k in range(steps + 1):
        t = k * dt
        # 555 logic from previous solution
        if u:
            vcc = v_prev[u["8"]]; vcv = v_prev[u["5"]]
            vthr = v_prev[u["6"]]; vtrg = v_prev[u["2"]]; vrst = v_prev[u["4"]]
            if vcc < 1.0 or vrst < 0.7:
                q = 0
            elif vtrg < vcv / 2:
                q = 1
            elif vthr > vcv:
                q = 0
        v_iter = v_prev.copy()
        for it in range(40):
            A = np.zeros((N, N)); B = np.zeros(N)
            for _, a, b, r in res:
                stamp_g(A, a, b, 1.0 / r)
            for _, a, b, cap in caps:
                g = cap / dt
                stamp_g(A, a, b, g)
                vp = (v_prev[a] if a >= 0 else 0) - (v_prev[b] if b >= 0 else 0)
                stamp_i(B, b, a, g * vp)
            for _, an, jn, ca, Is, _imax in leds:
                vd = v_iter[jn] - (v_iter[ca] if ca >= 0 else 0)
                nvt = LED["n"] * VT
                vd = min(vd, 2.6)
                ex = math.exp(vd / nvt)
                gd = Is * ex / nvt + 1e-12
                idd = Is * (ex - 1)
                stamp_g(A, jn, ca, gd)
                stamp_i(B, jn, ca, idd - gd * vd)
            if u:
                VCC, OUT, DIS, CV = u["8"], u["3"], u["7"], u["5"]
                stamp_g(A, VCC, CV, 1 / 5000.0)
                stamp_g(A, CV, -1, 1 / 10000.0)
                stamp_g(A, VCC, -1, 1 / NE555["iq_r"])
                go = 1 / NE555["r_out"]
                if q:
                    stamp_g(A, VCC, OUT, go)
                    stamp_i(B, OUT, VCC, go * NE555["vout_drop"])  # source pulls OUT 1.7 V below VCC
                    stamp_g(A, DIS, -1, 1e-9)
                else:
                    stamp_g(A, OUT, -1, go)
                    stamp_g(A, DIS, -1, 1 / NE555["r_dis"])
            # ideal source SRC = v_supply, branch current var index n_nodes
            br = n_nodes
            A[SRC, br] += 1; A[br, SRC] += 1; B[br] = v_supply
            for i in range(N - 1):
                A[i, i] += 1e-12
            v_new = np.linalg.solve(A, B)
            if np.max(np.abs(v_new - v_iter)) < 1e-6:
                v_iter = v_new
                break
            # damp large diode steps
            v_iter = v_iter + np.clip(v_new - v_iter, -0.5, 0.5)
        v = v_iter
        # supply current limit (bench supply): crude foldback warning only
        i_sup = -v[n_nodes]
        i_sup_sum += i_sup
        i_led = 0.0
        for _, an, jn, ca, Is, imax in leds:
            i_led = max(0.0, ((v[an] if an >= 0 else 0) - v[jn]) / LED["rs"])
            led_peak = max(led_peak, i_led)
        for ref, a, b, r in res:
            if ref.startswith("_"):
                continue
            vr = (v[a] if a >= 0 else 0) - (v[b] if b >= 0 else 0)
            p_res_peak[ref] = max(p_res_peak.get(ref, 0.0), vr * vr / r)
        if u:
            out_high = v[u["3"]] > v[u["8"]] / 2
            if prev_out_high is not None and out_high and not prev_out_high:
                out_edges.append(t)
            prev_out_high = out_high
        if k % rec_every == 0:
            T.append(round(t, 6))
            rec["VCC"].append(v[idx[pos_net]])
            if u:
                rec["THR"].append(v[u["6"]]); rec["OUT"].append(v[u["3"]]); rec["DIS"].append(v[u["7"]]); rec["CV"].append(v[u["5"]])
            rec["I_LED"].append(float(i_led) * 1000); rec["I_SUP"].append(float(i_sup) * 1000)
        v_prev = v.copy()

    meas = {"led_peak_ma": round(float(led_peak) * 1000, 2), "i_supply_avg_ma": round(float(i_sup_sum) / (steps + 1) * 1000, 2)}
    if len(out_edges) >= 3:
        periods = np.diff(out_edges[1:])
        per = float(np.mean(periods))
        meas["freq_hz"] = round(1 / per, 3)
        meas["period_s"] = round(per, 3)
        # duty from recorded OUT
        tt = np.array(T); oo = np.array(rec["OUT"]); vv = np.array(rec["VCC"])
        m = tt > out_edges[1]
        meas["duty_pct"] = round(float(np.mean(oo[m] > vv[m] / 2)) * 100, 1)
    if u555:
        r1, r2, c1 = val("R1", "ohms", 4.7e3), val("R2", "ohms", 1e5), val("C1", "farads", 1e-5)
        meas["freq_theory_hz"] = round(1.44 / ((r1 + 2 * r2) * c1), 3)
        meas["duty_theory_pct"] = round((r1 + r2) / (r1 + 2 * r2) * 100, 1)
        if r1 < 1000:
            warnings.append({"level": "warn", "msg": "R1 קטן מ-1k: זרם גבוה דרך טרנזיסטור הפריקה (DIS) של ה-555."})
    for ref, a, jn, b, Is, imax in leds:
        if led_peak > imax:
            warnings.append({"level": "danger", "msg": f"זרם הלד {led_peak*1000:.1f}mA מעל המקסימום ({imax*1000:.0f}mA). הגדל את R3."})
        elif led_peak < 0.0015:
            warnings.append({"level": "warn", "msg": f"זרם הלד {led_peak*1000:.2f}mA: הלד כמעט לא יידלק."})
    for ref, pw in p_res_peak.items():
        if pw > R_0805_POWER:
            warnings.append({"level": "danger", "msg": f"{ref} מפזר {pw*1000:.0f}mW, מעל 125mW לנגד 0805."})
    for p in c.parts:
        vr = p.params.get("v_rating")
        if vr and v_supply > vr:
            warnings.append({"level": "danger", "msg": f"{p.ref} מדורג ל-{vr}V בלבד."})
    if meas["i_supply_avg_ma"] / 1000 > i_limit:
        warnings.append({"level": "warn", "msg": "צריכת הזרם מעל הגבלת הספק."})
    return {"ok": True, "t": T, "series": {k: [round(float(x), 4) for x in s] for k, s in rec.items() if s},
            "measurements": meas, "warnings": warnings, "v_supply": v_supply, "dt": dt}
