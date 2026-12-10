"""Build simplified Census county display paths and explicit research joins.

Uses the project's existing 2024 Census county layer (NAD83 longitude/latitude).
No point-in-polygon or current legal applicability is inferred from a county join.
"""
from collections import defaultdict
import json
from pathlib import Path
import sqlite3

from build_data import gpkg_geometry, project, simplify
from build_opposition import CONTEXT, county_key, norm

SITE = Path(__file__).resolve().parents[1]
STATE_FIPS = dict(pair.split(":") for pair in "01:AL 02:AK 04:AZ 05:AR 06:CA 08:CO 09:CT 10:DE 11:DC 12:FL 13:GA 15:HI 16:ID 17:IL 18:IN 19:IA 20:KS 21:KY 22:LA 23:ME 24:MD 25:MA 26:MI 27:MN 28:MS 29:MO 30:MT 31:NE 32:NV 33:NH 34:NJ 35:NM 36:NY 37:NC 38:ND 39:OH 40:OK 41:OR 42:PA 44:RI 45:SC 46:SD 47:TN 48:TX 49:UT 50:VT 51:VA 53:WA 54:WV 55:WI 56:WY".split())


def scope_for(event, county):
    # Match the named jurisdiction, not merely a matching county-context field.
    # County-level actions can apply only to unincorporated areas.
    if (event.get("geographyReview") or {}).get("jurisdictionScope") == "county":
        return "county"
    county_names = {norm(county["name"]), norm("County of " + county["shortName"])}
    return "county" if norm(event["jurisdiction"]) in county_names else "local"


def display_geometry(multipolygon, state):
    parts, all_points = [], []
    for polygon in multipolygon:
        for ring in polygon:
            if state == "HI" and (sum(p[0] for p in ring) / len(ring) < -161 or sum(p[1] for p in ring) / len(ring) > 23):
                continue
            points = [project(lon, lat, state) for lon, lat in ring]
            simple = simplify(points, tolerance=0.08)
            if len(set(simple)) < 3:
                simple = points
            if len(set(simple)) < 3:
                continue
            all_points.extend(simple)
            parts.append("M" + "L".join(f"{x:.2f},{y:.2f}" for x, y in simple) + "Z")
    assert all_points, "County lost its display geometry"
    xs, ys = zip(*all_points)
    return "".join(parts), [round(v, 2) for v in (min(xs), min(ys), max(xs), max(ys))]


def build():
    research = json.loads((SITE / "dist/opposition/data.json").read_text())
    db = sqlite3.connect(f"file:{CONTEXT}?mode=ro", uri=True)
    counties = []
    for geoid, statefp, name, short_name, blob in db.execute("SELECT GEOID, STATEFP, NAMELSAD, NAME, geom FROM queue_counties_2025 ORDER BY GEOID"):
        if statefp not in STATE_FIPS:
            continue
        state = STATE_FIPS[statefp]
        path, bbox = display_geometry(gpkg_geometry(blob), state)
        counties.append({"id": geoid, "state": state, "name": name, "shortName": short_name, "key": county_key(name), "path": path, "bbox": bbox})
    db.close()
    by_name = defaultdict(list)
    for c in counties:
        by_name[(c["state"], c["key"])].append(c)
    associations, unmapped = {}, []
    for event in research["events"]:
        matches = []
        for label in event["counties"]:
            candidates = by_name[(event["state"], label["key"])]
            if len(candidates) == 1:
                c = candidates[0]
                matches.append({"countyId": c["id"], "scope": scope_for(event, c)})
        if matches:
            associations[event["id"]] = matches
        elif event["geographyScope"] != "statewide":
            unmapped.append(event["id"])
    payload = {
        "meta": {"boundaryVintage": "2024 Census counties and county equivalents", "contextSnapshot": "2026-10-08", "researchSnapshot": research["meta"]["importedAt"], "scope": "50 states and District of Columbia", "countyCount": len(counties), "unmappedEventIds": unmapped, "statewideEventIds": [e["id"] for e in research["events"] if e["geographyScope"] == "statewide"], "source": "U.S. Census Bureau, existing project county layer", "sourceUrl": "https://www.census.gov/geographies/mapping-files/time-series/geo/cartographic-boundary.html", "note": "Display paths use the national dashboard projection with Alaska and Hawaii insets. County-level refers to the named jurisdiction; local/utility records are county context and may apply to only part of a county. No matching record means coverage is unknown, not absence of a moratorium."},
        "counties": counties, "eventAssociations": associations,
    }
    out = SITE / "dist/opposition/counties.json"
    out.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"Built {len(counties)} counties; {len(associations)} research joins; {len(unmapped)} unresolved records; {out.stat().st_size:,} bytes.")


if __name__ == "__main__":
    build()
