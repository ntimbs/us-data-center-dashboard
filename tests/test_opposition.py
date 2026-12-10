"""Regression checks for consequential research joins and date semantics."""
import importlib.util
import json
from pathlib import Path
import unittest
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("opposition", ROOT / "scripts/build_opposition.py")
opposition = importlib.util.module_from_spec(spec)
spec.loader.exec_module(opposition)


class ImportRules(unittest.TestCase):
    def test_successor_does_not_inherit_prior_moratorium_dates(self):
        event = {"jurisdiction": "Griffin", "state": "GA", "event_type": "Zoning restriction", "event_date": "2026-05-26"}
        earlier = {"jurisdiction": "Griffin", "state": "GA", "action": "Moratorium", "date_enacted": "2026-01-13"}
        self.assertFalse(opposition.same_action(event, earlier))
        self.assertFalse(opposition.same_action(dict(event, event_date=None), dict(earlier, date_enacted=None)))
        self.assertTrue(opposition.same_action(event, dict(earlier, action="Protective ordinance/zoning restriction", date_enacted="2026-05-26")))

    def test_enacted_does_not_establish_active(self):
        self.assertEqual(opposition.lifecycle({"reportedStatus": "Enacted"}, "2026-12-10"), "Enacted; current status unverified")
        self.assertEqual(opposition.lifecycle({"reportedStatus": "Enacted", "effectiveDate": "2027-01-01"}, "2026-12-10"), "Scheduled")
        self.assertEqual(opposition.lifecycle({"reportedStatus": "Defeated", "effectiveDate": "2027-01-01"}, "2026-12-10"), "Defeated")

    def test_url_queries_are_preserved_and_schemes_restricted(self):
        u = "https://example.org/a?ID=123&search=x;y"
        self.assertEqual(opposition.urls(u + " | javascript:alert(1)"), [u])
        self.assertNotEqual(opposition.url_key(u), opposition.url_key(u.replace("123", "456")))


class PublishedResearch(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / "dist/opposition/data.json").read_text())
        cls.events = cls.data["events"]
        cls.by_id = {e["id"]: e for e in cls.events}

    def test_records_provenance_and_excluded_fields(self):
        self.assertEqual(len(self.events), 879)
        self.assertEqual(len(self.by_id), 879)
        self.assertEqual(sum(e["candidateAddition"] for e in self.events), 98)
        for e in self.events:
            self.assertTrue(e["sources"])
            for url in e["sources"] + e["reviewSources"]:
                self.assertIn(urlsplit(url).scheme, ("http", "https"))
            self.assertGreater(e["sourceRow"], 1)
            self.assertFalse(any(k in e for k in ("intensity_total", "involved_groups", "target_project_name", "framing_tags")))
            if e["concerns"] or e["facilityLinks"]:
                self.assertTrue(e["reviewedAt"] and e["reviewScope"] and e["reviewSources"])

    def test_false_project_labels_removed(self):
        for id in ("EVT_0048", "EVT_0132", "EVT_0133", "EVT_0146", "EVT_0665"):
            self.assertEqual(self.by_id[id]["facilityLinks"], [])
        reviewed = self.by_id["EVT_0417"]
        self.assertEqual(reviewed["facilityLinks"][0]["facilityId"], "dc_9b8142c8c671")
        self.assertEqual(reviewed["county"], "Washtenaw County")
        self.assertEqual(self.by_id["EVT_0146"]["lifecycle"], "Scheduled")
        self.assertEqual(self.by_id["EVT_0146"]["dateBasis"], "Reported effective date, not adoption date")

    def test_facility_and_county_indexes_have_no_duplicate_counts(self):
        index = json.loads((ROOT / "dist/opposition/facility-index.json").read_text())
        for key, ids in index["counties"].items():
            self.assertEqual(len(ids), len(set(ids)))
            for id in ids:
                self.assertEqual(key, f"{self.by_id[id]['state']}:{self.by_id[id]['countyKey']}")
        for facility, ids in index["facilities"].items():
            self.assertIn(facility, self.data["facilities"])
            for id in ids:
                self.assertTrue(any(link["facilityId"] == facility for link in self.by_id[id]["facilityLinks"]))


if __name__ == "__main__":
    unittest.main()
