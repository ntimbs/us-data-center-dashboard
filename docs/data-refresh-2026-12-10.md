# Data refresh — 10 December 2026

The facility inventory and unofficial 2026 House results were retrieved on 10 December 2026. Power, water, hazard, policy, and opposition context retains its previous 8 October 2026 snapshot. The November source-link and licensing audit remains a historical audit, not a new review of every source.

## Facility inventory

Source: [FracTracker Alliance inventory](https://docs.google.com/spreadsheets/d/1JJ6kcVo-NjlAYtznwHOki2DVl4WWV6lhy-eXhFCdKKU/edit?gid=386766486), linked from its [U.S. Data Centers Tracker](https://fractracker.org/data-centers/). Exported locally as `Data_Centers_Database_121026.xlsx`, sheet `DB_Output_V2`. Data provided by FracTracker Alliance (2026).

- 1,733 records, up from 1,730; all prior IDs retained, no removals.
- Three proposed facilities added: Eatonton 379 Data Center (GA), TerraWatt Data Center (IL), and Armory Innovation Data Center (MO).
- Nine existing source rows changed; six affect published fields. Updates include Project Firecracker ATL80's name, 422 MW and expected 2032 online year; Project Jupiter's reported capacity from 700 to 1,000 MW; Zenith Volts' operator; and four record-update dates.
- 697 records have numeric MW, up from 693; 1,036 remain unknown. Reported capacity totals 341,272.725 MW across all statuses, including cancelled and suspended projects. This is not operating or committed capacity.
- Virginia remains at 466 facilities. National, 50 km and 100 km hexagon, Virginia county, and both congressional layers were reconciled; downloadable CSV and GeoJSON summaries were updated where values changed.
- The latest source record-update date is **27 October 2026**. December 10 records when the current source export was retrieved, not when every facility was updated.

New records receive existing county and state context. Facility-specific grid proximity is unassessed for new or relocated records. The derived relative-scale category is reset to unknown when reported MW changes, because that analysis has not been rerun. Missing capacity is never filled with zero in facility records.

## Preliminary 2026 House results

Source: [Polling Desk CSV](https://polling-desk.com/house-districts.csv), using [civicAPI](https://civicapi.org/) results. The CSV was downloaded through the source page because direct automated requests returned HTTP 403.

| Measure | 5 November snapshot | 10 December snapshot |
| --- | ---: | ---: |
| Districts | 435 | 435 |
| Districts with vote totals | 431 | 434 |
| Races called by source | 383 | 433 |
| Races still marked counting | 52 | 2 |

Vote totals changed in 379 district records. LA-05 and LA-06 remain marked counting. FL-10 is called but has no reported vote total; its margin remains unavailable. The source reports 260 Democratic and 173 Republican calls. Calls and reporting estimates are not certification, and the dashboard does not refresh automatically. Party margins use all reported candidate votes as the denominator.

The House map now uses Census 120th Congress files for all 50 states, including [Missouri's corrected file](https://www2.census.gov/geo/tiger/TIGER2026/CD/tl_2026_29_cd120.zip). [Census's release note](https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.html) dates that correction to 10 November 2026; it preserves the plan used in 2024. All existing facility assignments remain unchanged. The refreshed inventory has 1,731 House district matches and two unassigned facilities; the separate presidential layer has 1,729 matches and four unassigned facilities.

## Source fingerprints

Raw downloads remain local. SHA-256 identifies the exact inputs used for this build:

| Input | SHA-256 |
| --- | --- |
| FracTracker workbook | `f3190a4e354f191aa1c3ea84eefd2b626d7f0b2b1c77d9a4adb1093750f9b04f` |
| Polling Desk CSV | `1ade794b43c81f8f4334b16ab636a4f8449886d3c79fd92e0b0d1d874dc564e8` |
| Corrected Missouri CD120 ZIP | `ad6d2f736622e0f3a7bc578737c424a9ec696419a49bde21877acc065fa11d1d` |

## Validation

`python3 scripts/validate_data.py` checks unique IDs, valid coordinates and dates, capacity coverage, membership, every 50 km and Virginia cell's facility metrics, CSV/GeoJSON agreement, national totals for both hex grids, and both 435-district election layers. Every published House vote total, race status, reporting estimate, candidate name, and source URL was also compared with the downloaded CSV. JavaScript syntax and whitespace checks passed. Snapshot dates in the generated source directory are read from the published data metadata.

Browser checks passed for the national, hexagon, Virginia, and source views, including a new facility, FL-10’s unavailable totals, LA-05’s counting status, and a mobile header without horizontal overflow. The GitHub dashboard screenshot was refreshed. No browser console errors were reported in the tested views.
