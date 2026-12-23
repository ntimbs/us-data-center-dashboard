(function (root) {
  "use strict";
  const core = typeof module !== "undefined" && module.exports ? require("./facility-explorer.js") : root.FacilityExplorer;
  const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const capacityKeys = ["reportedMw", "operatingMw", "pipelineMw"];
  const extraPhases = { expanding: "Expanding", suspended: "Suspended", cancelled: "Cancelled", unknownStatus: "Unknown" };
  const capacityExportKeys = ["operatingMw", "operatingKnownMwCount", "pipelineMw", "pipelineKnownMwCount",
    ...Object.keys(extraPhases).flatMap(key => [`${key}Count`, `${key}Mw`, `${key}KnownMwCount`])];
  const capacityCaution = "Reported facility or campus MW uses the midpoint of a range. It is not measured electricity use or verified available capacity. Campus and expansion figures may overlap; sums are not a deduplicated estimate of grid demand.";

  function capacityVariables(variables) {
    const original = variables.find(v => v.key === "reportedMw");
    const definitions = [
      ["reportedMw", "Reported capacity · all statuses", "All current project statuses, including Expanding, Suspended, and Cancelled."],
      ["operatingMw", "Operating capacity", "Only facilities currently classified Operating; expansion records are separate."],
      ["pipelineMw", "Pipeline capacity", "Only Development, Proposed, and Pre-proposal facilities; Expanding, Suspended, and Cancelled are separate."]
    ].map(([key, label, definition]) => ({ ...original, key, label,
      definition: `Sum of reported MW in the selected facility group. ${definition}`,
      calculation: "Sum of known facility MW in each area after the current facility filters and timeline. Coverage counts are shown in the capacity breakdown.",
      missing: "Zero means no matching facilities, or an explicit reported zero. An area with matching facilities but no known MW is unknown, not zero. Partial sums include only facilities reporting MW.",
      caution: capacityCaution, basis: "Known MW summed by current status; unknown capacity remains unknown"
    }));
    return variables.flatMap(v => v.key === "reportedMw" ? definitions : [v]);
  }

  function aggregateFacilities(cells, facilities, areaKey) {
    const groups = new Map(cells.map(cell => [cell.id, []]));
    facilities.forEach(facility => groups.get(facility[areaKey])?.push(facility));
    const empty = core.capacitySummary([]);
    const mapMw = group => group.count ? group.mw : 0;
    cells.forEach(cell => {
      const records = groups.get(cell.id);
      const summary = records.length ? core.capacitySummary(records) : empty;
      cell.capacitySummary = summary;
      cell.facilityCount = summary.count;
      cell.reportedMw = mapMw(summary);
      cell.knownMwCount = summary.known;
      cell.operatingCount = summary.operating.count;
      cell.pipelineCount = summary.pipeline.count;
      cell.operatingMw = mapMw(summary.operating);
      cell.operatingKnownMwCount = summary.operating.known;
      cell.pipelineMw = mapMw(summary.pipeline);
      cell.pipelineKnownMwCount = summary.pipeline.known;
      Object.entries(extraPhases).forEach(([key, phase]) => {
        const group = summary.phases.find(row => row.phase === phase);
        cell[`${key}Count`] = group.count;
        cell[`${key}Mw`] = mapMw(group);
        cell[`${key}KnownMwCount`] = group.known;
      });
      cell.directOppositionCount = records.filter(f => f.directOpposition === 1).length;
    });
  }

  function capacityMarkup(summary, title, detail = false) {
    const mw = group => group.mw === null ? "—" : `${fmt.format(group.mw)} MW`;
    const coverage = group => group.count ? `${fmt.format(group.known)} of ${fmt.format(group.count)} facilities report MW` : "No facilities in selection";
    const coverageText = summary.count ? `${fmt.format(summary.known)} of ${fmt.format(summary.count)} facilities (${(summary.known / summary.count * 100).toFixed(1)}%) · ${fmt.format(summary.unknown)} unknown` : "No facilities selected";
    return `<section class="spatial-capacity${detail ? " spatial-capacity-detail" : ""}" aria-label="${escape(title)}">
      <${detail ? "h3" : "h2"}>${escape(title)} <small>${fmt.format(summary.count)} ${summary.count === 1 ? "facility" : "facilities"}</small></${detail ? "h3" : "h2"}>
      <div class="capacity-values">${[["Operating capacity", summary.operating], ["Pipeline capacity", summary.pipeline]].map(([label, group]) => `<div><span>${label}</span><strong>${mw(group)}</strong><small>${coverage(group)}</small></div>`).join("")}</div>
      <details class="spatial-capacity-explainer"><summary><span>Capacity coverage: ${coverageText}</span><span>How to read MW</span></summary>
        <p>Pipeline includes Development, Proposed, and Pre-proposal. Expanding, Suspended, and Cancelled are separate. Figures follow the current facility filters and timeline; statuses describe the current snapshot.</p>
        <div class="capacity-table-scroll" tabindex="0" role="region" aria-label="Reported capacity by project status"><table><caption>Reported capacity by current status</caption><thead><tr><th scope="col">Status</th><th scope="col">Reported MW</th><th scope="col">Reporting MW</th></tr></thead><tbody>${summary.phases.filter(group => group.count).map(group => `<tr><th scope="row">${escape(group.phase)}</th><td>${mw(group)}</td><td>${fmt.format(group.known)} of ${fmt.format(group.count)}</td></tr>`).join("") || '<tr><td colspan="3">No facilities selected.</td></tr>'}</tbody></table></div>
        <p>${capacityCaution} Unknown capacity is never counted as zero.</p>
      </details>
    </section>`;
  }
  function renderCapacity(element, records, title) {
    const open = element.querySelector("details")?.open;
    element.innerHTML = capacityMarkup(core.capacitySummary(records), title);
    if (open) element.querySelector("details").open = true;
  }
  function detailShareMarkup() {
    return '<div class="detail-share"><button class="controls-toggle" data-share-view type="button">Copy view link</button><span data-share-status role="status"></span><input data-share-link aria-label="Link to this selected area" readonly hidden></div>';
  }

  function createSharing({ defaults, choices, read, apply }, environment = root) {
    const { document, location, history } = environment;
    const button = document.getElementById("shareView"), status = document.getElementById("shareStatus"), field = document.getElementById("shareLink");
    let restoring = false, queued = false;
    function commit() {
      if (restoring) return;
      const query = core.writeState(read(), defaults);
      if (location.search !== `?${query}`) {
        history.replaceState(null, "", `${location.pathname}?${query}${location.hash}`);
        status.textContent = "";
        field.hidden = true;
      }
      environment.ViewNavigation?.sync();
    }
    function sync() {
      if (restoring || queued) return;
      queued = true;
      environment.queueMicrotask(() => { queued = false; commit(); });
    }
    function restore() {
      restoring = true;
      try { apply(core.readState(location.search, defaults, choices), new URLSearchParams(location.search)); }
      finally { restoring = false; }
      commit();
    }
    async function copy(control) {
      commit();
      const link = location.href;
      const container = control.closest?.(".detail-share");
      const feedback = container?.querySelector("[data-share-status]") || status;
      const linkField = container?.querySelector("[data-share-link]") || field;
      try {
        await environment.navigator.clipboard.writeText(link);
        feedback.textContent = "View link copied";
        linkField.hidden = true;
      } catch (_) {
        linkField.value = link;
        linkField.hidden = false;
        linkField.focus(); linkField.select();
        feedback.textContent = "Copy the link below";
      }
    }
    button.addEventListener("click", () => copy(button));
    document.addEventListener("click", event => {
      const control = event.target.closest("[data-share-view]");
      if (control) return copy(control);
    });
    environment.addEventListener("popstate", restore);
    return { sync, restore };
  }

  const api = { capacityKeys, capacityExportKeys, capacityVariables, aggregateFacilities, capacityMarkup, renderCapacity, detailShareMarkup, createSharing };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SpatialExplorer = api;
})(typeof window !== "undefined" ? window : globalThis);
