"""Controller boards: logic engine, gate template, static electrical check, firmware, offline parser."""
import io
import os
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("PCBFORGE_HOME", tempfile.mkdtemp())

from pcbforge import logic as L, ctrl  # noqa: E402
from pcbforge.templates import gate  # noqa: E402
from pcbforge.nlp import parse  # noqa: E402
from pcbforge.router import route  # noqa: E402
from pcbforge.drc import run_drc  # noqa: E402
from pcbforge.rules import Rules  # noqa: E402
from pcbforge.fab import fab_zip  # noqa: E402
from pcbforge.sim import simulate  # noqa: E402


class Logic(unittest.TestCase):
    def test_parser(self):
        n = {"A", "B", "x"}
        self.assertTrue(L.ev(L.parse("A and not B or x >= 2", n), {"A": True, "B": False, "x": 0}))
        self.assertFalse(L.ev(L.parse("A and (B or x >= 2)", n), {"A": True, "B": False, "x": 1}))
        self.assertEqual(L.to_c(L.parse("not A", n), {"A"}, {}), "!(in_A)")
        for bad in ("A and", "C", "A ; B", "(A"):
            with self.assertRaises(L.ExprError):
                L.parse(bad, n)

    def test_gate_logic_verified(self):
        for ra in (True, False):
            v = L.verify(L.compile_machine(gate(require_auth=ra).logic), n_random=120)
            self.assertTrue(v["ok"], [s for s in v["scenarios"] if not s["ok"]])

    def test_safety_never_close_on_obstacle(self):
        cm = L.compile_safety(L.compile_machine(gate().logic))
        ev = [(1, "VEHICLE", True), (2, "AUTH", True), (2.5, "AUTH", False), (9, "VEHICLE", False),
              (9, "BLOCKED", True), (11, "BLOCKED", False), (14.5, "BLOCKED", True)]
        r = L.run(cm, ev, 30)
        self.assertFalse(r["violations"])
        self.assertIn("OPENING", [e["to"] for e in r["log"] if e["kind"] == "state" and e["from"] == "CLOSING"])

    def test_broken_machine_rejected(self):
        m = gate().logic
        m["states"]["CLOSED"]["go"].append(["NOPE", "OPEN", "x"])
        with self.assertRaises(L.ExprError):
            L.compile_machine(m)

    def test_firmware(self):
        code = L.arduino(L.compile_machine(gate().logic), "gate")
        for s in ("void setup()", "void loop()", "PIN_VEHICLE = A3", "PIN_OPEN = 5", "PIN_LAMP = 9", "INPUT_PULLUP", "S_CLOSING"):
            self.assertIn(s, code)
        self.assertEqual(code.count("{"), code.count("}"))


class GateBoard(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.c = gate()
        cls.board = route(cls.c, Rules())
        cls.drc = run_drc(cls.board, Rules())

    def test_erc_route_drc(self):
        self.assertEqual(self.c.validate(), [])
        self.assertEqual(self.board.unrouted, [])
        self.assertTrue(self.drc["ok"], self.drc["violations"][:3])

    def test_stages_found(self):
        S = ctrl.stages(self.c)
        self.assertEqual(sorted(s["mcu_pin"] for s in S["inputs"]), ["A0", "A1", "A2", "A3"])
        self.assertEqual(sorted(s["mcu_pin"] for s in S["outputs"]), ["D5", "D6"])
        self.assertEqual(S["fets"][0]["mcu_pin"], "D9")
        self.assertTrue(S["fets"][0]["flyback"] and S["fets"][0]["pulldown"])
        self.assertEqual(S["series_diode"].ref, "D1")

    def test_electrical(self):
        r = simulate(self.c, 12.0)
        self.assertTrue(r["ok"] and r["static"])
        self.assertFalse([w for w in r["warnings"] if w["level"] == "danger"])
        low = ctrl.electrical(self.c, 6.0)
        self.assertTrue(any("VIN" in w["msg"] for w in low["warnings"]))
        rev = ctrl.electrical(self.c, -12.0)
        self.assertEqual(rev["i_sup_avg_ma"], 0.0)
        big = ctrl.electrical(self.c, 12.0, outputs_on=True, lamp_ma=1500)
        self.assertTrue(any(w["level"] == "danger" for w in big["warnings"]))

    def test_fab_package(self):
        z = zipfile.ZipFile(io.BytesIO(fab_zip(self.board, self.drc)))
        names = z.namelist()
        self.assertIn("firmware/gate/gate.ino", names)
        guide = z.read("GUIDE_gate_he.html").decode()
        self.assertIn("כניסות, יציאות ולוגיקה", guide)
        self.assertIn("✅", guide)
        self.assertNotIn("❌", guide)
        self.assertTrue(z.read("ASSEMBLY_gate.pdf").startswith(b"%PDF"))


class Describe(unittest.TestCase):
    def test_gate_texts(self):
        r = parse("כאשר רכב מתקרב לשער אז תזהה על ידי חיישן קרבה שמשהו מתקרב")
        self.assertEqual(r["template"], "gate")
        self.assertFalse(r["params"]["require_auth"])
        r = parse("מחסום לחניון עם מצלמה לזיהוי מספר רכב, רק רכבים מורשים")
        self.assertEqual(r["template"], "gate")
        self.assertTrue(r["params"]["require_auth"])
        self.assertTrue(any("LPR" in u for u in r["understood"]))
        self.assertEqual(parse("parking barrier, close after 5 seconds")["params"]["close_delay"], 5.0)

    def test_unknown_text_reason_lists_gate(self):
        r = parse("מכונת קפה")
        self.assertIsNone(r["template"])
        self.assertIn("שער", r["reason"])


if __name__ == "__main__":
    unittest.main()
