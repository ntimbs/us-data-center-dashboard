(function (root) {
  "use strict";
  const core = typeof module !== "undefined" && module.exports ? require("./facility-explorer.js") : root.FacilityExplorer;
  const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const columns = [["name", "Facility"], ["phase", "Status"], ["mw", "Reported MW"]];
  const sortKeys = columns.map(([key]) => key);
  const defaults = { sort: "name", direction: "asc", page: 1 };
  const pageSize = 25;
  const facilityHref = id => `../?${new URLSearchParams({ facility: id })}`;
  const areaRows = (facilities, areaKey, areaId) => areaId ? facilities.filter(f => f[areaKey] === areaId) : [];

  function tablePage(records, options = {}) {
    const sort = sortKeys.includes(options.sort) ? options.sort : defaults.sort;
    const direction = options.direction === "desc" ? "desc" : "asc";
    const sorted = core.sortFacilities(records, sort, direction);
    const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
    const requestedPage = Number.isSafeInteger(options.page) ? options.page : 1;
    const page = Math.max(1, Math.min(pages, requestedPage));
    const start = (page - 1) * pageSize;
    return { sort, direction, page, pages, total: sorted.length, from: sorted.length ? start + 1 : 0,
      to: Math.min(start + pageSize, sorted.length), rows: sorted.slice(start, start + pageSize) };
  }

  function tableMarkup(records, options, context) {
    const result = tablePage(records, options);
    return `<section class="area-facilities" aria-label="${escape(context.title)}">
      <div class="area-facility-heading"><h3>${escape(context.title)}</h3><button type="button" class="controls-toggle" data-area-export ${result.total ? "" : "disabled"}>Export facilities</button></div>
      <p>Matches the current filters and timeline. Names open facility details and sources in a new tab.</p>
      <div class="area-facility-scroll" role="region" aria-label="Facility table" tabindex="0">
        <table><caption class="area-table-caption">${escape(context.areaName)}: ${fmt.format(result.total)} matching facilities. Unknown MW values sort last.</caption>
          <thead><tr>${columns.map(([key, label]) => {
            const active = key === result.sort;
            return `<th scope="col" aria-sort="${active ? (result.direction === "asc" ? "ascending" : "descending") : "none"}"><button type="button" data-area-sort="${key}">${label} <span aria-hidden="true">${active ? (result.direction === "asc" ? "↑" : "↓") : "↕"}</span></button></th>`;
          }).join("")}</tr></thead>
          <tbody>${result.rows.map(f => `<tr><td><a href="${escape(facilityHref(f.id))}" target="_blank" rel="noopener noreferrer" aria-label="${escape(f.name || "Unnamed facility")} — details in a new tab">${escape(f.name || "Unnamed facility")} <span aria-hidden="true">↗</span></a></td><td>${escape(f.phase || "Unknown")}</td><td${Number.isFinite(f.mw) ? "" : ' class="unknown-capacity"'}>${Number.isFinite(f.mw) ? fmt.format(f.mw) : "Unknown"}</td></tr>`).join("") || '<tr><td colspan="3" class="area-table-empty">No facilities in this area match the current filters and timeline.</td></tr>'}</tbody>
        </table>
      </div>
      <div class="area-facility-pagination"><span role="status">${result.total ? `${fmt.format(result.from)}–${fmt.format(result.to)} of ${fmt.format(result.total)} facilities` : "0 facilities"}</span><div><button type="button" class="controls-toggle" data-area-page="previous" ${result.page === 1 ? "disabled" : ""}>Previous</button><span>Page ${result.page} of ${result.pages}</span><button type="button" class="controls-toggle" data-area-page="next" ${result.page === result.pages ? "disabled" : ""}>Next</button></div></div>
    </section>`;
  }

  function facilityCsv(records, context, pageUrl) {
    const headers = ["facility_id", "facility_name", "project_status", "reported_capacity_mw", "reported_expected_online_year", "added_to_inventory", "area_id", "area_name", "timeline_basis", "through_year", "details_url"];
    const rows = records.map(f => [f.id, f.name, f.phase, Number.isFinite(f.mw) ? f.mw : null, f.onlineYear, f.dateCreated,
      context.areaId, context.areaName, context.basis, context.year, new URL(facilityHref(f.id), pageUrl).href]);
    const csvCell = value => {
      let text = String(value ?? "");
      if (typeof value === "string" && (/^[\s]*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    return [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\n");
  }

  function createTable(onChange = () => {}, environment = root) {
    let state = { ...defaults }, records = [], context = null, element = null, signature = "";
    function render(focusSelector) {
      if (!element) return;
      const result = tablePage(records, state);
      state = { sort: result.sort, direction: result.direction, page: result.page };
      element.innerHTML = tableMarkup(records, state, context);
      if (focusSelector) {
        const control = element.querySelector(focusSelector);
        (control && !control.disabled ? control : element.querySelector(".area-facility-scroll")).focus({ preventScroll: true });
      }
      onChange();
    }
    function download() {
      if (!records.length) return;
      const csv = facilityCsv(core.sortFacilities(records, state.sort, state.direction), context, environment.location.href);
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
    return {
      mount(target, facilities, nextContext) {
        records = areaRows(facilities, nextContext.areaKey, nextContext.areaId);
        const nextSignature = JSON.stringify([nextContext.areaId, records.map(f => f.id)]);
        if (signature !== nextSignature) state.page = 1;
        signature = nextSignature;
        if (element !== target) {
          element?.removeEventListener("click", handleClick);
          element = target;
          element.addEventListener("click", handleClick);
        }
        context = nextContext;
        render();
      },
      getState() { return { ...state }; },
      setState(saved) {
        state = { sort: saved.sort, direction: saved.direction, page: saved.page };
        render();
      },
      reset() {
        element?.removeEventListener("click", handleClick);
        element = null; records = []; context = null; signature = ""; state = { ...defaults };
      }
    };
  }

  const api = { defaults, sortKeys, areaRows, tablePage, tableMarkup, facilityHref, facilityCsv, createTable };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.AreaFacilities = api;
})(typeof window !== "undefined" ? window : globalThis);
