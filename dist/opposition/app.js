(async () => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const displayDate = value => value ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z")) : "Date not recorded";
  const { filterEvents, sortEvents, toCsv, countyKeys, countyLabel, statusCategory, statusLabel, statusCategories, topicIds } = window.OppositionModel;
  let data;
  try {
    const response = await fetch("data.json?v=24");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (error) {
    $("loadStatus").textContent = "The research data could not load. Reload this page to try again, or use the Sources view.";
    return;
  }
  const { meta, events, states, facilities, pipelineCounties, topics } = data;
  let geography = null;
  try {
    const response = await fetch("counties.json?v=2");
    if (response.ok) geography = await response.json();
  } catch (error) { /* Keep the state view and research table available. */ }
  const stateNames = new Map(states.map(s => [s.abbr, s.name]));
  stateNames.set("DC", "District of Columbia");
  const topicById = new Map(topics.map(t => [t.id, t]));
  const topicLabels = (e, basis = "workbook") => topicIds(e, basis).map(id => topicById.get(id).label);
  const eventById = new Map(events.map(e => [e.id, e]));
  let facility = null, page = 0, filtered = [], activeEvent = null, mapMode = geography ? "counties" : "states";
  const pageSize = 25;
  const keys = ["q", "state", "county", "action", "status", "review", "pipeline", "concern", "topic", "topicBasis", "from", "through"];
  const form = $("filters");
  const option = (value, label = value) => `<option value="${esc(value)}">${esc(label)}</option>`;
  $("state").insertAdjacentHTML("beforeend", states.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => option(s.abbr, s.name)).join(""));
  $("state").insertAdjacentHTML("beforeend", option("DC", "District of Columbia"));
  for (const [id, values] of [["action", events.map(e => e.action)], ["concern", events.flatMap(e => e.concerns)]]) {
    $(id).insertAdjacentHTML("beforeend", [...new Set(values)].sort().map(v => option(v)).join(""));
  }
  $("status").insertAdjacentHTML("beforeend", statusCategories.map(c => option("@" + c.id, c.label)).join(""));
  $("topic").insertAdjacentHTML("beforeend", topics.map(t => option(t.id, t.label)).join(""));
  $("mapTopic").innerHTML = option("", "Most common topic") + topics.map(t => option(t.id, t.label)).join("");
  $("topicView").disabled = !geography;
  $("mapStatus").innerHTML = $("status").innerHTML;
  $("mapState").innerHTML = $("state").innerHTML;
  $("countyView").disabled = !geography;
  function updateCounties() {
    const previous = $("county").value;
    const state = $("state").value;
    const counties = new Map(events.filter(e => !state || e.state === state).flatMap(e => countyKeys(e).map((key, i) => [key, `${e.counties?.[i]?.name || countyLabel(e)}${state ? "" : `, ${e.state}`}`])));
    if (state) for (const county of geography?.counties || []) if (county.state === state) counties.set(`${state}:${county.key}`, county.name);
    $("county").innerHTML = option("", "All counties") + [...counties].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => option(value, label)).join("");
    if (counties.has(previous)) $("county").value = previous;
  }
  function readFilters() {
    return Object.fromEntries([...keys.map(key => [key, form.elements.namedItem(key).value]), ["undated", $("undated").checked]]);
  }
  const filterState = window.OppositionFilters;
  const activeFilters = window.ViewFilters.createChips($("activeFilterBar"), {
    read: () => ({ ...readFilters(), facility: facility?.id || "" }),
    describe: state => filterState.describeFilters(state, mapMode, (key, value) => key === "facility" ? facilities[value]?.name || value : [...(form.elements.namedItem(key)?.options || [])].find(option => option.value === value)?.textContent || value),
    onClear: clearViewFilter
  });
  let evidenceSelection = "";
  function clearViewFilter(key) {
    const next = filterState.resetFilters({ ...readFilters(), facility: facility?.id || "" }, mapMode, key);
    for (const name of keys.filter(name => name !== "county")) form.elements.namedItem(name).value = next[name];
    updateCounties();
    $("county").value = next.county;
    $("undated").checked = next.undated;
    facility = facilities[next.facility] || null;
    render();
  }
  function writeUrl() {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(readFilters())) {
      if (key === "undated") { if (!value) params.set(key, "0"); }
      else if (value) params.set(key, value);
    }
    if (facility) params.set("facility", facility.id);
    if (activeEvent) params.set("event", activeEvent);
    params.set("map", mapMode);
    if (mapMode === "counties" && $("mapColor").value !== "status") params.set("color", $("mapColor").value);
    if (mapMode === "counties" && !$("status").value) params.set("status", "");
    if ($("sort").value !== "newest") params.set("sort", $("sort").value);
    if (page > 0) params.set("page", String(page + 1));
    const next = location.pathname + (params.size ? "?" + params : "");
    if (location.pathname + location.search !== next) {
      history.replaceState(null, "", next);
      $("shareStatus").textContent = "";
      $("shareLink").hidden = true;
    }
    window.ViewNavigation.sync();
  }
  window.ViewNavigation.configure(() => {
    const county = geography?.counties.find(row => `${row.state}:${row.key}` === $("county").value);
    return county ? { countyFips:county.id, countyKey:county.key, countyName:county.name } : {};
  });
  const map = window.createOppositionMap({ svg: $("coverageMap"), geography, states, facilities, pipelineCounties, topics,
    onCounty(county) { facility = null; $("state").value = county.state; updateCounties(); $("county").value = `${county.state}:${county.key}`; render(); },
    onState(state) { facility = null; $("state").value = $("state").value === state ? "" : state; $("county").value = ""; updateCounties(); render(); },
    onRecord: openRecord,
    onTopic(topic) { $("topic").value = topic; render(); }
  });
  function changeMapMode(mode) {
    if (mode !== "states" && !geography) return;
    mapMode = mode;
    $("topicBasis").value = mode === "topics" ? "reviewed" : "workbook";
    $("action").value = mode === "counties" ? "Moratorium" : "";
    $("status").value = "";
    $("topic").value = "";
    $("review").value = "";
    $("concern").value = "";
    render();
  }
  function render(resetPage = true) {
    if (resetPage) page = 0;
    const filters = readFilters();
    if (mapMode === "counties") { filters.action = "Moratorium"; $("action").value = "Moratorium"; }
    $("action").disabled = mapMode === "counties";
    $("countyView").setAttribute("aria-pressed", String(mapMode === "counties"));
    $("topicView").setAttribute("aria-pressed", String(mapMode === "topics"));
    $("mapTopic").value = filters.topic;
    $("mapTopicBasis").value = filters.topicBasis;
    $("mapTopicBasisControl").hidden = mapMode !== "topics";
    $("topicCoverage").hidden = mapMode !== "topics";
    $("topicColumn").textContent = filters.topicBasis === "reviewed" ? "Source-supported topics" : "Workbook topics";
    $("mapTopicControl").hidden = mapMode !== "topics";
    $("mapStatusControl").hidden = mapMode === "topics";
    $("mapColorControl").hidden = mapMode !== "counties";
    $("statusCoverage").hidden = mapMode !== "counties";
    $("stateView").setAttribute("aria-pressed", String(mapMode === "states"));
    $("mapStatus").value = filters.status;
    $("mapState").value = filters.state;
    const invalidDates = filters.from && filters.through && filters.from > filters.through;
    $("dateError").hidden = !invalidDates;
    filtered = sortEvents(filterEvents(events, filters, facility), $("sort").value);
    $("recordCount").textContent = filtered.length.toLocaleString();
    $("recordShare").textContent = `of ${meta.records.toLocaleString()} collected records`;
    $("stateCount").textContent = new Set(filtered.map(e => e.state)).size;
    $("mapScope").textContent = `${filtered.length.toLocaleString()} matching ${mapMode === "counties" ? "moratorium " : ""}${filtered.length === 1 ? "record" : "records"} · ${$("stateCount").textContent} ${$("stateCount").textContent === "1" ? "state" : "states"}`
      + (mapMode === "topics" ? ` · ${filters.topicBasis === "reviewed" ? "Source-supported topics" : "Original workbook tags"}` : "");
    activeFilters.render();
    $("recordsTitle").textContent = mapMode === "counties" ? "Moratorium records" : mapMode === "topics" ? "Opposition topics & records" : "Local action records";
    $("facilityContext").hidden = !facility;
    if (facility) $("facilityContext").innerHTML = `<div><strong>${esc(facility.name)}</strong><p>Documented project links and same-county context. County records do not establish applicability to this facility.</p></div><button id="clearFacility" type="button">Clear facility context</button>`;
    $("clearFacility")?.addEventListener("click", () => { facility = null; render(); });
    $("mapColor").disabled = mapMode !== "counties";
    map.update({ mapMode, filtered, selectedState: filters.state, selectedCounty: filters.county, eventById, colorBy: $("mapColor").value, selectedTopic: filters.topic, topicBasis: filters.topicBasis });
    const selection = mapMode !== "states" && filters.county ? `${mapMode}:${filters.county}` : "";
    if (selection && selection !== evidenceSelection) $("analysisDetails").open = true;
    evidenceSelection = selection;
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, pages - 1);
    const start = page * pageSize, shown = filtered.slice(start, start + pageSize);
    $("records").innerHTML = shown.map(e => `<tr><td><button class="record-link" type="button" data-event="${esc(e.id)}">${esc(e.jurisdiction)}</button><span class="cell-note">${esc(stateNames.get(e.state) || e.state)} · ${esc(countyLabel(e))}</span></td><td>${esc(e.action)}</td><td>${esc(displayDate(e.eventDate))}${e.effectiveDate && e.effectiveDate === e.eventDate ? '<span class="cell-note">Effective date</span>' : ""}</td><td><span class="status-pill ${statusCategory(e)}">${esc(statusLabel(e))}</span><span class="cell-note">${e.statusReview ? `Status checked ${esc(displayDate(e.statusReview.checkedAt))}` : "Status not yet reviewed"}${filters.pipeline === "proposed" ? ` · ${e.proposedFacilityCount} Proposed facility records in county context` : e.pipelineFacilityCount ? ` · ${e.pipelineFacilityCount} pipeline facility records in county context` : ""}</span></td><td><div class="topic-tags">${topicLabels(e, filters.topicBasis).map(t => `<span>${esc(t)}</span>`).join("") || "Not recorded"}</div><span class="cell-note">${e.topicReview ? (e.topicReview.outcome === "reviewed" ? "Topics checked " : "Topic review unresolved · ") + esc(displayDate(e.topicReview.checkedAt)) : "Topics not yet reviewed"}</span></td><td><span class="review-label ${e.reviewedAt ? "checked" : ""}">${e.statusReview ? (e.lifecycle === "Reported in effect (reviewed)" || e.statusReview.evidenceType.startsWith("Local reporting") ? "Reviewed reporting" : "Status source checked") : e.reviewedAt ? "Scoped source check" : "Not reviewed"}</span><span class="cell-note">${e.sources.length} source link${e.sources.length === 1 ? "" : "s"}${e.facilityLinks.length ? " · Project evidence" : ""}</span></td></tr>`).join("");
    $("records").querySelectorAll("[data-event]").forEach(button => button.addEventListener("click", () => openRecord(button.dataset.event)));
    $("resultsSummary").textContent = filtered.length ? `${start + 1}–${start + shown.length} of ${filtered.length.toLocaleString()} matching records` : "0 matching records";
    $("empty").hidden = !!filtered.length;
    $("pageLabel").textContent = `Page ${page + 1} of ${pages}`;
    $("previous").disabled = page === 0;
    $("next").disabled = page >= pages - 1;
    $("export").disabled = !filtered.length;
    writeUrl();
  }
  function sourceList(sourceUrls) {
    return `<ul class="source-list">${sourceUrls.map((url, i) => { const host = new URL(url).hostname.replace(/^www\./, ""); return `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${i + 1}. ${esc(host)}</a><span>${esc(url)}</span></li>`; }).join("")}</ul>`;
  }
  function topicReviewHtml(e) {
    const r = e.topicReview;
    if (!r) return '<h3>Topic review</h3><p>Topic tags have not yet been checked against the original sources.</p>';
    const label = id => esc(topicById.get(id)?.label || id);
    return `<section class="status-review"><h3>Topic review · ${esc(displayDate(r.checkedAt))}</h3><p><strong>${r.outcome === "reviewed" ? "Source-supported topics" : "Topic review unresolved"}</strong>. ${esc(r.coverage)}.</p>${r.findings.map(f => `<p><strong>${label(f.topic)}</strong> — ${esc(f.basis)}<br><span class="secondary">${esc(f.locator)} · ${f.sourceIndexes.map(i => `<a href="${esc(r.sources[i].url)}" target="_blank" rel="noopener noreferrer">Source ${i + 1}</a>`).join(" · ")}</span></p>`).join("")}<h4>Original tag assessment</h4><ul>${r.originalAssessments.map(a => `<li>${label(a.topic)}: ${esc(a.outcome)}</li>`).join("")}</ul><p>${esc(r.scopeNote)}</p><p class="secondary">Supported means the source states a concern or regulatory theme, not that a claimed impact is proven. Not supported means no support found in the material reviewed; it does not disprove the concern.</p><details><summary>Topic sources & remaining checks</summary><ul>${r.sources.map((source, i) => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">Source ${i + 1}: ${esc(new URL(source.url).hostname)}</a> · ${esc(source.type)} · ${esc(source.outcome)}${source.provenance ? `<br><span class="secondary">${esc(source.provenance)}: ${esc(source.actionMatch)}</span>` : ""}</li>`).join("")}</ul><p>${esc(r.followUp)}</p></details></section>`;
  }
  function statusReviewHtml(e) {
    const r = e.statusReview;
    if (!r) return '<h3>Status review</h3><p>Current status has not been independently reviewed for this record.</p>';
    return `<section class="status-review"><h3>Status review · ${esc(displayDate(r.checkedAt))}</h3><p><strong>${esc(e.lifecycle)}</strong> · ${esc(r.evidenceType)}</p><p>${esc(r.basis)}</p><dl class="record-facts">${r.effectiveDate ? `<dt>Reviewed instrument starts</dt><dd>${esc(displayDate(r.effectiveDate))}</dd>` : ""}${r.endDate ? `<dt>Reviewed end date</dt><dd>${esc(displayDate(r.endDate))}</dd>` : ""}${r.endDateBasis ? `<dt>End-date basis</dt><dd>${esc(r.endDateBasis)}</dd>` : ""}<dt>Jurisdiction & scope</dt><dd>${esc(r.scope)}</dd>${r.exceptions ? `<dt>Exceptions</dt><dd>${esc(r.exceptions)}</dd>` : ""}</dl>${r.followUp ? `<p><strong>Still to verify:</strong> ${esc(r.followUp)}</p>` : ""}${r.nextReview ? `<p>Next date to check: ${esc(displayDate(r.nextReview))}.</p>` : ""}${sourceList(r.sources)}<p class="secondary">This finding is dated to the review. It is not a live confirmation of legal status or applicability to a particular facility.</p></section>`;
  }
  function pipelineHtml(e) {
    if (!e.pipelineFacilityCount) return "";
    return `<h3>Proposed / development facilities in the same ${e.counties.length > 1 ? "counties" : "county"}</h3><p>${e.pipelineFacilityCount} inventory records. These are geographic context; facility applicability has not been established by a county match.</p><ul>${e.pipelineFacilityIds.slice(0, 8).map(id => { const f = facilities[id]; return `<li><a href="../?facility=${encodeURIComponent(id)}">${esc(f.name)}</a> · ${esc(f.phase)} · ${esc(f.city)}</li>`; }).join("")}</ul>${e.pipelineFacilityCount > 8 ? '<p class="secondary">Showing the first 8 records; the review queue includes all related inventory IDs.</p>' : ""}`;
  }
  function openRecord(id) {
    const e = eventById.get(id);
    if (!e) return;
    activeEvent = id;
    $("recordDetail").innerHTML = `<div class="dialog-header"><div><p class="eyebrow">${esc(e.id)} · ${esc(e.state)}</p><h2 id="recordTitle">${esc(e.jurisdiction)}</h2><p>${esc(e.action)} · ${esc(countyLabel(e))}</p></div><button id="closeRecord" type="button" aria-label="Close record">×</button></div>
      <div class="dialog-body"><p class="status-pill ${statusCategory(e)}">${esc(statusLabel(e))}</p>${e.summary ? `<p class="record-summary">${esc(e.summary)}</p>` : ""}${topicReviewHtml(e)}${statusReviewHtml(e)}
      <h3>Dates & status</h3><dl class="record-facts"><dt>Reported date</dt><dd>${esc(displayDate(e.eventDate))}</dd><dt>Date basis</dt><dd>${esc(e.dateBasis)}</dd><dt>Detailed status</dt><dd>${esc(e.lifecycle)}</dd><dt>Workbook status</dt><dd>${esc(e.reportedStatus)}</dd>${e.effectiveDate ? `<dt>Reported effective date</dt><dd>${esc(displayDate(e.effectiveDate))}</dd>` : ""}${e.reviewedExpirationDate ? `<dt>Source-checked end date</dt><dd>${esc(displayDate(e.reviewedExpirationDate))}</dd>` : ""}</dl>
      ${e.previousExpirationDates.length ? `<p class="historical-note">Older context recorded an end date of ${e.previousExpirationDates.map(d => esc(displayDate(d.date))).join("; ")} (October 8 snapshot). This is historical information; extensions or replacement rules may exist.</p>` : ""}
      <h3>Evidence review</h3><p>${e.reviewedAt ? `<strong>Source checked ${esc(displayDate(e.reviewedAt))}.</strong> ${esc(e.reviewScope)}` : "No separate status or project-evidence review is published. Topic findings, when available, are shown above."}</p>
      ${e.reviewNote ? `<p>${esc(e.reviewNote)}</p>` : ""}
      <p><strong>Source-checked concerns:</strong> ${e.concerns.length ? esc(e.concerns.join(" · ")) : "Not assessed"}</p>
      <h3>Workbook topics</h3><div class="topic-tags">${topicLabels(e).map(t => `<span>${esc(t)}</span>`).join("") || "Not recorded"}</div><p class="secondary">Imported from 1_Events, columns N–O, row ${e.sourceRow}. These classifications are not independently verified; they are preserved separately from the dated topic findings and other source-checked concerns.</p><details><summary>Original topic tags</summary><p>${esc((e.workbookTopics?.tags || []).join(" | "))}</p><p>Subtags: ${esc((e.workbookTopics?.subtags || []).join(" | ") || "None supplied")}</p></details>
      <h3>Facility connection & geography</h3><p>${esc(e.scope)}</p>${e.facilityLinks.length ? `<ul>${e.facilityLinks.map(link => `<li><a href="../?facility=${encodeURIComponent(link.facilityId)}">${esc(facilities[link.facilityId].name)}</a><p>${esc(link.relationship)}. ${esc(link.basis)}</p></li>`).join("")}</ul>` : "<p>No reviewed project association is published for this record.</p>"}<p class="secondary">County: ${esc(e.countyBasis)}</p>
      ${e.geographyReview?.sources.length ? `<p>Geographic match: ${esc(e.geographyReview.matchedName)} · Census ${esc(e.geographyReview.sourceVintage)} · checked ${esc(displayDate(e.geographyReview.checkedAt))}.</p>${sourceList(e.geographyReview.sources)}` : ""}${pipelineHtml(e)}
      ${e.researchNotes ? `<details class="research-notes"><summary>Original research notes</summary><p>${esc(e.researchNotes)}</p></details>` : ""}
      <h3>Original source links</h3>${sourceList(e.sources)}${e.reviewSources.length ? `<h3>Sources used in this review</h3>${sourceList(e.reviewSources)}` : ""}
      <h3>Record provenance</h3><p>University of Virginia National Security Institute · ${esc(meta.sourceWorkbook)} · 1_Events, row ${e.sourceRow}. Imported ${esc(displayDate(meta.importedAt))}.</p><p>${e.candidateAddition ? "No matching jurisdiction or source URL was found in the older opposition inputs. This is a candidate addition, not a confirmed new event." : "This place or a source URL also appears in the older opposition inputs. Shared references indicate possible overlap, not an independently confirmed duplicate."}</p>
      <button id="copyRecord" type="button">Copy record link</button><span id="copyStatus" role="status"></span></div>`;
    $("closeRecord").addEventListener("click", () => $("recordDialog").close());
    $("copyRecord").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); $("copyStatus").textContent = " Link copied"; }
      catch { $("copyStatus").textContent = " Copy the link from your address bar."; }
    });
    if (!$("recordDialog").open) $("recordDialog").showModal();
    writeUrl();
  }
  $("recordDialog").addEventListener("close", () => { activeEvent = null; writeUrl(); });
  $("shareView").addEventListener("click", async () => {
    writeUrl();
    const link = location.href;
    try {
      await navigator.clipboard.writeText(link);
      if (location.href !== link) return;
      $("shareStatus").textContent = "View link copied";
      $("shareLink").hidden = true;
    } catch {
      if (location.href !== link) return;
      $("shareLink").hidden = false;
      $("shareLink").value = link;
      $("shareLink").focus();
      $("shareLink").select();
      $("shareStatus").textContent = "Copy the link below";
    }
  });
  form.addEventListener("submit", e => e.preventDefault());
  form.addEventListener("input", e => { if (e.target.id === "state") { $("county").value = ""; updateCounties(); } render(); });
  $("sort").addEventListener("change", () => render());
  $("resetFilters").addEventListener("click", () => clearViewFilter("all"));
  $("countyView").addEventListener("click", () => changeMapMode("counties"));
  $("topicView").addEventListener("click", () => changeMapMode("topics"));
  $("mapTopicBasis").addEventListener("change", () => { $("topicBasis").value = $("mapTopicBasis").value; render(); });
  $("mapTopic").addEventListener("change", () => { $("topic").value = $("mapTopic").value; render(); });
  $("stateView").addEventListener("click", () => changeMapMode("states"));
  $("mapStatus").addEventListener("change", () => { $("status").value = $("mapStatus").value; render(); });
  $("mapColor").addEventListener("change", () => render(false));
  $("mapState").addEventListener("change", () => { facility = null; $("state").value = $("mapState").value; $("county").value = ""; updateCounties(); render(); });
  $("previous").addEventListener("click", () => { page--; render(false); });
  $("next").addEventListener("click", () => { page++; render(false); });
  $("export").addEventListener("click", () => {
    const blob = new Blob(["\uFEFF" + toCsv(filtered, meta.importedAt)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `local-opposition-${meta.importedAt}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("coverageNote").textContent = meta.coverage;
  $("credit").textContent = meta.credit;
  $("completeness").textContent = `${meta.records} records across ${meta.states} states. ${meta.recoveredCounty} county labels recovered from existing geography; ${meta.geographyReviewed} records received a separate geography review; ${meta.missingCounty} have no county label. ${meta.multiCounty} records span multiple counties and ${meta.statewideRecords} are statewide. ${meta.missingDate} records have no reported date. Imported ${displayDate(meta.importedAt)}; import date is not a claim that all records were verified on that date.`;
  $("statusCoverage").textContent = `${meta.statusReviewed} of ${events.filter(e => e.action === "Moratorium").length} moratorium records have a dated status review; ${meta.inEffectReviewed} have an official-source in-effect finding. Reviewed ${displayDate(meta.statusReviewedAt)}. Remaining records require review.`;
  $("topicCoverage").innerHTML = `${meta.topicsReviewed} of ${meta.records} records have source-supported topics as of ${esc(displayDate(meta.topicsReviewedAt))}; ${meta.topicReviewAttempts - meta.topicsReviewed} attempted checks remain unresolved. Review now also covers counties with operating, expanding, other pipeline or cancelled facilities. Within the original Proposed-only cohort, ${meta.topicPriorityReviewed} of ${meta.topicPriorityRecords} records have supported topics. Review coverage is limited; uncolored counties do not establish an absence of opposition. <a href="topic-review-facility-priorities.csv" download>Broader pending topic-review queue</a>.`;
  const params = new URLSearchParams(location.search);
  if (geography) mapMode = params.get("map") === "states" || (!params.has("map") && (params.has("facility") || params.has("event") || params.has("action") && params.get("action") !== "Moratorium")) ? "states" : "counties";
  if (geography && params.get("map") === "topics") mapMode = "topics";
  if (mapMode === "topics") $("topicBasis").value = "reviewed";
  const savedStatus = params.get("status");
  if (savedStatus && ![...$("status").options].some(o => o.value === savedStatus) && (savedStatus === "@current" || events.some(e => e.lifecycle === savedStatus))) {
    const label = savedStatus === "@current" ? "Active + unverified reports" : `Saved filter: ${savedStatus}`;
    $("status").insertAdjacentHTML("beforeend", option(savedStatus, label));
    $("mapStatus").innerHTML = $("status").innerHTML;
  }
  for (const key of keys.filter(k => k !== "county")) if (params.has(key) && (key !== "topicBasis" || ["workbook", "reviewed"].includes(params.get(key)))) form.elements.namedItem(key).value = params.get(key);
  updateCounties();
  if (params.has("county")) $("county").value = params.get("county");
  if (params.has("sort") && ["newest", "oldest", "place", "pipeline", "proposed"].includes(params.get("sort"))) $("sort").value = params.get("sort");
  if (params.get("color") === "scope") $("mapColor").value = "scope";
  $("undated").checked = params.get("undated") !== "0";
  facility = facilities[params.get("facility")] || null;
  const savedPage = Number(params.get("page"));
  page = Number.isSafeInteger(savedPage) && savedPage > 0 ? savedPage - 1 : 0;
  $("loadStatus").hidden = true;
  $("explorer").hidden = false;
  render(false);
  if (params.has("event")) openRecord(params.get("event"));
})();
