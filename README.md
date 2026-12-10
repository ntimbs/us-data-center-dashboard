# U.S. Data Center Ecosystem Tracker

The UVA National Security Institute’s U.S. Data Center Ecosystem Tracker maps the infrastructure behind AI alongside power, water, climate, policy, and community context. It helps researchers and the public explore how material constraints and community concerns may shape U.S. AI infrastructure.

**[Live dashboard](https://ntimbs.github.io/us-data-center-dashboard/)** · **[Sources](SOURCES.md)** · [Source audit](SOURCE_AUDIT.md)

[![National dashboard showing 1,730 data-center records, map themes, summary metrics, and timeline filters.](docs/images/dashboard-national.jpg)](https://ntimbs.github.io/us-data-center-dashboard/)

*National facility view, captured 10 December 2026. Facility inventory: 27 October 2026. Click the image to explore the dashboard.*

## Start here

1. **[Explore facilities](https://ntimbs.github.io/us-data-center-dashboard/).** Filter by state, project status, or reported capacity. Select a map point for details, or export your selection as CSV.
2. **Compare places.** Use the [U.S. hexagon explorer](https://ntimbs.github.io/us-data-center-dashboard/hex/) for national patterns or the [Virginia county explorer](https://ntimbs.github.io/us-data-center-dashboard/virginia/) for local comparisons.
3. **[Check the sources](https://ntimbs.github.io/us-data-center-dashboard/sources/).** Review snapshot dates, definitions, and limitations before interpreting or sharing results.

The tracker is designed to evolve with research and community feedback, and to support future comparative analysis of U.S. and Chinese capabilities.

## Dashboard views

- **[National facility view](https://ntimbs.github.io/us-data-center-dashboard/):** facility status, reported capacity, power source, eGRID power plants by generation source, optional 200+ kV transmission lines, 2024 state industrial electricity prices, separate AWARE water-scarcity and FEMA hazard themes, legislation, local opposition, and a cumulative facility timeline.
- **[U.S. hexagon spatial explorer](https://ntimbs.github.io/us-data-center-dashboard/hex/):** equal-area cells for comparing data-center activity with contextual measures—including state industrial electricity prices—and spatial statistics, with facility measures re-aggregated through the selected timeline year.
- **[Virginia county explorer](https://ntimbs.github.io/us-data-center-dashboard/virginia/):** county-level data-center and contextual measures for Virginia, with a cumulative facility timeline.
- **[Sources](https://ntimbs.github.io/us-data-center-dashboard/sources/):** a searchable directory of the 23 source datasets and programs used by the dashboard, with original links, snapshot dates, use notes, and all 547 published legislative records. Source links and the bill register are also downloadable as CSV.

The public dashboard is built in the `dist` directory. The GitHub Pages workflow deploys that directory on pushes to `main`.

The [GitHub source catalogue](SOURCES.md), website source directory, and CSV registers are generated from `dist/sources/catalog.json` and the bill records in `dist/dashboard-data.js`. After changing either input, run `python3 scripts/build_sources.py` and commit the generated files. The source directory documents the published snapshots; it does not refresh the underlying maps.

**Source audit:** [Coverage, link checks, and licensing findings](SOURCE_AUDIT.md). These sources are not all openly licensed; each catalogue entry now records reuse terms or an explicit uncertainty. [Download the dated URL check results](dist/sources/link-checks.csv). To repeat the network checks, run `python3 scripts/check_source_links.py` and review access blocks separately from broken links.

The timeline offers an inventory-added basis and an online/active basis. The latter uses a reported or expected online year when available and also includes records currently classified Operating or Expanding no later than their inventory-added year. It is a cumulative screening timeline, not a verified history of facility openings or status transitions.

### Facility inventory refresh

The facility layer uses `Data_Centers_Database_102726.xlsx` (`DB_Output_V2`) from the [FracTracker U.S. Data Centers Tracker](https://experience.arcgis.com/experience/5a4d072ad01449bba5698a80103fb909). The 27 October 2026 workbook contains 1,730 facility records. This update retains IDs for all 1,708 facilities in the prior snapshot and adds 22 records. The national, 50 km and 100 km hexagon, Virginia county, and congressional district facility counts have been refreshed. The workbook is a local input and is not committed; the dashboard publishes the processed facility records and aggregates.

Grid proximity and other facility-specific spatial analysis for new records has not yet been rebuilt. County, state, resource, policy, and opposition context uses the 8 October 2026 spatial snapshot; new records receive the available county and state context. District assignments use 2024 Census 119th congressional district boundaries. Four facility points have no assignment within their stated state's district boundaries and remain in the unassigned category.

To repeat this refresh from the local workspace, keep the baseline workbook and GeoPackage at the paths used by `scripts/refresh_facilities.py`, download and extract the [Census district boundaries](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_cd119_500k.zip), then run `python3 scripts/refresh_facilities.py ../Data_Centers_Database_102726.xlsx PATH/TO/cb_2024_us_cd119_500k.shp`. The script uses `openpyxl` and R's `sf` package and updates the committed `dist` datasets.

### 2024 presidential precinct vote layer

In the national view, choose **Opposition → 2024 presidential precinct vote**, then select a state to load its precinct boundaries and results directly from The New York Times. Click a precinct for Harris, Trump, and total presidential votes, margin, and whether its boundary is official. Colors use `(Harris votes − Trump votes) / all presidential votes`, not a two-party denominator. This is political context and does not measure support for or opposition to data centers. Coverage and boundary quality vary by state.

Citation: “2024 Precinct-Level Election Results.” *New York Times*, [published precinct map](https://www.nytimes.com/interactive/2025/us/elections/2024-election-map-precinct-results.html). Accessed October 15, 2026. © The New York Times Company. [Source data and caveats](https://github.com/nytimes/presidential-precinct-map-2024) · [terms and license](https://github.com/nytimes/presidential-precinct-map-2024/blob/main/LICENSE). One source record lacks display geometry. This repository contains only an aggregate coverage manifest, not the precinct dataset. To rebuild that manifest from a local copy of the source, place `precincts-with-results` and `precincts-with-results.topojson.gz` in `../NYT_2024_vote_data/` and run `PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_precinct_votes.py` from this directory.

### 2024 presidential congressional district vote layer

Choose **Opposition → 2024 presidential congressional district vote** for all 435 House districts. Select a state to focus the map and see its data centers counted in the same seven vote-margin categories; select a district to see its Harris, Trump, and total presidential votes plus the number of filtered data centers in that district. The margin is `(Harris votes − Trump votes) / all presidential votes`. This layer uses [2024 Pres by CD, curated by Drew Savicki](https://docs.google.com/spreadsheets/d/1ZHx5E0-5vuXxcZShBgsAl_vwAntkkanGqYQp0owNjoQ/edit?gid=0) and [Census Bureau 119th congressional district boundaries](https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.119th_Congress.html), rather than aggregating NYT precinct shapes. The district result sheet combines state election sources and contributed district calculations. Ten district rows have one-vote rounding differences between their candidate subtotals and published totals. The map assigns facility points to the official 2024 district geometry; four facility points in the current inventory lie outside their stated state's mapped district boundary and remain in a separate category. Voting is political context, not evidence of support for or opposition to data centers.

The committed `dist/votes/districts.json` is a simplified display layer with the district vote totals and facility assignments. To rebuild it, download the [CSV export](https://docs.google.com/spreadsheets/d/1ZHx5E0-5vuXxcZShBgsAl_vwAntkkanGqYQp0owNjoQ/export?format=csv&gid=0) and [Census cartographic boundary ZIP](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_cd119_500k.zip), install `pyshp` and `shapely`, and run `python3 scripts/build_congressional_votes.py RESULTS.csv BOUNDARIES.zip`. The source downloads are not committed.

### 2026 U.S. House congressional district vote layer

Choose **Opposition → 2026 U.S. House vote by congressional district** to compare data-center locations with the reported Democratic minus Republican margin in each House race. The margin divides the difference by votes for all candidates. Click a state for facility counts by margin category or a district for vote totals, race status, and reporting estimate. This layer is a **preliminary snapshot retrieved 5 November 2026**, two days after the election; it does not update automatically. The [Polling Desk House district CSV](https://polling-desk.com/house-districts.csv), using [civicAPI](https://civicapi.org/) results, includes 435 races. Four districts had no reported vote totals in this snapshot and are shown without a vote margin. Race calls and totals may change before state certification. Voting is political context, not evidence of support for or opposition to data centers.

The map uses [Census Bureau 120th Congress TIGER/Line district shapefiles](https://www2.census.gov/geo/tiger/TIGER2026/CD/) for 49 states. The [Census Bureau notes](https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.html) that its 2026 Missouri file still shows a plan that was not used in the election; Missouri instead uses its unchanged [119th Congress shapefile](https://www2.census.gov/geo/tiger/TIGER2024/CD/tl_2024_29_cd119.zip). The derived display geometry and facility assignments are committed in `dist/votes/house-2026.json`; source downloads are not. The 2026 boundaries assign 1,728 of the current 1,730 facility points, with two outside the mapped districts for their stated states.

To rebuild the layer, download the House CSV and all 2026 state `tl_2026_XX_cd120.zip` files except Missouri into one directory, and add `tl_2024_29_cd119.zip` for Missouri. Write the current dashboard facility IDs, state abbreviations, longitude, and latitude to a CSV with columns `id,state,lon,lat`. Run `Rscript scripts/prepare_2026_house_boundaries.R ZIPS_DIR POINTS.csv PROCESSED_DIR`, then `python3 scripts/build_2026_house_votes.py RESULTS.csv PROCESSED_DIR`. The R script requires `sf`; the Python script uses the standard library. Record a new snapshot date and review zero-vote districts before publishing refreshed results.
