(() => {
  const NS = "http://www.w3.org/2000/svg";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const swatch = (color, text) => `<span><i style="--swatch:${color}"></i>${text}</span>`;
  const stateColor = count => count >= 60 ? "#56d9ba" : count >= 30 ? "#24998e" : count >= 10 ? "#1d6572" : count ? "#12354a" : "#101e2b";
  window.createOppositionMap = ({ svg, geography, states, facilities, pipelineCounties, onCounty, onState, onRecord }) => {
    const counties = geography?.counties || [];
    const countyById = new Map(counties.map(c => [c.id, c]));
    const countyPaths = new Map(), statePaths = new Map();
    const stateNames = new Map(states.map(s => [s.abbr, s.name]));
    stateNames.set("DC", "District of Columbia");
    const countyLayer = document.createElementNS(NS, "g"), stateLayer = document.createElementNS(NS, "g");
    countyLayer.id = "countyLayer"; stateLayer.id = "stateLayer";
    svg.append(countyLayer, stateLayer);
    let mode = "counties", summary = { counties: new Map() }, stateCounts = new Map(), currentState = "", lastFit = "", view = [0, 0, 1000, 600], drag = null, moved = false;
    const hover = document.getElementById("mapHover");
    function path(d, kind, id) {
      const el = document.createElementNS(NS, "path");
      el.setAttribute("d", d); el.dataset[kind] = id;
      el.setAttribute("fill-rule", "evenodd"); el.setAttribute("role", "button");
      el.setAttribute("vector-effect", "non-scaling-stroke");
      const title = document.createElementNS(NS, "title"); el.append(title);
      return el;
    }
    for (const county of counties) {
      const el = path(county.path, "county", county.id);
      countyLayer.append(el); countyPaths.set(county.id, el);
    }
    for (const state of states) {
      const el = path(state.path, "state", state.abbr);
      stateLayer.append(el); statePaths.set(state.abbr, el);
    }
    function setView(next) { view = next; svg.setAttribute("viewBox", view.join(" ")); }
    function fit() {
      const selected = counties.filter(c => c.state === currentState);
      if (!currentState || !selected.length) return setView([0, 0, 1000, 600]);
      const x = Math.min(...selected.map(c => c.bbox[0])), y = Math.min(...selected.map(c => c.bbox[1]));
      const right = Math.max(...selected.map(c => c.bbox[2])), bottom = Math.max(...selected.map(c => c.bbox[3]));
      const width = Math.max(right - x + 16, (bottom - y + 16) * 5 / 3, 25), height = width * 3 / 5;
      setView([(x + right - width) / 2, (y + bottom - height) / 2, width, height]);
    }
    function zoom(factor) {
      const width = Math.min(1500, Math.max(15, view[2] * factor)), height = width * 3 / 5;
      setView([view[0] + (view[2] - width) / 2, view[1] + (view[3] - height) / 2, width, height]);
    }
    document.getElementById("mapZoomIn").addEventListener("click", () => zoom(0.65));
    document.getElementById("mapZoomOut").addEventListener("click", () => zoom(1.5));
    document.getElementById("mapZoomReset").addEventListener("click", fit);
    svg.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      moved = false;
      const rect = svg.getBoundingClientRect();
      drag = { x: e.clientX, y: e.clientY, view: [...view], scale: Math.max(view[2] / rect.width, view[3] / rect.height) };
    });
    svg.addEventListener("pointermove", e => {
      if (drag && e.buttons === 1) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 4) moved = true;
        if (moved) { svg.setPointerCapture(e.pointerId); setView([drag.view[0] - dx * drag.scale, drag.view[1] - dy * drag.scale, drag.view[2], drag.view[3]]); hover.hidden = true; }
        return;
      }
      const target = e.target.closest("path");
      if (!target || (mode === "counties" && !target.dataset.county)) { hover.hidden = true; return; }
      const rect = svg.parentElement.getBoundingClientRect();
      hover.textContent = target.getAttribute("aria-label"); hover.hidden = false;
      hover.style.left = `${Math.max(0, Math.min(e.clientX - rect.left + 12, rect.width - 260))}px`;
      hover.style.top = `${Math.max(0, e.clientY - rect.top - 65)}px`;
    });
    svg.addEventListener("pointerup", e => { drag = null; if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId); });
    svg.addEventListener("pointercancel", () => { drag = null; moved = false; hover.hidden = true; });
    svg.addEventListener("pointerleave", () => { hover.hidden = true; if (!moved) drag = null; });
    function select(target) {
      if (mode === "counties" && target?.dataset.county) onCounty(countyById.get(target.dataset.county));
      if (mode === "states" && target?.dataset.state) onState(target.dataset.state);
    }
    svg.addEventListener("click", e => { if (!moved) select(e.target.closest("path")); moved = false; });
    svg.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(e.target.closest("path")); } });
    return {
      update({ mapMode, filtered, selectedState, selectedCounty, eventById, colorBy }) {
        mode = mapMode; currentState = selectedState;
        const fitKey = `${mode}:${currentState}`;
        if (fitKey !== lastFit) { fit(); lastFit = fitKey; }
        countyLayer.style.display = mode === "counties" ? "" : "none";
        stateLayer.classList.toggle("boundary-overlay", mode === "counties");
        svg.setAttribute("aria-label", mode === "counties" ? "County moratorium records; select a county for evidence" : "Research coverage by state");
        summary = window.OppositionModel.countySummary(filtered, geography?.eventAssociations || {});
        stateCounts = new Map(); filtered.forEach(e => stateCounts.set(e.state, (stateCounts.get(e.state) || 0) + 1));
        for (const county of counties) {
          const el = countyPaths.get(county.id), value = summary.counties.get(county.id);
          const label = `${county.name}, ${county.state}: ${value ? `${value.official} officially reviewed in effect, ${value.reported} reviewed reporting, ${value.unverified} unverified, ${value.other} other-status records. ${value.county} county-level; ${value.local} municipal or utility.` : "no matching moratorium record"}`;
          el.setAttribute("fill", colorBy === "scope" ? value?.county ? "#36b9ac" : value?.local ? "#d5a95e" : "#101e2b" : value?.official ? "#36b9ac" : value?.reported ? "#71b8e5" : value?.unverified ? "#d5a95e" : value ? "#a59acb" : "#101e2b");
          el.setAttribute("aria-label", label); el.querySelector("title").textContent = label;
          el.setAttribute("tabindex", mode === "counties" && value ? "0" : "-1");
          el.setAttribute("aria-pressed", String(selectedCounty === `${county.state}:${county.key}`));
        }
        for (const state of states) {
          const el = statePaths.get(state.abbr), count = stateCounts.get(state.abbr) || 0;
          el.setAttribute("fill", mode === "counties" ? "none" : stateColor(count));
          el.setAttribute("aria-label", `${state.name}: ${count} matching research records`);
          el.querySelector("title").textContent = `${state.name}: ${count} matching research records`;
          el.setAttribute("aria-pressed", String(mode === "states" && selectedState === state.abbr));
          el.setAttribute("tabindex", mode === "states" ? "0" : "-1");
          el.setAttribute("aria-hidden", String(mode === "counties"));
        }
        document.getElementById("mapTitle").textContent = mode === "counties" ? "County moratoria" : "Research coverage by state";
        document.getElementById("mapLegend").innerHTML = mode === "counties" ? (colorBy === "scope" ? swatch("#36b9ac", "County-level action reported") + swatch("#d5a95e", "Municipal / utility action only") : swatch("#36b9ac", "In effect · official source reviewed") + swatch("#71b8e5", "In effect · reviewed reporting") + swatch("#d5a95e", "Enacted · current status unverified") + swatch("#a59acb", "Other selected status")) + swatch("#101e2b", "No matching record") : [["#12354a","1–9"],["#1d6572","10–29"],["#24998e","30–59"],["#56d9ba","60+"],["#101e2b","No matching records"]].map(([c,t]) => swatch(c,t)).join("");
        document.getElementById("mapSummary").textContent = mode === "counties" ? `${summary.counties.size} ${summary.counties.size === 1 ? "county" : "counties"} with matching records · ${summary.mapped} mapped record${summary.mapped === 1 ? "" : "s"} · ${summary.unmapped} unresolved · ${summary.statewide} statewide records in the table` : "Counts reflect the collection and your filters.";
        document.getElementById("mapNote").textContent = mode === "counties" ? (colorBy === "scope" ? "Color distinguishes county-level actions from municipal or utility context. A county-level action may cover only unincorporated areas. " : "Color shows the strongest matching status evidence in each county. Multiple local rules may coexist. ") + "No color establishes countywide applicability. Multi-county records count once in record totals." : "Record counts describe research coverage, not public sentiment.";
        const selected = counties.find(c => `${c.state}:${c.key}` === selectedCounty);
        const panel = document.getElementById("mapEvidence");
        if (mode === "counties" && selected) {
          const value = summary.counties.get(selected.id), ids = value?.ids || [];
          const pipeline = (pipelineCounties?.[`${selected.state}:${selected.key}`] || []).map(id => facilities[id]);
          panel.innerHTML = `<p class="eyebrow">${esc(stateNames.get(selected.state) || selected.state)}</p><h2>${esc(selected.name)}</h2><p>${ids.length} matching moratorium record${ids.length === 1 ? "" : "s"}.</p>${ids.length ? `<p class="secondary">${value.county} county-level · ${value.local} municipal or utility</p><div class="county-evidence-list">${ids.slice(0, 5).map(id => { const e = eventById.get(id); return `<article><button type="button" data-county-record="${esc(id)}">${esc(e.jurisdiction)}</button><p>${esc(e.lifecycle)}${e.statusReview ? `<br>Status checked ${esc(e.statusReview.checkedAt)}` : ""}</p></article>`; }).join("")}</div><a href="#recordsTitle">See all county records below</a>` : "<p>No matching record is in this collection. This does not establish that the county has no moratorium.</p>"}<p class="secondary">County boundaries provide context. Open a record to check the jurisdiction, reported dates, and sources.</p>${pipeline.length ? `<h3>Pipeline facilities in this county</h3><p class="secondary">${pipeline.length} Proposed / Development inventory records. Applicability is unverified unless a record documents it.</p><ul class="pipeline-list">${pipeline.slice(0, 5).map(f => `<li><a href="../?facility=${encodeURIComponent(f.id)}">${esc(f.name)}</a><span>${esc(f.phase)}</span></li>`).join("")}</ul>${pipeline.length > 5 ? `<p class="secondary">Showing 5 of ${pipeline.length}; full IDs are in the review queue.</p>` : ""}` : ""}`;
          panel.querySelectorAll("[data-county-record]").forEach(button => button.addEventListener("click", () => onRecord(button.dataset.countyRecord)));
        } else {
          panel.innerHTML = `<p class="eyebrow">Explore the evidence</p><h2>${mode === "counties" ? "Where moratoria are reported" : "From a local action to its source"}</h2><p>${mode === "counties" ? "Select a county for dated status findings, sources, and pipeline facility context. Use the status filter to isolate official-source in-effect findings." : "Select a state to browse its local action records."}</p><dl><dt>County-level action</dt><dd>A record names the county jurisdiction. Its legal reach may be limited to unincorporated areas.</dd><dt>Municipal / utility action</dt><dd>A town, city, or utility is associated with this county. The action does not necessarily cover the whole county.</dd><dt>No matching record</dt><dd>Coverage is unknown; it does not mean no restriction exists.</dd></dl><a href="#methodology">Collection notes & attribution</a>`;
        }
      }
    };
  };
})();
