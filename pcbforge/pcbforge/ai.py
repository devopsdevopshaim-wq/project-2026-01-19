"""Optional AI understanding (user's own Gemini or Claude key). The model only chooses a template and its
parameters; the circuit itself is always designed by the template code, so values stay calculated and checked."""
from __future__ import annotations
import json
import ssl
import urllib.error
import urllib.request
from .templates import TEMPLATES

GEMINI_MODELS = ["gemini-2.5-flash", "gemini-3-flash-preview", "gemini-2.5-pro"]
CLAUDE_MODEL = "claude-sonnet-5-5"

SYSTEM = """You turn a user's description of an electronic circuit (usually Hebrew) into a choice of ONE template
and its parameters, for a program that then designs the circuit and a JLCPCB board. Templates:
{templates}
Rules: numbers in volts, Hz, mA. color in red|green|blue|yellow|white. load in relay|motor|led|output.
Only use parameters listed. If the request does not fit any template, use template null and explain why in Hebrew,
and suggest the closest template if there is one. Reply with JSON only:
{{"template": "<name or null>", "params": {{...}}, "understood": ["<short Hebrew lines: what you understood and every assumption>"],
 "reason": "<Hebrew, only when template is null>"}}"""


def _system():
    lines = [f"- {k}: {v['he']}. params: " + ", ".join(f"{p} ({d})" for p, d in v["params"].items()) for k, v in TEMPLATES.items()]
    return SYSTEM.format(templates="\n".join(lines))


def _post(url, headers, body, timeout=40):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type": "application/json", **headers})
    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=timeout, context=ctx) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:400]
        raise AIError(_http_reason(e.code, detail)) from None
    except urllib.error.URLError as e:
        raise AIError(f"אין חיבור לשרת ה-AI ({e.reason}). בדוק את החיבור לאינטרנט.") from None


def _http_reason(code, detail):
    if code in (401, 403):
        return "המפתח נדחה (שגוי, או שהשירות לא מופעל עבורו). בדוק אותו בהגדרות."
    if code == 429:
        return "חרגת מהמכסה או שיש עומס. נסה שוב בעוד דקה."
    if code == 404:
        return "המודל לא זמין למפתח הזה."
    return f"שגיאה מהשרת ({code}): {detail}"


class AIError(Exception):
    pass


def _extract_json(text):
    text = text.strip()
    if text.startswith("```"):
        text = text.strip("`").split("\n", 1)[1] if "\n" in text else text
    a, b = text.find("{"), text.rfind("}")
    if a < 0:
        raise AIError("ה-AI לא החזיר תשובה במבנה הנכון.")
    return json.loads(text[a:b + 1])


def ask_gemini(key, text, model="", system=None, max_tokens=800, images=None):
    """images: [(mime, base64 data)] sent before the text."""
    last = None
    parts_in = [{"inline_data": {"mime_type": mt, "data": b64}} for mt, b64 in (images or [])] + [{"text": text}]
    for m in ([model] if model else []) + GEMINI_MODELS:
        try:
            res = _post(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent",
                        {"x-goog-api-key": key},
                        {"systemInstruction": {"parts": [{"text": system or _system()}]},
                         "contents": [{"role": "user", "parts": parts_in}],
                         "generationConfig": {"responseMimeType": "application/json", "temperature": 0.1,
                                              "maxOutputTokens": max(max_tokens, 2048)}}, timeout=180 if images else 90)
            parts = res["candidates"][0]["content"]["parts"]
            return _extract_json("".join(p.get("text", "") for p in parts)), m
        except AIError as e:
            last = e
            if "המודל לא זמין" not in str(e):
                raise
    raise last


def ask_claude(key, text, model="", system=None, max_tokens=800, images=None):
    m = model or CLAUDE_MODEL
    content = text if not images else [
        {"type": "image", "source": {"type": "base64", "media_type": mt, "data": b64}} for mt, b64 in images] + [
        {"type": "text", "text": text}]
    res = _post("https://api.anthropic.com/v1/messages",
                {"x-api-key": key, "anthropic-version": "2023-06-01"},
                {"model": m, "max_tokens": max_tokens, "system": system or _system(),
                 "messages": [{"role": "user", "content": content}]}, timeout=180 if images else 90)
    return _extract_json("".join(b.get("text", "") for b in res.get("content", []))), m


def _ask(text, settings, system=None, max_tokens=800, images=None):
    prov = settings.get("provider", "gemini")
    if prov == "claude" and settings.get("claude_key"):
        return ask_claude(settings["claude_key"], text, settings.get("claude_model", ""), system, max_tokens, images)
    if settings.get("gemini_key"):
        return ask_gemini(settings["gemini_key"], text, settings.get("gemini_model", ""), system, max_tokens, images)
    if settings.get("claude_key"):
        return ask_claude(settings["claude_key"], text, settings.get("claude_model", ""), system, max_tokens, images)
    raise AIError("לא הוגדר מפתח AI.")


def interpret(text: str, settings: dict) -> dict:
    out, model = _ask(text, settings)
    return validate(out) | {"model": model}


def _kinds_text():
    from .catalog import KINDS
    return "\n".join(f"- {k}: pins " + (", ".join(f"{p}={n.split()[0]}" for p, n in v["pins"].items()) if v["pins"] else "1..N")
                      + f"; value e.g. {v['value']}" for k, v in KINDS.items())


FREE_SYSTEM = """You design small electronic circuits as a netlist for a program that checks them (ERC, simulation)
and lays out a 2-layer JLCPCB board. Only these part kinds exist (pin numbers are fixed):
{kinds}
connector value is the pin count (1-10); give it a short English label and pin_names.
Values: resistors like 4.7k, capacitors like 100nF/10uF (ceramic, max 22uF), led value is a color
(red|green|blue|yellow|white), diode value 1N4148W or SS14, npn value MMBT3904 or SS8050, regulator value 3.3 or 5.
Rules: one connector supplies power, its net named with the voltage (e.g. +9V) and GND. Every net has 2+ pins.
Calculate values (LED current 5-15mA, transistors saturated, 555 decoupled). Keep it under 25 parts.
If the request can't be built with these parts (needs an op-amp, a microcontroller, mains voltage...) return
"parts": [] and explain in "reason" in Hebrew. Reply with JSON only:
{{"title": "<Hebrew title>", "parts": [{{"ref": "R1", "kind": "resistor", "value": "4.7k", "label": "", "pin_names": {{}}}}],
 "nets": {{"+9V": [["J1", "1"], ["R1", "1"]]}}, "understood": ["<Hebrew lines: what you built and every assumption>"],
 "notes": ["<Hebrew: how it works>"], "reason": ""}}"""


def generate_free(text: str, settings: dict) -> dict:
    """AI writes a free netlist. The result is a spec still to be checked by freeform.build()."""
    out, model = _ask(text, settings, FREE_SYSTEM.format(kinds=_kinds_text()), 4000)
    if not out.get("parts"):
        return {"spec": None, "reason": out.get("reason") or "ה-AI לא בנה מעגל.", "understood": out.get("understood", []), "model": model}
    spec = {"name": "ai_free", "title": str(out.get("title", "מעגל מה-AI"))[:80],
            "parts": [{"ref": str(p.get("ref", "")).upper(), "kind": p.get("kind"), "value": str(p.get("value", "")),
                       "label": str(p.get("label", ""))[:20], "pin_names": p.get("pin_names") or {}} for p in out["parts"]][:40],
            "nets": {str(n)[:16]: [[str(a).upper(), str(b)] for a, b in v] for n, v in (out.get("nets") or {}).items()},
            "notes": [str(x) for x in out.get("notes", [])][:8]}
    return {"spec": spec, "understood": [str(x) for x in out.get("understood", [])][:8], "model": model}


REVIEW_SYSTEM = """You are a senior electronics engineer reviewing a small circuit before it is sent to JLCPCB.
You get the netlist, the supply range and simulation results with warnings. Suggest at most 6 concrete improvements
for reliability, safety and manufacturability that are NOT already in the given rule list. Each improvement may
carry actions the program can apply automatically, using only:
 {{"op": "set_value", "ref": "R1", "value": "2.2k"}}
 {{"op": "add_part", "part": {{"kind": "capacitor", "value": "100nF"}}, "pins": {{"1": "<net>", "2": "<net>"}}}}
 {{"op": "insert_series", "ref": "<ref>", "pin": "<pin>", "part": {{"kind": "resistor", "value": "1k"}}, "from_pin": "1", "to_pin": "2"}}
 {{"op": "remove_part", "ref": "R5"}}
Part kinds: {kinds}
Use existing net names. If an improvement can't be expressed with these actions, give no actions (advice only).
Reply with JSON only, texts in Hebrew:
{{"recommendations": [{{"severity": "critical|important|recommended|info", "title": "...", "why": "...", "actions": [...]}}]}}"""


def ai_review(spec: dict, ev: dict, rule_recs: list, settings: dict) -> list[dict]:
    sims = ev["sims"]
    brief = {
        "parts": spec["parts"], "nets": spec["nets"], "supply": spec.get("supply"),
        "sim_nominal": {"v": sims["nominal"].get("v_supply"), "measurements": sims["nominal"].get("measurements"),
                        "warnings": [w["msg"] for w in sims["nominal"].get("warnings", [])]},
        "sim_max": {"v": sims["max"].get("v_supply"), "warnings": [w["msg"] for w in sims["max"].get("warnings", [])]},
        "already_suggested": [r["title"] for r in rule_recs],
    }
    out, model = _ask(json.dumps(brief, ensure_ascii=False, default=float), settings,
                      REVIEW_SYSTEM.format(kinds=", ".join(_kinds_list())), 3000)
    recs = []
    sev_ok = {"critical", "important", "recommended", "info"}
    for i, r in enumerate((out.get("recommendations") or [])[:6]):
        acts = [a for a in (r.get("actions") or []) if isinstance(a, dict) and a.get("op") in ("set_value", "add_part", "insert_series", "remove_part")]
        sev = r.get("severity") if r.get("severity") in sev_ok else "recommended"
        from .review import SEV_HE
        recs.append({"id": f"ai-{i}-{abs(hash(str(r.get('title')))) % 10000}", "severity": sev, "severity_he": SEV_HE[sev],
                     "title": str(r.get("title", ""))[:120], "why": str(r.get("why", ""))[:600], "actions": acts,
                     "auto": bool(acts), "source": f"ai:{model}"})
    return recs


def _kinds_list():
    from .catalog import KINDS
    return list(KINDS)


def validate(out: dict) -> dict:
    """Keep only known templates and parameters, with the right types."""
    tpl = out.get("template")
    if tpl not in TEMPLATES:
        return {"template": None, "reason": out.get("reason") or "ה-AI לא מצא תבנית מתאימה.", "understood": out.get("understood", [])}
    allowed = TEMPLATES[tpl]["params"]
    params = {}
    for k, v in (out.get("params") or {}).items():
        if k not in allowed:
            continue
        if k in ("color", "load"):
            if isinstance(v, str):
                params[k] = v.lower()
        elif k in ("alternate", "power_led"):
            params[k] = bool(v)
        else:
            try:
                params[k] = float(v)
            except (TypeError, ValueError):
                pass
    if "load" in params and params["load"] not in ("relay", "motor", "led", "output"):
        params.pop("load")
    if "color" in params and params["color"] not in ("red", "green", "blue", "yellow", "white"):
        params.pop("color")
    return {"template": tpl, "params": params, "understood": [str(x) for x in out.get("understood", [])][:8]}
