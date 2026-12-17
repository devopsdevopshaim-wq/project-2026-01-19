"""End-to-end checks: ERC, routing, DRC, Gerber/drill syntax, JLCPCB CSV formats, and lab physics."""
import csv
import io
import os
import re
import sys
import unittest
import zipfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from pcbforge.project import build, fabrication  # noqa: E402
from pcbforge.gerber import write_gerbers  # noqa: E402
from pcbforge.sim import measurement, simulate  # noqa: E402


class Pipeline(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.c, cls.board, cls.erc, cls.drc = build("astable555")

    def test_erc_clean(self):
        self.assertEqual(self.erc, [])

    def test_all_nets_routed_and_drc_clean(self):
        self.assertEqual(self.board.unrouted, [])
        self.assertTrue(self.drc["ok"], self.drc["violations"])

    def test_gerbers_well_formed(self):
        files = write_gerbers(self.board)
        for ext in ("GTL", "GBL", "GTS", "GBS", "GTO", "GTP", "GKO", "DRL"):
            self.assertIn(f"astable555.{ext}", files)
        for fn, txt in files.items():
            if fn.endswith(".DRL"):
                self.assertTrue(txt.startswith("M48") and txt.rstrip().endswith("M30"))
                continue
            self.assertIn("%FSLAX46Y46*%", txt)
            self.assertTrue(txt.rstrip().endswith("M02*"), fn)
            used = set(re.findall(r"^D(\d+)\*$", txt, re.M))
            defined = set(re.findall(r"%ADD(\d+)", txt))
            self.assertTrue(used <= defined, f"{fn}: undefined apertures {used - defined}")

    def test_fab_package_jlc_formats(self):
        z = zipfile.ZipFile(io.BytesIO(fabrication("astable555")))
        names = z.namelist()
        bom = list(csv.reader(io.StringIO(z.read("BOM_astable555_JLCPCB.csv").decode())))
        self.assertEqual(bom[0], ["Comment", "Designator", "Footprint", "LCSC Part #"])
        cpl = list(csv.reader(io.StringIO(z.read("CPL_astable555_JLCPCB.csv").decode())))
        self.assertEqual(cpl[0], ["Designator", "Mid X", "Mid Y", "Layer", "Rotation"])
        smt = {p.ref for p in self.c.parts if not p.hand_solder}
        self.assertEqual({r[0] for r in cpl[1:]}, smt)
        self.assertIn("gerbers_astable555.zip", names)
        inner = zipfile.ZipFile(io.BytesIO(z.read("gerbers_astable555.zip")))
        self.assertEqual(len(inner.namelist()), 8)


class Lab(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.c = build("astable555")[0]

    def test_frequency_matches_555_formula(self):
        r = simulate(self.c, 9.0)
        f, ft = measurement(r, "תדר נמדד"), measurement(r, "תדר מחושב")
        self.assertAlmostEqual(f, ft, delta=0.03 * ft)
        self.assertEqual(r["warnings"], [])

    def test_threshold_levels(self):
        r = simulate(self.c, 9.0)
        thr = r["series"]["THR"][len(r["t"]) // 2:]
        self.assertAlmostEqual(max(thr), 6.0, delta=0.25)   # 2/3 Vcc
        self.assertAlmostEqual(min(thr), 3.0, delta=0.25)   # 1/3 Vcc

    def test_design_range_has_no_warnings(self):
        for v in (5.0, 12.0):
            self.assertEqual(simulate(self.c, v)["warnings"], [], v)

    def test_faults_are_reported(self):
        self.assertFalse(simulate(self.c, -9.0)["ok"])
        msgs = " ".join(w["msg"] for w in simulate(self.c, 18.0)["warnings"])
        self.assertIn("16V", msgs)
        msgs = " ".join(w["msg"] for w in simulate(self.c, 9.0, {"R3": 100})["warnings"])
        self.assertIn("R3", msgs)

    def test_changing_c1_changes_frequency(self):
        r = simulate(self.c, 9.0, {"C1": 1e-6}, t_end=1.0)
        self.assertAlmostEqual(measurement(r, "תדר נמדד"), 7.035, delta=0.25)


if __name__ == "__main__":
    unittest.main()
