(() => {
  const validBounds = box => Array.isArray(box) && box.length === 4 && box.every(Number.isFinite) && box[2] >= box[0] && box[3] >= box[1];
  const matchingCounties = (counties, summary) => counties.filter(county => summary.counties.has(county.id) && validBounds(county.bbox));
  function fitBounds(bounds) {
    const boxes = bounds.filter(validBounds);
    if (!boxes.length) return null;
    const left = Math.min(...boxes.map(box => box[0])), top = Math.min(...boxes.map(box => box[1]));
    const right = Math.max(...boxes.map(box => box[2])), bottom = Math.max(...boxes.map(box => box[3]));
    // Fit complete polygons, with extra space below them for the desktop zoom controls.
    const width = Math.max((right - left) / .84, (bottom - top) / .70 * 5 / 3, 25), height = width * 3 / 5;
    return [(left + right - width) / 2, (top + bottom) / 2 - height * .42, width, height];
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { matchingCounties, fitBounds }; return; }
  const NS = "http://www.w3.org/2000/svg";
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const swatch = (color, text) => `<span><i style="--swatch:${color}"></i>${text}</span>`;
  const stateColor = count => count >= 60 ? "#56d9ba" : count >= 30 ? "#24998e" : count >= 10 ? "#1d6572" : count ? "#12354a" : "#101e2b";
  window.createOppositionMap = ({ svg, geography, states, facilities, pipelineCounties, topics, onCounty, onState, onRecord, onTopic }) => {
    const counties = geography?.counties || [];
    const model = window.OppositionModel;
    const topicById = new Map(topics.map(t => [t.id, t]));
    const topicStyle = id => topicById.get(id) || ({mixed: {label: "Mixed topics (tie)", color: "#c7d1da"}, uncoded: {label: "Topic not recorded", color: "#728699"}}[id]);
    const statusById = new Map(model.statusCategories.map(c => [c.id, c]));
    const noRecord = "#101e2b";
    const topicOpacity = count => count >= 5 ? 1 : count >= 2 ? .72 : .46;
    function topicList(counts) {
      const ranked = topics.filter(t => counts[t.id]).sort((a, b) => counts[b.id] - counts[a.id]);
      const max = Math.max(1, ...ranked.map(t => counts[t.id]));
      return `<div class="topic-ranking">${ranked.map(t => `<button type="button" data-topic="${t.id}"><span>${esc(t.label)}</span><strong>${counts[t.id]}</strong><i style="--topic-color:${t.color};width:${100 * counts[t.id] / max}%"></i></button>`).join("")}</div>`;
    }
    const countyById = new Map(counties.map(c => [c.id, c]));
    const countyPaths = new Map(), statePaths = new Map();
    const stateNames = new Map(states.map(s => [s.abbr, s.name]));
    stateNames.set("DC", "District of Columbia");
    const countyLayer = document.createElementNS(NS, "g"), stateLayer = document.createElementNS(NS, "g");
    countyLayer.id = "countyLayer"; stateLayer.id = "stateLayer";
    svg.append(countyLayer, stateLayer);
    let mode = "counties", summary = { counties: new Map() }, stateCounts = new Map(), currentState = "", lastFit = "", view = [0, 0, 1000, 600], drag = null, moved = false;
    const hover = document.getElementById("mapHover");
    const resultsButton = document.getElementById("mapZoomResults"), resultsStatus = document.getElementById("mapZoomResultsStatus");
    let resultsView = null, resultsCount = 0;
    function updateResults() {
      const stateMode = mode === "states";
      const boxes = stateMode ? [...statePaths].filter(([id]) => stateCounts.has(id)).map(([, path]) => {
        const box = path.getBBox();
        return [box.x, box.y, box.x + box.width, box.y + box.height];
      }) : matchingCounties(counties, summary).map(county => county.bbox);
      resultsView = fitBounds(boxes);
      resultsCount = boxes.length;
      resultsButton.disabled = !resultsView;
      const noun = stateMode ? "states" : "counties";
      const label = resultsCount === 1 ? (stateMode ? "state" : "county") : noun;
      resultsButton.title = resultsView ? `Focus on ${resultsCount} ${label} with matching records` : `No matching ${noun} with mapped records`;
      resultsStatus.textContent = resultsView ? "" : `No matching ${noun} with mapped records.`;
    }
    resultsButton.addEventListener("click", () => {
      if (!resultsView) return;
      setView([...resultsView]);
      hover.hidden = true;
      const noun = mode === "states" ? (resultsCount === 1 ? "state" : "states") : (resultsCount === 1 ? "county" : "counties");
      resultsStatus.textContent = `Map focused on ${resultsCount} matching ${noun}.`;
    });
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
      if (!target || (mode !== "states" && !target.dataset.county)) { hover.hidden = true; return; }
      const rect = svg.parentElement.getBoundingClientRect();
      hover.textContent = target.getAttribute("aria-label"); hover.hidden = false;
      hover.style.left = `${Math.max(0, Math.min(e.clientX - rect.left + 12, rect.width - 260))}px`;
      hover.style.top = `${Math.max(0, e.clientY - rect.top - 65)}px`;
    });
    svg.addEventListener("pointerup", e => { drag = null; if (svg.hasPointerCapture(e.pointerId)) svg.releasePointerCapture(e.pointerId); });
    svg.addEventListener("pointercancel", () => { drag = null; moved = false; hover.hidden = true; });
    svg.addEventListener("pointerleave", () => { hover.hidden = true; if (!moved) drag = null; });
    function select(target) {
      if (mode !== "states" && target?.dataset.county) onCounty(countyById.get(target.dataset.county));
      if (mode === "states" && target?.dataset.state) onState(target.dataset.state);
    }
    svg.addEventListener("click", e => { if (!moved) select(e.target.closest("path")); moved = false; });
    svg.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(e.target.closest("path")); } });
    return {
      update({ mapMode, filtered, selectedState, selectedCounty, eventById, colorBy, selectedTopic, topicBasis }) {
        mode = mapMode; currentState = selectedState;
        const isCounty = mode !== "states", isTopic = mode === "topics";
        const fitKey = `${mode}:${currentState}`;
        if (fitKey !== lastFit) { fit(); lastFit = fitKey; }
        countyLayer.style.display = isCounty ? "" : "none";
        stateLayer.classList.toggle("boundary-overlay", isCounty);
        svg.setAttribute("aria-label", isTopic ? "Opposition topics by county; select a county for records" : isCounty ? "Moratorium status by county; select a county for records" : "Research coverage by state");
        summary = isTopic ? model.topicSummary(filtered, geography?.eventAssociations || {}, topicBasis) : model.countySummary(filtered, geography?.eventAssociations || {});
        stateCounts = new Map(); filtered.forEach(e => stateCounts.set(e.state, (stateCounts.get(e.state) || 0) + 1));
        updateResults();
        for (const county of counties) {
          const el = countyPaths.get(county.id), value = summary.counties.get(county.id);
          let fill = noRecord, detail = "No matching record", opacity = 1;
          if (value && isTopic) {
            const leader = selectedTopic || model.leadingTopic(value), style = topicStyle(leader);
            fill = style.color;
            opacity = selectedTopic ? topicOpacity(value.topics[selectedTopic] || 0) : 1;
            detail = `${selectedTopic ? style.label : "Main topic: " + style.label}. ${value.ids.length} records. ` + topics.filter(t => value.topics[t.id]).map(t => `${t.label}: ${value.topics[t.id]}`).join("; ");
          } else if (value) {
            const status = statusById.get(model.countyStatus(value));
            fill = colorBy === "scope" ? value.county ? "#48c6ae" : "#d6ad65" : status.color;
            detail = model.statusCategories.filter(c => value.statuses[c.id]).map(c => `${c.label}: ${value.statuses[c.id]}`).join("; ") + `. ${value.county} county-level; ${value.local} municipal or utility.`;
          }
          const label = `${county.name}, ${county.state}: ${detail}`;
          el.setAttribute("fill", fill); el.setAttribute("fill-opacity", opacity);
          el.setAttribute("aria-label", label); el.querySelector("title").textContent = label;
          el.setAttribute("tabindex", isCounty && value ? "0" : "-1");
          el.setAttribute("aria-pressed", String(selectedCounty === `${county.state}:${county.key}`));
        }
        for (const state of states) {
          const el = statePaths.get(state.abbr), count = stateCounts.get(state.abbr) || 0;
          el.setAttribute("fill", isCounty ? "none" : stateColor(count));
          el.setAttribute("aria-label", `${state.name}: ${count} matching research records`);
          el.querySelector("title").textContent = `${state.name}: ${count} matching research records`;
          el.setAttribute("aria-pressed", String(!isCounty && selectedState === state.abbr));
          el.setAttribute("tabindex", !isCounty ? "0" : "-1");
          el.setAttribute("aria-hidden", String(isCounty));
        }
        for (const layer of [countyLayer, stateLayer]) layer.querySelectorAll('[aria-pressed="true"]').forEach(path => layer.append(path));
        const currentTopic = topicById.get(selectedTopic);
        document.getElementById("mapTitle").textContent = isTopic ? currentTopic?.label || "Main opposition topics" : isCounty ? "Moratorium status" : "Research coverage by state";
        document.getElementById("mapLegend").innerHTML = isTopic ? (currentTopic ? [1, 2, 5].map((count, i) => `<span><i style="--swatch:${currentTopic.color};opacity:${topicOpacity(count)}"></i>${["1 record", "2–4 records", "5+ records"][i]}</span>`).join("") : topics.map(t => swatch(t.color, t.label)).join("") + swatch("#c7d1da", "Mixed topics (tie)")) + swatch(noRecord, "No matching record") : isCounty ? (colorBy === "scope" ? swatch("#48c6ae", "County government") + swatch("#d6ad65", "City, town or utility only") : model.statusCategories.map(c => swatch(c.color, c.label)).join("")) + swatch(noRecord, "No matching record") : [["#12354a","1–9"],["#1d6572","10–29"],["#24998e","30–59"],["#56d9ba","60+"],[noRecord,"No matching records"]].map(([c,t]) => swatch(c,t)).join("");
        document.getElementById("mapSummary").textContent = isCounty ? `${summary.counties.size} counties with records · ${summary.mapped} mapped records · ${summary.unmapped} unresolved locations · ${summary.statewide} statewide` : "Counts reflect the collection and your filters.";
        document.getElementById("mapNote").textContent = isTopic ? (currentTopic ? "Shading counts records tagged with this topic. " : "Color shows the most common specific topic in each county. Ties show Mixed topics; General rules means no specific topic was tagged. ") + (topicBasis === "reviewed" ? "Only source-supported topics from dated reviews are shown. These describe reported concerns or regulatory themes, not proven impacts. " : "Workbook classifications are not independently verified. ") + "Records can have several topics; counts do not measure public opinion." : isCounty ? (colorBy === "scope" ? "Color identifies the level of government. County actions may cover only unincorporated land. " : "Where statuses overlap, color prioritizes Active, then Status unclear, Scheduled, Proposed, Ended and Not adopted. ") + "Open a county for the full mix. A color does not mean every facility in the county is covered." : "Record counts describe research coverage, not public sentiment.";
        const selected = counties.find(c => `${c.state}:${c.key}` === selectedCounty);
        const panel = document.getElementById("mapEvidence");
        const selectedSummary = document.getElementById("selectedAreaSummary");
        selectedSummary.hidden = !(selectedState || selectedCounty);
        if (isCounty && selected) {
          const value = summary.counties.get(selected.id);
          const pipelineCount = (pipelineCounties?.[`${selected.state}:${selected.key}`] || []).length;
          selectedSummary.innerHTML = window.SelectedSummary.metricsMarkup({
            title:`${selected.name}, ${stateNames.get(selected.state) || selected.state}`,
            items:[
              { label:"Matching records", value:value?.ids.length || 0 },
              { label:isTopic ? "Mapped topic" : "Map status", value:!value ? "No matching record" : isTopic ? (currentTopic || topicStyle(model.leadingTopic(value))).label : statusById.get(model.countyStatus(value)).label,
                detail:isTopic ? topicBasis === "reviewed" ? "Source-supported topics" : "Workbook tags" : "Full status mix in county evidence" },
              { label:"Proposed / development facilities", value:pipelineCount, detail:"County inventory context" }
            ],
            note:"Record counts follow the current filters. Facility totals are county context; a county match does not establish that an action applies to a facility. No matching record means coverage is unknown."
          }) + '<a href="#recordsTitle">View matching records</a>';
        } else if (selectedState) {
          selectedSummary.innerHTML = window.SelectedSummary.metricsMarkup({
            title:`${stateNames.get(selectedState) || selectedState} · selection`,
            items:[{ label:"Matching records", value:filtered.length }, { label:"Mapped counties with records", value:summary.counties.size }],
            note:"Counts follow the current record filters. Statewide records and unresolved county locations are not included in the county count. Research coverage does not measure public sentiment."
          }) + '<a href="#recordsTitle">View matching records</a>';
        } else {
          selectedSummary.innerHTML = "";
        }
        if (isCounty && selected) {
          const value = summary.counties.get(selected.id), ids = value?.ids || [];
          const pipeline = (pipelineCounties?.[`${selected.state}:${selected.key}`] || []).map(id => facilities[id]);
          const breakdown = isTopic ? `<h3>Topics in matching records</h3>${topicList(value?.topics || {})}<p class="secondary">${topicBasis === "reviewed" ? "Source-supported topics." : "Workbook tags."} One record can contribute to several topics.</p>` : value ? `<div class="county-statuses">${model.statusCategories.filter(c => value.statuses[c.id]).map(c => `<span class="status-pill ${c.id}">${esc(c.label)} <strong>${value.statuses[c.id]}</strong></span>`).join("")}</div><p class="secondary">${value.county} county-level · ${value.local} municipal or utility</p>` : "";
          panel.innerHTML = `<p class="eyebrow">${esc(stateNames.get(selected.state) || selected.state)}</p><h2>${esc(selected.name)}</h2><p>${ids.length} matching ${isTopic ? "research" : "moratorium"} record${ids.length === 1 ? "" : "s"}.</p>${breakdown}${ids.length ? `<div class="county-evidence-list">${ids.slice(0, 5).map(id => { const e = eventById.get(id); return `<article><button type="button" data-county-record="${esc(id)}">${esc(e.jurisdiction)}</button><p>${isTopic ? model.topicIds(e, topicBasis).map(id => esc(topicById.get(id).label)).join(", ") : `${esc(model.statusLabel(e))}${e.statusReview ? ` · Checked ${esc(e.statusReview.checkedAt)}` : " · Not reviewed"}`}</p></article>`; }).join("")}</div><a href="#recordsTitle">See all county records below</a>` : "<p>No matching record in this collection. Coverage remains unknown.</p>"}${!isTopic && pipeline.length ? `<h3>Pipeline facilities</h3><p class="secondary">${pipeline.length} Proposed / Development records in this county. Geographic context does not establish applicability.</p><ul class="pipeline-list">${pipeline.slice(0, 5).map(f => `<li><a href="../?facility=${encodeURIComponent(f.id)}">${esc(f.name)}</a><span>${esc(f.phase)}</span></li>`).join("")}</ul>` : ""}`;
        } else if (isTopic) {
          const counts = {};
          for (const e of filtered) for (const id of new Set(model.topicIds(e, topicBasis))) counts[id] = (counts[id] || 0) + 1;
          panel.innerHTML = `<p class="eyebrow">${topicBasis === "reviewed" ? "Source-supported topics" : "Workbook topics"}</p><h2>Topics in this selection</h2><p>Choose a topic to see where it appears, or select a county for its records.</p>${topicList(counts)}<p class="secondary">Counts include all matching records, including those without county locations. Several topics can occur in one record.</p><a href="#methodology">How topics are mapped</a>`;
        } else {
          panel.innerHTML = `<p class="eyebrow">Read the map</p><h2>${isCounty ? "What statuses mean" : "Explore local actions"}</h2>${isCounty ? `<dl>${model.statusCategories.map(c => `<dt><span class="status-dot" style="--swatch:${c.color}"></span>${c.label}</dt><dd>${c.description}</dd>`).join("")}</dl>` : "<p>Select a state to browse local actions and their source links.</p>"}<p class="secondary">Cities, towns and utilities may affect only part of a county. No matching record means coverage is unknown.</p><a href="#methodology">Methods & sources</a>`;
        }
        panel.querySelectorAll("[data-county-record]").forEach(button => button.addEventListener("click", () => onRecord(button.dataset.countyRecord)));
        panel.querySelectorAll("[data-topic]").forEach(button => button.addEventListener("click", () => onTopic(button.dataset.topic)));
      }
    };
  };
})();
