(function (root) {
  "use strict";
  const core = typeof module !== "undefined" && module.exports ? require("./facility-explorer.js") : root.FacilityExplorer;
  const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const columns = [["name", "Facility"], ["operator", "Operator"], ["phase", "Status"], ["mw", "Reported MW"]];
  const sortKeys = columns.map(([key]) => key);
  const defaults = { query: "", sort: "name", direction: "asc", page: 1 };
  const pageSize = 25;
  const facilityHref = id => `../?${new URLSearchParams({ facility: id })}`;
  const areaRows = (facilities, areaKey, areaId) => areaId ? facilities.filter(f => f[areaKey] === areaId) : [];
  const queryText = value => typeof value === "string" ? value.slice(0, 2000) : "";
  const normalize = value => String(value ?? "").trim().replace(/\s+/g, " ").toLocaleLowerCase("en-US");
  function searchRows(records, query) {
    const term = normalize(queryText(query));
    return term ? records.filter(f => [f.name, f.operator].some(value => normalize(value).includes(term))) : records;
  }

  function tablePage(records, options = {}) {
    const sort = sortKeys.includes(options.sort) ? options.sort : defaults.sort;
    const direction = options.direction === "desc" ? "desc" : "asc";
    const query = queryText(options.query);
    const sorted = core.sortFacilities(searchRows(records, query), sort, direction);
    const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
    const requestedPage = Number.isSafeInteger(options.page) ? options.page : 1;
    const page = Math.max(1, Math.min(pages, requestedPage));
    const start = (page - 1) * pageSize;
    return { query, sort, direction, page, pages, total: sorted.length, from: sorted.length ? start + 1 : 0,
      to: Math.min(start + pageSize, sorted.length), rows: sorted.slice(start, start + pageSize) };
  }

  function tableMarkup(records, options, context) {
    const result = tablePage(records, options);
    return `<section class="area-facilities" aria-label="${escape(context.title)}">
      <div class="area-facility-heading"><h3>${escape(context.title)}</h3><button type="button" class="controls-toggle" data-area-export ${result.total ? "" : "disabled"}>Export facilities</button></div>
      <p>Matches the current filters and timeline. Names open facility details and sources in a new tab.</p>
      <div class="area-facility-search"><label for="areaFacilitySearch">Find a facility</label><div><input id="areaFacilitySearch" type="search" data-area-search placeholder="Facility or operator…" value="${escape(result.query)}" maxlength="2000" autocomplete="off" aria-describedby="areaFacilitySearchHint" aria-controls="areaFacilityResults"><button type="button" class="controls-toggle" data-area-clear ${result.query ? "" : "disabled"}>Clear search</button></div><p id="areaFacilitySearchHint">Search facility or operator names in this area. Exports include the matching facilities.</p></div>
      <p class="area-table-scroll-hint">Swipe or scroll sideways to see all columns.</p>
      <div id="areaFacilityResults" data-area-results>${resultsMarkup(result, records.length, context)}</div>
    </section>`;
  }

  function resultsMarkup(result, areaTotal, context) {
    const searching = Boolean(normalize(result.query));
    const emptyMessage = searching ? `No facilities match “${escape(result.query.trim())}” in this area. Try another facility or operator name, or clear the search.` : "No facilities in this area match the current filters and timeline.";
    return `<div class="area-facility-scroll" role="region" aria-label="Facility table" tabindex="0">
        <table><caption class="area-table-caption">${escape(context.areaName)}: ${fmt.format(result.total)} matching facilities. Unknown operators and MW values sort last.</caption>
          <thead><tr>${columns.map(([key, label]) => {
            const active = key === result.sort;
            return `<th scope="col" aria-sort="${active ? (result.direction === "asc" ? "ascending" : "descending") : "none"}"><button type="button" data-area-sort="${key}">${label} <span aria-hidden="true">${active ? (result.direction === "asc" ? "↑" : "↓") : "↕"}</span></button></th>`;
          }).join("")}</tr></thead>
          <tbody>${result.rows.map(f => `<tr><td><a href="${escape(facilityHref(f.id))}" target="_blank" rel="noopener noreferrer" aria-label="${escape(f.name || "Unnamed facility")} — details in a new tab">${escape(f.name || "Unnamed facility")} <span aria-hidden="true">↗</span></a></td><td>${escape(f.operator || "Unknown")}</td><td>${escape(f.phase || "Unknown")}</td><td${Number.isFinite(f.mw) ? "" : ' class="unknown-capacity"'}>${Number.isFinite(f.mw) ? fmt.format(f.mw) : "Unknown"}</td></tr>`).join("") || `<tr><td colspan="${columns.length}" class="area-table-empty">${emptyMessage}</td></tr>`}</tbody>
        </table>
      </div>
      <div class="area-facility-pagination"><span role="status" aria-atomic="true">${result.total ? `${fmt.format(result.from)}–${fmt.format(result.to)} of ${fmt.format(result.total)} ${searching ? "matches" : "facilities"}` : searching ? "0 matches" : "0 facilities"}${searching ? ` · ${fmt.format(areaTotal)} facilities in area` : ""}</span><div><button type="button" class="controls-toggle" data-area-page="previous" ${result.page === 1 ? "disabled" : ""}>Previous</button><span>Page ${result.page} of ${result.pages}</span><button type="button" class="controls-toggle" data-area-page="next" ${result.page === result.pages ? "disabled" : ""}>Next</button></div></div>`;
  }

  function facilityCsv(records, context, pageUrl) {
    const headers = ["facility_id", "facility_name", "operator", "project_status", "reported_capacity_mw", "reported_expected_online_year", "added_to_inventory", "area_id", "area_name", "timeline_basis", "through_year", "search_query", "operator_filter", "details_url"];
    const rows = records.map(f => [f.id, f.name, f.operator, f.phase, Number.isFinite(f.mw) ? f.mw : null, f.onlineYear, f.dateCreated,
      context.areaId, context.areaName, context.basis, context.year, context.query, context.operatorFilter, new URL(facilityHref(f.id), pageUrl).href]);
    const csvCell = value => {
      let text = String(value ?? "");
      if (typeof value === "string" && (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    return [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\n");
  }

  function createTable(onChange = () => {}, environment = root) {
    let state = { ...defaults }, records = [], context = null, element = null, signature = "";
    function render(focusSelector, resultsOnly = false) {
      if (!element) return;
      const result = tablePage(records, state);
      state = { query: result.query, sort: result.sort, direction: result.direction, page: result.page };
      if (resultsOnly) {
        // Keep the search input in place so typing, selection, and composition are uninterrupted.
        element.querySelector("[data-area-results]").innerHTML = resultsMarkup(result, records.length, context);
        element.querySelector("[data-area-export]").disabled = !result.total;
        element.querySelector("[data-area-clear]").disabled = !state.query;
      } else element.innerHTML = tableMarkup(records, state, context);
      if (focusSelector) {
        const control = element.querySelector(focusSelector);
        (control && !control.disabled ? control : element.querySelector(".area-facility-scroll")).focus({ preventScroll: true });
      }
      onChange();
    }
    function download() {
      const matches = searchRows(records, state.query);
      if (!matches.length) return;
      const csv = facilityCsv(core.sortFacilities(matches, state.sort, state.direction), { ...context, query: state.query }, environment.location.href);
      const blob = new environment.Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = environment.URL.createObjectURL(blob);
      const link = environment.document.createElement("a");
      link.href = url;
      link.download = `${context.areaId.replace(/[^a-z0-9_-]/gi, "_")}_facilities.csv`;
      link.click();
      environment.setTimeout(() => environment.URL.revokeObjectURL(url), 1000);
    }
    function handleClick(event) {
      const control = event.target.closest("button");
      if (!control || control.disabled) return;
      if (control.hasAttribute("data-area-export")) { download(); return; }
      if (control.hasAttribute("data-area-clear")) {
        state.query = ""; state.page = 1;
        element.querySelector("[data-area-search]").value = "";
        render("[data-area-search]", true);
        return;
      }
      const key = control.dataset.areaSort;
      if (sortKeys.includes(key)) {
        state.direction = key === state.sort ? (state.direction === "asc" ? "desc" : "asc") : key === "mw" ? "desc" : "asc";
        state.sort = key; state.page = 1;
        render(`[data-area-sort="${key}"]`);
      } else if (["next", "previous"].includes(control.dataset.areaPage)) {
        state.page += control.dataset.areaPage === "next" ? 1 : -1;
        render(`[data-area-page="${control.dataset.areaPage}"]`);
      }
    }
    function handleInput(event) {
      if (!event.target.matches("[data-area-search]")) return;
      state.query = queryText(event.target.value); state.page = 1;
      render(null, true);
    }
    return {
      mount(target, facilities, nextContext) {
        records = areaRows(facilities, nextContext.areaKey, nextContext.areaId);
        const nextSignature = JSON.stringify([nextContext.areaId, records.map(f => f.id)]);
        if (signature !== nextSignature) state.page = 1;
        if (context && context.areaId !== nextContext.areaId) state.query = "";
        signature = nextSignature;
        if (element !== target) {
          element?.removeEventListener("click", handleClick);
          element?.removeEventListener("input", handleInput);
          element = target;
          element.addEventListener("click", handleClick);
          element.addEventListener("input", handleInput);
        }
        context = nextContext;
        render();
      },
      getState() { return { ...state }; },
      setState(saved) {
        state = { query: saved.query, sort: saved.sort, direction: saved.direction, page: saved.page };
        render();
      },
      reset() {
        element?.removeEventListener("click", handleClick);
        element?.removeEventListener("input", handleInput);
        element = null; records = []; context = null; signature = ""; state = { ...defaults };
      }
    };
  }

  const api = { defaults, sortKeys, areaRows, searchRows, tablePage, tableMarkup, facilityHref, facilityCsv, createTable };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AreaFacilities = api;
})(typeof window !== "undefined" ? window : globalThis);
