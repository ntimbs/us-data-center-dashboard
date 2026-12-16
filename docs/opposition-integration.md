# Local opposition research integration

Updated 16 December 2026. [Explore the collection](https://ntimbs.github.io/us-data-center-dashboard/opposition/).

The `DC_Opposition_Master.xlsx` workbook extends the University of Virginia National Security Institute’s opposition research with a source-linked collection in the dashboard. It is not a representative survey or a verified census of opposition. The original workbook is unchanged and is not distributed in this repository.

## Coverage and provenance

| Measure | Records |
| --- | ---: |
| Imported events, each with source links and workbook row provenance | 879 |
| States represented | 48 |
| Candidate additions with neither a matching place nor matching source URL in older layers | 98 |
| County labels recovered from unambiguous same-state jurisdiction matches | 448 |
| Additional county assignment from a documented source review | 1 |
| Records with reviewed geography | 42 |
| Statewide records, kept outside county shading | 3 |
| Records without county labels | 81 |
| Records without a map association, excluding statewide | 82 |
| Reported date missing | 130 |
| Records with a status / other scoped source check (excluding separate topic reviews) | 17 |
| Records with source-supported topic findings | 271 |
| Additional topic checks unresolved | 12 |
| Moratorium records with a dated status review | 16 |
| Reviewed project associations | 2 |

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

These initial reviews are supplemented by the [16 dated moratorium status reviews](moratorium-review-2026-12-10.md). Seventeen records have a status or other scoped source check. The separate December 11–16 topic review ([first batch](topic-review-2026-12-11.md), [second batch](topic-review-2026-12-11-batch2.md), [third batch](topic-review-2026-12-11-batch3.md), [fourth batch](topic-review-2026-12-11-batch4.md), [fifth batch](topic-review-2026-12-15-batch5.md), [sixth batch](topic-review-2026-12-16-batch6.md), [seventh batch](topic-review-2026-12-16-batch7.md)) provides findings for 271 records and logs 12 unresolved records; topic and status review sets overlap and must not be summed. Checks cover the stated claims, not every sentence in the original notes or current legal applicability. No end date is inferred solely from a stated minimum duration.

Unverified intensity scores, organization and venue tables, inferred project names and automatic pattern claims are omitted. The topic map defaults to dated source-supported findings, with original workbook tags available in a separate, explicitly unverified setting; see [topic mapping and category definitions](opposition-topics.md). Concern filters use only the explicitly reviewed tags. A source publisher is not treated as an organizer, and same-day actions are not presented as proof of coordination.

## County moratorium map

The county moratorium map uses the existing 2024 Census county and county-equivalent boundaries for the 50 states and District of Columbia (3,144 features). It now has county associations for 794 records; 82 remain unresolved and three are explicitly statewide. Reviewed Census place-to-county and county-subdivision identities account for all 42 formerly unmapped enacted-moratorium records. Arvada and Raleigh retain both associated counties. No fuzzy or point-based geography is inferred.

The default selection includes all 595 moratorium records. Six short status categories show Active (9), Scheduled (1), Proposed (41), Ended (3), Not adopted (28), and Status unclear (513). Active combines official-source and reviewed-report findings while retaining source distinctions in record details. A passed endpoint without confirmed termination remains unclear. County panels list every matching status; county color prioritizes Active, Status unclear, Scheduled, Proposed, Ended, then Not adopted. The alternative jurisdiction color view distinguishes county government from municipal or utility context. Multi-county records count once in record totals. The [topic view](opposition-topics.md) maps dated source-supported topics or the original workbook classifications across all action types.

Select a county for its supporting records and original source links. State selection fits the map to that state; zoom and pan support smaller counties. The state coverage view retains all action types. Map filters, county selection, and record links can be shared by URL.

## Rebuild and validate

The importer requires Python with `openpyxl` and the project's local October 8 GeoPackage. It opens the workbook and GeoPackage read-only. Scoped overrides live in `scripts/opposition-reviewed.json`; dated status findings and geographic corrections live in `scripts/opposition-status-reviewed.json` and `scripts/opposition-geography-reviewed.json`. Topic findings live in `scripts/opposition-topics-reviewed.json`; `topic-review-priorities.csv` ranks the 283 records in counties with Proposed facilities only. The [review record](moratorium-review-2026-12-10.md) documents scope, sources, remaining work and geographic reproduction.

```sh
python3 scripts/build_opposition.py /path/to/DC_Opposition_Master.xlsx --snapshot 2026-12-10 --topics-imported-at 2026-12-11
python3 scripts/build_opposition_counties.py
python3 scripts/build_sources.py
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -v
node --test tests/opposition.test.cjs
python3 scripts/validate_data.py
```

Outputs are `dist/opposition/data.json`, a smaller `facility-index.json`, `counties.json` with simplified display geometry and explicit event associations, and `review-priorities.csv` covering all 595 moratorium records. The explorer offers county moratorium, opposition topic and state coverage maps, state/county/action/status/review/concern/date and facility-context filters, pagination, shareable record URLs, and filtered CSV export with provenance. CSV cells neutralize spreadsheet formulas. The browser fetches local static assets and makes no automatic requests to source websites.

For a further source review, add the exact claims checked, supporting URLs, review date, and any corrected dates or facility association to the overrides file, rebuild, and rerun the checks. Keep the underlying workbook values and the review decisions distinguishable.
