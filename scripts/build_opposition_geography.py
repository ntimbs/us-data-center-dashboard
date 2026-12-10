"""Reproduce the reviewed geography corrections from Census reference rows.

No jurisdiction is assigned by approximate name or a representative point.
Place-to-county relationships retain every county listed for a place.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import re

SITE = Path(__file__).resolve().parents[1]
PLACE_URL = "https://www2.census.gov/geo/docs/reference/codes2020/national_place_by_county2020.txt"
SUB_URL = "https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2026_Gazetteer/2026_Gaz_cousubs_national.zip"
# Explicitly reviewed identities; town/village and city/township are distinct.
PLACES = {
    "EVT_0021": ("AR", "Wynne city"), "EVT_0040": ("CA", "Hayward city"),
    "EVT_0045": ("CA", "Oakland city"), "EVT_0047": ("CA", "Richmond city"),
    "EVT_0049": ("CA", "San Diego city"), "EVT_0050": ("CA", "San Francisco city"),
    "EVT_0056": ("CO", "Arvada city"),
    "EVT_0105": ("GA", "Athens-Clarke County unified government (balance)"),
    "EVT_0165": ("IA", "Center Point city"), "EVT_0181": ("IA", "Waterloo city"),
    "EVT_0185": ("ID", "Boise City city"), "EVT_0193": ("IL", "Effingham city"),
    "EVT_0273": ("KY", "Georgetown city"), "EVT_0327": ("ME", "Old Town city"),
    "EVT_0396": ("MI", "Romulus city"), "EVT_0430": ("MN", "Rochester city"),
    "EVT_0470": ("NC", "Edenton town"), "EVT_0497": ("NC", "Raleigh city"),
    "EVT_0593": ("OH", "Cleveland city"), "EVT_0626": ("OH", "Richfield village"),
    "EVT_0640": ("OH", "Urbana city"), "EVT_0644": ("OH", "Wellington village"),
    "EVT_0658": ("OR", "Forest Grove city"), "EVT_0748": ("SD", "Aberdeen city"),
    "EVT_0766": ("TN", "Loudon city"), "EVT_0876": ("WI", "Wisconsin Rapids city"),
}
SUBDIVISIONS = {
    "EVT_0319": "2301708150", "EVT_0321": "2300908815", "EVT_0334": "2303170030",
    "EVT_0337": "2303181475", "EVT_0368": "2602135860", "EVT_0566": "3600106354",
    "EVT_0573": "3600131104", "EVT_0583": "3603902913", "EVT_0584": "3608912342",
    "EVT_0585": "3605148956", "EVT_0855": "5500942900", "EVT_0869": "5504313075",
    "EVT_0871": "5510537850",
}
STATEWIDE = {"EVT_0582": "NY", "EVT_0662": "OR", "EVT_0797": "TX"}


def build(places_path, subdivisions_path):
    place_rows = list(csv.DictReader(places_path.open(), delimiter="|"))
    subdivisions = {r["GEOID"]: r for r in csv.DictReader(subdivisions_path.open(), delimiter="|")}
    counties = {c["id"]: c for c in json.loads((SITE / "dist/opposition/counties.json").read_text())["counties"]}
    corrections = {}
    for id, (state, name) in PLACES.items():
        rows = [r for r in place_rows if r["STATE"] == state and r["PLACENAME"] == name and r["TYPE"] == "INCORPORATED PLACE"]
        assert rows and len({r["PLACEFP"] for r in rows}) == 1
        corrections[id] = {"countyIds": sorted({r["STATEFP"] + r["COUNTYFP"] for r in rows}), "matchedName": name, "geoid": rows[0]["STATEFP"] + rows[0]["PLACEFP"], "sourceVintage": "2020", "sources": [PLACE_URL], "basis": "Reviewed Census place-to-county relationship; geographic context, not a current jurisdiction boundary."}
    for id, geoid in SUBDIVISIONS.items():
        row = subdivisions[geoid]
        assert row["FUNCSTAT"] == "A"
        corrections[id] = {"countyIds": [geoid[:5]], "matchedName": row["NAME"], "geoid": geoid, "sourceVintage": "2026", "sources": [SUB_URL], "basis": "Reviewed active Census county subdivision; county FIPS is the first five digits of its GEOID."}
    corrections["EVT_0855"]["sources"].append("https://www.lawrencewi.gov/DocumentCenter/View/1498/2026-011-Resolution-Data-Center-Moratorium")
    corrections["EVT_0855"]["basis"] += " The originating resolution identifies Brown County, distinguishing the town from Lawrence in Rusk County."
    for id, state in STATEWIDE.items():
        corrections[id] = {"countyIds": [], "scope": "statewide", "matchedName": "Statewide record", "sources": [], "basis": "The workbook names the state government. This is not an unresolved county or a countywide action; substantive status requires a separate review."}
    for id, c in corrections.items():
        c["checkedAt"] = "2026-12-10"
        c["counties"] = [{"id": fips, "name": counties[fips]["name"], "state": counties[fips]["state"], "key": counties[fips]["key"]} for fips in c.pop("countyIds")]
    corrections["EVT_0050"]["jurisdictionScope"] = "county"
    corrections["EVT_0105"]["jurisdictionScope"] = "county"
    payload = {"meta": {"checkedAt": "2026-12-10", "placeSourceSha256": hashlib.sha256(places_path.read_bytes()).hexdigest(), "subdivisionSourceSha256": hashlib.sha256(subdivisions_path.read_bytes()).hexdigest()}, "records": corrections}
    (SITE / "scripts/opposition-geography-reviewed.json").write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n")
    print(f"Recorded {len(corrections)} geography reviews, including {len(STATEWIDE)} statewide records.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("places", type=Path)
    parser.add_argument("subdivisions", type=Path)
    args = parser.parse_args()
    build(args.places, args.subdivisions)
