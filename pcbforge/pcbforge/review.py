"""Design review and automatic improvement.

An engineering rule set (always available, offline) plus optional AI review produce recommendations.
Each recommendation can carry machine-applicable actions on the free-circuit spec:
  set_value(ref, value) | add_part(part, pins) | insert_series(ref, pin, part, from_pin, to_pin) | remove_part(ref)
auto_improve() applies them round by round, rebuilds board and lab results after every round, and keeps a
round only if it does not make things worse (more danger warnings, failed DRC, unrouted nets)."""
from __future__ import annotations
import copy
from . import catalog as K
from .freeform import build as build_spec, is_power
from .sim import simulate

SEV = {"critical": 0, "important": 1, "recommended": 2, "info": 3}
SEV_HE = {"critical": "קריטי", "important": "חשוב", "recommended": "מומלץ", "info": "לידיעה"}


def _two(c, kind, a, b):
    for p in c.parts:
        if p.kind == kind and {c.net_of(p.ref, "1"), c.net_of(p.ref, "2")} == {a, b}:
            return p
    return None


def _between(c, a, b, kinds=("capacitor",)):
    return [p for p in c.parts if p.kind in kinds and {c.net_of(p.ref, "1"), c.net_of(p.ref, "2")} == {a, b}]


def _rec(rid, sev, title, why, actions=None):
    return {"id": rid, "severity": sev, "severity_he": SEV_HE[sev], "title": title, "why": why,
            "actions": actions or [], "auto": bool(actions), "source": "rules"}


def rules(c, sims: dict) -> list[dict]:
    """sims: {"nominal": sim result, "max": sim result at the top of the supply range}"""
    out = []
    sup = c.supply
    vmax, vnom = sup.get("max_v", sup["default_v"]), sup["default_v"]
    pos_net = c.net_of(sup["connector"], sup["pos"])
    kinds = {p.kind for p in c.parts}
    for u in (p for p in c.parts if p.kind == "ne555"):
        vcc, cv = c.net_of(u.ref, "8"), c.net_of(u.ref, "5")
        if vcc and not _between(c, vcc, "GND"):
            out.append(_rec(f"dec-{u.ref}", "important", f"קבל ניתוק 100nF ל-{u.ref}",
                            "ה-555 מושך פולסי זרם חזקים בכל מעבר. בלי קבל ליד פין 8 נוצר רעש שמשבש את התזמון.",
                            [{"op": "add_part", "part": {"kind": "capacitor", "value": "100nF"}, "pins": {"1": vcc, "2": "GND"}}]))
        if not cv or len(c.nets.get(cv, [])) < 2:
            out.append(_rec(f"cv-{u.ref}", "recommended", f"קבל 10nF על פין CV של {u.ref}",
                            "פין 5 (CV) פתוח קולט רעש ומזיז את ספי ההשוואה, ולכן התדר לא יציב. זה המימוש המקובל.",
                            [{"op": "add_part", "part": {"kind": "capacitor", "value": "10nF"}, "pins": {"1": cv or f"CV_{u.ref}", "2": "GND"},
                              "connect": [[u.ref, "5", cv or f"CV_{u.ref}"]]}]))
        if c.net_of(u.ref, "4") != vcc:
            out.append(_rec(f"rst-{u.ref}", "important", f"חיבור RESET של {u.ref} ל-VCC",
                            "פין RESET (4) פתוח או מחובר לאדמה עוצר את הטיימר.", [{"op": "connect", "ref": u.ref, "pin": "4", "net": vcc}]))
    for r in (p for p in c.parts if p.kind == "regulator"):
        vin, vout = c.net_of(r.ref, "3"), c.net_of(r.ref, "2")
        cin = [p for p in _between(c, vin, "GND") if p.params["farads"] >= 1e-6] if vin else []
        cout = [p for p in _between(c, vout, "GND") if p.params["farads"] >= 10e-6] if vout else []
        if vin and not cin:
            out.append(_rec(f"cin-{r.ref}", "important", f"קבל כניסה 10µF ל-{r.ref}", "AMS1117 דורש קבל בכניסה, אחרת הוא עלול להתנדנד.",
                            [{"op": "add_part", "part": {"kind": "capacitor", "value": "10uF"}, "pins": {"1": vin, "2": "GND"}}]))
        if vout and not cout:
            out.append(_rec(f"cout-{r.ref}", "critical", f"קבל יציאה 22µF ל-{r.ref}", "בלי קבל של 10µF ומעלה ביציאה, AMS1117 לא יציב (דף הנתונים).",
                            [{"op": "add_part", "part": {"kind": "capacitor", "value": "22uF"}, "pins": {"1": vout, "2": "GND"}}]))
    for q in (p for p in c.parts if p.kind == "npn"):
        b, e, col = c.net_of(q.ref, "1"), c.net_of(q.ref, "2"), c.net_of(q.ref, "3")
        series = [p for p in c.parts if p.kind == "resistor" and b in (c.net_of(p.ref, "1"), c.net_of(p.ref, "2")) and e not in (c.net_of(p.ref, "1"), c.net_of(p.ref, "2"))]
        if b and not _between(c, b, e, ("resistor",)):
            out.append(_rec(f"pd-{q.ref}", "recommended", f"נגד 10k בין הבסיס לאמיטר של {q.ref}",
                            "כשהכניסה לא מחוברת (למשל בזמן אתחול של מיקרו-בקר), בסיס צף יכול להדליק את העומס.",
                            [{"op": "add_part", "part": {"kind": "resistor", "value": "10k"}, "pins": {"1": b, "2": e}}]))
        drivers = [x for x in c.nets.get(b, []) if c.part(x[0]).kind in ("connector", "ne555") and x[0] != q.ref]
        if b and not series and drivers:
            ref, pin = drivers[0]
            out.append(_rec(f"rb-{q.ref}", "critical", f"נגד בסיס בטור ל-{q.ref}",
                            "הבסיס מחובר ישירות למקור. בלי נגד זורם זרם עצום שישרוף את הטרנזיסטור או את המקור.",
                            [{"op": "insert_series", "ref": ref, "pin": pin, "part": {"kind": "resistor", "value": "1k"}, "from_pin": "1", "to_pin": "2"}]))
        # inductive load on a connector without flyback diode
        loads = [x for x in c.nets.get(col, []) if c.part(x[0]).kind == "connector"]
        for ref, pin in loads:
            j = c.part(ref)
            other = [c.net_of(ref, pd.name) for pd in j.footprint.pads if pd.name != pin]
            sup_net = next((n for n in other if n and n != "GND"), None)
            if sup_net and not any(c.net_of(d.ref, "2") == col and c.net_of(d.ref, "1") == sup_net for d in c.parts if d.kind == "diode"):
                out.append(_rec(f"fly-{q.ref}", "important", f"דיודת הגנה (flyback) על העומס של {ref}",
                                "אם העומס הוא ממסר, מנוע או סליל, בכיבוי נוצרת קפיצת מתח של עשרות וולטים שתהרוס את הטרנזיסטור.",
                                [{"op": "add_part", "part": {"kind": "diode", "value": "1N4148W"}, "pins": {"1": sup_net, "2": col}}]))
    # LED without a series resistor
    for d in (p for p in c.parts if p.kind == "led"):
        a, k = c.net_of(d.ref, "2"), c.net_of(d.ref, "1")
        has_r = any(c.part(x[0]).kind == "resistor" for n in (a, k) for x in c.nets.get(n, []) if x[0] != d.ref)
        if not has_r:
            vf = d.params.get("vf", 2.0)
            r = K.nearest(max((vnom - vf) / 0.01, 47), mode="up")
            side = a if (is_power(a) or a == pos_net) else a
            holder = next((x for x in c.nets.get(side, []) if x[0] != d.ref), None)
            acts = [{"op": "insert_series", "ref": d.ref, "pin": "2", "part": {"kind": "resistor", "value": K.fmt(r)}, "from_pin": "2", "to_pin": "1"}]
            out.append(_rec(f"ledr-{d.ref}", "critical", f"נגד מגביל זרם ל-{d.ref}",
                            f"הלד מחובר בלי נגד: הזרם מוגבל רק במקרה, והלד יישרף. נגד {K.fmt(r)}Ω נותן כ-10mA ב-{vnom:g}V.", acts))
    # results from the lab
    for key, label in (("nominal", f"ב-{vnom:g}V"), ("max", f"במתח המקסימלי {vmax:g}V")):
        sim = sims.get(key)
        if not sim or not sim.get("ok"):
            continue
        txt = " ".join(w["msg"] for w in sim["warnings"])
        for d in (p for p in c.parts if p.kind == "led"):
            peak = sim.get("led_peak", {}).get(d.ref)
            series = [p for p in c.parts if p.kind == "resistor" and c.net_of(d.ref, "2") in (c.net_of(p.ref, "1"), c.net_of(p.ref, "2"))]
            if peak is None or not series:
                continue
            r = series[0]
            if peak > 18 or (f"{r.ref} מפזר" in txt):
                vf = d.params.get("vf", 2.0)
                target = 15e-3 if key == "max" else 10e-3
                need = (sim["v_supply"] - vf) / target
                pmin = (sim["v_supply"] - vf) ** 2 / 0.1          # keep under 100mW
                newr = K.nearest(max(need, pmin, r.params["ohms"] * 1.1), mode="up")
                out.append(_rec(f"ledi-{d.ref}-{key}", "important", f"הגדלת {r.ref} ל-{K.fmt(newr)}Ω",
                                f"{label} זרם {d.ref} מגיע ל-{peak:.1f}mA, או שהנגד מתחמם מעבר להספק המותר.",
                                [{"op": "set_value", "ref": r.ref, "value": K.fmt(newr)}]))
            elif key == "nominal" and peak < 1.5 and sim["v_supply"] > d.params.get("vf", 2) + 0.5:
                newr = K.nearest(r.params["ohms"] * peak / 5.0, mode="down") if peak > 0.05 else None
                if newr and newr >= 47:
                    out.append(_rec(f"ledlow-{d.ref}", "recommended", f"הקטנת {r.ref} ל-{K.fmt(newr)}Ω",
                                    f"הלד {d.ref} מקבל רק {peak:.2f}mA ויהיה חלש.", [{"op": "set_value", "ref": r.ref, "value": K.fmt(newr)}]))
        for q in (p for p in c.parts if p.kind == "npn"):
            if f"{q.ref} לא נכנס לרוויה" in txt:
                b = c.net_of(q.ref, "1")
                series = [p for p in c.parts if p.kind == "resistor" and b in (c.net_of(p.ref, "1"), c.net_of(p.ref, "2")) and c.net_of(q.ref, "2") not in (c.net_of(p.ref, "1"), c.net_of(p.ref, "2"))]
                if series:
                    r = series[0]
                    newr = K.nearest(r.params["ohms"] / 2.2, mode="down")
                    out.append(_rec(f"sat-{q.ref}", "important", f"הקטנת נגד הבסיס {r.ref} ל-{K.fmt(newr)}Ω",
                                    f"{label} {q.ref} לא נכנס לרוויה: מתחמם ומעביר פחות זרם לעומס.", [{"op": "set_value", "ref": r.ref, "value": K.fmt(newr)}]))
        for u in (p for p in c.parts if p.kind == "ne555"):
            fr = c.lab.get("freq") or {}
            r1 = fr.get("r1")
            if r1 and c.part(r1).params["ohms"] < 1000 and key == "nominal":
                out.append(_rec(f"r1-{u.ref}", "important", f"הגדלת {r1} ל-1k", "R1 קטן מדי מעמיס על טרנזיסטור הפריקה של ה-555.",
                                [{"op": "set_value", "ref": r1, "value": "1k"}]))
        if key == "max":
            for w in sim["warnings"]:
                if w["level"] == "danger" and "מעל המקסימום של NE555" in w["msg"]:
                    out.append(_rec("vmax-555", "info", "טווח ההזנה מעל 15V", w["msg"] + " כדאי לציין טווח הזנה עד 15V."))
            for r in (p for p in c.parts if p.kind == "regulator"):
                if f"{r.ref} יגיע לכ-" in txt or f"{r.ref} חם" in txt:
                    out.append(_rec(f"heat-{r.ref}", "important", f"{r.ref} מתחמם",
                                    "מייצב לינארי שורף את הפרש המתחים כחום. בזרם גבוה כדאי מייצב ממותג (Buck), שעוד אין בספרייה, או מתח כניסה נמוך יותר."))
    # reverse-polarity protection
    if kinds & {"ne555", "regulator", "npn"}:
        j = sup["connector"]
        if not any(p.kind == "diode" and (j, sup["pos"]) in c.nets.get(c.net_of(p.ref, "2"), []) for p in c.parts):
            out.append(_rec("rev-pol", "recommended", "הגנה מחיבור הפוך: דיודת SS14 בכניסה",
                            "חיבור הפוך של ספק ישרוף את הרכיבים הפעילים. דיודת שוטקי בטור מונעת את זה, במחיר נפילה של כ-0.4V.",
                            [{"op": "insert_series", "ref": j, "pin": sup["pos"], "part": {"kind": "diode", "value": "SS14"}, "from_pin": "2", "to_pin": "1"}]))
    covered = {a["ref"] for r in out for a in r["actions"] if a.get("op") == "set_value"}
    out += [r for r in _resistor_power_notes(c, sims) if r["actions"] or r["title"].split()[0] not in covered]
    for e in c.validate():
        out.append(_rec(f"erc-{hash(e) % 10000}", "important", "בעיית חיבור", e))
    out.sort(key=lambda r: SEV[r["severity"]])
    seen, uniq = set(), []
    for r in out:
        key = (r["title"], tuple(str(a) for a in r["actions"]))
        if key not in seen:
            seen.add(key); uniq.append(r)
    return uniq


# ------------------------------------------------------------------ actions
def _next_ref(spec, prefix):
    used = {p["ref"] for p in spec["parts"]}
    i = 1
    while f"{prefix}{i}" in used:
        i += 1
    return f"{prefix}{i}"


PREFIX = {"resistor": "R", "capacitor": "C", "led": "D", "diode": "D", "npn": "Q", "ne555": "U", "regulator": "U", "connector": "J"}


def _detach(spec, ref, pin):
    for n, conns in spec["nets"].items():
        if [ref, pin] in conns:
            conns.remove([ref, pin])
            return n
    return None


def apply_actions(spec: dict, actions: list[dict]) -> tuple[dict, list[str]]:
    s = copy.deepcopy(spec)
    log = []
    for a in actions:
        op = a.get("op")
        refs = {p["ref"]: p for p in s["parts"]}
        if op == "set_value":
            p = refs.get(a.get("ref"))
            if not p:
                raise ValueError(f"אין רכיב {a.get('ref')}")
            old = p["value"]
            K.make(p["kind"], p["ref"], a["value"])  # validates the value
            p["value"] = str(a["value"])
            log.append(f"{p['ref']}: {old} ← {a['value']}")
        elif op == "add_part":
            kind = a["part"]["kind"]
            ref = _next_ref(s, PREFIX[kind])
            K.make(kind, ref, a["part"].get("value", ""))
            s["parts"].append({"ref": ref, "kind": kind, "value": str(a["part"].get("value", ""))})
            for pin, net in a.get("pins", {}).items():
                s["nets"].setdefault(net, []).append([ref, str(pin)])
            for r, pin, net in a.get("connect", []):
                _detach(s, r, pin)
                s["nets"].setdefault(net, []).append([r, pin])
            log.append(f"נוסף {ref} ({a['part'].get('value', '')}) בין {' ו-'.join(a.get('pins', {}).values())}")
        elif op == "insert_series":
            ref, pin = a["ref"], str(a["pin"])
            net = _detach(s, ref, pin)
            if net is None:
                raise ValueError(f"הפין {ref}.{pin} לא מחובר")
            kind = a["part"]["kind"]
            new = _next_ref(s, PREFIX[kind])
            K.make(kind, new, a["part"].get("value", ""))
            mid = f"{net}_{new}" if is_power(net) and not net.startswith("N_") else f"{ref}_{pin}_{new}"
            s["parts"].append({"ref": new, "kind": kind, "value": str(a["part"].get("value", ""))})
            s["nets"][mid] = [[ref, pin], [new, str(a.get("from_pin", "1"))]]
            s["nets"][net].append([new, str(a.get("to_pin", "2"))])
            log.append(f"נוסף {new} ({a['part'].get('value', '')}) בטור ל-{ref}.{pin}")
        elif op == "remove_part":
            ref = a["ref"]
            s["parts"] = [p for p in s["parts"] if p["ref"] != ref]
            for n in s["nets"]:
                s["nets"][n] = [x for x in s["nets"][n] if x[0] != ref]
            log.append(f"הוסר {ref}")
        elif op == "connect":
            _detach(s, a["ref"], str(a["pin"]))
            s["nets"].setdefault(a["net"], []).append([a["ref"], str(a["pin"])])
            log.append(f"{a['ref']}.{a['pin']} חובר ל-{a['net']}")
        else:
            raise ValueError(f"פעולה לא מוכרת: {op}")
    s["nets"] = {n: v for n, v in s["nets"].items() if v}
    return s, log


# ------------------------------------------------------------------ evaluation & loop
def evaluate(c) -> dict:
    sup = c.supply
    nom = simulate(c, sup["default_v"], max_points=600)
    mx = simulate(c, sup.get("max_v", sup["default_v"]), max_points=600) if sup.get("max_v", 0) > sup["default_v"] + 0.1 else nom
    def count(sim, lvl):
        return sum(1 for w in sim.get("warnings", []) if w["level"] == lvl) if sim.get("ok") else 99
    return {"sims": {"nominal": nom, "max": mx},
            "metrics": {"danger_nominal": count(nom, "danger"), "danger_max": count(mx, "danger"),
                        "warn_nominal": count(nom, "warn"), "warn_max": count(mx, "warn")}}


def review(spec: dict, use_ai=False, settings=None) -> dict:
    c, remarks = build_spec(spec)
    ev = evaluate(c)
    recs = rules(c, ev["sims"])
    ai_error = None
    if use_ai:
        from .ai import AIError, ai_review
        try:
            for r in ai_review(spec, ev, recs, settings or {}):
                recs.append(r)
        except AIError as e:
            ai_error = str(e)
        except Exception as e:
            ai_error = f"תשובת ה-AI לא תקינה ({e})."
    for i, r in enumerate(recs):
        r["n"] = i
    return {"recommendations": recs, "metrics": ev["metrics"], "ai_error": ai_error, "remarks": remarks}


def score(m, drc_ok, unrouted):
    return (0 if drc_ok and not unrouted else 1, m["danger_nominal"], m["danger_max"], m["warn_nominal"], m["warn_max"])


def _resistor_power_notes(c, sims):
    out = []
    for key, sim in sims.items():
        for w in (sim or {}).get("warnings", []):
            if "מפזר" in w["msg"] and "לנגד 0805" in w["msg"]:
                ref = w["msg"].split()[0]
                try:
                    r = c.part(ref)
                except Exception:
                    continue
                nets = {c.net_of(ref, "1"), c.net_of(ref, "2")}
                base_of = [q for q in c.parts if q.kind == "npn" and c.net_of(q.ref, "1") in nets]
                acts, extra = [], " הגדלת הערך תקטין את הזרם; אם הזרם נדרש, צריך נגד 1206 או שני נגדים במקביל."
                if base_of and r.kind == "resistor":
                    newr = K.nearest(max(r.params["ohms"] * 1.1, (sim["v_supply"] - 0.8) ** 2 / 0.1), mode="up")
                    acts = [{"op": "set_value", "ref": ref, "value": K.fmt(newr)}]
                    extra = f" זה נגד הבסיס של {base_of[0].ref}: {K.fmt(newr)}Ω עדיין מכניס אותו לרוויה ומוריד את ההספק."
                out.append(_rec(f"pwr-{ref}-{key}", "important", f"{ref} מתחמם מעבר להספק",
                                w["msg"] + (" (במתח המקסימלי)" if key == "max" else "") + extra, acts))
    return out


def auto_improve(spec: dict, build_board, use_ai=False, settings=None, rounds=3, include=("critical", "important", "recommended")) -> dict:
    """Greedy: each auto recommendation is tried on its own, rebuilt (placement, routing, DRC, lab at nominal and max
    supply) and kept only if the score does not get worse. build_board(circuit) -> (board, drc)."""
    c, _ = build_spec(spec)
    board, drc = build_board(c)
    ev = evaluate(c)
    before = {"metrics": ev["metrics"], "drc": drc["ok"], "parts": len(c.parts), "board": [c.board_w, c.board_h]}
    cur_spec, cur_score = spec, score(ev["metrics"], drc["ok"], board.unrouted)
    log, tried = [], set()
    for rnd in range(1, rounds + 1):
        rv = review(cur_spec, use_ai, settings)
        todo = [r for r in rv["recommendations"] if r["auto"] and r["severity"] in include and r["id"] not in tried]
        if not todo:
            break
        for r in todo:
            tried.add(r["id"])
            entry = {"round": rnd, "title": r["title"], "source": r.get("source", "rules"), "severity_he": r["severity_he"]}
            try:
                cand, changes = apply_actions(cur_spec, r["actions"])
                c2, _ = build_spec(cand)
                b2, d2 = build_board(c2)
                ev2 = evaluate(c2)
            except Exception as e:
                entry.update(kept=False, reason=f"לא ניתן להחיל: {e}")
                log.append(entry); continue
            sc = score(ev2["metrics"], d2["ok"], b2.unrouted)
            entry.update(changes=changes, metrics=ev2["metrics"], drc=d2["ok"], board=[c2.board_w, c2.board_h])
            if sc <= cur_score:
                entry["kept"] = True
                cur_spec, cur_score, c, board, drc, ev = cand, sc, c2, b2, d2, ev2
            else:
                entry["kept"] = False
                entry["reason"] = ("הניתוב או ה-DRC נכשלו" if sc[0] > cur_score[0] else
                                   "המעבדה הראתה יותר אזהרות אחרי השינוי")
            log.append(entry)
    remaining = [r for r in review(cur_spec, False)["recommendations"] if not r["auto"] or r["id"] not in tried]
    after = {"metrics": ev["metrics"], "drc": drc["ok"], "parts": len(c.parts), "board": [c.board_w, c.board_h]}
    return {"spec": cur_spec, "log": log, "before": before, "after": after, "remaining": remaining,
            "changed": cur_spec is not spec}
