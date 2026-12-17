"""Import NSI opposition research without treating inferred labels as verified evidence.

Requires openpyxl only when importing the workbook. Existing geographic context
is read from the local October 8 GeoPackage. Public output is reproducible from
these inputs and the explicit, source-backed review overrides.
"""
import argparse
import csv
from collections import Counter, defaultdict
from datetime import date, datetime
import hashlib
import json
from pathlib import Path
import re
import sqlite3
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1]
CONTEXT = SITE.parent / "Local Opposition/US Opposition Layer/Layer 08 Local Opposition/US_Data_Centers_Local_Opposition.gpkg"
TOPICS = [
    {"id": "energy", "label": "Energy & grid", "sourceTag": "Grid_Energy", "color": "#60b7df"},
    {"id": "land", "label": "Land use & noise", "sourceTag": "Land_Use_Noise", "color": "#d6ad65"},
    {"id": "cost", "label": "Costs & taxes", "sourceTag": "Financial_Tax", "color": "#dc8b9c"},
    {"id": "environment", "label": "Environment & water", "sourceTag": "Environmental", "color": "#58c3a5"},
    {"id": "process", "label": "Government process", "sourceTag": "Governance_Transparency", "color": "#ad9cdd"},
    {"id": "general", "label": "General rules", "sourceTag": "General_Regulatory", "color": "#728699"},
]


def workbook_topics(raw):
    tags = list(dict.fromkeys(t.strip() for t in (raw.get("framing_tags") or "").split("|") if t.strip()))
    by_tag = {t["sourceTag"]: t["id"] for t in TOPICS}
    assert set(tags) <= set(by_tag), f"Unknown topic tags: {set(tags) - set(by_tag)}"
    return {"ids": [by_tag[t] for t in tags], "tags": tags,
            "subtags": list(dict.fromkeys(t.strip() for t in (raw.get("framing_subtags") or "").split("|") if t.strip())),
            "basis": "Workbook classification; not independently verified"}


def norm(value):
    return re.sub(r"[^a-z0-9]", "", str(value or "").lower())


def county_key(value):
    return norm(re.sub(r"\b(county|parish|borough|municipality)\b", "", value or "", flags=re.I))


def iso(value):
    if isinstance(value, (datetime, date)):
        return value.strftime("%Y-%m-%d")
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10]).isoformat()
    except ValueError:
        return None


def urls(value):
    # A semicolon can be part of a URL; split only source-list delimiters.
    parts = re.split(r"\s*\|\s*|;\s+", value or "")
    return list(dict.fromkeys(p.strip() for p in parts if urlsplit(p.strip()).scheme in ("http", "https") and urlsplit(p.strip()).netloc))


def url_key(value):
    p = urlsplit(value)
    return (p.netloc.lower().removeprefix("www."), p.path.rstrip("/"), p.query)


def validate_topic_review(review, original_urls, workbook_ids):
    valid_topics = {t["id"] for t in TOPICS}
    assert iso(review["checkedAt"]), "Topic review requires a date"
    assert set(review["supportedIds"]) <= valid_topics
    assert len(review["supportedIds"]) == len(set(review["supportedIds"]))
    assert set(review["supportedIds"]) == {f["topic"] for f in review["findings"]}
    assert review["outcome"] in ("reviewed", "unresolved")
    assert (review["outcome"] == "reviewed") == bool(review["findings"])
    assert {a["topic"] for a in review["originalAssessments"]} == set(workbook_ids)
    original_keys = {url_key(u) for u in original_urls}
    for source in review["sources"]:
        parsed = urlsplit(source["url"])
        assert parsed.scheme in ("http", "https") and parsed.netloc, "Invalid topic source URL"
        if url_key(source["url"]) not in original_keys:
            assert source.get("provenance") == "Supplemental source", "Supplemental source must be identified"
            assert source.get("actionMatch", "").strip(), "Supplemental source requires an action match"
    for finding in review["findings"]:
        assert finding["basis"] and finding["locator"] and finding["sourceIndexes"]
        for index in finding["sourceIndexes"]:
            assert type(index) is int and 0 <= index < len(review["sources"]), "Invalid topic source index"
            assert review["sources"][index]["outcome"] == "reviewed", "Finding cites an unreviewed source"


def action_name(value):
    return {"Protective ordinance/zoning restriction": "Zoning restriction"}.get(value, value)


def same_action(event, baseline):
    """Same municipality alone is insufficient to transfer an action's dates."""
    return (norm(event["jurisdiction"]) == norm(baseline["jurisdiction"])
            and event["state"] == baseline["state"]
            and event["event_type"] == action_name(baseline["action"])
            and iso(event["event_date"]) is not None
            and iso(event["event_date"]) == iso(baseline["date_enacted"]))


def lifecycle(record, snapshot):
    review = record.get("statusReview")
    if review:
        assert review["checkedAt"] <= snapshot, "Status review is newer than snapshot"
        # A dated finding is not rolled forward into a fresh legal conclusion.
        if review["status"] in ("In effect at review", "Reported in effect (reviewed)", "Scheduled") and review.get("endDate") and review["endDate"] < snapshot:
            return "Reported end date passed"
        if review["status"] == "Scheduled" and review.get("effectiveDate") and review["effectiveDate"] <= snapshot:
            return "Enacted; current status unverified"
        return review["status"]
    if record["reportedStatus"] in ("Proposed", "Defeated", "Retracted"):
        return record["reportedStatus"]
    if record.get("effectiveDate") and record["effectiveDate"] > snapshot:
        return "Scheduled"
    if record.get("reviewedExpirationDate") and record["reviewedExpirationDate"] < snapshot:
        return "Reported end date passed"
    if record.get("currentStatusVerified"):
        return "In effect at review"
    if record.get("eventDate") and record["eventDate"] > snapshot:
        return "Future date; review needed"
    return "Enacted; current status unverified"


def read_js(path):
    text = path.read_text()
    return json.loads(text[text.index("{"):text.rindex("}") + 1])


def csv_safe(value):
    text = str(value)
    return "'" + text if text.lstrip().startswith(("=", "+", "-", "@")) or text.startswith(("\t", "\r")) else text


TOPIC_PRIORITY_PHASES = ("Operating", "Expanding", "Proposed", "Pre-proposal", "Development", "Cancelled")


def facility_topic_priorities(events, facilities):
    """Pending topic checks ranked by distinct qualifying same-county facilities."""
    counties = defaultdict(set)
    for f in facilities.values():
        if f["phase"] in TOPIC_PRIORITY_PHASES and f.get("county"):
            counties[(f["state"], county_key(f["county"]))].add(f["id"])
    pending = []
    for event in events:
        if (event.get("topicReview") or {}).get("outcome") == "reviewed":
            continue
        ids = sorted({id for c in event["counties"] for id in counties[(event["state"], c["key"])]})
        if ids:
            pending.append((event, ids))
    return sorted(pending, key=lambda row: (-len(row[1]), row[0]["state"], row[0]["jurisdiction"], row[0]["id"]))


def build(workbook, snapshot, context, topics_imported_at=None):
    from openpyxl import load_workbook
    sheet = load_workbook(workbook, read_only=True, data_only=True)["1_Events"]
    rows = iter(sheet.values)
    headers = next(rows)
    research = [dict(zip(headers, row), sourceRow=i) for i, row in enumerate(rows, 2) if row[0]]
    assert len({r["event_id"] for r in research}) == len(research), "Duplicate research IDs"
    db = sqlite3.connect(f"file:{context}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    local = [dict(r) for r in db.execute("SELECT * FROM local_actions_by_status")]
    tracker = [dict(r) for r in db.execute("SELECT * FROM opposition_events")]
    db.close()
    dashboard = read_js(SITE / "dist/dashboard-data.js")
    overrides = json.loads((SITE / "scripts/opposition-reviewed.json").read_text())
    status_reviews = json.loads((SITE / "scripts/opposition-status-reviewed.json").read_text())
    topic_reviews = json.loads((SITE / "scripts/opposition-topics-reviewed.json").read_text())
    geography_reviews = json.loads((SITE / "scripts/opposition-geography-reviewed.json").read_text())["records"]
    by_place = defaultdict(list)
    existing_places, existing_urls = defaultdict(set), defaultdict(set)
    for r in local:
        key = (r["state"], norm(r["jurisdiction"]))
        by_place[key].append(r)
        ref = f"local-action:{r['fid']}"
        existing_places[key].add(ref)
        for u in urls(" | ".join(r.get(f"source_link_{i}") or "" for i in (1, 2, 3))):
            existing_urls[url_key(u)].add(ref)
    for r in tracker:
        ref = f"opposition-tracker:{r['event_id']}"
        existing_places[(r["state"], norm(r["jurisdiction"]))].add(ref)
        for u in urls(r["source_urls"]):
            existing_urls[url_key(u)].add(ref)

    events = []
    for raw in research:
        key = (raw["state"], norm(raw["jurisdiction"]))
        candidates = by_place[key]
        record_urls = urls(raw["source_urls"])
        matching_urls = set().union(*(existing_urls[url_key(u)] for u in record_urls))
        matching_places = existing_places[key]
        counties = {r["county_name"] for r in candidates if r.get("county_name")}
        county = raw["county"] or None
        county_basis = "Reported in research workbook" if county else "Unresolved"
        if not county and len(counties) == 1:
            county = next(iter(counties))
            county_basis = "Inherited from an unambiguous same-state jurisdiction in the October 8 context layer"
        previous_dates = []
        for r in candidates:
            if same_action(raw, r) and iso(r["expiration_date"]):
                previous_dates.append({"date": iso(r["expiration_date"]), "source": f"local-action:{r['fid']}", "snapshot": "2026-10-08"})
        event = {
            "id": raw["event_id"], "sourceRow": raw["sourceRow"],
            "jurisdiction": raw["jurisdiction"], "state": raw["state"],
            "county": county, "countyBasis": county_basis,
            "eventDate": iso(raw["event_date"]), "dateBasis": "Reported workbook date; adoption/effective basis not independently checked",
            "action": raw["event_type"], "reportedStatus": raw["status"],
            "sources": record_urls, "researchNotes": raw["notes"] or None,
            "reviewedAt": None, "reviewScope": None, "reviewSources": [],
            "summary": None, "concerns": [], "facilityLinks": [],
            "scope": "Jurisdiction record; project association unverified",
            "effectiveDate": None, "reviewedExpirationDate": None,
            "previousExpirationDates": previous_dates,
            "matches": {"place": sorted(matching_places), "sourceUrl": sorted(matching_urls)},
            "candidateAddition": not (matching_places or matching_urls),
        }
        event.update(overrides.get(event["id"], {}))
        event["workbookTopics"] = workbook_topics(raw)
        event["topicReview"] = topic_reviews.get(event["id"])
        if event["topicReview"]:
            validate_topic_review(event["topicReview"], record_urls, event["workbookTopics"]["ids"])
        event["originalCounty"] = raw["county"] or None
        event["geographyReview"] = geography_reviews.get(event["id"])
        event["geographyScope"] = "statewide" if event["geographyReview"] and event["geographyReview"].get("scope") == "statewide" else "local"
        if event["geographyReview"]:
            event["counties"] = event["geographyReview"]["counties"]
            event["county"] = event["counties"][0]["name"] if len(event["counties"]) == 1 else None
            event["countyBasis"] = event["geographyReview"]["basis"]
        else:
            event["counties"] = [{"name": event["county"], "state": event["state"], "key": county_key(event["county"])}] if event["county"] else []
        event["statusReview"] = status_reviews.get(event["id"])
        if event["statusReview"]:
            review = event["statusReview"]
            event["reviewedAt"] = review["checkedAt"]
            event["reviewScope"] = " ".join(filter(None, [event["reviewScope"], "Status review: " + review["basis"]]))
            event["reviewSources"] = list(dict.fromkeys(event["reviewSources"] + review["sources"]))
            if review.get("facilityLinks"):
                event["facilityLinks"] = review["facilityLinks"]
        event["countyKey"] = county_key(event["county"])
        event["lifecycle"] = lifecycle(event, snapshot)
        events.append(event)

    assert set(overrides) <= {e["id"] for e in events}, "Override references missing event"
    assert set(status_reviews) <= {e["id"] for e in events}, "Status review references missing event"
    assert set(topic_reviews) <= {e["id"] for e in events}, "Topic review references missing event"
    assert set(geography_reviews) <= {e["id"] for e in events}, "Geography review references missing event"
    by_id = {e["id"]: e for e in events}
    facilities = {f["id"]: {k: f[k] for k in ("id", "name", "state", "county", "city", "phase")} for f in dashboard["facilities"]}
    pipeline_counties = defaultdict(list)
    for f in facilities.values():
        if f["phase"] in ("Proposed", "Development"):
            pipeline_counties[f"{f['state']}:{county_key(f['county'])}"].append(f["id"])
    for e in events:
        assert e["sources"], f"No valid source URLs: {e['id']}"
        for link in e["facilityLinks"]:
            assert link["facilityId"] in facilities
            assert facilities[link["facilityId"]]["state"] == e["state"]
            assert e["reviewedAt"] and e["reviewSources"] and link["basis"]
        e["pipelineFacilityIds"] = sorted({id for c in e["counties"] for id in pipeline_counties[f"{e['state']}:{c['key']}"]})
        e["pipelineFacilityCount"] = len(e["pipelineFacilityIds"])
        e["proposedFacilityIds"] = [id for id in e["pipelineFacilityIds"] if facilities[id]["phase"] == "Proposed"]
        e["proposedFacilityCount"] = len(e["proposedFacilityIds"])
    county_events = defaultdict(list)
    direct_events = defaultdict(list)
    for e in events:
        for c in e["counties"]:
            county_events[f"{e['state']}:{c['key']}"].append(e["id"])
        for link in e["facilityLinks"]:
            direct_events[link["facilityId"]].append(e["id"])
    def recent(ids):
        return sorted(set(ids), key=lambda i: (by_id[i]["eventDate"] or "", i), reverse=True)
    index = {
        "snapshot": snapshot,
        "counties": {k: recent(v) for k, v in county_events.items()},
        "facilities": {k: recent(v) for k, v in direct_events.items()},
        "events": {e["id"]: {k: e[k] for k in ("id", "jurisdiction", "state", "action", "eventDate", "lifecycle", "reviewedAt", "sources", "statusReview", "facilityLinks")} for e in events},
    }
    meta = {
        "importedAt": snapshot, "sourceWorkbook": workbook.name,
        "sourceSha256": hashlib.sha256(workbook.read_bytes()).hexdigest(),
        "contextSnapshot": "2026-10-08", "records": len(events),
        "states": len({e["state"] for e in events}),
        "candidateAdditions": sum(e["candidateAddition"] for e in events),
        "missingCounty": sum(not e["counties"] and e["geographyScope"] != "statewide" for e in events),
        "geographyReviewed": len(geography_reviews),
        "multiCounty": sum(len(e["counties"]) > 1 for e in events),
        "statewideRecords": sum(e["geographyScope"] == "statewide" for e in events),
        "statusReviewed": len(status_reviews),
        "statusReviewedAt": max(r["checkedAt"] for r in status_reviews.values()),
        "inEffectReviewed": sum(e["lifecycle"] == "In effect at review" for e in events),
        "topicsImportedAt": topics_imported_at or snapshot,
        "topicSource": "DC_Opposition_Master.xlsx, 1_Events!N:O (framing_tags and framing_subtags)",
        "topicCounts": {t["id"]: sum(t["id"] in e["workbookTopics"]["ids"] for e in events) for t in TOPICS},
        "topicReviewAttempts": len(topic_reviews),
        "topicsReviewed": sum(r["outcome"] == "reviewed" for r in topic_reviews.values()),
        "topicsReviewedAt": max(r["checkedAt"] for r in topic_reviews.values()),
        "topicPriorityRecords": sum(e["proposedFacilityCount"] > 0 for e in events),
        "topicPriorityReviewed": sum(e["proposedFacilityCount"] > 0 and bool(e["topicReview"]) and e["topicReview"]["outcome"] == "reviewed" for e in events),
        "reviewedTopicCounts": {t["id"]: sum(t["id"] in r["supportedIds"] for r in topic_reviews.values()) for t in TOPICS},
        "recoveredCounty": sum(e["countyBasis"].startswith("Inherited") for e in events),
        "missingDate": sum(not e["eventDate"] for e in events),
        "sourceChecked": sum(bool(e["reviewedAt"]) for e in events),
        "credit": "University of Virginia National Security Institute (NSI), local opposition research; underlying sources credited on each record. Geographic context: FracTracker Alliance. Existing opposition references: Cam Acosta, George Ingebretsen and community contributors (CC BY 4.0).",
        "coverage": "A research collection of reported local actions, not a census of opposition or an opinion survey. No record means coverage is unknown. Existing map aggregates retain their October 8 context; these records are not added to them.",
        "excludedFields": ["Intensity scores", "Inferred organizations and meeting venues", "Unverified project names", "Automated key-pattern claims"],
    }
    output = SITE / "dist/opposition"
    output.mkdir(exist_ok=True)
    (output / "data.json").write_text(json.dumps({"meta": meta, "events": events, "topics": TOPICS, "states": [{k: s[k] for k in ("abbr", "name", "path")} for s in dashboard["states"]], "facilities": facilities, "pipelineCounties": dict(pipeline_counties)}, ensure_ascii=False, separators=(",", ":")) + "\n")
    (output / "facility-index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n")
    with (output / "topic-review-priorities.csv").open("w", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(["event_id", "jurisdiction", "state", "counties", "proposed_facility_count", "proposed_facility_ids", "workbook_topics", "topic_review_outcome", "topic_checked_at", "supported_topics", "original_tag_assessments", "scope_note", "follow_up", "original_source_urls", "topic_review_source_urls", "topic_review_source_provenance"])
        for e in sorted((e for e in events if e["proposedFacilityCount"]), key=lambda e: (-e["proposedFacilityCount"], e["state"], e["jurisdiction"], e["id"])):
            r = e["topicReview"] or {}
            writer.writerow(list(map(csv_safe, [e["id"], e["jurisdiction"], e["state"], " | ".join(c["name"] for c in e["counties"]), e["proposedFacilityCount"], " | ".join(e["proposedFacilityIds"]), " | ".join(e["workbookTopics"]["tags"]), r.get("outcome", "not reviewed"), r.get("checkedAt", ""), " | ".join(r.get("supportedIds", [])), " | ".join(a["topic"] + ": " + a["outcome"] for a in r.get("originalAssessments", [])), r.get("scopeNote", ""), r.get("followUp", "Read original sources; match evidence to this action before assigning topics"), " | ".join(e["sources"]), " | ".join(s["url"] for s in r.get("sources", [])), " | ".join(s["url"] + ": " + s.get("provenance", "Original workbook source") + (" — " + s["actionMatch"] if s.get("actionMatch") else "") for s in r.get("sources", []))])))
    with (output / "topic-review-facility-priorities.csv").open("w", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(["priority", "event_id", "jurisdiction", "state", "counties", "qualifying_facility_count", "qualifying_facility_ids", "qualifying_phase_counts", "included_phases", "topic_review_outcome", "topic_checked_at", "unresolved_reason", "workbook_topics", "scope_note", "follow_up", "original_source_urls", "topic_review_source_urls", "topic_review_source_provenance"])
        for rank, (e, ids) in enumerate(facility_topic_priorities(events, facilities), 1):
            r = e["topicReview"] or {}
            counts = Counter(facilities[id]["phase"] for id in ids)
            writer.writerow(list(map(csv_safe, [rank, e["id"], e["jurisdiction"], e["state"], " | ".join(c["name"] for c in e["counties"]), len(ids), " | ".join(ids), " | ".join(f"{phase}: {counts[phase]}" for phase in TOPIC_PRIORITY_PHASES if counts[phase]), " | ".join(TOPIC_PRIORITY_PHASES), r.get("outcome", "not reviewed"), r.get("checkedAt", ""), r.get("unresolvedReason", ""), " | ".join(e["workbookTopics"]["tags"]), r.get("scopeNote", ""), r.get("followUp", "Read original sources; match evidence to this action before assigning topics"), " | ".join(e["sources"]), " | ".join(s["url"] for s in r.get("sources", [])), " | ".join(s["url"] + ": " + s.get("provenance", "Original workbook source") + (" — " + s["actionMatch"] if s.get("actionMatch") else "") for s in r.get("sources", []))])))
    with (output / "review-priorities.csv").open("w", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(["event_id", "jurisdiction", "state", "counties", "pipeline_facility_count", "pipeline_facility_ids", "status_at_snapshot", "status_checked_at", "review_outcome", "next_step", "source_urls"])
        for e in sorted((e for e in events if e["action"] == "Moratorium"), key=lambda e: (-e["pipelineFacilityCount"], e["state"], e["jurisdiction"])):
            r = e["statusReview"] or {}
            writer.writerow(list(map(csv_safe, [e["id"], e["jurisdiction"], e["state"], " | ".join(c["name"] for c in e["counties"]), e["pipelineFacilityCount"], " | ".join(e["pipelineFacilityIds"]), e["lifecycle"], r.get("checkedAt", ""), r.get("basis", "Not yet reviewed for current status"), r.get("followUp", "Recheck at any stated deadline; review project-specific permits and exemptions" if r else "Retrieve official adopted instrument and latest extension, repeal or replacement"), " | ".join(dict.fromkeys(r.get("sources", []) + e["sources"]))])))
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--snapshot", required=True, type=date.fromisoformat)
    parser.add_argument("--context", type=Path, default=CONTEXT)
    parser.add_argument("--topics-imported-at", type=date.fromisoformat)
    args = parser.parse_args()
    build(args.workbook, args.snapshot.isoformat(), args.context, args.topics_imported_at.isoformat() if args.topics_imported_at else None)
