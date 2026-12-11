# Opposition topic review — 11 December 2026

[Source-supported map](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed) · [Original workbook map](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=workbook) · [Priority queue](https://ntimbs.github.io/us-data-center-dashboard/opposition/topic-review-priorities.csv)

**Historical batch:** The [second batch](topic-review-2026-12-11-batch2.md) expands coverage to 30 records and resolves Throop’s earlier access failure. Counts below describe the first batch only.

The first batch checks 16 NSI research records against their original source links. Twelve have source-supported findings, covering eight counties; four remain unresolved because their original sources could not be read. This is a limited first batch, not a completed review of the collection.

Priority uses facilities whose inventory phase is exactly **Proposed**. There are 283 research records in counties with at least one such facility; 12 now have findings, leaving 271 without a supported-topic review (including the four unresolved attempts). The queue is sorted by the county-context Proposed count, then place. Repeated county counts are not unique affected-project counts. A municipal action does not cover every proposed facility in its county.

## Findings and original-source links

The linked dashboard records contain the full claim-by-claim evidence, passage/page locations, original tag assessments and remaining checks. Only passages about the same action are used; unrelated projects and statewide advocacy on the same page are excluded.

| Record and action | Proposed facilities in county context | Source-supported topics | Sources read |
| --- | ---: | --- | --- |
| [Loudoun County, VA — Moratorium](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0818) | 65 | Land use & noise, Government process, Environment & water | [Industry reporting](https://www.datacenterdynamics.com/en/news/loudoun-county-considering-moratorium-on-new-data-center-applications-rejects-325-million-sq-ft-campus/) · [Official county release](https://www.loudoun.gov/m/NewsFlash/home/detail/10874) |
| [Prince William County, VA — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0819) | 47 | Land use & noise | [Official planning page](https://www.pwcva.gov/department/planning-office/dpa2026-00006-data-center-opportunity-zone-overlay-district-dcozod) |
| [Atlanta, GA — Ban](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0106) | 15 | Land use & noise, Environment & water | [Local public-media reporting](https://www.gpb.org/news/2024/09/04/atlanta-city-council-bans-data-centers-along-beltline) |
| [Roswell, GA — Moratorium](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0154) | 15 | Land use & noise, Environment & water | [Official city communication](https://www.roswellconnections.com/datacenters/) · [Local reporting](https://www.fox5atlanta.com/news/roswell-approves-temporary-moratorium-new-data-centers) |
| [Roswell, GA — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0155) | 15 | Land use & noise, Energy & grid, Environment & water | [Official city communication](https://www.roswellconnections.com/datacenters/) |
| [South Fulton, GA — Moratorium](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0157) | 15 | Land use & noise | [Official resolution](https://www.cityofsouthfultonga.gov/AgendaCenter/ViewFile/Agenda/_05122026-1832) · [Local industry reporting](https://www.bisnow.com/news/atlanta/data-center/south-fulton-mayor-embraces-data-centers-after-end-of-moratorium) |
| [South Fulton, GA — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0158) | 15 | Land use & noise, Energy & grid, Environment & water, Costs & taxes | [Official signed ordinance](https://www.cityofsouthfultonga.gov/AgendaCenter/ViewFile/Agenda/_08112026-1869) |
| [Mayfield, PA — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0701) | 11 | Land use & noise, Energy & grid, Environment & water, Costs & taxes | [Official ordinance PDF](https://mayfieldborough.org/wp-content/uploads/2025/11/Ordinance-2025-14-Data-Centers.pdf) |
| [Dallas, TX — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0785) | 11 | Land use & noise, Government process | [Official council-member memorandum](https://citysecretary2.dallascityhall.com/pdf/COUNCIL%20MEMOS/2026/081126.pdf) |
| [San Antonio, TX — Moratorium](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0795) | 10 | Energy & grid, Environment & water, Land use & noise | [Official council-member release](https://www.sa.gov/Directory/News-Releases/District-6-Councilmember-Calls-for-Temporary-Moratorium-on-New-Data-Centers) |
| [Culpeper County, VA — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0809) | 9 | Land use & noise | [Advocacy organization](https://www.pecva.org/region/culpeper/culpeper-quarterly-update-culpeper-puts-guardrails-on-data-centers/) |
| [Fairfax County, VA — Zoning restriction](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics&topicBasis=reviewed&event=EVT_0811) | 7 | Land use & noise | [Official county release](https://www.fairfaxcounty.gov/news/board-supervisors-approve-new-data-center-zoning-ordinance-amendment) · [Industry reporting](https://www.datacenterfrontier.com/site-selection/article/55139905/northern-virginias-fairfax-county-tightens-data-center-rules) |

## Coding decisions

- A topic needs explicit support in article text or a substantive provision. A URL, headline, navigation label, search snippet, or keyword match is insufficient.
- Land use & noise includes siting, setbacks, visual effects and nuisance noise. Environment & water requires a distinct water, ecological, pollution or environmental theme; noise alone is not counted in both categories.
- Energy & grid requires an explicit electricity-capacity or power-system theme. A generic reference to utilities is insufficient by itself.
- Costs & taxes requires a stated financial concern or cost-allocation provision; merely mentioning fiscal benefits does not establish an objection.
- Government process requires an explicit oversight, transparency, notice or public-participation concern. Routine hearings, permit processing and enforcement alone do not qualify.
- General rules is an original-workbook placeholder. It is replaced by supported specific themes rather than retained as a substantive additional concern.
- Not supported means no support was found in the material reviewed; it is not a finding that the concern is false. Unavailable sources remain unresolved.

For Prince William County, the overlay planning page supports land use; the accompanying Digital Gateway advocacy source concerns a different action and is not transferred to the overlay record. For South Fulton, the moratorium and replacement ordinance receive separate findings. The scanned, signed August ordinance was visually read across all 13 pages. The county amendment, town zoning, tax incentives and transmission sections of the Culpeper newsletter are likewise kept separate.

## Unresolved and remaining work

Milton, Georgia (EVT_0147), Olyphant, Pennsylvania (EVT_0711), Throop, Pennsylvania (EVT_0723), and Fauquier County, Virginia (EVT_0812) had inaccessible original links in this review. Their tags are neither validated nor rejected. Other reviewed records also retain partial-source limitations, including unavailable WABE and KERA links. Retry original publishers or retrieve the relevant official instruments; do not replace inaccessible text with inferred claims.

The queue retains reviewed and unresolved records, their next steps, original URLs and Proposed facility IDs. Source-supported topics describe what a source says or a regulation addresses. They do not prove the alleged harm, collective opposition, current legal effect, or applicability to an individual facility. No status finding, project relationship, county join, inventory phase or workbook value was changed by this topic review.

## Reproduction and validation

`opposition-topics-reviewed.json` stores dated findings separately from workbook imports and legal-status findings. The importer validates event IDs, topic IDs, original-source membership and finding-to-source references. The map never substitutes unreviewed workbook tags into the source-supported mode. CSV exports retain both versions and the evidence citations.

Validation: 17 Python and 14 Node tests cover the existing joins/status rules plus original-source provenance, unresolved sources, exclusion of unsupported tags, Proposed-only priority, county counting and CSV evidence. Browser checks cover both evidence modes, topic filtering, record dialogs, priority sorting, state filtering and the unchanged county-moratorium selection.
