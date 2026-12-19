"""Controller logic for boards with a microcontroller: what goes in, what comes out and what happens in between.

A machine is plain data (so it can be saved, shown, edited and sent to the browser):
  inputs   [{id, he, pin, wiring: "NO"|"NC", terminal, desc}]      logical value True = the event is happening
  outputs  [{id, he, pin, kind: "opto"|"mosfet", terminal, desc}]
  params   {name: {"v": value, "he": label, "unit": "s"}}
  initial  state id
  states   {id: {"he", "desc", "steady": {out: "on"|"flash"}, "pulse": [[out, param]],
                 "go": [[condition, target, reason_he], ...]}}
Conditions use input ids, parameter names, t (seconds in the state), numbers, and / or / not, < > <= >= ==.
They are parsed by a small parser (never eval), so the same condition runs in the lab (Python and the
browser) and in the generated Arduino code.

verify() runs the built-in scenarios and a randomized test of the safety rules the machine declares."""
from __future__ import annotations
import random
import re

DT = 0.05
FLASH_HZ = 1.0


# ------------------------------------------------------------------ expressions
class ExprError(ValueError):
    pass


_TOK = re.compile(r"\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*)|(<=|>=|==|<|>|\(|\)))")


def tokenize(s: str):
    pos, out = 0, []
    s = s.strip()
    while pos < len(s):
        m = _TOK.match(s, pos)
        if not m or m.end() == pos:
            raise ExprError(f"תו לא מוכר בתנאי: '{s[pos:]}'")
        num, ident, op = m.groups()
        out.append(("num", float(num)) if num else ("id", ident) if ident else ("op", op))
        pos = m.end()
    return out


def parse(s: str, names: set[str]):
    toks = tokenize(s)
    i = 0

    def peek():
        return toks[i] if i < len(toks) else (None, None)

    def take():
        nonlocal i
        i += 1
        return toks[i - 1] if i - 1 < len(toks) else (None, None)

    def or_e():
        a = and_e()
        while peek() == ("id", "or"):
            take(); a = ["or", a, and_e()]
        return a

    def and_e():
        a = not_e()
        while peek() == ("id", "and"):
            take(); a = ["and", a, not_e()]
        return a

    def not_e():
        if peek() == ("id", "not"):
            take(); return ["not", not_e()]
        return cmp_e()

    def cmp_e():
        a = atom()
        k, v = peek()
        if k == "op" and v in ("<", ">", "<=", ">=", "=="):
            take(); return ["cmp", v, a, atom()]
        return a

    def atom():
        k, v = take() if i < len(toks) else (None, None)
        if k == "num":
            return ["num", v]
        if k == "id":
            if v in ("and", "or", "not"):
                raise ExprError(f"'{v}' במקום לא נכון")
            if v != "t" and v not in names:
                raise ExprError(f"שם לא מוכר בתנאי: {v}")
            return ["var", v]
        if (k, v) == ("op", "("):
            e = or_e()
            if take() != ("op", ")"):
                raise ExprError("חסר סוגר ')'")
            return e
        raise ExprError(f"תנאי לא שלם: '{s}'")
    e = or_e()
    if i != len(toks):
        raise ExprError(f"תנאי לא תקין: '{s}'")
    return e


def ev(e, env):
    k = e[0]
    if k == "num":
        return e[1]
    if k == "var":
        return env[e[1]]
    if k == "not":
        return not ev(e[1], env)
    if k == "and":
        return bool(ev(e[1], env)) and bool(ev(e[2], env))
    if k == "or":
        return bool(ev(e[1], env)) or bool(ev(e[2], env))
    a, b = ev(e[2], env), ev(e[3], env)
    return {"<": a < b, ">": a > b, "<=": a <= b, ">=": a >= b, "==": a == b}[e[1]]


def to_c(e, inputs, params):
    k = e[0]
    if k == "num":
        return repr(float(e[1]))
    if k == "var":
        n = e[1]
        return "t" if n == "t" else f"in_{n}" if n in inputs else f"P_{n}"
    if k == "not":
        return f"!({to_c(e[1], inputs, params)})"
    if k in ("and", "or"):
        op = "&&" if k == "and" else "||"
        return f"({to_c(e[1], inputs, params)} {op} {to_c(e[2], inputs, params)})"
    return f"({to_c(e[2], inputs, params)} {e[1]} {to_c(e[3], inputs, params)})"


# ------------------------------------------------------------------ machine
def compile_machine(m: dict) -> dict:
    """Checks the machine and adds parsed conditions ("ast") to every transition. Raises ExprError."""
    ins = {x["id"] for x in m["inputs"]}
    outs = {x["id"] for x in m["outputs"]}
    names = ins | set(m["params"])
    if m["initial"] not in m["states"]:
        raise ExprError("מצב ההתחלה לא קיים")
    cm = {**m, "states": {}}
    for sid, st in m["states"].items():
        go = []
        for g in st.get("go", []):
            cond, target, reason = g[0], g[1], g[2]
            if target not in m["states"]:
                raise ExprError(f"מעבר למצב שלא קיים: {target}")
            go.append({"cond": cond, "ast": parse(cond, names), "to": target, "reason": reason,
                       "reason_en": g[3] if len(g) > 3 else ""})
        for o in list(st.get("steady", {})) + [p[0] for p in st.get("pulse", [])]:
            if o not in outs:
                raise ExprError(f"יציאה לא מוכרת: {o}")
        for _, prm in st.get("pulse", []):
            if prm not in m["params"]:
                raise ExprError(f"פרמטר לא מוכר: {prm}")
        cm["states"][sid] = {**st, "go": go}
    return cm


def outputs_of(cm, state, t):
    st = cm["states"][state]
    out = {o["id"]: False for o in cm["outputs"]}
    for o, mode in st.get("steady", {}).items():
        out[o] = mode == "on" or (mode == "flash" and (t * FLASH_HZ) % 1.0 < 0.5)
    for o, prm in st.get("pulse", []):
        if t < cm["params"][prm]["v"]:
            out[o] = True
    return out


def run(cm, events, t_end, record_every=0.1):
    """events: [(time, input_id, bool)]. Returns timeline and Hebrew log."""
    env = {x["id"]: False for x in cm["inputs"]}
    env |= {k: v["v"] for k, v in cm["params"].items()}
    ev_list = sorted(events, key=lambda e: e[0])
    state, t_state, ei = cm["initial"], 0.0, 0
    log, rec = [], {"t": [], "state": [], "in": {x["id"]: [] for x in cm["inputs"]}, "out": {o["id"]: [] for o in cm["outputs"]}}
    steps = int(round(t_end / DT))
    next_rec = 0.0
    violations = []
    for k in range(steps + 1):
        t = k * DT
        while ei < len(ev_list) and ev_list[ei][0] <= t + 1e-9:
            _, i_id, val = ev_list[ei]
            if env[i_id] != val:
                he = next(x["he"] for x in cm["inputs"] if x["id"] == i_id)
                log.append({"t": round(t, 2), "kind": "in", "text": f"{he}: {'כן' if val else 'לא'}"})
            env[i_id] = val
            ei += 1
        env["t"] = t_state
        for tr in cm["states"][state]["go"]:
            if ev(tr["ast"], env):
                log.append({"t": round(t, 2), "kind": "state", "text": f"{cm['states'][state]['he']} ← {cm['states'][tr['to']]['he']}: {tr['reason']}",
                            "from": state, "to": tr["to"]})
                state, t_state = tr["to"], 0.0
                break
        out = outputs_of(cm, state, t_state)
        for rule in cm.get("safety", []):
            env2 = {**env, **{f"out_{o}": v for o, v in out.items()}}
            if ev(rule["ast"], env2):
                violations.append({"t": round(t, 2), "rule": rule["he"], "state": state})
        if t >= next_rec - 1e-9:
            rec["t"].append(round(t, 2)); rec["state"].append(state)
            for x in cm["inputs"]:
                rec["in"][x["id"]].append(1 if env[x["id"]] else 0)
            for o in cm["outputs"]:
                rec["out"][o["id"]].append(1 if out[o["id"]] else 0)
            next_rec += record_every
        t_state += DT
    return {"timeline": rec, "log": log, "final": state, "violations": violations}


def compile_safety(cm):
    names = {x["id"] for x in cm["inputs"]} | set(cm["params"]) | {f"out_{o['id']}" for o in cm["outputs"]}
    cm["safety"] = [{**r, "ast": parse(r["bad"], names)} for r in cm.get("safety_rules", [])]
    return cm


def verify(cm, n_random=300, seed=7) -> dict:
    """Built-in scenarios + randomized input sequences. Checks the declared safety rules and that the
    machine returns to its rest state once all inputs are quiet."""
    cm = compile_safety(cm)
    results = []
    for sc in cm.get("scenarios", []):
        r = run(cm, [tuple(e) for e in sc["events"]], sc["t_end"])
        ok = not r["violations"] and (sc.get("expect_final") in (None, r["final"]))
        seen = {e["to"] for e in r["log"] if e["kind"] == "state"}
        for need in sc.get("expect_visit", []):
            ok = ok and need in seen
        for never in sc.get("expect_never", []):
            ok = ok and never not in seen
        results.append({"id": sc["id"], "he": sc["he"], "ok": ok, "final": r["final"],
                        "final_he": cm["states"][r["final"]]["he"], "violations": r["violations"][:3],
                        "log": r["log"], "expect": sc.get("expect_he", "")})
    rnd = random.Random(seed)
    ins = [x["id"] for x in cm["inputs"]]
    quiet = cm.get("quiet", {i: False for i in ins})
    rest = cm["initial"]
    bad_runs, stuck_runs = [], 0
    settle = cm.get("settle_s", 120)
    for n in range(n_random):
        events, t = [], 0.0
        while True:
            t += rnd.expovariate(0.6)
            if t >= 89.9:
                break
            events.append((round(t / DT) * DT, rnd.choice(ins), rnd.random() < 0.5))
        events += [(90.0, i, v) for i, v in quiet.items()]
        r = run(cm, events, 90 + settle, record_every=1e9)
        if r["violations"]:
            bad_runs.append({"run": n, "first": r["violations"][0]})
        if r["final"] != rest:
            stuck_runs += 1
    return {"scenarios": results, "random_runs": n_random, "violations": bad_runs[:5], "n_violation_runs": len(bad_runs),
            "stuck_runs": stuck_runs, "settle_s": settle,
            "ok": all(s["ok"] for s in results) and not bad_runs and stuck_runs == 0}


# ------------------------------------------------------------------ Arduino code
def arduino(cm: dict, name: str = "controller") -> str:
    ins = {x["id"] for x in cm["inputs"]}
    P = cm["params"]
    sids = list(cm["states"])
    L = []
    w = L.append
    w(f"// {name}.ino - generated by PCBForge. Board: Arduino Nano (ATmega328P).")
    w("// Upload: Arduino IDE -> Tools -> Board: Arduino Nano, Processor: ATmega328P (try 'Old Bootloader' on clones).")
    w("// Serial monitor 9600 baud prints every state change and why.")
    w("// The inputs are opto-isolated and active LOW at the pin (opto on -> LOW).")
    w("")
    for x in cm["inputs"]:
        w(f"const uint8_t PIN_{x['id']} = {x['pin']};  // {x['terminal']}: {x['desc_en']} ({x['wiring']})")
    for o in cm["outputs"]:
        w(f"const uint8_t PIN_{o['id']} = {o['pin']};  // {o['terminal']}: {o['desc_en']}")
    w("")
    for k, v in P.items():
        w(f"const float P_{k} = {float(v['v'])!r};  // {v.get('en', k)} [{v.get('unit', '')}]")
    w("")
    w("enum State { " + ", ".join(f"S_{s}" for s in sids) + " };")
    w("const char* const STATE_NAME[] = { " + ", ".join(f'"{s}"' for s in sids) + " };")
    w(f"State state = S_{cm['initial']};")
    w("unsigned long t0 = 0;")
    for x in cm["inputs"]:
        w(f"bool in_{x['id']} = false;")
    w("")
    w("// debounced input: logical value changes only after the pin is stable for 50 ms")
    w("struct Debounce { bool stable; bool last; unsigned long since; };")
    w("Debounce db[" + str(len(cm["inputs"])) + "];")
    w("bool readInput(uint8_t idx, uint8_t pin, bool nc) {")
    w("  bool optoOn = digitalRead(pin) == LOW;")
    w("  bool raw = nc ? !optoOn : optoOn;   // NC wiring: contact open (or cable cut) = event active")
    w("  unsigned long now = millis();")
    w("  if (raw != db[idx].last) { db[idx].last = raw; db[idx].since = now; }")
    w("  if (now - db[idx].since >= 50) db[idx].stable = raw;")
    w("  return db[idx].stable;")
    w("}")
    w("")
    w("void enter(State s, const char* why) {")
    w("  Serial.print(millis() / 1000.0, 2); Serial.print(\"s  \"); Serial.print(STATE_NAME[state]);")
    w("  Serial.print(\" -> \"); Serial.print(STATE_NAME[s]); Serial.print(\"  \"); Serial.println(why);")
    w("  state = s; t0 = millis();")
    w("}")
    w("")
    w("void setup() {")
    for x in cm["inputs"]:
        w(f"  pinMode(PIN_{x['id']}, INPUT_PULLUP);")
    for o in cm["outputs"]:
        w(f"  pinMode(PIN_{o['id']}, OUTPUT); digitalWrite(PIN_{o['id']}, LOW);")
    w("  pinMode(LED_BUILTIN, OUTPUT);")
    w("  Serial.begin(9600);")
    w(f"  Serial.println(\"PCBForge {name} ready\");")
    for i, x in enumerate(cm["inputs"]):
        w(f"  db[{i}] = {{false, false, 0}};")
    w("  t0 = millis();")
    w("}")
    w("")
    w("void loop() {")
    for i, x in enumerate(cm["inputs"]):
        w(f"  in_{x['id']} = readInput({i}, PIN_{x['id']}, {'true' if x['wiring'] == 'NC' else 'false'});")
    w("  float t = (millis() - t0) / 1000.0;")
    w("  switch (state) {")
    for s in sids:
        w(f"    case S_{s}:")
        for tr in cm["states"][s]["go"]:
            reason = tr.get("reason_en") or tr["cond"]
            w(f"      if ({to_c(tr['ast'], ins, P)}) {{ enter(S_{tr['to']}, \"{reason}\"); break; }}")
        w("      break;")
    w("  }")
    w("  t = (millis() - t0) / 1000.0;")
    w("  bool flash = fmod(t * " + repr(FLASH_HZ) + ", 1.0) < 0.5;")
    for o in cm["outputs"]:
        w(f"  bool o_{o['id']} = false;")
    w("  switch (state) {")
    for s in sids:
        st = cm["states"][s]
        body = []
        for o, mode in st.get("steady", {}).items():
            body.append(f"o_{o} = " + ("true" if mode == "on" else "flash") + ";")
        for o, prm in st.get("pulse", []):
            body.append(f"o_{o} = o_{o} || (t < P_{prm});")
        w(f"    case S_{s}: " + " ".join(body) + " break;")
    w("  }")
    for o in cm["outputs"]:
        w(f"  digitalWrite(PIN_{o['id']}, o_{o['id']} ? HIGH : LOW);")
    w(f"  digitalWrite(LED_BUILTIN, state != S_{cm['initial']} ? HIGH : LOW);")
    w("}")
    return "\n".join(L) + "\n"


def browser_view(cm: dict) -> dict:
    """What the browser lab needs (plain JSON, ASTs included)."""
    keep = {k: v for k, v in cm.items() if k not in ("safety",)}
    return keep
