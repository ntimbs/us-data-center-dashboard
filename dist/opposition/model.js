(function (root) {
  "use strict";
  const countyKey = value => String(value || "").toLowerCase().replace(/\b(county|parish|borough|municipality)\b/g, "").replace(/[^a-z0-9]/g, "");
  const matchesFacility = (event, facility) => !facility || event.facilityLinks.some(link => link.facilityId === facility.id) || (event.state === facility.state && !!event.countyKey && event.countyKey === countyKey(facility.county));
  function filterEvents(events, filters, facility) {
    if (filters.from && filters.through && filters.from > filters.through) return [];
    const query = (filters.q || "").trim().toLowerCase();
    return events.filter(e => (!filters.state || e.state === filters.state)
      && (!filters.county || `${e.state}:${e.countyKey || "unknown"}` === filters.county)
      && (!filters.action || e.action === filters.action)
      && (!filters.status || e.lifecycle === filters.status)
      && (!filters.review || (filters.review === "checked" ? !!e.reviewedAt : !e.reviewedAt))
      && (!filters.concern || e.concerns.includes(filters.concern))
      && (e.eventDate ? ((!filters.from || e.eventDate >= filters.from) && (!filters.through || e.eventDate <= filters.through)) : filters.undated !== false)
      && matchesFacility(e, facility)
      && (!query || [e.jurisdiction, e.county, e.state, e.action, e.summary, e.researchNotes, ...e.concerns].filter(Boolean).join(" ").toLowerCase().includes(query)));
  }
  function sortEvents(events, order) {
    return [...events].sort((a, b) => {
      if (order === "place") return a.jurisdiction.localeCompare(b.jurisdiction) || a.state.localeCompare(b.state) || a.id.localeCompare(b.id);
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
    let unmapped = 0, mapped = 0;
    for (const event of events) {
      if (event.action !== "Moratorium") continue;
      const association = associations[event.id];
      if (!association) { unmapped++; continue; }
      mapped++;
      const value = counties.get(association.countyId) || { county: 0, local: 0, ids: [] };
      value[association.scope]++;
      value.ids.push(event.id);
      counties.set(association.countyId, value);
    }
    return { counties, mapped, unmapped };
  }
  function toCsv(events, importedAt) {
    const headers = ["event_id", "jurisdiction", "state", "county", "county_basis", "action", "reported_date", "date_basis", "reported_status", "status_at_snapshot", "effective_date", "reviewed_end_date", "historical_end_dates_october_8", "source_checked_at", "review_scope", "source_checked_concerns", "documented_facility_ids", "source_urls", "review_source_urls", "research_notes", "research_workbook_row", "imported_at"];
    return [headers, ...events.map(e => [e.id, e.jurisdiction, e.state, e.county, e.countyBasis, e.action, e.eventDate, e.dateBasis, e.reportedStatus, e.lifecycle, e.effectiveDate, e.reviewedExpirationDate, e.previousExpirationDates.map(d => d.date).join(" | "), e.reviewedAt, e.reviewScope, e.concerns.join(" | "), e.facilityLinks.map(l => l.facilityId).join(" | "), e.sources.join(" | "), e.reviewSources.join(" | "), e.researchNotes, e.sourceRow, importedAt])].map(row => row.map(csvCell).join(",")).join("\r\n");
  }
  const api = { countyKey, matchesFacility, filterEvents, sortEvents, toCsv, countySummary };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OppositionModel = api;
})(typeof window !== "undefined" ? window : globalThis);
