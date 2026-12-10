(async () => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const displayDate = value => value ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(value + "T00:00:00Z")) : "Date not recorded";
  const { filterEvents, sortEvents, toCsv } = window.OppositionModel;
  let data;
  try {
    const response = await fetch("data.json?v=2");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    data = await response.json();
  } catch (error) {
    $("loadStatus").textContent = "The research data could not load. Reload this page to try again, or use the Sources view.";
    return;
  }
  const { meta, events, states, facilities } = data;
  let geography = null;
  try {
    const response = await fetch("counties.json?v=1");
    if (response.ok) geography = await response.json();
  } catch (error) { /* Keep the state view and research table available. */ }
  const stateNames = new Map(states.map(s => [s.abbr, s.name]));
  stateNames.set("DC", "District of Columbia");
  const eventById = new Map(events.map(e => [e.id, e]));
  let facility = null, page = 0, filtered = [], activeEvent = null, mapMode = geography ? "counties" : "states";
  const pageSize = 25;
  const keys = ["q", "state", "county", "action", "status", "review", "concern", "from", "through"];
  const form = $("filters");
  const option = (value, label = value) => `<option value="${esc(value)}">${esc(label)}</option>`;
  $("state").insertAdjacentHTML("beforeend", states.slice().sort((a, b) => a.name.localeCompare(b.name)).map(s => option(s.abbr, s.name)).join(""));
  $("state").insertAdjacentHTML("beforeend", option("DC", "District of Columbia"));
  for (const [id, values] of [["action", events.map(e => e.action)], ["status", events.map(e => e.lifecycle)], ["concern", events.flatMap(e => e.concerns)]]) {
    $(id).insertAdjacentHTML("beforeend", [...new Set(values)].sort().map(v => option(v)).join(""));
  }
  $("mapStatus").innerHTML = $("status").innerHTML;
  $("mapState").innerHTML = $("state").innerHTML;
  $("countyView").disabled = !geography;
  function updateCounties() {
    const previous = $("county").value;
    const state = $("state").value;
    const counties = new Map(events.filter(e => !state || e.state === state).map(e => [`${e.state}:${e.countyKey || "unknown"}`, `${e.county || "County unresolved"}${state ? "" : `, ${e.state}`}`]));
    if (state) for (const county of geography?.counties || []) if (county.state === state) counties.set(`${state}:${county.key}`, county.name);
    $("county").innerHTML = option("", "All counties") + [...counties].sort((a, b) => a[1].localeCompare(b[1])).map(([value, label]) => option(value, label)).join("");
    if (counties.has(previous)) $("county").value = previous;
  }
  function readFilters() {
    return Object.fromEntries([...keys.map(key => [key, form.elements.namedItem(key).value]), ["undated", $("undated").checked]]);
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
    if (mapMode === "counties" && !$("status").value) params.set("status", "");
    if ($("sort").value !== "newest") params.set("sort", $("sort").value);
    history.replaceState(null, "", location.pathname + (params.size ? "?" + params : ""));
  }
  const map = window.createOppositionMap({ svg: $("coverageMap"), geography, states,
    onCounty(county) { facility = null; $("state").value = county.state; updateCounties(); $("county").value = `${county.state}:${county.key}`; render(); },
    onState(state) { facility = null; $("state").value = $("state").value === state ? "" : state; $("county").value = ""; updateCounties(); render(); },
    onRecord: openRecord
  });
  function changeMapMode(mode) {
    if (mode === "counties" && !geography) return;
    mapMode = mode;
    $("action").value = mode === "counties" ? "Moratorium" : "";
    $("status").value = mode === "counties" ? "Enacted; current status unverified" : "";
    render();
  }
  function render(resetPage = true) {
    if (resetPage) page = 0;
    const filters = readFilters();
    if (mapMode === "counties") { filters.action = "Moratorium"; $("action").value = "Moratorium"; }
    $("action").disabled = mapMode === "counties";
    $("countyView").setAttribute("aria-pressed", String(mapMode === "counties"));
    $("stateView").setAttribute("aria-pressed", String(mapMode === "states"));
    $("mapStatus").value = filters.status;
    $("mapState").value = filters.state;
    const invalidDates = filters.from && filters.through && filters.from > filters.through;
    $("dateError").hidden = !invalidDates;
    filtered = sortEvents(filterEvents(events, filters, facility), $("sort").value);
    $("recordCount").textContent = filtered.length.toLocaleString();
    $("recordShare").textContent = `of ${meta.records.toLocaleString()} collected records`;
    $("stateCount").textContent = new Set(filtered.map(e => e.state)).size;
    $("recordsTitle").textContent = mapMode === "counties" ? "Moratorium records" : "Local action records";
    $("facilityContext").hidden = !facility;
    if (facility) $("facilityContext").innerHTML = `<div><strong>${esc(facility.name)}</strong><p>Documented project links and same-county context. County records do not establish applicability to this facility.</p></div><button id="clearFacility" type="button">Clear facility context</button>`;
    $("clearFacility")?.addEventListener("click", () => { facility = null; render(); });
    map.update({ mapMode, filtered, selectedState: filters.state, selectedCounty: filters.county, eventById });
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, pages - 1);
    const start = page * pageSize, shown = filtered.slice(start, start + pageSize);
    $("records").innerHTML = shown.map(e => `<tr><td><button class="record-link" type="button" data-event="${esc(e.id)}">${esc(e.jurisdiction)}</button><span class="cell-note">${esc(stateNames.get(e.state) || e.state)} · ${esc(e.county || "County unresolved")}</span></td><td>${esc(e.action)}</td><td>${esc(displayDate(e.eventDate))}${e.effectiveDate === e.eventDate ? '<span class="cell-note">Effective date</span>' : ""}</td><td><span class="status-pill ${e.lifecycle === "Scheduled" ? "scheduled" : ""}">${esc(e.lifecycle)}</span></td><td><span class="review-label ${e.reviewedAt ? "checked" : ""}">${e.reviewedAt ? "Source checked" : "Research record"}</span><span class="cell-note">${e.sources.length} source link${e.sources.length === 1 ? "" : "s"}${e.facilityLinks.length ? " · Project evidence" : ""}</span></td></tr>`).join("");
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
  function openRecord(id) {
    const e = eventById.get(id);
    if (!e) return;
    activeEvent = id;
    $("recordDetail").innerHTML = `<div class="dialog-header"><div><p class="eyebrow">${esc(e.id)} · ${esc(e.state)}</p><h2 id="recordTitle">${esc(e.jurisdiction)}</h2><p>${esc(e.action)} · ${esc(e.county || "County unresolved")}</p></div><button id="closeRecord" type="button" aria-label="Close record">×</button></div>
      <div class="dialog-body"><p class="status-pill">${esc(e.lifecycle)}</p>${e.summary ? `<p class="record-summary">${esc(e.summary)}</p>` : ""}
      <h3>Dates & status</h3><dl class="record-facts"><dt>Reported date</dt><dd>${esc(displayDate(e.eventDate))}</dd><dt>Date basis</dt><dd>${esc(e.dateBasis)}</dd><dt>Workbook status</dt><dd>${esc(e.reportedStatus)}</dd>${e.effectiveDate ? `<dt>Reported effective date</dt><dd>${esc(displayDate(e.effectiveDate))}</dd>` : ""}${e.reviewedExpirationDate ? `<dt>Source-checked end date</dt><dd>${esc(displayDate(e.reviewedExpirationDate))}</dd>` : ""}</dl>
      ${e.previousExpirationDates.length ? `<p class="historical-note">Older context recorded an end date of ${e.previousExpirationDates.map(d => esc(displayDate(d.date))).join("; ")} (October 8 snapshot). This is historical information; extensions or replacement rules may exist.</p>` : ""}
      <h3>Evidence review</h3><p>${e.reviewedAt ? `<strong>Source checked ${esc(displayDate(e.reviewedAt))}.</strong> ${esc(e.reviewScope)}` : "Research record. Factual claims have not yet been independently source-checked for this release."}</p>
      ${e.reviewNote ? `<p>${esc(e.reviewNote)}</p>` : ""}
      <p><strong>Source-checked concerns:</strong> ${e.concerns.length ? esc(e.concerns.join(" · ")) : "Not assessed"}</p>
      <h3>Facility connection & geography</h3><p>${esc(e.scope)}</p>${e.facilityLinks.length ? `<ul>${e.facilityLinks.map(link => `<li><a href="../?facility=${encodeURIComponent(link.facilityId)}">${esc(facilities[link.facilityId].name)}</a><p>${esc(link.relationship)}. ${esc(link.basis)}</p></li>`).join("")}</ul>` : "<p>No verified project association is published for this record.</p>"}<p class="secondary">County: ${esc(e.countyBasis)}.</p>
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
  form.addEventListener("submit", e => e.preventDefault());
  form.addEventListener("input", e => { if (e.target.id === "state") { $("county").value = ""; updateCounties(); } render(); });
  $("sort").addEventListener("change", () => render());
  $("resetFilters").addEventListener("click", () => { form.reset(); facility = null; $("sort").value = "newest"; updateCounties(); changeMapMode(mapMode); });
  $("countyView").addEventListener("click", () => changeMapMode("counties"));
  $("stateView").addEventListener("click", () => changeMapMode("states"));
  $("mapStatus").addEventListener("change", () => { $("status").value = $("mapStatus").value; render(); });
  $("mapState").addEventListener("change", () => { facility = null; $("state").value = $("mapState").value; $("county").value = ""; updateCounties(); render(); });
  $("clearState").addEventListener("click", () => { $("state").value = ""; $("county").value = ""; facility = null; updateCounties(); render(); });
  $("previous").addEventListener("click", () => { page--; render(false); });
  $("next").addEventListener("click", () => { page++; render(false); });
  $("export").addEventListener("click", () => {
    const blob = new Blob(["\uFEFF" + toCsv(filtered, meta.importedAt)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `local-opposition-${meta.importedAt}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $("coverageNote").textContent = meta.coverage;
  $("credit").textContent = meta.credit;
  $("completeness").textContent = `${meta.records} records across ${meta.states} states. ${meta.recoveredCounty} county labels recovered from existing geography; ${meta.missingCounty} remain unresolved. ${meta.missingDate} records have no date. ${meta.sourceChecked} records have a documented source check. Imported ${displayDate(meta.importedAt)}; import date is not a claim that all records were verified on that date.`;
  const params = new URLSearchParams(location.search);
  if (geography) mapMode = params.get("map") === "states" || (!params.has("map") && (params.has("facility") || params.has("event") || params.has("action") && params.get("action") !== "Moratorium")) ? "states" : "counties";
  if (mapMode === "counties" && !params.has("status")) $("status").value = "Enacted; current status unverified";
  for (const key of keys.filter(k => k !== "county")) if (params.has(key)) form.elements.namedItem(key).value = params.get(key);
  updateCounties();
  if (params.has("county")) $("county").value = params.get("county");
  if (params.has("sort") && ["newest", "oldest", "place"].includes(params.get("sort"))) $("sort").value = params.get("sort");
  $("undated").checked = params.get("undated") !== "0";
  facility = facilities[params.get("facility")] || null;
  $("loadStatus").hidden = true;
  $("explorer").hidden = false;
  render();
  if (params.has("event")) openRecord(params.get("event"));
})();
