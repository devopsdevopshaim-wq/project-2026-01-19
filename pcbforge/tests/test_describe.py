"""Describe-a-circuit: offline understanding, template designs (values, board, DRC, lab) and AI reply validation."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["PCBFORGE_HOME"] = tempfile.mkdtemp()
from pcbforge import project  # noqa: E402
from pcbforge.ai import validate  # noqa: E402
from pcbforge.autoplace import place  # noqa: E402
from pcbforge.drc import run_drc  # noqa: E402
from pcbforge.nlp import parse  # noqa: E402
from pcbforge.router import route  # noqa: E402
from pcbforge.sim import measurement, simulate  # noqa: E402
from pcbforge import templates as T  # noqa: E402


class Understanding(unittest.TestCase):
    def check(self, text, template, **expect):
        r = parse(text)
        self.assertEqual(r["template"], template, (text, r))
        for k, v in expect.items():
            self.assertEqual(r["params"].get(k), v, (text, k, r["params"]))

    def test_sentences(self):
        self.check("אני רוצה לד אדום שמהבהב פעם בשנייה מסוללה של 9V", "blinker", freq=1.0, vin=9.0, color="red")
        self.check("שני לדים ירוקים מהבהבים לסירוגין, 12 וולט", "blinker", alternate=True, vin=12.0, color="green")
        self.check("ספק כוח שמוריד מ-12V ל-5V", "regulator", vin=12.0, vout=5.0)
        self.check("מייצב 3.3V ל-ESP32 מ-USB", "regulator", vin=5.0, vout=3.3)
        self.check("ארדואינו מפעיל ממסר 12V", "npn_switch", v_logic=5.0, vin=12.0, load="relay")
        self.check("ESP32 שמדליק מנוע 6V של 300mA", "npn_switch", v_logic=3.3, vin=6.0, load="motor", i_load_ma=300.0)
        self.check("3 לדים כחולים על 12V", "indicator", count=3, vin=12.0, color="blue")
        self.check("מחלק מתח מ-24V ל-3.3V", "divider", vin=24.0, vout=3.3)
        self.check("make an LED flash every 2 seconds", "blinker", freq=0.5)

    def test_unknown_is_refused_honestly(self):
        self.assertIsNone(parse("מגבר שמע 50 וואט")["template"])


class Designs(unittest.TestCase):
    def full(self, c):
        self.assertEqual(c.validate(), [])
        place(c)
        b = route(c)
        self.assertEqual(b.unrouted, [])
        self.assertTrue(run_drc(b)["ok"])
        r = simulate(c)
        self.assertTrue(r["ok"])
        self.assertEqual(r["nonconverged"], 0)
        return r

    def test_blinker_frequency(self):
        c = T.blinker(freq=2.0, vin=9, alternate=True)
        r = self.full(c)
        self.assertAlmostEqual(measurement(r, "תדר נמדד"), 2.0, delta=0.15)
        self.assertEqual([w for w in r["warnings"] if w["level"] == "danger"], [])

    def test_regulator_output(self):
        r = self.full(T.regulator(vin=9, vout=5))
        self.assertAlmostEqual(measurement(r, "יציאה"), 5.0, delta=0.05)

    def test_regulator_dropout_warning(self):
        c = T.regulator(vin=9, vout=5)
        r = simulate(c, v_supply=5.5)
        self.assertTrue(any("לא מייצב" in w["msg"] for w in r["warnings"]))

    def test_transistor_saturates(self):
        r = self.full(T.npn_switch(v_logic=3.3, vin=12, load="relay", i_load_ma=60))
        self.assertAlmostEqual(measurement(r, "זרם קולקטור"), 60, delta=4)
        self.assertLess(measurement(r, "Vce"), 0.3)

    def test_led_indicator_current(self):
        r = self.full(T.indicator(vin=12, count=2, current_ma=10))
        self.assertAlmostEqual(measurement(r, "זרם D1"), 10, delta=1.5)

    def test_divider(self):
        r = self.full(T.divider(vin=24, vout=3.3))
        self.assertAlmostEqual(measurement(r, "יציאה"), 3.3, delta=0.1)

    def test_create_from_text_end_to_end(self):
        res = project.create("ארדואינו מפעיל ממסר 12V")
        self.assertTrue(res["ok"], res)
        s = project.summary(res["id"])
        self.assertTrue(s["drc"]["ok"])
        self.assertIn("<svg", s["svg"]["schematic"])
        self.assertTrue(project.fabrication(res["id"]).startswith(b"PK"))
        project.delete(res["id"])


class AIValidation(unittest.TestCase):
    def test_filters_unknown_fields(self):
        v = validate({"template": "blinker", "params": {"freq": "3", "evil": 1, "color": "PURPLE"}, "understood": ["x"]})
        self.assertEqual(v["params"], {"freq": 3.0})

    def test_unknown_template(self):
        self.assertIsNone(validate({"template": "amplifier"})["template"])


if __name__ == "__main__":
    unittest.main()
