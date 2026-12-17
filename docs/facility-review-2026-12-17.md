# Santa Clara and Atlanta facility review

Reviewed by the UVA National Security Institute on **17 December 2026**. This is a targeted supplement to the **10 December 2026** FracTracker inventory. The base remains 1,733 records; one reviewed addition brings the dashboard to **1,734 physical facility records**.

## Santa Clara: 2807 Mission College Boulevard, Building 2

Added as **QTS Santa Clara 1 DC2**, ID `dc_cc8d7753325e`, with QTS Data Centers as operator. The [QTS compliance matrix](https://q.com/wp-content/uploads/2025/03/QTS_ComplianceMatrix.pdf), dated 5 March 2026 within the document, distinguishes SJC1 DC1 at 2805 from DC2 at 2807. A [Bay Area Air District engineering evaluation](https://www.baaqmd.gov/~/media/files/engineering/public-notices/2020/30654/b9010_nsr_30654_eval_110420-pdf.pdf?rev=bb4215687e63412593fd79c3abbe5c62&sc_lang=es-mx) documents an operating data center at 2807.

[China Telecom Americas' colocation datasheet](https://www.ctamericas.com/wp-content/uploads/2022/05/CTA_Colocation_Services_Datasheet-FINAL.pdf) identifies QTS Santa Clara in its service footprint. The hosting path dates to May 2022; it does not establish a current lease or occupancy. The [Gotcolo listing](https://gotcolo.com/data-center/qts-sc2-data-center/) supplies the secondary exact-address association with China Telecom at 2807. The dashboard records **colocation service provider; documented offering, current occupancy unconfirmed**. It does not identify China Telecom as the facility owner or operator.

The point is approximately 37.39401, -121.97824 and is marked as an address-matched, approximate building point. Building-specific capacity, acreage, utility service and grid proximity remain unknown. No campus capacity is assigned to this building, and no additional facility is created for the service provider. Available county and state context is joined from the existing spatial layers.

## Atlanta: distinguish 1760 and 1740 Thomas Street

| Address | Existing facility ID | Finding |
| --- | --- | --- |
| 1760 Thomas Street NW | `dc_c1028825c3d7` — Edged ATL01-2 | Exact-building Alibaba association remains unconfirmed. |
| 1740 Thomas Street NW | `dc_851ac71d36fb` — Edged ATL01-3 | Documented Alibaba contracted tenancy; facility remains in development. |

[Edged's campus page](https://edged.us/atlanta) distinguishes the buildings and their addresses. [Alibaba's Express Connect documentation](https://www.alibabacloud.com/help/en/express-connect/getting-started/locations-of-access-points) lists an Edged Atlanta network access point without a street address; it cannot independently resolve the building or establish ownership.

[Fitch's 25 November 2026 release](https://www.fitchratings.com/research/infrastructure-project-finance/fitch-places-edged-compute-idr-senior-secured-notes-on-rating-watch-negative-25-11-2026/) identifies Alibaba as the contracted tenant of ATL01-3. Edged remains the operator in both records. The review does not rule out other undisclosed arrangements at 1760.

[DCD's 28 April 2026 construction report](https://www.datacenterdynamics.com/en/news/edged-tops-out-42mw-data-center-in-atlanta-georgia/) places ATL01-3 at 1740, reports topping out, and gives an expected early-2027 opening. Its published phase is therefore corrected from **Operating** to **Development**, activity from Existing to Active pipeline, and expected online year from unknown to **2027**. The 42 MW figure is retained. A contract does not establish that operations have begun.

## Reproducibility and scope

[scripts/facilities-reviewed.json](../scripts/facilities-reviewed.json) holds the public-source addition, explicit field overrides, prior corrected values, evidence notes and links. The facility refresh applies these reviews after importing the base workbook. It retains the added ID on repeated runs, and matches a later upstream inclusion against that ID before adding any missing supplements. Review overrides persist until revised after a later review.

The original workbook is unchanged. Source inventory dates remain distinct from the targeted review date. Existing facility-specific spatial values and opposition classifications are preserved. This review adds no opposition evidence; the new site's county context is not a project-specific opposition finding.

The national facility cards show company role, evidence status, scope, review date and citations. Search includes reviewed addresses and company names. CSV exports preserve those distinctions and evidence links, including uncertainty at 1760.

The 50 km and 100 km hexagon counts, operating/pipeline totals, CSV/GeoJSON downloads, congressional district joins and opposition facility context are rebuilt. Virginia remains at 466 facilities. Election vote totals and district geometry retain their existing snapshots. Reported MW is unchanged: the new QTS building has unknown capacity. The Operating total is unchanged because one operating site is added and ATL01-3 moves to Development.

Validation includes aggregate reconciliation, the opposition tests, company-connection rendering/export checks, a repeated refresh to check duplicate prevention, and desktop/mobile browser checks of the reviewed cards, search and CSV download.
