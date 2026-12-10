"""Check county geography joins and the jurisdiction/context distinction."""
import json
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_opposition_counties import scope_for


class CountyMap(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / "dist/opposition/counties.json").read_text())
        cls.counties = {c["id"]: c for c in cls.data["counties"]}
        cls.events = {e["id"]: e for e in json.loads((ROOT / "dist/opposition/data.json").read_text())["events"]}

    def test_complete_display_geography(self):
        self.assertEqual(len(self.counties), 3144)
        self.assertEqual(len(self.counties), len(self.data["counties"]))
        self.assertEqual(len({c["state"] for c in self.counties.values()}), 51)
        for c in self.counties.values():
            self.assertEqual(len(c["id"]), 5)
            self.assertTrue(c["path"].startswith("M") and c["path"].endswith("Z"))
            self.assertTrue(all(math.isfinite(n) for n in c["bbox"]))
            self.assertLess(c["bbox"][0], c["bbox"][2])
            self.assertLess(c["bbox"][1], c["bbox"][3])
        self.assertEqual(self.counties["11001"]["state"], "DC")
        self.assertEqual(self.counties["15001"]["state"], "HI")
        self.assertEqual(self.counties["02020"]["state"], "AK")

    def test_joins_match_state_and_county_and_account_for_all_records(self):
        mapped = self.data["eventAssociations"]
        unmapped = self.data["meta"]["unmappedEventIds"]
        self.assertFalse(set(mapped) & set(unmapped))
        self.assertEqual(set(mapped) | set(unmapped), set(self.events))
        for id, join in mapped.items():
            e, c = self.events[id], self.counties[join["countyId"]]
            self.assertEqual((e["state"], e["countyKey"]), (c["state"], c["key"]))
            self.assertEqual(join["scope"], scope_for(e, c))
        self.assertNotEqual(self.counties["29189"]["key"], self.counties["29510"]["key"])

    def test_municipal_and_utility_records_do_not_imply_county_authority(self):
        for id in ("EVT_0003", "EVT_0146", "EVT_0417"):
            self.assertEqual(self.data["eventAssociations"][id]["scope"], "local")
        county = {"name": "Morgan County", "shortName": "Morgan"}
        self.assertEqual(scope_for({"jurisdiction": "Morgan County"}, county), "county")
        self.assertEqual(scope_for({"jurisdiction": "County of Morgan"}, county), "county")
        self.assertEqual(scope_for({"jurisdiction": "Decatur"}, county), "local")


if __name__ == "__main__":
    unittest.main()
