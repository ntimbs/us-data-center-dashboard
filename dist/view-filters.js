(function (root) {
  "use strict";
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const groupLabels = { status: "Status", activity: "Activity", capacity: "Capacity", power: "Power source", billStatus: "Bill status" };
  const billLabels = { Active: "Active", Pass: "Passed", Fail: "Failed", Veto: "Vetoed" };
  const filterKeys = ["q", "state", "land", "operator", ...Object.keys(groupLabels), "basis", "year", "topic", "generation"];
  const equalSelection = (left, right) => left.length === right.length && right.every(value => left.includes(value));

  function describeFilters(state, defaults) {
    const chips = [];
    const add = (key, label, value, detail = value) => chips.push({ key, label: `${label}: ${value}`, title: `${label}: ${detail}`, clearLabel: `Clear ${label.toLowerCase()} filter: ${detail}` });
    if (state.q) add("q", "Search", state.q);
    if (state.operator) add("operator", "Operator", state.operator);
    if (state.state) add("state", "State", state.state);
    if (state.land && state.land !== defaults.land) add("land", "Land share", `${Math.round(Number(state.land) * 100)}% or more`);
    for (const [key, label] of Object.entries(groupLabels)) {
      if (!Array.isArray(defaults[key])) continue;
      const selected = state[key] || defaults[key], all = defaults[key];
      if (equalSelection(selected, all)) continue;
      const excluded = all.filter(value => !selected.includes(value));
      const labels = values => values.map(value => key === "billStatus" ? billLabels[value] || value : value).join(", ");
      const value = !selected.length ? "None" : selected.length <= 2 ? labels(selected)
        : excluded.length <= 2 ? `All except ${labels(excluded)}` : `${selected.length} of ${all.length} selected`;
      add(key, label, value, selected.length ? labels(selected) : "No categories selected");
    }
    if (state.basis !== defaults.basis || state.year !== defaults.year) {
      add("timeline", "Timeline", `${state.basis === "online" ? "Online / active" : "Added to inventory"} through ${state.year}`);
    }
    if (state.topic) add("topic", "Bill topic", state.topic);
    if (state.generation) add("generation", "Plant source", state.generation);
    return chips;
  }

  function resetFilterState(state, defaults, key) {
    const keys = key === "all" ? filterKeys : key === "timeline" ? ["basis", "year"] : filterKeys.includes(key) ? [key] : [];
    const next = { ...state };
    for (const name of keys) {
      if (!Object.prototype.hasOwnProperty.call(defaults, name)) continue;
      next[name] = Array.isArray(defaults[name]) ? [...defaults[name]] : defaults[name];
    }
    return next;
  }

  function chipsMarkup(chips) {
    return chips.length ? chips.map(chip => `<button type="button" class="filter-chip" data-filter-chip data-filter-key="${escape(chip.key)}" aria-label="${escape(chip.clearLabel)}" title="${escape(chip.title)}"><span>${escape(chip.label)}</span><span aria-hidden="true">×</span></button>`).join("") : '<span class="filter-chip-empty">No active filters</span>';
  }

  function createChips(element, { read, defaults, onClear, describe = describeFilters }) {
    element.innerHTML = '<span class="filter-chip-heading">Active filters</span><div class="filter-chip-list"></div><button type="button" class="filter-clear-all" data-filter-key="all" hidden>Clear filters</button><span class="filter-status" role="status" aria-atomic="true"></span>';
    const list = element.querySelector(".filter-chip-list"), clearAll = element.querySelector(".filter-clear-all"), status = element.querySelector("[role=status]");
    let signature = "";
    function render() {
      const chips = describe(read(), defaults), nextSignature = JSON.stringify(chips);
      if (signature === nextSignature) return;
      signature = nextSignature;
      list.innerHTML = chipsMarkup(chips);
      clearAll.hidden = !chips.length;
      status.textContent = chips.length ? `${chips.length} active map ${chips.length === 1 ? "filter" : "filters"}.` : "No active map filters.";
    }
    element.addEventListener("click", event => {
      const button = event.target.closest("[data-filter-key]");
      if (!button) return;
      const index = [...element.querySelectorAll("[data-filter-chip]")].indexOf(button);
      onClear(button.dataset.filterKey);
      render();
      const remaining = [...element.querySelectorAll("[data-filter-chip]")];
      (remaining[Math.max(0, Math.min(index, remaining.length - 1))] || element).focus({ preventScroll: true });
    });
    return { render };
  }
  const api = { describeFilters, resetFilterState, chipsMarkup, createChips };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ViewFilters = api;
})(typeof window !== "undefined" ? window : globalThis);
