# Local opposition research integration

Released 10 December 2026. [Explore the collection](https://ntimbs.github.io/us-data-center-dashboard/opposition/).

The `DC_Opposition_Master.xlsx` workbook extends the University of Virginia National Security Institute’s opposition research with a source-linked collection in the dashboard. It is not a representative survey or a verified census of opposition. The original workbook is unchanged and is not distributed in this repository.

## Coverage and provenance

| Measure | Records |
| --- | ---: |
| Imported events, each with source links and workbook row provenance | 879 |
| States represented | 48 |
| Candidate additions with neither a matching place nor matching source URL in older layers | 98 |
| County labels recovered from unambiguous same-state jurisdiction matches | 448 |
| Additional county assignment from a documented source review | 1 |
| County unresolved after processing | 122 |
| Reported date missing | 130 |
| Records with a scoped source check | 3 |
| Reviewed project associations | 1 |

Workbook SHA-256: `25b7d38da1e7899978a1e8c202779446bbde6bcc10ff3a3cbd4c0c0b3352c0ba`.

The December 10 date records import and the individual reviews listed below. It does not certify every research record as current. The older geographic and opposition inputs retain their October 8 context snapshot.

The explorer and source catalogue identify this as a University of Virginia National Security Institute (NSI) project. Each event retains its original source URLs, research notes, row number, and a separate review date and review scope when applicable. Source-specific reuse terms continue to apply. FracTracker Alliance supplies the older local-action geography; Cam Acosta, George Ingebretsen and community contributors supply the existing opposition tracker, credited under CC BY 4.0.

## Reconciliation rules

- The collection is published once, with one stable ID per workbook event. It is not appended to existing county counts, state counts, hexagon aggregates, or facility inventory flags.
- Existing references are matched using state plus normalized jurisdiction, or the URL host/path/query. Matching references indicate possible overlap; they do not prove the same action or the same legal scope. Query parameters are retained so distinct official records are not collapsed.
- Successor ordinances, extensions and earlier moratoria remain distinct records. A shared location alone never transfers expiration dates.
- County context is inherited only when all matching local-action records identify one county. Conflicting or absent matches remain unresolved. County labels support screening, not a conclusion that every site in that county is governed by the action.
- Historical expiration dates are carried over only when state, jurisdiction, action type and nonblank reported date match. They remain explicitly labeled October 8 historical dates, and never determine current legal status.
- “Enacted” is displayed as “Enacted; current status unverified” unless a scoped review establishes a different lifecycle. Known future effective dates appear as scheduled. Dates retain their reported basis; they are not silently interpreted as adoption dates.
- Facility cards show reviewed project links and a separate same-county context list. An event linked both ways is shown once. A missing match means unknown.

## Scoped reviews and corrections

| Workbook event | Published handling | Evidence |
| --- | --- | --- |
| EVT_0003, Cullman | Checked June 22 moratorium and concerns; distinguished it from a proposed prohibition. Current legal status is unverified. | [Cullman Tribune](https://www.cullmantribune.com/2026/06/23/cullman-city-council-imposes-temporary-moratorium-on-data-centers/) |
| EVT_0146, Marietta | January 1, 2027 is a reported effective date, not an adoption date. Successor pause is scheduled through December 31, 2027 at this snapshot. No inferred project link. | [FOX 5 Atlanta](https://www.fox5atlanta.com/news/marietta-extends-data-center-moratorium-through-2027) |
| EVT_0417, YCUA | Checked April 22 utility action and project-specific opposition reporting. Linked to inventory facility `dc_9b8142c8c671` (University of Michigan Los Alamos Data Center). Washtenaw County is context, not the utility service boundary. | [YCUA](https://ycua.org/customer_services/data_center_information.php), [The Eastern Echo](https://www.easternecho.com/article/2026/04/ycua-passes-12-month-moratorium-on-water-and-sewage-services-for-data-centers) |
| EVT_0048, Riverside; EVT_0132/0133, Griffin | Rule descriptions in the inferred project-name field are not published as facility names. | Internal consistency review of workbook fields; factual claims still await source checks. |
| EVT_0665, Allentown | Suppressed the inferred direct-target association: the notes expressly exclude the Emaus proposal. | Internal consistency review of workbook fields; factual claims still await source checks. |

Only the first three records are labeled source checked. Checks cover the stated claims, not every sentence in the original notes or current legal applicability. No end date is inferred solely from a stated minimum duration.

Unverified intensity scores, organization and venue tables, inferred project names, concern tags and automatic pattern claims are omitted. Concern filters use only the explicitly reviewed tags. A source publisher is not treated as an organizer, and same-day actions are not presented as proof of coordination.

## County moratorium map

The county moratorium map uses the existing 2024 Census county and county-equivalent boundaries for the 50 states and District of Columbia (3,144 features). County names and state abbreviations must match uniquely: 755 records map to a county; 124 remain in the table without a map assignment, including two consolidated-government county labels that do not match the Census names. No fuzzy or point-based geography is inferred.

The default map shows 526 moratorium records labeled enacted with current status unverified. Scheduled, proposed, defeated, and retracted actions are available through the status filter; all statuses total 595 moratorium records. County-level color requires the named jurisdiction to match the county name. Municipal and utility actions use a separate color and provide county context only. County-level actions may apply only to unincorporated areas. Neither an enacted record nor a colored county establishes that a moratorium is currently in force. An uncolored county indicates no matching record in this collection, not absence of a restriction.

Select a county for its supporting records and original source links. State selection fits the map to that state; zoom and pan support smaller counties. The state coverage view retains all action types. Map filters, county selection, and record links can be shared by URL.

## Rebuild and validate

The importer requires Python with `openpyxl` and the project's local October 8 GeoPackage. It opens the workbook and GeoPackage read-only. All reviewed changes live in `scripts/opposition-reviewed.json`.

```sh
python3 scripts/build_opposition.py /path/to/DC_Opposition_Master.xlsx --snapshot 2026-12-10
python3 scripts/build_opposition_counties.py
python3 scripts/build_sources.py
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -v
node --test tests/opposition.test.cjs
python3 scripts/validate_data.py
```

Outputs are `dist/opposition/data.json`, a smaller `facility-index.json`, and `counties.json` with simplified display geometry and explicit event associations. The explorer offers county moratorium and state coverage maps, state/county/action/status/review/concern/date filters, pagination, shareable record URLs, and filtered CSV export with provenance. CSV cells neutralize spreadsheet formulas. The browser fetches local static assets and makes no automatic requests to source websites.

For a further source review, add the exact claims checked, supporting URLs, review date, and any corrected dates or facility association to the overrides file, rebuild, and rerun the checks. Keep the underlying workbook values and the review decisions distinguishable.
