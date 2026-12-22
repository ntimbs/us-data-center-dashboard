(function (root) {
  "use strict";
  const labels = { q: "Search", state: "State", county: "County", action: "Action", status: "Status", review: "Evidence review", pipeline: "Facility counties", topicBasis: "Topic evidence", topic: "Topic", concern: "Source-checked concern", facility: "Facility" };
  function defaultsForMode(mode) {
    return { q: "", state: "", county: "", action: mode === "counties" ? "Moratorium" : "", status: "", review: "", pipeline: "", topicBasis: mode === "topics" ? "reviewed" : "workbook", topic: "", concern: "", from: "", through: "", undated: true, facility: "" };
  }
  function describeFilters(state, mode, labelFor = (key, value) => value) {
    const defaults = defaultsForMode(mode), chips = [];
    const add = (key, label, value, clearLabel = `Clear ${label.toLowerCase()} filter: ${value}`) => chips.push({ key, label: `${label}: ${value}`, title: `${label}: ${value}`, clearLabel });
    for (const [key, label] of Object.entries(labels)) {
      const value = key === "q" ? (state.q || "").trim() : state[key];
      if (!value || value === defaults[key] || key === "action" && mode === "counties") continue;
      const text = labelFor(key, value);
      add(key, label, text, key === "state" && state.county ? `Clear state and county filters: ${text}` : undefined);
    }
    if (state.from || state.through) add("dates", "Reported dates", state.from && state.through ? `${state.from} to ${state.through}` : state.from ? `From ${state.from}` : `Through ${state.through}`);
    if (state.undated === false) add("undated", "Undated records", "Excluded");
    return chips;
  }
  function resetFilters(state, mode, key) {
    const defaults = defaultsForMode(mode), next = { ...state };
    const keys = key === "all" ? Object.keys(defaults) : key === "dates" ? ["from", "through"] : key === "state" ? ["state", "county"] : Object.hasOwn(defaults, key) ? [key] : [];
    for (const name of keys) next[name] = defaults[name];
    return next;
  }
  const api = { defaultsForMode, describeFilters, resetFilters };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OppositionFilters = api;
})(typeof window !== "undefined" ? window : globalThis);
