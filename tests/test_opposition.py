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
    def test_broader_topic_queue_includes_requested_phases_and_deduplicates_counties(self):
        phases = ("Operating", "Expanding", "Proposed", "Pre-proposal", "Development", "Cancelled", "Suspended", "Unknown")
        facilities = {str(i): {"id": str(i), "state": "OH", "county": "Test County", "phase": phase} for i, phase in enumerate(phases)}
        facilities["other"] = {"id": "other", "state": "MI", "county": "Test County", "phase": "Operating"}
        event = {"id": "a", "state": "OH", "jurisdiction": "Test", "counties": [{"key": "test"}, {"key": "test"}], "topicReview": None}
        complete = dict(event, id="b", topicReview={"outcome": "reviewed"})
        unresolved = dict(event, id="c", topicReview={"outcome": "unresolved"})
        pending = opposition.facility_topic_priorities([complete, unresolved, event], facilities)
        self.assertEqual([e["id"] for e, ids in pending], ["a", "c"])
        self.assertEqual(pending[0][1], ["0", "1", "2", "3", "4", "5"])
        self.assertEqual(opposition.facility_topic_priorities([dict(event, counties=[])], facilities), [])

    def test_supplemental_topic_source_requires_provenance_and_matching_action(self):
        import copy
        review = {
            "checkedAt": "2026-12-16", "outcome": "reviewed", "supportedIds": ["land"],
            "originalAssessments": [{"topic": "general", "outcome": "replaced by specific topics"}],
            "sources": [{"url": "https://example.org/meeting.pdf", "outcome": "reviewed",
                         "provenance": "Supplemental source", "actionMatch": "Signed resolution for the recorded meeting."}],
            "findings": [{"topic": "land", "basis": "Noise standards", "locator": "p. 2", "sourceIndexes": [0]}],
        }
        opposition.validate_topic_review(review, ["https://example.org/news"], ["general"])
        for field in ("provenance", "actionMatch"):
            invalid = copy.deepcopy(review)
            del invalid["sources"][0][field]
            with self.assertRaises(AssertionError):
                opposition.validate_topic_review(invalid, [], ["general"])
        for outcome in ("unavailable", "different action", "different jurisdiction"):
            invalid = copy.deepcopy(review)
            invalid["sources"][0]["outcome"] = outcome
            with self.assertRaises(AssertionError):
                opposition.validate_topic_review(invalid, [], ["general"])
        for index in (-1, 1):
            invalid = copy.deepcopy(review)
            invalid["findings"][0]["sourceIndexes"] = [index]
            with self.assertRaises(AssertionError):
                opposition.validate_topic_review(invalid, [], ["general"])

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

    def test_topic_import_preserves_codes_and_rejects_unknown_categories(self):
        actual = opposition.workbook_topics({"framing_tags": "Environmental|Grid_Energy|Environmental", "framing_subtags": "water|utility"})
        self.assertEqual(actual["ids"], ["environment", "energy"])
        self.assertEqual(actual["tags"], ["Environmental", "Grid_Energy"])
        self.assertEqual(actual["subtags"], ["water", "utility"])
        self.assertEqual(opposition.workbook_topics({})["ids"], [])
        with self.assertRaises(AssertionError):
            opposition.workbook_topics({"framing_tags": "unknown"})

    def test_url_queries_are_preserved_and_schemes_restricted(self):
        u = "https://example.org/a?ID=123&search=x;y"
        self.assertEqual(opposition.urls(u + " | javascript:alert(1)"), [u])
        self.assertNotEqual(opposition.url_key(u), opposition.url_key(u.replace("123", "456")))

    def test_dated_reviews_do_not_automatically_roll_forward(self):
        review = {"status": "Scheduled", "checkedAt": "2026-12-10", "effectiveDate": "2027-01-01", "endDate": "2027-12-31"}
        self.assertEqual(opposition.lifecycle({"statusReview": review}, "2027-01-02"), "Enacted; current status unverified")
        self.assertEqual(opposition.lifecycle({"statusReview": review}, "2028-01-01"), "Reported end date passed")
        active = dict(review, status="In effect at review", endDate="2026-12-16")
        self.assertEqual(opposition.lifecycle({"statusReview": active}, "2026-12-17"), "Reported end date passed")

    def test_priority_export_neutralizes_formulas(self):
        for value in ("=SUM(A1)", "  +1", "@SUM(A1)", "-1"):
            self.assertTrue(opposition.csv_safe(value).startswith("'"))
        self.assertEqual(opposition.csv_safe("County of Morgan"), "County of Morgan")


class PublishedResearch(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = json.loads((ROOT / "dist/opposition/data.json").read_text())
        cls.events = cls.data["events"]
        cls.by_id = {e["id"]: e for e in cls.events}
        # Historical checks inspect the preserved state at the end of each batch.
        cls.batch18_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-21-19"
                              else e for e in cls.events]
        cls.batch17_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-21-18"
                              else e for e in cls.batch18_events]
        cls.batch16_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-21-17"
                              else e for e in cls.batch17_events]
        cls.batch15_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-21-16"
                              else e for e in cls.batch16_events]
        cls.batch15_by_id = {e["id"]: e for e in cls.batch15_events}
        cls.batch14_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-21-15"
                              else e for e in cls.batch15_events]
        cls.batch14_by_id = {e["id"]: e for e in cls.batch14_events}
        cls.batch13_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-18-14"
                              else e for e in cls.batch14_events]
        cls.batch13_by_id = {e["id"]: e for e in cls.batch13_events}
        cls.batch12_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-18-13"
                              else e for e in cls.batch13_events]
        cls.batch12_by_id = {e["id"]: e for e in cls.batch12_events}
        cls.batch11_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-12"
                              else e for e in cls.batch12_events]
        cls.batch11_by_id = {e["id"]: e for e in cls.batch11_events}
        cls.batch10_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                              if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-11"
                              else e for e in cls.batch11_events]
        cls.batch10_by_id = {e["id"]: e for e in cls.batch10_events}
        cls.prior_events = [dict(e, topicReview=e["topicReview"]["previousReview"])
                            if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-10"
                            else e for e in cls.batch10_events]
        cls.prior_by_id = {e["id"]: e for e in cls.prior_events}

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
                self.assertIn(key, [f"{self.by_id[id]['state']}:{c['key']}" for c in self.by_id[id]["counties"]])
        for facility, ids in index["facilities"].items():
            self.assertIn(facility, self.data["facilities"])
            for id in ids:
                self.assertTrue(any(link["facilityId"] == facility for link in self.by_id[id]["facilityLinks"]))

    def test_status_corrections_preserve_original_claims(self):
        self.assertEqual(self.by_id["EVT_0786"]["reportedStatus"], "Enacted")
        self.assertEqual(self.by_id["EVT_0786"]["lifecycle"], "Proposed")
        for id in ("EVT_0120", "EVT_0392"):
            self.assertEqual(self.by_id[id]["lifecycle"], "Ended (source confirmed)")
        for id in ("EVT_0417", "EVT_0855"):
            self.assertNotIn("endDate", self.by_id[id]["statusReview"])
        link = self.by_id["EVT_0145"]["facilityLinks"][0]
        self.assertEqual(link["applicability"], "reported_exempt")
        self.assertEqual(self.by_id["EVT_0146"]["facilityLinks"], [])
        self.assertEqual(self.data["meta"]["statusReviewed"], 16)
        self.assertEqual(self.data["meta"]["inEffectReviewed"], 8)

    def test_topic_review_provenance_and_scope(self):
        reviewed = [e for e in self.events if e["topicReview"] and e["topicReview"]["outcome"] == "reviewed"]
        self.assertEqual(len(reviewed), 412)
        self.assertEqual(sum(bool(e["topicReview"]) for e in self.events), 416)
        self.assertEqual(self.data["meta"]["sourceChecked"], 17)
        self.assertEqual(self.data["meta"]["statusReviewed"], 16)
        for e in reviewed:
            self.assertTrue(any(f["state"] == e["state"] and opposition.county_key(f["county"]) in {c["key"] for c in e["counties"]} and f["phase"] in opposition.TOPIC_PRIORITY_PHASES for f in self.data["facilities"].values()))
            r = e["topicReview"]
            expected_date = "2026-12-18" if r.get("reviewBatch") == "2026-12-18-13" else "2026-12-17" if r.get("reviewBatch") in ("2026-12-17-08", "2026-12-17-09", "2026-12-17-10", "2026-12-17-11", "2026-12-17-12") else "2026-12-16" if r.get("reviewBatch") in ("2026-12-16-06", "2026-12-16-07") else "2026-12-15" if e["proposedFacilityCount"] == 1 else "2026-12-11"
            self.assertEqual(r["checkedAt"], expected_date)
            self.assertEqual({a["topic"] for a in r["originalAssessments"]}, set(e["workbookTopics"]["ids"]))
            for f in r["findings"]:
                self.assertTrue(f["basis"] and f["locator"])
                for i in f["sourceIndexes"]:
                    source = r["sources"][i]
                    self.assertEqual(source["outcome"], "reviewed")
                    if opposition.url_key(source["url"]) not in [opposition.url_key(u) for u in e["sources"]]:
                        self.assertEqual(source["provenance"], "Supplemental source")
                        self.assertTrue(source["actionMatch"])
        self.assertEqual(self.by_id["EVT_0819"]["topicReview"]["supportedIds"], ["land"])
        self.assertEqual(self.by_id["EVT_0811"]["topicReview"]["supportedIds"], ["land"])
        self.assertEqual(self.by_id["EVT_0147"]["topicReview"]["supportedIds"], ["energy", "land", "environment"])
        self.assertEqual(self.by_id["EVT_0147"]["topicReview"]["previousReview"]["outcome"], "unresolved")

    def test_second_topic_batch_covers_highest_remaining_priorities_without_inference(self):
        # Every record in the >=4 Proposed cohort has an attempt, including failures.
        cohort = [e for e in self.prior_events if e["proposedFacilityCount"] >= 4]
        self.assertEqual(len(cohort), 36)
        self.assertTrue(all(e["topicReview"] for e in cohort))
        self.assertEqual(self.prior_by_id["EVT_0723"]["topicReview"]["supportedIds"], ["land"])
        self.assertEqual(self.prior_by_id["EVT_0127"]["topicReview"]["supportedIds"], ["land"])
        self.assertIn("energy", self.prior_by_id["EVT_0128"]["topicReview"]["supportedIds"])
        self.assertNotIn("energy", self.prior_by_id["EVT_0108"]["topicReview"]["supportedIds"])
        inconclusive = self.prior_by_id["EVT_0027"]["topicReview"]
        self.assertEqual(inconclusive["outcome"], "unresolved")
        self.assertEqual(inconclusive["sources"][0]["outcome"], "reviewed")
        self.assertEqual(inconclusive["unresolvedReason"], "insufficient_topic_evidence")
        self.assertEqual(inconclusive["supportedIds"], [])

    def test_third_topic_batch_covers_three_proposal_counties_and_separate_actions(self):
        cohort = [e for e in self.prior_events if e["proposedFacilityCount"] == 3]
        self.assertEqual(len(cohort), 38)
        self.assertTrue(all(e["topicReview"].get("reviewBatch") in ("2026-12-11-03", "2026-12-16-06", "2026-12-16-07", "2026-12-17-08") for e in cohort))
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in cohort), 37)
        unresolved = {e["id"] for e in cohort if e["topicReview"]["outcome"] == "unresolved"}
        self.assertEqual(unresolved, {"EVT_0584"})
        # Exempt projects, successor ordinances and neighboring jurisdictions
        # cannot supply topics to the earlier or differently scoped action.
        for id in ("EVT_0145", "EVT_0415", "EVT_0682", "EVT_0732"):
            self.assertEqual(self.prior_by_id[id]["topicReview"]["supportedIds"], ["land"])
        self.assertNotIn("cost", self.prior_by_id["EVT_0132"]["topicReview"]["supportedIds"])
        self.assertIn("cost", self.prior_by_id["EVT_0133"]["topicReview"]["supportedIds"])
        self.assertNotIn("process", self.prior_by_id["EVT_0133"]["topicReview"]["supportedIds"])
        self.assertIn("process", self.prior_by_id["EVT_0772"]["topicReview"]["supportedIds"])
        self.assertNotIn("cost", self.prior_by_id["EVT_0772"]["topicReview"]["supportedIds"])
        self.assertNotIn("cost", self.prior_by_id["EVT_0393"]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0405"]["topicReview"]["supportedIds"], ["environment"])
        self.assertIn("Hampton row", self.prior_by_id["EVT_0136"]["topicReview"]["findings"][0]["locator"])

    def test_fourth_topic_batch_covers_two_proposal_counties_without_cross_action_tags(self):
        cohort = [e for e in self.prior_events if e["proposedFacilityCount"] == 2]
        self.assertEqual(len(cohort), 68)
        self.assertTrue(all(e["topicReview"].get("reviewBatch") in ("2026-12-11-04", "2026-12-16-06", "2026-12-16-07", "2026-12-17-08") for e in cohort))
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in cohort), 67)
        unresolved = {e["id"] for e in cohort if e["topicReview"]["outcome"] == "unresolved"}
        self.assertEqual(unresolved, {"EVT_0408"})
        # Later rules and neighboring jurisdictions cannot supply an earlier action's tags.
        self.assertIn("environment", self.prior_by_id["EVT_0266"]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0265"]["topicReview"]["sources"][1]["outcome"], "different action")
        self.assertEqual(self.prior_by_id["EVT_0408"]["topicReview"]["sources"][2]["outcome"], "different action")
        self.assertFalse(any("govocal" in s["url"] for s in self.prior_by_id["EVT_0446"]["topicReview"]["sources"]))
        self.assertEqual(self.prior_by_id["EVT_0344"]["topicReview"]["supportedIds"], ["land"])
        for id in ("EVT_0378", "EVT_0392", "EVT_0399", "EVT_0416", "EVT_0417", "EVT_0439"):
            self.assertNotIn("energy", self.prior_by_id[id]["topicReview"]["supportedIds"])
        self.assertIn("process", self.prior_by_id["EVT_0417"]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0544"]["topicReview"]["supportedIds"], ["land"])
        self.assertEqual(self.prior_by_id["EVT_0349"]["topicReview"]["sources"][1]["outcome"], "different action")

    def test_topic_queue_uses_only_proposed_facilities(self):
        import csv
        with (ROOT / "dist/opposition/topic-review-priorities.csv").open() as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 283)
        counts = [int(r["proposed_facility_count"]) for r in rows]
        self.assertEqual(counts, sorted(counts, reverse=True))
        self.assertEqual(rows[0]["event_id"], "EVT_0818")
        self.assertEqual(counts[0], 65)
        self.assertTrue(all(e["topicReview"] for e in self.events if e["proposedFacilityCount"] > 0))
        for e in self.events:
            self.assertEqual(e["proposedFacilityCount"], len(set(e["proposedFacilityIds"])))
            self.assertEqual(e["proposedFacilityIds"], [id for id in e["pipelineFacilityIds"] if self.data["facilities"][id]["phase"] == "Proposed"])

    def test_fifth_topic_batch_covers_one_proposal_counties_and_preserves_scope(self):
        cohort = [e for e in self.prior_events if e["proposedFacilityCount"] == 1]
        self.assertEqual(len(cohort), 141)
        self.assertTrue(all(e["topicReview"].get("reviewBatch") in ("2026-12-15-05", "2026-12-16-06", "2026-12-16-07", "2026-12-17-08") for e in cohort))
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in cohort), 134)
        unresolved = [e["topicReview"] for e in cohort if e["topicReview"]["outcome"] == "unresolved"]
        self.assertEqual(sum(r["unresolvedReason"] == "source_unavailable" for r in unresolved), 2)
        self.assertEqual(sum(r["unresolvedReason"] == "insufficient_topic_evidence" for r in unresolved), 5)
        # Similar jurisdiction names do not transfer city evidence to townships.
        for id in ("EVT_0601", "EVT_0625"):
            self.assertEqual(self.prior_by_id[id]["topicReview"]["sources"][0]["outcome"], "different jurisdiction")
            self.assertTrue(all(0 not in f["sourceIndexes"] for f in self.prior_by_id[id]["topicReview"]["findings"]))
        self.assertEqual(self.prior_by_id["EVT_0625"]["topicReview"]["supportedIds"], ["energy"])
        # Later rules do not establish topics for an earlier pause.
        self.assertEqual(self.prior_by_id["EVT_0134"]["topicReview"]["supportedIds"], ["land"])
        self.assertEqual(self.prior_by_id["EVT_0135"]["topicReview"]["supportedIds"], ["land", "environment"])
        self.assertEqual(self.prior_by_id["EVT_0152"]["topicReview"]["supportedIds"], ["land"])
        self.assertIn("energy", self.prior_by_id["EVT_0153"]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0794"]["topicReview"]["supportedIds"], ["land"])
        # Generator noise, size thresholds and general utilities are not grid concerns.
        for id in ("EVT_0222", "EVT_0310", "EVT_0685", "EVT_0780"):
            self.assertNotIn("energy", self.prior_by_id[id]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0634"]["topicReview"]["supportedIds"], ["land"])
        self.assertNotIn("process", self.prior_by_id["EVT_0577"]["topicReview"]["supportedIds"])
        self.assertTrue(all("smithfieldtownship" not in s["url"] for s in self.prior_by_id["EVT_0717"]["topicReview"]["sources"]))

    def test_recheck_batch_resolves_evidence_without_transferring_unrelated_topics(self):
        batch = [e for e in self.prior_events if e["topicReview"] and e["topicReview"].get("previousReview") and e["topicReview"].get("reviewBatch") in ("2026-12-16-06", "2026-12-16-07", "2026-12-17-08")]
        self.assertEqual(len(batch), 45)
        self.assertTrue(all(e["topicReview"]["previousReview"]["outcome"] == "unresolved" for e in batch))
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in batch), 35)
        self.assertNotIn("cost", self.prior_by_id["EVT_0463"]["topicReview"]["supportedIds"])
        self.assertNotIn("energy", self.prior_by_id["EVT_0413"]["topicReview"]["supportedIds"])
        self.assertNotIn("energy", self.prior_by_id["EVT_0022"]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0608"]["topicReview"]["sources"][1]["outcome"], "different action")
        self.assertIn("process", self.prior_by_id["EVT_0485"]["topicReview"]["supportedIds"])
        self.assertEqual(self.prior_by_id["EVT_0568"]["topicReview"]["supportedIds"], ["land"])
        self.assertNotIn("energy", self.prior_by_id["EVT_0473"]["topicReview"]["supportedIds"])
        self.assertNotIn("process", self.prior_by_id["EVT_0482"]["topicReview"]["supportedIds"])
        import csv
        with (ROOT / "dist/opposition/topic-review-priorities.csv").open() as handle:
            row = next(r for r in csv.DictReader(handle) if r["event_id"] == "EVT_0147")
        extra = self.prior_by_id["EVT_0147"]["topicReview"]["sources"][-1]
        self.assertIn(extra["url"], row["topic_review_source_urls"])
        self.assertNotIn(extra["url"], row["original_source_urls"])
        self.assertIn(extra["actionMatch"], row["topic_review_source_provenance"])

    def test_broader_pending_export_preserves_phase_scope_and_priority(self):
        import csv
        with (ROOT / "dist/opposition/topic-review-facility-priorities.csv").open() as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 4)
        self.assertEqual(sum(r["topic_review_outcome"] == "not reviewed" for r in rows), 0)
        self.assertEqual(sum(r["topic_review_outcome"] == "unresolved" for r in rows), 4)
        self.assertEqual([int(r["priority"]) for r in rows], list(range(1, 5)))
        expected = opposition.facility_topic_priorities(self.events, self.data["facilities"])
        self.assertEqual([r["event_id"] for r in rows], [e["id"] for e, ids in expected])
        for row, (e, ids) in zip(rows, expected):
            self.assertEqual(int(row["qualifying_facility_count"]), len(ids))
            self.assertEqual(row["qualifying_facility_ids"].split(" | "), ids)
            self.assertEqual(row["included_phases"].split(" | "), list(opposition.TOPIC_PRIORITY_PHASES))
            if row["topic_review_outcome"] == "not reviewed":
                self.assertLessEqual(len(ids), 2)
        self.assertEqual(rows[0]["event_id"], "EVT_0624")
        self.assertEqual(int(rows[0]["qualifying_facility_count"]), 11)

    def test_expanded_batch_keeps_unrelated_material_out_of_supported_topics(self):
        batch = [e for e in self.prior_events if e["topicReview"] and e["topicReview"].get("reviewBatch") == "2026-12-17-08"]
        self.assertEqual(len(batch), 20)
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in batch), 8)
        self.assertEqual(sum(bool(e["topicReview"].get("previousReview")) for e in batch), 12)
        for id in ("EVT_0624", "EVT_0647"):
            self.assertEqual(self.prior_by_id[id]["topicReview"]["supportedIds"], [])
        self.assertEqual(self.prior_by_id["EVT_0568"]["topicReview"]["supportedIds"], ["land"])
        ravenna = self.prior_by_id["EVT_0625"]["topicReview"]
        self.assertEqual(ravenna["supportedIds"], ["energy"])
        self.assertIn("April 14", ravenna["findings"][0]["locator"])
        self.assertIn("/download/4233/", ravenna["sources"][ravenna["findings"][0]["sourceIndexes"][0]]["url"])
        tonawanda = self.prior_by_id["EVT_0578"]["topicReview"]
        self.assertEqual(tonawanda["supportedIds"], ["land", "process"])
        self.assertIn("NDA subtag is not substantiated", tonawanda["scopeNote"])
        self.assertNotIn("process", self.prior_by_id["EVT_0656"]["topicReview"]["supportedIds"])
        self.assertIn("unsigned redlined draft", self.prior_by_id["EVT_0656"]["topicReview"]["scopeNote"])

    def test_all_qualifying_facility_counties_have_topic_review_attempts(self):
        all_candidates = opposition.facility_topic_priorities(
            [dict(e, topicReview=None) for e in self.events], self.data["facilities"]
        )
        self.assertEqual(len(all_candidates), 416)
        self.assertTrue(all(self.by_id[e["id"]]["topicReview"] for e, ids in all_candidates))
        batch = [e for e in self.prior_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-09"]
        self.assertEqual(len(batch), 125)
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in batch), 107)
        counts = {e["id"]: len(ids) for e, ids in all_candidates}
        self.assertEqual(sum(counts[e["id"]] == 2 for e in batch), 33)
        self.assertEqual(sum(counts[e["id"]] == 1 for e in batch), 92)
        self.assertTrue(all(e["proposedFacilityCount"] == 0 for e in batch))
        for e in batch:
            review = e["topicReview"]
            opposition.validate_topic_review(review, e["sources"], e["workbookTopics"]["ids"])
            if review["outcome"] == "unresolved":
                self.assertEqual(review["supportedIds"], [])
                self.assertTrue(review["followUp"] and review["unresolvedReason"])
        # Do not transfer later actions, unrelated agenda items or URL labels.
        self.assertEqual(self.prior_by_id["EVT_0610"]["topicReview"]["outcome"], "unresolved")
        self.assertNotIn("process", self.by_id["EVT_0859"]["topicReview"]["supportedIds"])
        self.assertEqual(self.by_id["EVT_0872"]["topicReview"]["supportedIds"], ["process"])
        self.assertEqual(self.by_id["EVT_0843"]["topicReview"]["supportedIds"], ["process"])

    def test_batch10_rechecks_all_30_and_preserves_history_and_evidence_boundaries(self):
        batch = [e for e in self.batch10_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-10"]
        self.assertEqual(len(batch), 30)
        self.assertTrue(all(e["topicReview"]["previousReview"]["outcome"] == "unresolved" for e in batch))
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in batch), 13)
        unresolved = [e["topicReview"] for e in batch if e["topicReview"]["outcome"] == "unresolved"]
        self.assertEqual(sum(r["unresolvedReason"] == "source_unavailable" for r in unresolved), 2)
        self.assertEqual(sum(r["unresolvedReason"] == "insufficient_topic_evidence" for r in unresolved), 15)
        for e in batch:
            opposition.validate_topic_review(e["topicReview"], e["sources"], e["workbookTopics"]["ids"])
        # Recovered specific recitals resolve topics; definitions and generic study clauses do not.
        self.assertEqual(self.batch10_by_id["EVT_0027"]["topicReview"]["supportedIds"], ["land"])
        self.assertEqual(self.batch10_by_id["EVT_0408"]["topicReview"]["supportedIds"], ["land", "environment"])
        self.assertEqual(self.batch10_by_id["EVT_0549"]["topicReview"]["supportedIds"], ["energy", "land", "cost", "environment"])
        self.assertEqual(self.batch10_by_id["EVT_0584"]["topicReview"]["supportedIds"], [])
        self.assertEqual(self.batch10_by_id["EVT_0389"]["topicReview"]["supportedIds"], [])
        # Norton cannot inherit Jerome's water/cost claims; Jerome's own amendment supports buffering only.
        self.assertEqual(self.batch10_by_id["EVT_0617"]["topicReview"]["supportedIds"], ["land"])
        jerome = self.batch10_by_id["EVT_0605"]["topicReview"]
        self.assertEqual(jerome["supportedIds"], ["land"])
        self.assertEqual(jerome["findings"][0]["sourceIndexes"], [1])
        self.assertIn("archival", jerome["sources"][1]["type"])
        self.assertEqual(self.batch10_by_id["EVT_0742"]["topicReview"]["sources"][2]["outcome"], "different action")

    def test_batch11_covers_all_17_and_keeps_source_limits_visible(self):
        batch = [e for e in self.batch11_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-11"]
        expected = {e["id"] for e in self.batch10_events if (e["topicReview"] or {}).get("outcome") == "unresolved"}
        self.assertEqual({e["id"] for e in batch}, expected)
        self.assertEqual(len(batch), 17)
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in batch), 6)
        for e in batch:
            review = e["topicReview"]
            self.assertEqual(review["previousReview"], self.batch10_by_id[e["id"]]["topicReview"])
            opposition.validate_topic_review(review, e["sources"], e["workbookTopics"]["ids"])
            if review["outcome"] == "unresolved":
                self.assertEqual(review["supportedIds"], [])
                self.assertEqual(review["unresolvedReason"], "insufficient_topic_evidence")
        self.assertEqual(self.batch11_by_id["EVT_0610"]["topicReview"]["supportedIds"], ["land"])
        for id in ("EVT_0233", "EVT_0438"):
            self.assertEqual(self.batch11_by_id[id]["topicReview"]["supportedIds"], ["land", "process"])
        self.assertEqual(self.batch11_by_id["EVT_0322"]["topicReview"]["supportedIds"], ["environment", "process"])
        oshtemo = self.batch11_by_id["EVT_0389"]["topicReview"]
        self.assertEqual(oshtemo["supportedIds"], ["cost", "environment"])
        self.assertIn("Index-preserved", oshtemo["sources"][0]["type"])
        self.assertIn("no visual comparison", oshtemo["scopeNote"])
        self.assertEqual(oshtemo["sources"][1]["outcome"], "unavailable")
        shawnee = self.batch11_by_id["EVT_0628"]["topicReview"]
        self.assertEqual(shawnee["supportedIds"], ["process"])
        self.assertIn("deny", shawnee["findings"][0]["basis"])
        for id in ("EVT_0584", "EVT_0623", "EVT_0626", "EVT_0239", "EVT_0742"):
            self.assertEqual(self.batch11_by_id[id]["topicReview"]["supportedIds"], [])

    def test_batch12_preserves_all_11_attempts_and_specific_evidence_boundaries(self):
        batch = [e for e in self.batch12_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-17-12"]
        expected = {e["id"] for e in self.batch11_events if (e["topicReview"] or {}).get("outcome") == "unresolved"}
        self.assertEqual({e["id"] for e in batch}, expected)
        self.assertEqual(len(batch), 11)
        self.assertEqual(sum(e["topicReview"]["outcome"] == "reviewed" for e in batch), 6)
        for e in batch:
            review = e["topicReview"]
            self.assertEqual(review["previousReview"], self.batch11_by_id[e["id"]]["topicReview"])
            opposition.validate_topic_review(review, e["sources"], e["workbookTopics"]["ids"])
            if review["outcome"] == "unresolved":
                self.assertEqual(review["supportedIds"], [])
                self.assertEqual(review["unresolvedReason"], "insufficient_topic_evidence")
        canton = self.batch12_by_id["EVT_0584"]["topicReview"]
        self.assertEqual(canton["supportedIds"], ["energy", "land", "cost", "environment", "process"])
        self.assertTrue(all("automatic transcript" in s["type"] for s in canton["sources"]))
        # Caption recovery alone is not a supported topic; the discussion remains generic.
        self.assertEqual(self.batch12_by_id["EVT_0623"]["topicReview"]["supportedIds"], [])
        # County annexation process evidence does not validate the workbook's costs/land tags.
        self.assertEqual(self.batch12_by_id["EVT_0239"]["topicReview"]["supportedIds"], ["process"])
        # A high-water-use definition alone does not establish an environmental objection.
        self.assertEqual(self.batch12_by_id["EVT_0412"]["topicReview"]["supportedIds"], ["energy", "land"])
        self.assertEqual(self.batch12_by_id["EVT_0412"]["eventDate"], "2026-01-26")
        self.assertEqual(self.batch12_by_id["EVT_0257"]["topicReview"]["supportedIds"], ["cost", "environment"])
        self.assertIn("not verified", self.batch12_by_id["EVT_0828"]["topicReview"]["scopeNote"])
        self.assertEqual(self.batch12_by_id["EVT_0614"]["topicReview"]["supportedIds"], [])

    def test_batch13_preserves_five_reviews_and_distinguishes_richfield_sources(self):
        batch = [e for e in self.batch13_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-18-13"]
        expected = {e["id"] for e in self.batch12_events if (e["topicReview"] or {}).get("outcome") == "unresolved"}
        self.assertEqual({e["id"] for e in batch}, expected)
        self.assertEqual(len(batch), 5)
        for e in batch:
            review = e["topicReview"]
            self.assertEqual(review["previousReview"], self.batch12_by_id[e["id"]]["topicReview"])
            opposition.validate_topic_review(review, e["sources"], e["workbookTopics"]["ids"])
            if e["id"] != "EVT_0626":
                self.assertEqual(review["outcome"], "unresolved")
                self.assertEqual(review["supportedIds"], [])
                self.assertEqual(review["findings"], [])
        richfield = self.batch13_by_id["EVT_0626"]["topicReview"]
        self.assertEqual(richfield["outcome"], "reviewed")
        self.assertEqual(richfield["supportedIds"], ["energy", "land", "environment"])
        for finding in richfield["findings"]:
            sources = [richfield["sources"][i] for i in finding["sourceIndexes"]]
            expected_host = "www.richfieldvillageohio.org" if finding["topic"] == "environment" else "www.scriptype.com"
            self.assertTrue(all(urlsplit(source["url"]).hostname == expected_host for source in sources))
        self.assertIn("not a reconstruction of the March 3 adoption debate", richfield["scopeNote"])
        self.assertIn("not reproduced in the shorter official council minutes", richfield["scopeNote"])

    def test_batch14_keeps_unresolved_evidence_separate_and_preserves_prior_reviews(self):
        batch = [e for e in self.batch14_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-18-14"]
        expected = {e["id"] for e in self.batch13_events if (e["topicReview"] or {}).get("outcome") == "unresolved"}
        self.assertEqual({e["id"] for e in batch}, expected)
        self.assertEqual(expected, {"EVT_0624", "EVT_0623", "EVT_0642", "EVT_0614"})
        for e in batch:
            review = e["topicReview"]
            self.assertEqual(review["previousReview"], self.batch13_by_id[e["id"]]["topicReview"])
            self.assertEqual(review["outcome"], "unresolved")
            self.assertEqual(review["supportedIds"], [])
            self.assertEqual(review["findings"], [])
            self.assertTrue(all(a["outcome"] == "unresolved" for a in review["originalAssessments"]))
            opposition.validate_topic_review(review, e["sources"], e["workbookTopics"]["ids"])
        plain = self.batch14_by_id["EVT_0623"]["topicReview"]
        other_township = [source for source in plain["sources"] if urlsplit(source["url"]).hostname == "www.news5cleveland.com"]
        self.assertEqual(len(other_township), 1)
        self.assertEqual(other_township[0]["outcome"], "different jurisdiction")
        self.assertTrue(any(source["outcome"] == "source unavailable" for source in self.batch14_by_id["EVT_0624"]["topicReview"]["sources"]))

    def test_batch15_custodian_checks_do_not_become_supported_topics(self):
        expected = {"EVT_0624", "EVT_0623", "EVT_0642", "EVT_0614"}
        batch = [e for e in self.batch15_events if (e["topicReview"] or {}).get("reviewBatch") == "2026-12-21-15"]
        self.assertEqual({e["id"] for e in batch}, expected)
        self.assertEqual(self.data["meta"]["topicsReviewedAt"], "2026-12-21")
        for e in batch:
            r = e["topicReview"]
            self.assertEqual(r["previousReview"], self.batch14_by_id[e["id"]]["topicReview"])
            self.assertEqual(r["outcome"], "unresolved")
            self.assertEqual(r["supportedIds"], [])
            self.assertEqual(r["findings"], [])
            self.assertIn("No request has been sent", r["followUp"])
            opposition.validate_topic_review(r, e["sources"], e["workbookTopics"]["ids"])

    def test_pipeline_counts_and_priority_queue(self):
        import csv
        with (ROOT / "dist/opposition/review-priorities.csv").open() as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 595)
        counts = [int(r["pipeline_facility_count"]) for r in rows]
        self.assertEqual(counts, sorted(counts, reverse=True))
        for e in self.events:
            self.assertEqual(e["pipelineFacilityCount"], len(set(e["pipelineFacilityIds"])))
            for id in e["pipelineFacilityIds"]:
                self.assertIn(self.data["facilities"][id]["phase"], ("Proposed", "Development"))


if __name__ == "__main__":
    unittest.main()
