# Sources

[Repository overview](README.md) · [Searchable source directory](https://ntimbs.github.io/us-data-center-dashboard/sources/)

The 25 source entries below cover the published national facility, U.S. hexagon, Virginia county, and local opposition views. Each entry identifies the publisher, the snapshot used, its contribution to the dashboard, and the original source links.

Facility inventory retrieved: **10 December 2026**. Spatial and policy context reviewed: **8 October 2026**. Preliminary 2026 House results retrieved: **10 December 2026**. Source websites may show newer data; these dates describe the versions used by the dashboard.

[Source links CSV](dist/sources/source-links.csv) · [Legislative source register CSV](dist/sources/legislation-sources.csv)

**Publicly accessible does not mean openly licensed.** Sources include public-domain data, open licenses, noncommercial restrictions, and files whose exact reuse terms remain unverified. Each entry below records the evidence reviewed. See the [coverage, link, and licensing audit](SOURCE_AUDIT.md) and [individual URL check results](dist/sources/link-checks.csv). Link checks are a dated snapshot, not a guarantee of continued access.

## Facilities

### U.S. Data Centers Tracker

**Publisher:** FracTracker Alliance

**Version / snapshot:** Retrieved 10 December 2026; 1,733 facilities

**Used for:** Facility locations, project status, reported MW, operators, power-source labels, acreage, direct community-pushback flags, and timeline fields.

Uses Data_Centers_Database_121026.xlsx, sheet DB_Output_V2, exported from the live source sheet on 10 December 2026. The latest record-update date is 27 October 2026; December 10 is the retrieval date. Retains all 1,730 prior IDs and adds three records; nine existing source rows changed. Missing capacity remains unknown. Reported or expected online years and inventory-added dates are not a verified opening history. FracTracker’s source records contain the underlying facility references.

**Reuse: Restricted: noncommercial sharing.** FracTracker permits downloading and sharing this tracker for noncommercial use with credit. Public access is not an unrestricted open-data license. The downloaded workbook also requires attribution and use consistent with FracTracker’s mission; its compilation and database structure remain rights reserved.

- [Tracker and methodology](https://fractracker.org/data-centers/)
- [Interactive source map](https://experience.arcgis.com/experience/5a4d072ad01449bba5698a80103fb909)
- [Live inventory workbook](https://docs.google.com/spreadsheets/d/1JJ6kcVo-NjlAYtznwHOki2DVl4WWV6lhy-eXhFCdKKU/edit?gid=386766486)

### NSI facility additions and company connections

**Publisher:** UVA National Security Institute; underlying QTS, China Telecom Americas, Edged, Alibaba Cloud, air-district, ratings and directory sources

**Version / snapshot:** Targeted review: 17 December 2026; one added site and two existing sites reviewed

**Used for:** One QTS Santa Clara building added; company connections with role, address, evidence scope, source links and review date; corrected ATL01-3 development phase.

Adds one publicly documented physical site to the 1,733-record FracTracker base, for 1,734 total. The Santa Clara service offering has historical primary-source support and a secondary building match; current occupancy remains unconfirmed. The Atlanta review distinguishes the buildings at 1740 and 1760 Thomas Street. Source review is targeted, not an inventory-wide update. Review records are maintained in scripts/facilities-reviewed.json; building capacity remains unknown where only campus figures are available.

**Reuse: Linked factual review; underlying rights retained.** Publishes concise factual annotations and links, not source documents. Operator, tenant, colocation-service and network-access roles are recorded separately; an association does not establish ownership.

- [Review methods and findings](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/facility-review-2026-12-17.md)
- [QTS compliance matrix](https://q.com/wp-content/uploads/2025/03/QTS_ComplianceMatrix.pdf)
- [China Telecom Americas colocation services](https://www.ctamericas.com/wp-content/uploads/2022/05/CTA_Colocation_Services_Datasheet-FINAL.pdf)
- [Gotcolo exact-address listing](https://gotcolo.com/data-center/qts-sc2-data-center/)
- [Edged Atlanta addresses](https://edged.us/atlanta)
- [Alibaba Cloud Express Connect access points](https://www.alibabacloud.com/help/en/express-connect/getting-started/locations-of-access-points)

## Power & grid

### eGRID 2024 power plants

**Publisher:** U.S. Environmental Protection Agency

**Version / snapshot:** 2024 data; provisional development snapshot

**Used for:** Plant locations, fuel categories, nameplate capacity, generation, capacity factors, and nearby generation totals.

The dashboard uses a provisional development build, not a final eGRID release. The recorded development commit is linked below. Nearby generation does not establish supply to a data center.

**Reuse: Public-domain EPA data; MIT code.** EPA states that eGRID data are public domain and may be used commercially or noncommercially. The recorded development repository also carries an MIT software license. This dashboard uses provisional output; retain the EPA credit and snapshot caveat.

- [Development source at recorded commit](https://github.com/USEPA/egrid/tree/8932a073aa4c0dac227f953e2805d5f64634b57e)
- [EPA eGRID data](https://www.epa.gov/egrid/detailed-data)
- [EPA data reuse statement](https://www.epa.gov/egrid/frequent-questions-about-egrid)
- [Development code license](https://raw.githubusercontent.com/USEPA/egrid/8932a073aa4c0dac227f953e2805d5f64634b57e/LICENSE.md)

### eGRID subregion boundaries

**Publisher:** U.S. Environmental Protection Agency

**Version / snapshot:** 2023 Subregions and Multiple Subregions shapefiles

**Used for:** Facility eGRID subregion assignments and regional grid context.

Boundary vintage differs from the 2024 power-plant data. Geographic assignment does not verify a physical grid connection.

**Reuse: Public-domain EPA data.** EPA’s default data policy places EPA-produced data in the U.S. public domain unless a dataset says otherwise. Keep attribution and the boundary-vintage caveat.

- [EPA mapping files](https://www.epa.gov/egrid/egrid-mapping-files)
- [EPA data policy](https://edg.epa.gov/epa_data_license.html)

### Electric Retail Service Territories

**Publisher:** Homeland Infrastructure Foundation-Level Data (HIFLD)

**Version / snapshot:** Downloaded 21 August 2025

**Used for:** Candidate electric utility territories for facility locations.

Overlapping territories remain ambiguous. A geographic match is not confirmation of the serving utility. The original ArcGIS item and service identify the downloaded dataset; current contents may differ from the saved snapshot.

**Reuse: Public use: no use restrictions in metadata.** The saved HIFLD item metadata states “None (Public Use)” and credits Oak Ridge National Laboratory and U.S. DOE CESER. Read its geographic and accuracy limitations.

- [Dataset documentation (Argonne)](https://gem.anl.gov/tool/layers/electric_retail_service_territories/versions/1/metadata.pdf)
- [Original ArcGIS dataset and terms](https://www.arcgis.com/home/item.html?id=597555ce8e4a4892a030784a7c657fdd)
- [Original feature service](https://services3.arcgis.com/OYP7N6mAJJCyH6hd/arcgis/rest/services/Electric_Retail_Service_Territories_HIFLD/FeatureServer)

### EIA-861 utility and operational data

**Publisher:** U.S. Energy Information Administration

**Version / snapshot:** 2024 Utility, Operational, and Balancing Authority files

**Used for:** Utility context and reported facility MW relative to a candidate utility’s peak demand.

Utility-relative scale uses an unverified spatial utility candidate. It is not available grid capacity or a deliverability assessment.

**Reuse: Public-domain EIA data.** EIA permits reuse and redistribution of its data and requests acknowledgement. The policy excludes any separately identified third-party copyrighted material.

- [EIA-861 detailed data](https://www.eia.gov/electricity/data/eia861/)
- [EIA reuse policy](https://www.eia.gov/about/copyrights_reuse.php)

### State electricity prices

**Publisher:** U.S. EIA; prepared by Dynamical Systems Laboratory

**Version / snapshot:** 2010–2024 series; map displays 2024

**Used for:** State industrial electricity prices, companion total-sector prices, and historical variance in the national and U.S. hex views.

Uses eia861_state_prices_real_2020_with_volatility.csv from the linked research repository. Coverage is the contiguous 48 states. State averages are not a facility tariff or negotiated rate.

**Reuse: Mixed: EIA public domain; prepared-file license unverified.** EIA permits reuse of its original data. No repository-wide license was found for the prepared research CSV or preparation code; public GitHub access alone does not establish a license for those contributions.

- [Prepared price dataset](https://raw.githubusercontent.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities/main/Section%202%20and%204/Data/eia861_state_prices_real_2020_with_volatility.csv)
- [EIA source program](https://www.eia.gov/electricity/data/eia861/)
- [EIA reuse policy](https://www.eia.gov/about/copyrights_reuse.php)
- [Prepared-file repository](https://github.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities)

### Consumer Price Index for All Urban Consumers (CPI-U)

**Publisher:** U.S. Bureau of Labor Statistics

**Version / snapshot:** Historical CPI-U workbook, August 2025 edition; 2020 price base

**Used for:** Inflation-adjusted companion values in the prepared electricity-price series.

The dashboard’s map uses nominal cents per kWh. CPI-adjusted companion values are part of its published price data.

**Reuse: Public-domain BLS data.** BLS identifies its published statistical material as public domain and requests citation. This covers the CPI input, not a separate license for third-party price-preparation code.

- [BLS historical CPI-U table](https://www.bls.gov/cpi/tables/supplemental-files/home.htm)
- [Price preparation script](https://raw.githubusercontent.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities/main/Section%202%20and%204/energy_price_inflaction_adjusted.py)
- [BLS copyright policy](https://www.bls.gov/opub/copyright-information.htm)

### OpenStreetMap power infrastructure

**Publisher:** OpenStreetMap contributors; distributed by Geofabrik

**Version / snapshot:** 7 September 2026 U.S. extract

**Used for:** Transmission-line overlays and line length, plus nearest-line and nearest-substation context.

The national overlay includes lines tagged 200 kV or higher. Contributor coverage and voltage tags vary. Proximity does not establish connection or spare capacity. © OpenStreetMap contributors; ODbL.

**Reuse: Open data: ODbL 1.0.** Credit OpenStreetMap contributors and link the license. The ODbL includes share-alike requirements for adapted databases; public availability alone is not the full set of reuse conditions.

- [Geofabrik U.S. extracts](https://download.geofabrik.de/north-america/us.html)
- [Attribution and license](https://www.openstreetmap.org/copyright)

### Queued Up interconnection data

**Publisher:** Lawrence Berkeley National Laboratory and GridTracker

**Version / snapshot:** Project-level generation queue records through 2025

**Used for:** County-level active generation queue MW and contextual queue pressure.

Positive reported capacity components are aggregated by county. These are generation interconnection requests, not data-center load requests or guaranteed future power supply.

**Reuse: Open data: CC BY 4.0.** The Queued Up download page identifies CC BY 4.0 and requires credit to Lawrence Berkeley National Laboratory and GridTracker. The dashboard aggregates project records to county totals.

- [Queued Up data and methodology](https://emp.lbl.gov/queues)

## Water & hazards

### AWARE water-scarcity factors

**Publisher:** WULCA; county file distributed by Dynamical Systems Laboratory

**Version / snapshot:** Prepared county annual-average factors; context reviewed 8 October 2026

**Used for:** Water-scarcity classes and comparison variables across facility, hexagon, and Virginia county views.

Uses AWARE_US_CF.csv. The exact AWARE release is not recorded in the dashboard metadata; do not assume it is the latest AWARE2.0 release. County factors do not measure facility water use or water rights.

**Reuse: Unverified for the exact prepared snapshot.** The exact AWARE release and license of AWARE_US_CF.csv were not recorded. The distribution repository has no repository-wide license. A license for a newer WULCA release cannot establish permission for this saved file.

- [Prepared county factors](https://raw.githubusercontent.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities/main/Section%202%20and%204/Data/AWARE_US_CF.csv)
- [AWARE method and versions](https://wulca-waterlca.org/what-is-aware/official-versions/)
- [Prepared-file repository](https://github.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities)

### County-level water-use estimates

**Publisher:** U.S. Geological Survey (USGS)

**Version / snapshot:** 2015 estimates; usco2015v2.0.csv

**Used for:** Total county water withdrawal in the hexagon and Virginia county explorers.

Historical withdrawals are separate from water scarcity and do not establish present supply headroom or a specific data center’s consumption.

**Reuse: Public-domain USGS data.** USGS-produced data are in the U.S. public domain; keep the dataset citation. Separately credited third-party material may have different rights.

- [Dataset and citation](https://doi.org/10.5066/F7TB15V5)
- [Water-use report](https://doi.org/10.3133/cir1441)
- [USGS copyright policy](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits)

### National Risk Index

**Publisher:** Federal Emergency Management Agency; county file distributed by Dynamical Systems Laboratory

**Version / snapshot:** Prepared county table; context reviewed 8 October 2026

**Used for:** Overall risk and drought, heat-wave, riverine-flood, and wildfire scores or ratings.

Uses NRI_Table_Counties.csv. Exact NRI release is not recorded in the dashboard metadata. County screening measures are not parcel-level hazard determinations.

**Reuse: Unverified for the exact prepared snapshot.** The source program is FEMA, but the exact release and reuse terms of the prepared NRI_Table_Counties.csv were not preserved. The research repository has no repository-wide license, so this audit does not certify the prepared copy as openly licensed.

- [Prepared county table](https://raw.githubusercontent.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities/main/Section%202%20and%204/Data/NRI_Table_Counties.csv)
- [FEMA National Risk Index](https://www.fema.gov/nri)
- [Prepared-file repository](https://github.com/dynamicalsystemslaboratory/Data-centers-siting-across-U.S.-cities)

## Land & geography

### County Business Patterns

**Publisher:** U.S. Census Bureau

**Version / snapshot:** 2023; NAICS 518210

**Used for:** County counts of data-processing, hosting, and related-services establishments.

Establishments are a broader business measure and should not be read as the dashboard’s physical data-center count.

**Reuse: Federal statistical data; Census use conditions.** Published Census statistics are federal data. Census API terms permit applications and analysis, prohibit respondent identification, and specify source/nonendorsement notices. This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.

- [2023 CBP data](https://www.census.gov/data/datasets/2023/econ/cbp/2023-cbp.html)
- [2023 CBP API documentation](https://api.census.gov/data/2023/cbp.html)
- [Census API terms](https://www.census.gov/data/developers/about/terms-of-service.html)

### Census boundaries and Gazetteer locations

**Publisher:** U.S. Census Bureau

**Version / snapshot:** 2023 state boundaries; 2024 county boundaries; 2026 Gazetteer files; Census TIGERweb fallback point

**Used for:** State outlines, the local-opposition county map, county assignments, area-based measures, Virginia’s 133 counties and independent cities, and the boundary framework for derived hexagons. Gazetteer internal points locate local-action jurisdictions.

The 50 km and 100 km hexagon grids are project-generated in an equal-area projection. Gazetteer points represent jurisdictions, not data-center sites. County and state attributes assigned to cells remain contextual geographic measures. The local-action preparation also uses a Census TIGERweb federal-reservation internal point for Eastern Cherokee Reservation (code 0990). The exact service version was not saved.

**Reuse: Federal geographic data; Census acknowledgement.** The saved 2024 TIGER/Line metadata says the files are not copyrighted and permits use with Census acknowledgement. The Gazetteer and TIGERweb inputs are Census geographic data; geographic boundaries are not legal land descriptions.

- [2023 state boundary files](https://www2.census.gov/geo/tiger/TIGER2023/STATE/)
- [2024 county boundary files](https://www2.census.gov/geo/tiger/TIGER2024/COUNTY/)
- [Census Gazetteer files](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html)
- [Census TIGERweb (reservation-point fallback)](https://tigerweb.geo.census.gov/tigerweb/)

## Policy & opposition

### Subsidizing Servers: state tax incentives

**Publisher:** National Conference of State Legislatures

**Version / snapshot:** Source updated 1 April 2026; accessed 25 September 2026

**Used for:** Dedicated data-center incentives, electricity-tax treatment, and other state-policy context.

A state incentive flag does not establish project eligibility, receipt, or the value of an award.

**Reuse: Restricted: NCSL rights reserved.** NCSL’s general terms do not provide an open-data license. They allow personal viewing/printing and require permission for reproduction or redistribution unless specifically authorized. This source attribution does not itself establish permission for a derivative compilation.

- [NCSL incentive tables](https://www.ncsl.org/fiscal/subsidizing-servers-how-states-are-competing-to-attract-data-centers)
- [NCSL terms of use](https://www.ncsl.org/terms-of-use)

### Which States Are Banning Data Centers?

**Publisher:** National Conference of State Legislatures

**Version / snapshot:** Source updated 15 September 2026; accessed 25 September 2026

**Used for:** State moratorium tracker counts and statuses.

Tracked proposals include introduced, failed, vetoed, and other statuses. A tracker entry does not mean a ban is in force.

**Reuse: Restricted: NCSL rights reserved.** NCSL’s general terms do not provide an open-data license. They allow personal viewing/printing and require permission for reproduction or redistribution unless specifically authorized. This source attribution does not itself establish permission for a derivative compilation.

- [NCSL tracker and bill links](https://www.ncsl.org/fiscal/which-states-are-banning-data-centers)
- [NCSL terms of use](https://www.ncsl.org/terms-of-use)

### State data-center legislation records

**Publisher:** Project compilation based principally on LegiScan legislative records

**Version / snapshot:** 2024–April 2026 collection; dashboard context reviewed 8 October 2026

**Used for:** State bill counts, topic filters, source status, and bill-detail links.

The original workbook’s methodology identifies LegiScan metadata, summaries, and bill texts as its principal inputs. The published dashboard retains 547 state bill records from the 549-row workbook, omitting two federal records. The register below reproduces every published record and its source URL. Categories may overlap; bill counts do not measure regulatory stringency. Follow the individual source for subsequent actions.

**Reuse: Unverified: compilation and provider terms.** No explicit open license was recorded in the source workbook. All 544 distinct links in the 547-record register point to LegiScan. Bill texts, provider metadata, and the project’s classifications are distinct contributions; public access to a bill does not establish an open license for the whole compilation.

- [Browse every bill source](#individual-legislative-sources)
- [Download bill source register](dist/sources/legislation-sources.csv)

### U.S. Datacenter Fights event database

**Publisher:** Cam Acosta, George Ingebretsen, and community contributors

**Version / snapshot:** Accessed 18 September 2026; context reviewed 8 October 2026

**Used for:** County and state opposition-event counts and contextual tracker matches.

This opposition-event database is not a representative opinion survey. No tracker match means unknown. Direct facility-pushback flags originate in the FracTracker inventory. This dashboard derives county and state summaries from the event database.

**Reuse: Open data: CC BY 4.0; code: MIT.** The repository explicitly distinguishes CC BY 4.0 data from MIT code. Credit Cam Acosta and George Ingebretsen, link the license, and identify aggregations or other changes.

- [Source repository and references](https://github.com/Georgeingebretsen/datacenter-opposition-tracker)
- [Source event data](https://raw.githubusercontent.com/Georgeingebretsen/datacenter-opposition-tracker/main/site/data/fights.json)
- [Data and code licenses](https://raw.githubusercontent.com/Georgeingebretsen/datacenter-opposition-tracker/main/LICENSE)

### Local bans, moratoriums, and protective ordinances

**Publisher:** FracTracker Alliance

**Version / snapshot:** Prepared local-action inventory; context reviewed 8 October 2026

**Used for:** Local-action counts and county context in the national, hexagon, and Virginia views.

Uses the project’s geocoded FracTracker local-action workbook. A county action count does not establish that an action applies to a particular facility.

**Reuse: Unverified workbook; provider has noncommercial terms.** FracTracker’s tracker page permits noncommercial sharing with credit. The exact local-action workbook did not carry a separately recorded license, so unrestricted reuse of that workbook is not verified.

- [FracTracker data and local-action sources](https://fractracker.org/data-centers/)

### NSI local opposition and restriction research

**Publisher:** University of Virginia National Security Institute (NSI); source publications credited per record

**Version / snapshot:** DC_Opposition_Master.xlsx imported 10 December 2026; topic reviews through 18 December 2026; unresolved-record follow-up December 21, 2026

**Used for:** 879 source-linked NSI records across 48 states; county moratoria, source-supported topics, original workbook classifications, and reviewed project relationships.

Sixteen of 595 moratorium records have a dated status review, including eight official-source in-effect findings; 17 records have a status or other scoped source check, excluding the separate topic-review fields. All 42 previously unmapped enacted-moratorium records are accounted for: 39 county-linked and three statewide. Two cities span multiple counties. Census relationships establish geographic context, not legal applicability. Original workbook claims are preserved separately from review findings. The status-review queue uses Proposed and Development inventory phases; Development does not necessarily mean under construction. Workbook topic tags and subtags were imported on December 11 and are explicitly unverified. Topic counts overlap; the leading county topic uses the most frequent specific tag, with ties shown separately. Source-checked concerns remain separate. Intensity scores, inferred organizations and project names are omitted. Existing aggregate counts and facility inventory flags are not overwritten. Nineteen topic-review batches support topics for 412 records in 238 counties, from 416 distinct attempts. The nineteenth batch on December 21 searched alternate public archives and social posts for Pleasant’s July 14 and November 10 recordings. No usable alternate copy was obtained; bounded Internet Archive searches and a Facebook login wall are documented. An alternate Plain March 24 transcript links to the same official recording reviewed in batch 12 and adds no specific topic evidence. Its AI-generated text is not independent corroboration or an audio review. No new topic was verified; all four records remain unresolved. Only Pleasant and Plain’s current review entries changed. The county PDFs recovered in batch 17 remain publicly linked third-party copies, not independently certified against current county-hosted originals. Public-source research only: nobody was contacted and no request was sent. All preceding reviews and supported-review dates remain unchanged. Richfield findings concern follow-up policy discussion during its existing moratorium: water comes from official planning minutes, while energy and residential compatibility rely on attributed remarks in the original council-meeting report that are absent from the shorter official council minutes. Findings do not reconstruct the adoption debate or establish measured impacts. All 283 records in counties with Proposed facilities retain documented attempts and their separate Proposed-only export; 282 are supported and one remains unresolved. The broader pending queue uses Operating, Expanding, Proposed, Pre-proposal, Development and Cancelled facilities; Suspended and Unknown are excluded. It contains four unresolved records and zero unreviewed records. Records outside qualifying facility counties remain outside this completed review scope. Jerome Township uses a labeled archival transcription of original minutes; Oshtemo uses the complete index-preserved first-reading memorandum, with unavailable original PDF and lack of visual comparison disclosed. Morgan and Franklin county action classifications need separate review; their topic findings do not establish a general moratorium. Supplemental sources retain explicit action matches; original workbook URLs remain separate. The topic map defaults to source-supported findings; Original workbook tags remains available. Original tags, findings, source passages, review dates and limitations are retained separately; a supported topic is a reported concern or regulatory theme, not proof of impact.

**Reuse: NSI project research; underlying source terms apply.** This collection forms part of NSI’s data-center research project. Attribution is retained for each underlying source; no blanket open-data license is asserted. FracTracker context carries its noncommercial sharing terms. The existing opposition tracker is credited under CC BY 4.0. The original workbook and inferred organization/venue tables are not redistributed.

- [Browse records and original source links](dist/sources/../opposition/)
- [Processed research data and provenance](dist/sources/../opposition/data.json)
- [Methods and correction record](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/opposition-integration.md)
- [Underlying FracTracker local-action collection](https://fractracker.org/data-centers/)
- [Existing opposition tracker and attribution](https://github.com/Georgeingebretsen/datacenter-opposition-tracker)
- [Dated status reviews and remaining priorities](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/moratorium-review-2026-12-10.md)
- [Moratorium review queue (CSV)](dist/sources/../opposition/review-priorities.csv)
- [Census 2020 place-to-county relationships](https://www2.census.gov/geo/docs/reference/codes2020/national_place_by_county2020.txt)
- [Census Gazetteer county subdivisions](https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html)
- [Moratorium categories and workbook topic methods](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/opposition-topics.md)
- [Main opposition topics map](dist/sources/../opposition/?map=topics)
- [Dated topic findings and review limits](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-11.md)
- [Topic-review queue: counties with Proposed facilities](dist/sources/../opposition/topic-review-priorities.csv)
- [Second opposition topic review — 11 December 2026](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-11-batch2.md)
- [Third opposition topic review — counties with three Proposed facilities](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-11-batch3.md)
- [Fourth opposition topic review — counties with two Proposed facilities](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-11-batch4.md)
- [Fifth opposition topic review — counties with one Proposed facility](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-15-batch5.md)
- [Sixth topic review — unresolved records in priority order](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-16-batch6.md)
- [Seventh topic review — remaining unresolved records in priority order](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-16-batch7.md)
- [Broader pending topic-review queue (CSV)](dist/sources/../opposition/topic-review-facility-priorities.csv)
- [Eighth topic review — active, pipeline and cancelled facility counties](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-17-batch8.md)
- [Ninth topic review — completion of all qualifying facility counties](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-17-batch9.md)
- [Tenth topic review — recheck of all 30 unresolved records](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-17-batch10.md)
- [Eleventh topic review — recheck of all 17 unresolved records](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-17-batch11.md)
- [Twelfth topic review: all 11 unresolved records](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-17-batch12.md)
- [Thirteenth topic review: all five unresolved records](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-18-batch13.md)
- [Fourteenth topic review: all four unresolved records](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-18-batch14.md)
- [Fifteenth topic review: missing local records](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-21-batch15.md)
- [Earlier records-request drafts — unsent and on hold](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-records-requests-2026-12-21.md)
- [Sixteenth topic review: public records and testimony](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-21-batch16.md)
- [Seventeenth topic review: recovered recordings and county minutes](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-21-batch17.md)
- [Eighteenth topic review: recording gaps and access limits](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-21-batch18.md)
- [Nineteenth topic review: alternate public sources](https://github.com/ntimbs/us-data-center-dashboard/blob/main/docs/topic-review-2026-12-21-batch19.md)

## Elections

### 2024 Precinct-Level Election Results

**Publisher:** The New York Times

**Version / snapshot:** 2024 election; accessed 15 October 2026

**Used for:** Presidential vote margins and precinct maps loaded by state in the national view.

© The New York Times Company. Precinct coverage and boundary quality vary. The dashboard loads precinct data from NYT and stores only a coverage manifest. Voting is political context, not evidence of views about data centers.

**Reuse: Restricted: NYT noncommercial data agreement.** The repository uses the NYT Computational Use of Data Agreement, Version 1.0 – Non-Commercial. It requires attribution and limits computational use, results, and redistribution, with a specified editorial exception. This is not an unrestricted open-data license.

- [Published precinct map](https://www.nytimes.com/interactive/2025/us/elections/2024-election-map-precinct-results.html)
- [Data and caveats](https://github.com/nytimes/presidential-precinct-map-2024)
- [Terms and license](https://raw.githubusercontent.com/nytimes/presidential-precinct-map-2024/main/LICENSE)
- [Checked state feed URLs and link-audit results](dist/sources/link-checks.csv)

### 2024 Pres by CD

**Publisher:** Drew Savicki and contributing election-data researchers

**Version / snapshot:** 2024 presidential election; 435 House districts

**Used for:** Harris, Trump, and all-candidate presidential vote totals by congressional district.

This compiled sheet combines state election sources and contributed calculations. Ten rows have one-vote rounding differences. Margins use all presidential votes as the denominator.

**Reuse: Unverified: no explicit open license found.** The public spreadsheet and its contributor/source credits do not establish an open license for the compiled sheet. Preserve attribution; permission for unrestricted reuse remains unverified.

- [Results spreadsheet](https://docs.google.com/spreadsheets/d/1ZHx5E0-5vuXxcZShBgsAl_vwAntkkanGqYQp0owNjoQ/edit?gid=0)

### 2026 U.S. House election results

**Publisher:** Polling Desk, using civicAPI

**Version / snapshot:** Preliminary snapshot retrieved 10 December 2026

**Used for:** Democratic, Republican, and all-candidate House votes, race calls, and reporting estimates.

This snapshot is not live or certified. The source marks 433 races called and LA-05 and LA-06 still counting. FL-10 is called but has no reported vote total, so it has no displayed margin. All 434 other districts have vote totals. Margins use all reported candidate votes; voting does not measure attitudes toward data centers.

**Reuse: Reuse allowed with attribution: civicAPI terms.** civicAPI’s FAQ permits personal, noncommercial, and commercial data use and requires noncommercial/commercial users to credit civicAPI. Polling Desk says underlying data retain their original licenses; its own writing, design, and charts are separately protected. This is a provider use statement, not a blanket software license.

- [Polling Desk results](https://polling-desk.com/house-districts)
- [Source CSV](https://polling-desk.com/house-districts.csv)
- [civicAPI](https://civicapi.org/)
- [civicAPI reuse terms](https://civicapi.org/faq)
- [Polling Desk terms](https://polling-desk.com/terms)

### Congressional district boundaries

**Publisher:** U.S. Census Bureau

**Version / snapshot:** 119th Congress (2024 files); 120th Congress (2026 files, including corrected Missouri release of 10 November 2026)

**Used for:** District geometry and facility-to-district assignments for both congressional voting layers.

The presidential layer uses 119th Congress boundaries. The 2026 House layer uses 120th Congress files for all 50 states, including Census’s corrected Missouri release, which retains the plan used in 2024. Four facility points are unassigned in the presidential layer and two in the 2026 House layer.

**Reuse: Federal geographic data; Census acknowledgement.** TIGER/Line metadata permits reuse with Census acknowledgement and says the shapefiles are not copyrighted. Boundaries are statistical products, not legal land descriptions.

- [119th Congress cartographic boundaries](https://www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_cd119_500k.zip)
- [120th Congress TIGER/Line files](https://www2.census.gov/geo/tiger/TIGER2026/CD/)
- [Corrected Missouri 120th Congress boundaries](https://www2.census.gov/geo/tiger/TIGER2026/CD/tl_2026_29_cd120.zip)
- [Census boundary notes](https://www.census.gov/programs-surveys/decennial-census/about/rdo/congressional-districts.html)

## Individual legislative sources

All **547 bill records** from the published dashboard, including their individual source URLs, are available in the [legislative source register](dist/sources/legislation-sources.csv). [Search the bill register on the website](https://ntimbs.github.io/us-data-center-dashboard/sources/#bill-sources). Statuses describe the saved collection, not current law; repeated source URLs are retained as published.

## Project calculations and provenance

Hexagons, density measures, timeline summaries, correlations, regressions, and spatial statistics are project calculations. The measure guides in the hexagon and Virginia views explain the variables and calculations. Original record-level references remain with their source providers. Geographic proximity and county or state context do not establish site-specific utility service, capacity, water rights, policy applicability, or community views.

Source-directory review: **23 November 2026**. This catalogue and the website directory are generated together by [scripts/build_sources.py](scripts/build_sources.py) from [the source catalogue](dist/sources/catalog.json) and the published dashboard data.
