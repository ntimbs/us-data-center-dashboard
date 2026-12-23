(function (root) {
  "use strict";
  const fmt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  function metricsMarkup({ title, items, note = "" }) {
    return `<section class="selected-summary" aria-label="${escape(title)}"><h3>${escape(title)}</h3>
      <dl class="selected-summary-values">${items.map(item => `<div><dt>${escape(item.label)}</dt><dd>${escape(item.value)}${item.detail ? `<small>${escape(item.detail)}</small>` : ""}</dd></div>`).join("")}</dl>
      ${note ? `<p class="selected-summary-note">${escape(note)}</p>` : ""}</section>`;
  }
  function capacityMarkup(summary, title = "Facilities in this area") {
    const mw = group => !group.count ? "—" : group.mw === null ? "Unknown" : `${fmt.format(group.mw)} MW`;
    const coverage = group => group.count ? `${fmt.format(group.known)} of ${fmt.format(group.count)} report MW${group.known && group.unknown ? " · partial coverage" : ""}` : "No matching facilities";
    const otherCount = summary.count - summary.operating.count - summary.pipeline.count;
    const items = [
      { label:"Matching facilities", value:fmt.format(summary.count), detail:`${fmt.format(summary.operating.count)} operating · ${fmt.format(summary.pipeline.count)} in pipeline${otherCount ? ` · ${fmt.format(otherCount)} other statuses` : ""}` },
      { label:"Operating capacity", value:mw(summary.operating), detail:coverage(summary.operating) },
      { label:"Pipeline capacity", value:mw(summary.pipeline), detail:coverage(summary.pipeline) }
    ];
    const overview = metricsMarkup({ title, items, note:"Area totals follow the map filters and timeline." });
    const breakdown = `<details class="selected-summary-explainer"><summary>Capacity coverage &amp; definitions</summary>
      <p>${fmt.format(summary.known)} of ${fmt.format(summary.count)} facilities report MW; ${fmt.format(summary.unknown)} have unknown capacity. Unknown MW is not treated as zero.</p>
      <p>Pipeline includes Development, Proposed, and Pre-proposal. Expanding, Suspended, and Cancelled records are separate.</p>
      <div class="selected-summary-table" tabindex="0" role="region" aria-label="Capacity by project status"><table><caption>Reported capacity by current status</caption><thead><tr><th scope="col">Status</th><th scope="col">Reported MW</th><th scope="col">Coverage</th></tr></thead><tbody>${summary.phases.filter(group => group.count).map(group => `<tr><th scope="row">${escape(group.phase)}</th><td>${mw(group)}</td><td>${fmt.format(group.known)} of ${fmt.format(group.count)}</td></tr>`).join("") || '<tr><td colspan="3">No matching facilities.</td></tr>'}</tbody></table></div>
      <p>Reported facility or campus MW uses range midpoints. It is not measured electricity use or verified available capacity. Campus and expansion figures may overlap.</p>
    </details>`;
    return overview.replace("</section>", `${breakdown}</section>`);
  }
  const api = { metricsMarkup, capacityMarkup };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SelectedSummary = api;
})(typeof window !== "undefined" ? window : globalThis);
