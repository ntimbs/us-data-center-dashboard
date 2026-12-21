# U.S. Data Center Ecosystem Tracker

The UVA National Security Institute’s U.S. Data Center Ecosystem Tracker maps the infrastructure behind AI alongside power, water, climate, policy, and community context. It helps researchers and the public explore how material constraints and community concerns may shape U.S. AI infrastructure.

**[Live dashboard](https://ntimbs.github.io/us-data-center-dashboard/)** · **[Sources](SOURCES.md)** · [Source audit](SOURCE_AUDIT.md)

[![National dashboard showing 1,733 data-center records, map themes, summary metrics, and timeline filters.](docs/images/dashboard-national.jpg)](https://ntimbs.github.io/us-data-center-dashboard/)

*National facility view, captured 10 December 2026. Inventory retrieved 10 December 2026; latest source record update: 27 October 2026. Click the image to explore the dashboard.*

## Start here

1. **[Explore facilities](https://ntimbs.github.io/us-data-center-dashboard/).** Filter by state, project status, or reported capacity. Use the sortable facility table or select a map point for details and sources. Export your selection as CSV, or choose **Copy view link** to share its filters, timeline, map theme, table sort, and selected facility.
2. **Compare places.** Use the [U.S. hexagon explorer](https://ntimbs.github.io/us-data-center-dashboard/hex/) for national patterns or the [Virginia county explorer](https://ntimbs.github.io/us-data-center-dashboard/virginia/) for local comparisons.
3. **[Explore local opposition](https://ntimbs.github.io/us-data-center-dashboard/opposition/).** Map reported moratoria by county, select a county for its supporting records, and follow original sources. Use six clear moratorium statuses, or open [Main topics](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics) to map energy, land use, costs, environment and government-process themes. County panels show source records and facility context.
4. **[Check the sources](https://ntimbs.github.io/us-data-center-dashboard/sources/).** Review snapshot dates, definitions, and limitations before interpreting or sharing results.

The tracker is designed to evolve with research and community feedback, and to support future comparative analysis of U.S. and Chinese capabilities.

## Dashboard views

- **[National facility view](https://ntimbs.github.io/us-data-center-dashboard/):** facility status, reported capacity, power source, eGRID power plants by generation source, optional 200+ kV transmission lines, 2024 state industrial electricity prices, separate AWARE water-scarcity and FEMA hazard themes, legislation, local opposition, and a cumulative facility timeline.
- **[U.S. hexagon spatial explorer](https://ntimbs.github.io/us-data-center-dashboard/hex/):** equal-area cells for comparing data-center activity with contextual measures—including state industrial electricity prices—and spatial statistics, with facility measures re-aggregated through the selected timeline year.
- **[Virginia county explorer](https://ntimbs.github.io/us-data-center-dashboard/virginia/):** county-level data-center and contextual measures for Virginia, with a cumulative facility timeline.
- **[Local opposition & restrictions](https://ntimbs.github.io/us-data-center-dashboard/opposition/):** 879 source-linked records in NSI’s opposition research across 48 states, with state/county and evidence filters, reported dates and status, original sources, and CSV export. Sixteen moratorium records have dated status reviews, including eight official-source in-effect findings; remaining records need further review. Facility cards distinguish reviewed project evidence from same-county context. The [Main topics map](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics) defaults to 412 records across 238 counties with source-supported topics reviewed through December 18; original workbook classifications remain available separately. The [nineteenth review](docs/topic-review-2026-12-21-batch19.md) checked alternate public archives and social posts for Pleasant’s recordings. No usable alternate copy was found. An alternate Plain meeting transcript points to the same previously reviewed recording and adds no specific topic evidence. All four records remain unresolved. Nobody was contacted or sent a records request. The [pending topic-review queue](https://ntimbs.github.io/us-data-center-dashboard/opposition/topic-review-facility-priorities.csv) contains those four unresolved records and **zero unreviewed records** in counties with Operating, Expanding, Proposed, Pre-proposal, Development or Cancelled facilities. The [Proposed-only export](https://ntimbs.github.io/us-data-center-dashboard/opposition/topic-review-priorities.csv) retains all 283 records and its original phase definition. See the [category and topic definitions](docs/opposition-topics.md), [status review and priorities](docs/moratorium-review-2026-12-10.md) and [integration methods](docs/opposition-integration.md).
- **[Sources](https://ntimbs.github.io/us-data-center-dashboard/sources/):** a searchable directory of the 25 source datasets and programs used by the dashboard, with original links, snapshot dates, use notes, and all 547 published legislative records. Source links and the bill register are also downloadable as CSV.

The public dashboard is built in the `dist` directory. The GitHub Pages workflow deploys that directory on pushes to `main`.

The [GitHub source catalogue](SOURCES.md), website source directory, and CSV registers are generated from `dist/sources/catalog.json` and the bill records in `dist/dashboard-data.js`. After changing either input, run `python3 scripts/build_sources.py` and commit the generated files. The source directory documents the published snapshots; it does not refresh the underlying maps.

**Source audit:** [Coverage, link checks, and licensing findings](SOURCE_AUDIT.md). These sources are not all openly licensed; each catalogue entry now records reuse terms or an explicit uncertainty. [Download the dated URL check results](dist/sources/link-checks.csv). To repeat the network checks, run `python3 scripts/check_source_links.py` and review access blocks separately from broken links.

The timeline offers an inventory-added basis and an online/active basis. The latter uses a reported or expected online year when available and also includes records currently classified Operating or Expanding no later than their inventory-added year. It is a cumulative screening timeline, not a verified history of facility openings or status transitions.

The national view separates **Operating** reported capacity from **Pipeline** capacity (Development, Proposed, and Pre-proposal). Expanding, Suspended, and Cancelled records appear separately in the **How to read MW** breakdown. Coverage is shown for each headline and for the full filtered selection; unknown values remain unknown. Figures use reported facility or campus MW, including range midpoints. They are not measured electricity use, verified available capacity, or a deduplicated estimate of grid demand. Share links restore the published dashboard's current records and filters, rather than freezing a historical data snapshot.

### Facility inventory refresh

The facility layer uses the [FracTracker U.S. Data Centers Tracker inventory](https://docs.google.com/spreadsheets/d/1JJ6kcVo-NjlAYtznwHOki2DVl4WWV6lhy-eXhFCdKKU/edit?gid=386766486), exported as `Data_Centers_Database_121026.xlsx` (`DB_Output_V2`) on **10 December 2026**. It contains **1,733 facility records**: all 1,730 previous IDs are retained, three records are added, and nine existing source rows have changes (six affect fields published here). The latest record-update date in the source is **27 October 2026**; December 10 is the retrieval date. The national, 50 km and 100 km hexagon, Virginia county, and congressional district facility counts and capacity summaries have been rebuilt. Virginia remains at 466 facilities. Raw downloads stay local; the dashboard publishes processed records and aggregates.

A [targeted NSI review on 17 December 2026](docs/facility-review-2026-12-17.md) adds **QTS Santa Clara 1 DC2**, bringing the dashboard to **1,734 facilities**, and reviews the company connections at Santa Clara and two Edged Atlanta buildings. Facility cards separate operators from documented service providers and contracted tenants, show unresolved address claims, and link the evidence. Company names and reviewed addresses are searchable and included in CSV exports. ATL01-3 is corrected to Development with an expected 2027 opening. These targeted reviews do not change the base inventory's retrieval date.

The versioned `scripts/facilities-reviewed.json` file supplies reviewed additions and field corrections during each facility refresh. Review overrides remain in effect until explicitly revised. If a later source import includes the added site, the refresh matches it to the existing ID to avoid counting it twice. Rebuild the 2026 House assignments and opposition outputs after refreshing facilities.

Grid proximity and other facility-specific spatial analysis for new or relocated records has not been rebuilt. County, state, resource, policy, and opposition context retains the **8 October 2026** spatial snapshot. New records receive the available county and state context. The presidential layer uses Census 119th congressional district boundaries, with four facility points unassigned within their stated states. See the [December refresh record](docs/data-refresh-2026-12-10.md) for source hashes, changes, and validation.

To repeat the facility refresh, keep the previous source workbook and the context inputs at the paths used by `scripts/refresh_facilities.py` and `scripts/assign_facility_geographies.R`. Download and extract the [Census 119th district boundaries](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_cd119_500k.zip), then run:

```sh
python3 scripts/refresh_facilities.py NEW_WORKBOOK.xlsx PATH/TO/cb_2024_us_cd119_500k.shp --previous-workbook PREVIOUS_WORKBOOK.xlsx --snapshot YYYY-MM-DD
```

The script requires `openpyxl` and R's `sf` package. It matches IDs against the currently published inventory and compares changes with the previous workbook, preserving existing contextual enrichment for unchanged locations. Rebuild House assignments next, update displayed retrieval dates and catalogue notes, then run `python3 scripts/build_sources.py` and `python3 scripts/validate_data.py` before publishing.

### 2024 presidential precinct vote layer

In the national view, choose **Opposition → 2024 presidential precinct vote**, then select a state to load its precinct boundaries and results directly from The New York Times. Click a precinct for Harris, Trump, and total presidential votes, margin, and whether its boundary is official. Colors use `(Harris votes − Trump votes) / all presidential votes`, not a two-party denominator. This is political context and does not measure support for or opposition to data centers. Coverage and boundary quality vary by state.

Citation: “2024 Precinct-Level Election Results.” *New York Times*, [published precinct map](https://www.nytimes.com/interactive/2025/us/elections/2024-election-map-precinct-results.html). Accessed October 15, 2026. © The New York Times Company. [Source data and caveats](https://github.com/nytimes/presidential-precinct-map-2024) · [terms and license](https://github.com/nytimes/presidential-precinct-map-2024/blob/main/LICENSE). One source record lacks display geometry. This repository contains only an aggregate coverage manifest, not the precinct dataset. To rebuild that manifest from a local copy of the source, place `precincts-with-results` and `precincts-with-results.topojson.gz` in `../NYT_2024_vote_data/` and run `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_precinct_votes.py` from this directory.

### 2024 presidential congressional district vote layer

Choose **Opposition → 2024 presidential congressional district vote** for all 435 House districts. Select a state to focus the map and see its data centers counted in the same seven vote-margin categories; select a district to see its Harris, Trump, and total presidential votes plus the number of filtered data centers in that district. The margin is `(Harris votes − Trump votes) / all presidential votes`. This layer uses [2024 Pres by CD, curated by Drew Savicki](https://docs.google.com/spreadsheets/d/1ZHx5E0-5vuXxcZShBgsAl_vwAntkkanGqYQp0owNjoQ/edit?gid=0) and [Census Bureau 119th congressional district boundaries](https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.119th_Congress.html), rather than aggregating NYT precinct shapes. The district result sheet combines state election sources and contributed district calculations. Ten district rows have one-vote rounding differences between their candidate subtotals and published totals. The map assigns facility points to the official 2024 district geometry; four facility points in the current inventory lie outside their stated state's mapped district boundary and remain in a separate category. Voting is political context, not evidence of support for or opposition to data centers.

The committed `dist/votes/districts.json` is a simplified display layer with the district vote totals and facility assignments. To rebuild it, download the [CSV export](https://docs.google.com/spreadsheets/d/1ZHx5E0-5vuXxcZShBgsAl_vwAntkkanGqYQp0owNjoQ/export?format=csv&gid=0) and [Census cartographic boundary ZIP](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_cd119_500k.zip), install `pyshp` and `shapely`, and run `python3 scripts/build_congressional_votes.py RESULTS.csv BOUNDARIES.zip`. The source downloads are not committed.

### 2026 U.S. House congressional district vote layer

Choose **Opposition → 2026 U.S. House vote by congressional district** to compare data-center locations with the Democratic minus Republican margin as a share of all reported candidate votes. Select a state for facility counts by margin category or a district for vote totals, race status, and estimated reporting.

This is an **unofficial preliminary snapshot retrieved 10 December 2026**, with no automatic refresh. The [Polling Desk CSV](https://polling-desk.com/house-districts.csv), using [civicAPI](https://civicapi.org/) results, contains 435 races: **434 have vote totals, 433 are called, and LA-05 and LA-06 remain marked counting**. FL-10 is marked called but has no vote total, so it has no displayed margin. A race call or a 100% reporting estimate does not establish certification. Voting is political context, not evidence of views about data centers.

The map uses [Census 120th Congress TIGER/Line files](https://www2.census.gov/geo/tiger/TIGER2026/CD/) for all 50 states, including the corrected [Missouri file](https://www2.census.gov/geo/tiger/TIGER2026/CD/tl_2026_29_cd120.zip). [Census reports](https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.html) that Missouri's products were corrected on 10 November 2026 to retain the plan used in 2024. These boundaries assign **1,732 of 1,734 facilities**; two remain outside the mapped districts for their stated states. Display geometry and assignments are stored in `dist/votes/house-2026.json`.

To rebuild, download the House CSV and all 50 `tl_2026_XX_cd120.zip` files into one directory. Use the corrected Missouri release dated 10 November 2026 or later. Export current facility IDs, state abbreviations, longitude, and latitude as `id,state,lon,lat`, then run:

```sh
Rscript scripts/prepare_2026_house_boundaries.R ZIPS_DIR POINTS.csv PROCESSED_DIR
python3 scripts/build_2026_house_votes.py RESULTS.csv PROCESSED_DIR --snapshot YYYY-MM-DD
```

The R script requires `sf`; the Python script uses the standard library. Review uncalled and zero-vote districts, update the date labels and source catalogue, rebuild the source directory, and validate all data before publishing.
