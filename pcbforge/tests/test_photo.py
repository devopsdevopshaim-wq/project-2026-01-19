"""PCB photo reading: the AI reply is validated and turned into a report and an editor draft (AI itself mocked)."""
import os
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("PCBFORGE_HOME", tempfile.mkdtemp())

from pcbforge import photo  # noqa: E402
from pcbforge.ai import AIError  # noqa: E402
from pcbforge import freeform  # noqa: E402

REPLY = {
    "function_he": "מהבהב לד עם 555", "summary_he": ["הזנה דרך J1"], "photo_quality_he": "טובה", "layers_guess": 2,
    "parts": [
        {"ref": "U1", "kind": "ne555", "value": "NE555", "marking": "NE555P", "confidence": 0.95},
        {"ref": "R1", "kind": "resistor", "value": "4.7k", "marking": "472", "confidence": 0.9},
        {"ref": "R2", "kind": "resistor", "value": "zz", "marking": "", "confidence": 0.8},
        {"ref": "C1", "kind": "capacitor", "value": "10uF", "confidence": 0.5},
        {"ref": "D1", "kind": "led", "value": "red", "confidence": 0.9},
        {"ref": "R3", "kind": "resistor", "value": "680", "confidence": 0.7},
        {"ref": "J1", "kind": "connector", "value": "", "pins": 2, "confidence": 0.9},
        {"ref": "K1", "kind": "other", "value": "relay 12V", "marking": "SRD-12VDC", "confidence": 0.8},
        {"ref": "R1", "kind": "resistor", "value": "1k"},
    ],
    "connections": [
        {"net": "GND", "pins": [["J1", "2"], ["U1", "1"], ["C1", "2"], ["D1", "1"]], "evidence": "seen"},
        {"net": "VCC", "pins": [["J1", "1"], ["U1", "8"], ["U1", "4"], ["R1", "1"]], "evidence": "seen"},
        {"net": "THR", "pins": [["U1", "6"], ["U1", "2"], ["R2", "2"], ["C1", "1"]], "evidence": "guess"},
        {"net": "DIS", "pins": [["U1", "7"], ["R1", "2"], ["R2", "1"], ["U1", "9"]], "evidence": "seen"},
        {"net": "OUT", "pins": [["U1", "3"], ["R3", "2"], ["K1", "1"]], "evidence": "guess"},
        {"net": "LED", "pins": [["R3", "1"], ["D1", "2"]], "evidence": "seen"},
    ],
    "warnings_he": [],
}


class Photo(unittest.TestCase):
    def test_report_and_draft(self):
        r = photo.to_report(REPLY)
        refs = [p["ref"] for p in r["parts"]]
        self.assertEqual(refs, ["U1", "R1", "R2", "C1", "D1", "R3", "J1"])
        self.assertEqual([p["ref"] for p in r["other_parts"]], ["K1"])
        r2 = next(p for p in r["parts"] if p["ref"] == "R2")
        self.assertLessEqual(r2["confidence"], 0.4)               # unreadable value -> default, low confidence
        self.assertTrue(any("U1.9" in x for x in r["issues"]))     # pin that does not exist
        self.assertTrue(any("כפול" in x for x in r["issues"]))
        ev = {n["net"]: n["evidence"] for n in r["nets"]}
        self.assertEqual(ev["THR"], "guess")
        self.assertNotIn("K1.1", sum((n["pins"] for n in r["nets"]), []))   # parts outside the library are not drafted
        self.assertEqual(r["stats"]["pins_guess"], 6)
        c, _ = freeform.build(r["spec"])                           # the draft is a valid circuit
        self.assertEqual(len(c.parts), 7)
        self.assertTrue(any("THR" in n for n in r["spec"]["notes"]))

    def test_no_gnd_flagged(self):
        r = photo.to_report({"parts": [{"ref": "R1", "kind": "resistor", "value": "1k"}],
                             "connections": [{"net": "A", "pins": [["R1", "1"]], "evidence": "seen"}]})
        self.assertTrue(any("GND" in x for x in r["issues"]))

    def test_input_checks(self):
        with self.assertRaises(AIError):
            photo.analyze([], "", {})
        with self.assertRaises(AIError):
            photo.analyze([("image/gif", "x")], "", {"gemini_key": "k"})
        with self.assertRaises(AIError):
            photo.analyze([("image/png", "x")] * 5, "", {"gemini_key": "k"})

    def test_images_sent_to_ai(self):
        with mock.patch("pcbforge.photo._ask", return_value=(REPLY, "test-model")) as ask:
            r = photo.analyze([("image/jpeg", "AAAA")], "שער", {"gemini_key": "k"})
        self.assertEqual(r["model"], "test-model")
        args = ask.call_args[0]
        self.assertEqual(args[4], [("image/jpeg", "AAAA")])
        self.assertIn("שער", args[0])

    def test_request_format(self):
        from pcbforge import ai
        seen = []

        def fake_post(url, headers, body, timeout=40):
            seen.append(body)
            if "anthropic" in url:
                return {"content": [{"type": "text", "text": '{"parts": []}'}]}
            return {"candidates": [{"content": {"parts": [{"text": '{"parts": []}'}]}}]}
        with mock.patch.object(ai, "_post", fake_post):
            ai.ask_gemini("k", "hi", images=[("image/jpeg", "QQ==")])
            ai.ask_claude("k", "hi", images=[("image/png", "QQ==")])
        g = seen[0]["contents"][0]["parts"]
        self.assertEqual(g[0], {"inline_data": {"mime_type": "image/jpeg", "data": "QQ=="}})
        self.assertEqual(g[-1], {"text": "hi"})
        cl = seen[1]["messages"][0]["content"]
        self.assertEqual(cl[0], {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": "QQ=="}})
        self.assertEqual(cl[-1], {"type": "text", "text": "hi"})


if __name__ == "__main__":
    unittest.main()
