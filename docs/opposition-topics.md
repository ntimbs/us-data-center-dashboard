# Moratorium categories and opposition topics

Released 11 December 2026. [County moratoria](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=counties) · [Main topics](https://ntimbs.github.io/us-data-center-dashboard/opposition/?map=topics)

## Clear status categories

The interface groups the detailed lifecycle findings into six labels. It preserves each original workbook claim, detailed lifecycle, source type, and review date in the record and CSV. This release changes presentation; it does not perform a new legal-status review. Status evidence remains dated 10 December 2026.

| Display category | Detailed lifecycle included | Moratorium records |
| --- | --- | ---: |
| Active | In effect at review; Reported in effect (reviewed) | 9 |
| Scheduled | Scheduled | 1 |
| Proposed | Proposed | 41 |
| Ended | Ended (source confirmed); Ended (reported) | 3 |
| Not adopted | Defeated; Retracted | 28 |
| Status unclear | Enacted; current status unverified; Reported end date passed | 513 |

The default county view includes all 595 moratorium records. When a county has several statuses, its color follows Active, Status unclear, Scheduled, Proposed, Ended, then Not adopted. The county panel lists the full distribution. A city or utility action does not become a countywide rule. The jurisdiction color view remains available.

Old links using detailed statuses or `status=@current` retain their exact selection. A saved-filter option appears only when needed to represent that older link. New links use the short categories.

## Source-supported topics

The Main topics map now has **412 source-supported records across 238 counties**, from **416 distinct records attempted**, checked through December 18, 2026. The nineteenth review searched alternate public archives for Pleasant’s July 14 and November 10 recordings and inspected an alternate Plain adoption transcript on December 21. No usable alternate Pleasant recording was obtained; the Plain transcript points to the same previously reviewed recording and adds no specific topic. **Four remain unresolved and zero are unreviewed** in the qualifying cohort. Pleasant and Plain’s entries record the new searches; the other two retain their preceding reviews. The 412 supported reviews retain their dates. The [nineteenth review](topic-review-2026-12-21-batch19.md) documents the bounded archive results, social-page login wall and transcript provenance. Nobody was contacted; request drafts remain unsent and on hold. All preceding reviews are preserved. See the [remaining evidence queue](https://ntimbs.github.io/us-data-center-dashboard/opposition/topic-review-facility-priorities.csv). Richfield’s findings from the [thirteenth review](topic-review-2026-12-18-batch13.md) retain their follow-up-policy scope: water uses official planning minutes; energy and land use attributed remarks in an original council-meeting report. Earlier automatic-transcript findings retain caption limitations and attributed claims; Oshtemo’s earlier findings use a complete index-preserved original staff memorandum, with the unavailable PDF and lack of visual comparison disclosed. Qualifying facilities are Operating, Expanding, Proposed, Pre-proposal, Development or Cancelled; Suspended and Unknown are excluded. Distinct facility IDs are counted across each record’s associated counties. County association determines review priority, not whether an action applies to a particular facility. Development does not necessarily mean construction has started. The original Proposed-only export retains all 283 records and its phase definition; 282 now have supported topics and one remains unresolved.

Each finding identifies the topic, a short paraphrase, the source passage or page, and its source link. Supplemental sources are labeled separately and document their match to the recorded action; original workbook URLs are preserved. Original tags are assessed as supported, replaced by specific topics, not supported in reviewed material, or unresolved. The workbook values remain unchanged. Unavailable or unreviewed records never fall back to workbook tags in the source-supported map. A source-supported regulatory theme is not proof of harm, public sentiment, or opposition to a particular facility.

Use **Topic evidence → Original workbook tags** for the full collection below. Share links preserve `topicBasis=reviewed` or `topicBasis=workbook`; `pipeline=proposed` restricts county context to the Proposed phase. The source-supported map may be sparse because review coverage is limited, not because other counties lack opposition.

## Workbook topic mapping

Topics come from `DC_Opposition_Master.xlsx`, `1_Events!N2:O880` (`framing_tags` and `framing_subtags`), imported on 11 December 2026. The workbook remains unchanged; SHA-256: `25b7d38da1e7899978a1e8c202779446bbde6bcc10ff3a3cbd4c0c0b3352c0ba`.

| Workbook code | Display label | Records tagged |
| --- | --- | ---: |
| Grid_Energy | Energy & grid | 185 |
| Land_Use_Noise | Land use & noise | 156 |
| Financial_Tax | Costs & taxes | 117 |
| Environmental | Environment & water | 50 |
| Governance_Transparency | Government process | 168 |
| General_Regulatory | General rules | 433 |

These are the workbook's classifications, not independently verified concerns. The original codes and subtags are preserved, with workbook row provenance. A status review does not validate topic classification. General rules identifies records without a specific topic tag; it is not an additional substantive concern inferred from the record. No new keyword or source-URL classifier is applied. Source-checked concern tags remain in their own field and filter.

The original-workbook setting includes all 879 records, across all actions and statuses. A record may have several tags. Counts therefore overlap and must not be summed as unique events, people, projects, or measures of opposition intensity. The 446 specifically tagged records contribute 676 specific-topic assignments; 433 records have only the general code.

The default map chooses the most frequent specific topic among matching records in a county. It ignores the general code when any specific topic is available. Equal top counts display Mixed topics; the county panel shows all counts. Selecting an individual topic instead shades counties by matching record count (1, 2–4, or 5+). Filters, county selection, pagination, record links and CSV export share the same selection.

A record counts once in each associated county and once in total record counts. The 794 mapped records, 82 unresolved locations, and three statewide records are accounted for separately. Unmapped and statewide records remain in the table and selection-wide topic counts. An empty county is unknown coverage, not evidence that opposition is absent.

## Rebuild and checks

```sh
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_opposition.py /path/to/DC_Opposition_Master.xlsx --snapshot 2026-12-10 --topics-imported-at 2026-12-11
PYTHONDONTWRITEBYTECODE=1 python3 scripts/build_sources.py
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -q
node --test tests/opposition.test.cjs
python3 scripts/validate_data.py
```

The importer rejects unknown topic codes instead of silently mapping them. Tests cover exact topic counts, duplicate tags, multi-county counting, tied leaders, general-only records, separate source-checked concerns, CSV provenance, category partitions and older status links.
