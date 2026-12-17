"""Free circuits, KiCad import, design review and automatic improvement."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("PCBFORGE_HOME", tempfile.mkdtemp())

from pcbforge import freeform as F, review as RV, project as P  # noqa: E402
from pcbforge.kicad_import import import_file  # noqa: E402
from pcbforge.autoplace import place  # noqa: E402
from pcbforge.router import route  # noqa: E402
from pcbforge.drc import run_drc  # noqa: E402
from pcbforge.sim import simulate, measurement  # noqa: E402
from pcbforge.templates import TEMPLATES  # noqa: E402

FIX = os.path.join(os.path.dirname(__file__), "fixtures")


def _read(name):
    with open(os.path.join(FIX, name), encoding="utf-8") as fh:
        return fh.read()


def _board(c):
    place(c)
    b = route(c)
    return b, run_drc(b)


def check_volts_in_name():
    assert F.volts_in_name("+9V_D2") == 9.0
    assert F.volts_in_name("3V3") == 3.3
    assert F.volts_in_name("VIN_D2") is None
    assert F.is_gnd("GNDA") and not F.is_power("N_U1_DIS")


def check_template_roundtrip_through_spec():
    c0 = TEMPLATES["blinker"]["fn"]()
    c, _ = F.build(F.to_spec(c0))
    assert c.validate() == []
    b, drc = _board(c)
    assert drc["ok"]
    f0 = measurement(simulate(c0, 9, max_points=400), "תדר נמדד")
    f1 = measurement(simulate(c, 9, max_points=400), "תדר נמדד")
    assert abs(f0 - f1) < 0.02


def check_free_spec_without_connector_gets_one():
    spec = {"parts": [{"ref": "R1", "kind": "resistor", "value": "330"}, {"ref": "D1", "kind": "led", "value": "red"}],
            "nets": {"+5V": [["R1", "1"]], "A": [["R1", "2"], ["D1", "2"]], "GND": [["D1", "1"]]}}
    c, remarks = F.build(spec)
    assert any(p.kind == "connector" for p in c.parts) and remarks
    assert c.supply["default_v"] == 5.0 and c.supply["max_v"] <= 5.5
    r = simulate(c, 5, max_points=300)
    assert 7 < r["led_peak"]["D1"] < 11


def check_kicad_netlist_import():
    spec, report = import_file("blink555.net", _read("blink555.net"))
    refs = {p["ref"] for p in spec["parts"]}
    assert "H1" not in refs and {"U1", "Q1", "D1", "J1"} <= refs
    c, _ = F.build(spec)
    assert c.validate() == []          # unconnected CV pin is marked no-connect, not an error
    assert c.net_of("Q1", "1") == c.net_of("R3", "2")   # EBC pin order mapped to B/E/C
    b, drc = _board(c)
    assert drc["ok"]
    r = simulate(c, 9, max_points=600)
    assert abs(measurement(r, "תדר נמדד") - 0.70) < 0.05   # 555 with floating CV still runs
    assert r["led_peak"]["D1"] > 3


def check_kicad_schematic_import():
    spec, report = import_file("led.kicad_sch", _read("led.kicad_sch"))
    c, _ = F.build(spec)
    assert c.validate() == []
    assert set(c.nets) >= {"GND", "LEDA"}
    r = simulate(c, 5, max_points=300)
    assert 6 < r["led_peak"]["D1"] < 12


def check_review_rules_find_known_issues():
    spec = {"parts": [{"ref": "J1", "kind": "connector", "value": "3", "pin_names": {"1": "+5V", "2": "GND", "3": "IN"}},
                      {"ref": "Q1", "kind": "npn", "value": "MMBT3904"}, {"ref": "D1", "kind": "led", "value": "red"}],
            "nets": {"+5V": [["J1", "1"], ["D1", "2"]], "GND": [["J1", "2"], ["Q1", "2"]], "IN": [["J1", "3"], ["Q1", "1"]],
                     "K": [["D1", "1"], ["Q1", "3"]]}}
    recs = RV.review(spec)["recommendations"]
    titles = " ".join(r["title"] for r in recs)
    assert "נגד בסיס" in titles and "נגד מגביל זרם" in titles
    assert recs[0]["severity"] == "critical"


def check_apply_actions_insert_series():
    spec, _ = import_file("blink555.net", _read("blink555.net"))
    s2, log = RV.apply_actions(spec, [{"op": "insert_series", "ref": "J1", "pin": "1",
                                       "part": {"kind": "diode", "value": "SS14"}, "from_pin": "2", "to_pin": "1"}])
    c, _ = F.build(s2)
    assert c.validate() == [] and c.supply["default_v"] == 9.0 and log
    d = next(p for p in c.parts if p.kind == "diode")
    assert c.net_of(d.ref, "2") == c.net_of("J1", "1")   # anode on the connector side


def check_auto_improve_keeps_only_safe_changes():
    spec, _ = import_file("blink555.net", _read("blink555.net"))
    res = RV.auto_improve(spec, _board)
    assert res["changed"] and res["after"]["drc"]
    kept = [e["title"] for e in res["log"] if e["kept"]]
    assert any("CV" in t for t in kept)
    a, b = res["after"]["metrics"], res["before"]["metrics"]
    assert (a["danger_nominal"], a["danger_max"]) <= (b["danger_nominal"], b["danger_max"])


def check_project_import_review_improve():
    r = P.import_kicad("blink555.net", _read("blink555.net"))
    assert r["ok"]
    s = P.summary(r["id"])
    assert s["type"] == "free" and s["drc"]["ok"]
    imp = P.auto_improve(r["id"])
    assert imp["ok"] and imp["id"] and P.get_design(imp["id"])["parent"] == r["id"]
    assert P.summary(imp["id"])["drc"]["ok"]
    bad = P.create_free({"parts": [{"ref": "R1", "kind": "resistor", "value": "1k"}], "nets": {"A": [["R1", "1"]]}})
    assert not bad["ok"]


class Free(unittest.TestCase):
    """The check_* functions above as unittest tests (CI runs python -m unittest)."""


for _name, _fn in list(globals().items()):
    if _name.startswith("check_") and callable(_fn):
        setattr(Free, "test_" + _name[6:], (lambda f: lambda self: f())(_fn))
del _name, _fn   # _fn ends as the Free class itself; unittest would collect it twice

if __name__ == "__main__":
    unittest.main()
