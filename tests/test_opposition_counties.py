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
        statewide = set(self.data["meta"]["statewideEventIds"])
        self.assertFalse(statewide & (set(mapped) | set(unmapped)))
        self.assertEqual(set(mapped) | set(unmapped) | statewide, set(self.events))
        for id, joins in mapped.items():
            e = self.events[id]
            for join in joins:
                c = self.counties[join["countyId"]]
                self.assertEqual(e["state"], c["state"])
                self.assertIn(c["key"], [x["key"] for x in e["counties"]])
                self.assertEqual(join["scope"], scope_for(e, c))
        self.assertNotEqual(self.counties["29189"]["key"], self.counties["29510"]["key"])

    def test_municipal_and_utility_records_do_not_imply_county_authority(self):
        for id in ("EVT_0003", "EVT_0146", "EVT_0417"):
            self.assertEqual(self.data["eventAssociations"][id][0]["scope"], "local")
        county = {"name": "Morgan County", "shortName": "Morgan"}
        self.assertEqual(scope_for({"jurisdiction": "Morgan County"}, county), "county")
        self.assertEqual(scope_for({"jurisdiction": "County of Morgan"}, county), "county")
        self.assertEqual(scope_for({"jurisdiction": "Decatur"}, county), "local")

    def test_all_42_targeted_locations_resolved_without_inventing_county_scope(self):
        reviewed = json.loads((ROOT / "scripts/opposition-geography-reviewed.json").read_text())["records"]
        self.assertEqual(len(reviewed), 42)
        self.assertEqual(sum(bool(r["counties"]) for r in reviewed.values()), 39)
        self.assertFalse(set(reviewed) & set(self.data["meta"]["unmappedEventIds"]))
        for id, expected in (("EVT_0056", {"08001", "08059"}), ("EVT_0497", {"37063", "37183"})):
            joins = self.data["eventAssociations"][id]
            self.assertEqual({j["countyId"] for j in joins}, expected)
            self.assertTrue(all(j["scope"] == "local" for j in joins))
        self.assertEqual(reviewed["EVT_0855"]["counties"][0]["id"], "55009")
        self.assertIn("town", reviewed["EVT_0585"]["matchedName"].lower())


if __name__ == "__main__":
    unittest.main()
