"""Import NSI opposition research without treating inferred labels as verified evidence.

Requires openpyxl only when importing the workbook. Existing geographic context
is read from the local October 8 GeoPackage. Public output is reproducible from
these inputs and the explicit, source-backed review overrides.
"""
import argparse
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


def build(workbook, snapshot, context):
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
        event["countyKey"] = county_key(event["county"])
        event["lifecycle"] = lifecycle(event, snapshot)
        events.append(event)

    assert set(overrides) <= {e["id"] for e in events}, "Override references missing event"
    by_id = {e["id"]: e for e in events}
    facilities = {f["id"]: {k: f[k] for k in ("id", "name", "state", "county", "city")} for f in dashboard["facilities"]}
    for e in events:
        assert e["sources"], f"No valid source URLs: {e['id']}"
        for link in e["facilityLinks"]:
            assert link["facilityId"] in facilities
            assert facilities[link["facilityId"]]["state"] == e["state"]
            assert e["reviewedAt"] and e["reviewSources"] and link["basis"]
    county_events = defaultdict(list)
    direct_events = defaultdict(list)
    for e in events:
        if e["countyKey"]:
            county_events[f"{e['state']}:{e['countyKey']}"].append(e["id"])
        for link in e["facilityLinks"]:
            direct_events[link["facilityId"]].append(e["id"])
    def recent(ids):
        return sorted(set(ids), key=lambda i: (by_id[i]["eventDate"] or "", i), reverse=True)
    index = {
        "snapshot": snapshot,
        "counties": {k: recent(v) for k, v in county_events.items()},
        "facilities": {k: recent(v) for k, v in direct_events.items()},
        "events": {e["id"]: {k: e[k] for k in ("id", "jurisdiction", "state", "action", "eventDate", "lifecycle", "reviewedAt", "sources")} for e in events},
    }
    meta = {
        "importedAt": snapshot, "sourceWorkbook": workbook.name,
        "sourceSha256": hashlib.sha256(workbook.read_bytes()).hexdigest(),
        "contextSnapshot": "2026-10-08", "records": len(events),
        "states": len({e["state"] for e in events}),
        "candidateAdditions": sum(e["candidateAddition"] for e in events),
        "missingCounty": sum(not e["county"] for e in events),
        "recoveredCounty": sum(e["countyBasis"].startswith("Inherited") for e in events),
        "missingDate": sum(not e["eventDate"] for e in events),
        "sourceChecked": sum(bool(e["reviewedAt"]) for e in events),
        "credit": "University of Virginia National Security Institute (NSI), local opposition research; underlying sources credited on each record. Geographic context: FracTracker Alliance. Existing opposition references: Cam Acosta, George Ingebretsen and community contributors (CC BY 4.0).",
        "coverage": "A research collection of reported local actions, not a census of opposition or an opinion survey. No record means coverage is unknown. Existing map aggregates retain their October 8 context; these records are not added to them.",
        "excludedFields": ["Intensity scores", "Inferred organizations and meeting venues", "Unverified project names and concern tags", "Automated key-pattern claims"],
    }
    output = SITE / "dist/opposition"
    output.mkdir(exist_ok=True)
    (output / "data.json").write_text(json.dumps({"meta": meta, "events": events, "states": [{k: s[k] for k in ("abbr", "name", "path")} for s in dashboard["states"]], "facilities": facilities}, ensure_ascii=False, separators=(",", ":")) + "\n")
    (output / "facility-index.json").write_text(json.dumps(index, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(json.dumps(meta, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--snapshot", required=True, type=date.fromisoformat)
    parser.add_argument("--context", type=Path, default=CONTEXT)
    args = parser.parse_args()
    build(args.workbook, args.snapshot.isoformat(), args.context)
