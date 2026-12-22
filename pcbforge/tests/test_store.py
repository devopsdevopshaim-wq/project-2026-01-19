"""Saved designs: no count limit, backup/restore, recovery from a damaged designs.json."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ["PCBFORGE_HOME"] = tempfile.mkdtemp()

from pcbforge import store, project as P  # noqa: E402


def fake(i):
    return {"id": f"d{i:04d}", "template": "indicator", "params": {"vin": 5.0}, "text": f"#{i}", "title": f"t{i}"}


class Store(unittest.TestCase):
    def setUp(self):
        store.save("designs.json", [])

    def test_no_limit(self):
        for i in range(70):
            P._save_design(fake(i))
        self.assertEqual(len(store.load("designs.json", [])), 70)
        r = P.create(template="indicator", params={"vin": 5.0})
        self.assertTrue(r["ok"])
        self.assertEqual(len(store.load("designs.json", [])), 71)

    def test_backup_restore(self):
        for i in range(5):
            P._save_design(fake(i))
        b = P.backup_data()
        self.assertEqual(b["kind"], P.BACKUP_KIND)
        self.assertNotIn("settings", b)
        store.save("designs.json", [fake(0)])
        b["designs"].append({"id": "bad", "template": "nope"})
        r = P.restore(b)
        self.assertEqual((r["added"], r["skipped"], r["invalid"], r["total"]), (4, 1, 1, 5))
        self.assertFalse(P.restore({"designs": []})["ok"])

    def test_damaged_file_recovered_from_bak(self):
        P._save_design(fake(1))
        P._save_design(fake(2))
        path = os.path.join(store.data_dir(), "designs.json")
        with open(path, "w", encoding="utf-8") as f:
            f.write('[{"id": "d00')          # cut off mid-write
        got = store.load("designs.json", [])
        self.assertEqual([d["id"] for d in got], ["d0001"])   # the previous good version
        self.assertTrue(any(n.startswith("designs.json.damaged-") for n in os.listdir(store.data_dir())))


if __name__ == "__main__":
    unittest.main()
