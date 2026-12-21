"""Check published facility aggregates, downloads, and election assignments."""

import csv
import json
import math
from collections import defaultdict
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "dist"
METRICS = {
    "facilityCount": "facility_count", "reportedMw": "reported_mw",
    "knownMwCount": "known_mw_count", "operatingCount": "operating_count",
    "pipelineCount": "pipeline_count", "directOppositionCount": "direct_opposition_count",
}


def read_js(path):
    return json.loads(path.read_text().split("=", 1)[1].strip().removesuffix(";"))


def totals(facilities):
    return {
        "facilityCount": len(facilities),
        "reportedMw": round(sum(f["mw"] or 0 for f in facilities), 2),
        "knownMwCount": sum(f["mw"] is not None for f in facilities),
        "operatingCount": sum(f["phase"] == "Operating" for f in facilities),
        "pipelineCount": sum(f["activity"] == "Active pipeline" for f in facilities),
        "directOppositionCount": sum(f["directOpposition"] == 1 for f in facilities),
    }


def check_cells(data, membership, by_id):
    assert len(membership) == len(set(membership))
    assert set(membership).issubset(by_id)
    groups = defaultdict(list)
    for identifier, unit in membership.items():
        groups[unit].append(by_id[identifier])
    assert set(groups).issubset({cell["id"] for cell in data["cells"]})
    for cell in data["cells"]:
        for metric, expected in totals(groups[cell["id"]]).items():
            assert math.isclose(cell[metric], expected, abs_tol=0.011), (cell["id"], metric)


def check_download(stem, facilities, cells=None):
    with stem.with_suffix(".csv").open(newline="") as handle:
        rows = list(csv.DictReader(handle))
    features = json.loads(stem.with_suffix(".geojson").read_text())["features"]
    key = "county_id" if "county_id" in rows[0] else "hex_id"
    csv_by_id = {row[key]: row for row in rows}
    geo_by_id = {f["properties"][key]: f["properties"] for f in features}
    assert len(csv_by_id) == len(rows) == len(geo_by_id) == len(features)
    assert set(csv_by_id) == set(geo_by_id)
    cell_by_id = {c["id"]: c for c in cells} if cells is not None else None
    for identifier, row in csv_by_id.items():
        for metric, column in METRICS.items():
            value = float(row[column])
            assert math.isclose(value, geo_by_id[identifier][column], abs_tol=0.011)
            if cell_by_id is not None:
                assert math.isclose(value, cell_by_id[identifier][metric], abs_tol=0.011)
    for metric, expected in totals(facilities).items():
        actual = sum(float(row[METRICS[metric]]) for row in rows)
        # Each cell's reported MW is independently rounded to two decimals.
        tolerance = 0.005 * len(rows) + 0.011 if metric == "reportedMw" else 0
        assert abs(actual - expected) <= tolerance, (stem.name, metric, actual, expected)


def main():
    dashboard = read_js(ROOT / "dashboard-data.js")
    facilities = dashboard["facilities"]
    by_id = {f["id"]: f for f in facilities}
    assert len(by_id) == len(facilities) == dashboard["meta"]["facilities"]
    states = {s["abbr"] for s in dashboard["states"]}
    for f in facilities:
        assert f["state"] in states
        assert -180 <= f["lon"] <= 180 and -90 <= f["lat"] <= 90
        assert f["mw"] is None or math.isfinite(f["mw"]) and f["mw"] >= 0
        for key in ("dateCreated", "dateUpdated"):
            if f.get(key):
                date.fromisoformat(f[key])

    hexes = read_js(ROOT / "hex/hex-data.js")
    membership = {f["id"]: f["hexId"] for f in hexes["facilityHex"]}
    assert len(hexes["facilityHex"]) == len(membership) == len(facilities)
    assert set(membership) == set(by_id)
    check_cells(hexes, membership, by_id)
    check_download(ROOT / "hex/downloads/us_hex_grid_50km", facilities, hexes["cells"])
    check_download(ROOT / "hex/downloads/us_hex_grid_100km", facilities)

    virginia = read_js(ROOT / "virginia/county-data.js")
    va_facilities = [f for f in facilities if f["state"] == "VA"]
    membership = {f["id"]: f["countyId"] for f in virginia["facilities"]}
    assert set(membership) == {f["id"] for f in va_facilities}
    assert len(virginia["facilities"]) == len(membership) == virginia["meta"]["facilityCount"]
    for f in virginia["facilities"]:
        for key in ("name", "operator", "phase", "activity", "mw", "directOpposition", "onlineYear", "dateCreated"):
            assert f[key] == by_id[f["id"]][key], (f["id"], key)
    check_cells(virginia, membership, by_id)
    check_download(ROOT / "virginia/downloads/virginia_county_data", va_facilities, virginia["cells"])
    assert hexes["meta"]["snapshot"] == virginia["meta"]["snapshot"] == dashboard["meta"]["facilitySnapshot"]
    assert hexes["meta"]["facilityCount"] == len(facilities)

    for name in ("districts.json", "house-2026.json"):
        data = json.loads((ROOT / "votes" / name).read_text())
        districts = {row[0]: row for row in data["districts"]}
        assert len(districts) == len(data["districts"]) == 435
        assert set(data["facilities"]).issubset(by_id)
        for identifier, district in data["facilities"].items():
            assert district in districts and district[:2] == by_id[identifier]["state"]
        if name == "house-2026.json":
            meta = data["meta"]
            rows = data["districts"]
            for row in rows:
                assert min(row[1:4]) >= 0 and row[1] + row[2] <= row[3]
                assert row[6] in {"called", "counting"}
                assert row[7] is None or 0 <= row[7] <= 100
            assert meta["reportedDistricts"] == sum(r[3] > 0 for r in rows)
            assert meta["calledDistricts"] == sum(r[6] == "called" for r in rows)
            assert meta["countingDistricts"] == sum(r[6] == "counting" for r in rows)
            assert meta["unreportedDistricts"] == sorted(r[0] for r in rows if not r[3])
            assert meta["uncalledDistricts"] == sorted(r[0] for r in rows if r[6] == "counting")
            assert meta["unmatchedFacilities"] == len(facilities) - len(data["facilities"])
    print(f"Validated {len(facilities):,} facilities, both hex grids, {len(va_facilities)} Virginia facilities, all CSV/GeoJSON aggregates, and both 435-district election layers.")


if __name__ == "__main__":
    main()
