(function (root) {
  "use strict";
  const countyKey = value => String(value || "").toLowerCase().replace(/\b(county|parish|borough|municipality)\b/g, "").replace(/[^a-z0-9]/g, "");
  const countyKeys = event => event.counties?.length ? event.counties.map(c => `${event.state}:${c.key}`) : event.geographyScope === "statewide" ? [`${event.state}:statewide`] : [`${event.state}:${event.countyKey || "unknown"}`];
  const countyLabel = event => event.counties?.length ? event.counties.map(c => c.name).join(" / ") : event.geographyScope === "statewide" ? "Statewide action" : event.county || "County unresolved";
  const matchesFacility = (event, facility) => !facility || event.facilityLinks.some(link => link.facilityId === facility.id) || countyKeys(event).includes(`${facility.state}:${countyKey(facility.county)}`);
  const currentStatuses = new Set(["In effect at review", "Reported in effect (reviewed)", "Enacted; current status unverified"]);
  const statusCategories = [
    {id: "active", label: "Active", color: "#48c6ae", description: "In effect at the last review; source type and date appear on each record."},
    {id: "scheduled", label: "Scheduled", color: "#ad9cdd", description: "Reported to start on a future date."},
    {id: "proposed", label: "Proposed", color: "#65b4df", description: "Under consideration; adoption is not established."},
    {id: "ended", label: "Ended", color: "#9babb6", description: "A source says the pause expired or was revoked. Other rules may remain."},
    {id: "not_adopted", label: "Not adopted", color: "#ca8e9a", description: "Reported as defeated or withdrawn."},
    {id: "unclear", label: "Status unclear", color: "#d6ad65", description: "Enactment is reported but current effect is unverified, or a stated deadline has passed without a confirmed outcome."}
  ];
  function statusCategory(event) {
    if (["In effect at review", "Reported in effect (reviewed)"].includes(event.lifecycle)) return "active";
    if (event.lifecycle === "Scheduled") return "scheduled";
    if (event.lifecycle === "Proposed") return "proposed";
    if (["Ended (source confirmed)", "Ended (reported)"].includes(event.lifecycle)) return "ended";
    if (["Defeated", "Retracted"].includes(event.lifecycle)) return "not_adopted";
    return "unclear";
  }
  const statusLabel = event => statusCategories.find(c => c.id === statusCategory(event)).label;
  const countyStatus = value => ["active", "unclear", "scheduled", "proposed", "ended", "not_adopted"].find(id => value?.statuses[id] > 0);
  const matchesStatus = (event, status) => !status || (status === "@current" ? currentStatuses.has(event.lifecycle) : status.startsWith("@") ? statusCategory(event) === status.slice(1) : event.lifecycle === status);
  const topicIds = (event, basis = "workbook") => basis === "reviewed" ? (event.topicReview?.outcome === "reviewed" ? event.topicReview.supportedIds : []) : event.workbookTopics?.ids || [];
  function statusGroup(event) {
    if (event.lifecycle === "In effect at review") return "official";
    if (event.lifecycle === "Reported in effect (reviewed)") return "reported";
    if (event.lifecycle === "Enacted; current status unverified") return "unverified";
    return "other";
  }
  function filterEvents(events, filters, facility) {
    if (filters.from && filters.through && filters.from > filters.through) return [];
    const query = (filters.q || "").trim().toLowerCase();
    return events.filter(e => (!filters.state || e.state === filters.state)
      && (!filters.county || countyKeys(e).includes(filters.county))
      && (!filters.action || e.action === filters.action)
      && matchesStatus(e, filters.status)
      && (!filters.pipeline || (filters.pipeline === "proposed" ? e.proposedFacilityCount > 0 : e.pipelineFacilityCount > 0))
      && (!filters.review || (filters.review === "status" ? !!e.statusReview : filters.review === "checked" ? !!e.reviewedAt : !e.reviewedAt))
      && (!filters.concern || e.concerns.includes(filters.concern))
      && (filters.topicBasis !== "reviewed" || e.topicReview?.outcome === "reviewed")
      && (!filters.topic || topicIds(e, filters.topicBasis).includes(filters.topic))
      && (e.eventDate ? ((!filters.from || e.eventDate >= filters.from) && (!filters.through || e.eventDate <= filters.through)) : filters.undated !== false)
      && matchesFacility(e, facility)
      && (!query || [e.jurisdiction, countyLabel(e), e.state, e.action, e.summary, e.statusReview?.basis, e.researchNotes, ...e.concerns].filter(Boolean).join(" ").toLowerCase().includes(query)));
  }
  function sortEvents(events, order) {
    return [...events].sort((a, b) => {
      if (order === "place") return a.jurisdiction.localeCompare(b.jurisdiction) || a.state.localeCompare(b.state) || a.id.localeCompare(b.id);
      if (order === "pipeline") return (b.pipelineFacilityCount || 0) - (a.pipelineFacilityCount || 0) || a.jurisdiction.localeCompare(b.jurisdiction);
      if (order === "proposed") return (b.proposedFacilityCount || 0) - (a.proposedFacilityCount || 0) || a.jurisdiction.localeCompare(b.jurisdiction);
      if (!a.eventDate || !b.eventDate) return Number(!a.eventDate) - Number(!b.eventDate) || a.id.localeCompare(b.id);
      return (order === "oldest" ? 1 : -1) * a.eventDate.localeCompare(b.eventDate) || a.id.localeCompare(b.id);
    });
  }
  function csvCell(value) {
    let text = String(value ?? "");
    if (/^[\s]*[=+@-]/.test(text) || /^[\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  }
  function countySummary(events, associations) {
    const counties = new Map();
    let unmapped = 0, mapped = 0, statewide = 0;
    for (const event of events) {
      if (event.action !== "Moratorium") continue;
      if (event.geographyScope === "statewide") { statewide++; continue; }
      const raw = associations[event.id], joins = Array.isArray(raw) ? raw : raw ? [raw] : [];
      if (!joins.length) { unmapped++; continue; }
      mapped++;
      for (const association of joins) {
        const value = counties.get(association.countyId) || { county: 0, local: 0, ids: [], official: 0, reported: 0, unverified: 0, other: 0, statuses: {} };
        if (value.ids.includes(event.id)) continue;
        value[association.scope]++;
        value[statusGroup(event)]++;
        const category = statusCategory(event);
        value.statuses[category] = (value.statuses[category] || 0) + 1;
        value.ids.push(event.id);
        counties.set(association.countyId, value);
      }
    }
    return { counties, mapped, unmapped, statewide };
  }
  function topicSummary(events, associations, basis = "workbook") {
    const counties = new Map(), seen = new Set();
    let mapped = 0, unmapped = 0, statewide = 0;
    for (const e of events) {
      if (basis === "reviewed" && e.topicReview?.outcome !== "reviewed") continue;
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      if (e.geographyScope === "statewide") { statewide++; continue; }
      const raw = associations[e.id], joins = Array.isArray(raw) ? raw : raw ? [raw] : [];
      if (!joins.length) { unmapped++; continue; }
      mapped++;
      for (const join of joins) {
        const value = counties.get(join.countyId) || {ids: [], topics: {}};
        if (value.ids.includes(e.id)) continue;
        value.ids.push(e.id);
        for (const topic of new Set(topicIds(e, basis))) value.topics[topic] = (value.topics[topic] || 0) + 1;
        counties.set(join.countyId, value);
      }
    }
    return {counties, mapped, unmapped, statewide};
  }
  function leadingTopic(value) {
    const specific = Object.entries(value?.topics || {}).filter(([id, count]) => id !== "general" && count > 0);
    if (!specific.length) return value?.topics.general ? "general" : "uncoded";
    const max = Math.max(...specific.map(([, count]) => count));
    const leaders = specific.filter(([, count]) => count === max);
    return leaders.length > 1 ? "mixed" : leaders[0][0];
  }
  function toCsv(events, importedAt) {
    const headers = ["event_id", "jurisdiction", "state", "county", "county_basis", "action", "reported_date", "date_basis", "reported_status", "status_at_snapshot", "effective_date", "reviewed_end_date", "historical_end_dates_october_8", "source_checked_at", "review_scope", "source_checked_concerns", "documented_facility_ids", "source_urls", "review_source_urls", "research_notes", "research_workbook_row", "imported_at"];
    headers.push("status_checked_at", "status_evidence_type", "status_review_basis", "reviewed_instrument_end_date", "end_date_basis", "status_review_sources", "geography_scope", "geography_review_sources", "pipeline_county_facility_count", "facility_relationships");
    headers.push("display_status", "workbook_topic_tags", "workbook_topic_subtags", "topic_basis");
    headers.push("topic_checked_at", "topic_review_outcome", "source_supported_topics", "original_topic_assessments", "topic_review_scope", "topic_evidence", "proposed_county_facility_count", "topic_review_source_provenance");
    return [headers, ...events.map(e => [e.id, e.jurisdiction, e.state, countyLabel(e), e.countyBasis, e.action, e.eventDate, e.dateBasis, e.reportedStatus, e.lifecycle, e.effectiveDate, e.reviewedExpirationDate, e.previousExpirationDates.map(d => d.date).join(" | "), e.reviewedAt, e.reviewScope, e.concerns.join(" | "), e.facilityLinks.map(l => l.facilityId).join(" | "), e.sources.join(" | "), e.reviewSources.join(" | "), e.researchNotes, e.sourceRow, importedAt, e.statusReview?.checkedAt, e.statusReview?.evidenceType, e.statusReview?.basis, e.statusReview?.endDate, e.statusReview?.endDateBasis, e.statusReview?.sources.join(" | "), e.geographyScope, e.geographyReview?.sources.join(" | "), e.pipelineFacilityCount || 0, e.facilityLinks.map(l => `${l.facilityId}: ${l.relationship}`).join(" | "), statusLabel(e), (e.workbookTopics?.tags || []).join(" | "), (e.workbookTopics?.subtags || []).join(" | "), e.workbookTopics?.basis, e.topicReview?.checkedAt, e.topicReview?.outcome, topicIds(e, "reviewed").join(" | "), (e.topicReview?.originalAssessments || []).map(a => `${a.topic}: ${a.outcome}`).join(" | "), e.topicReview?.scopeNote, (e.topicReview?.findings || []).map(f => `${f.topic}: ${f.basis} [${f.locator}] ${f.sourceIndexes.map(i => e.topicReview.sources[i].url).join("; ")}`).join(" | "), (e.proposedFacilityCount || 0), (e.topicReview?.sources || []).map(s => `${s.url}: ${s.provenance || "Original workbook source"}${s.actionMatch ? ` — ${s.actionMatch}` : ""}`).join(" | ")])].map(row => row.map(csvCell).join(",")).join("\r\n");
  }
  const api = { topicIds, countyKey, countyKeys, countyLabel, matchesFacility, matchesStatus, statusGroup, statusCategory, statusLabel, statusCategories, countyStatus, filterEvents, sortEvents, toCsv, countySummary, topicSummary, leadingTopic };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OppositionModel = api;
})(typeof window !== "undefined" ? window : globalThis);
