(function (root) {
  "use strict";
  const phases = ["Operating", "Development", "Proposed", "Pre-proposal", "Expanding", "Suspended", "Cancelled"];
  const pipeline = new Set(["Development", "Proposed", "Pre-proposal"]);
  const knownMw = record => Number.isFinite(record.mw) && record.mw >= 0;
  function capacitySummary(records) {
    const summarize = rows => {
      const known = rows.filter(knownMw);
      return { count: rows.length, known: known.length, unknown: rows.length - known.length,
        mw: known.length ? known.reduce((total, row) => total + row.mw, 0) : null };
    };
    return {
      ...summarize(records),
      operating: summarize(records.filter(row => row.phase === "Operating")),
      pipeline: summarize(records.filter(row => pipeline.has(row.phase))),
      phases: [...phases, "Unknown"].map(phase => ({ phase,
        ...summarize(records.filter(row => (phases.includes(row.phase) ? row.phase : "Unknown") === phase)) }))
    };
  }

  const sortKeys = ["name", "operator", "county", "state", "phase", "mw"];
  function sortFacilities(records, key = "name", direction = "asc") {
    if (!sortKeys.includes(key)) key = "name";
    const missing = value => value == null || value === "" || value === "Unknown" || (typeof value === "number" && !Number.isFinite(value));
    const compare = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "en", { numeric: true, sensitivity: "base" });
    return [...records].sort((a, b) => {
      const left = a[key], right = b[key];
      if (missing(left) !== missing(right)) return missing(left) ? 1 : -1;
      const difference = missing(left) ? 0 : key === "mw" ? left - right : compare(left, right);
      return difference * (direction === "desc" ? -1 : 1) || compare(a.name, b.name) || compare(a.id, b.id);
    });
  }

  // Missing parameters use defaults; an explicit empty array parameter means “none”.
  function readState(search, defaults, choices = {}) {
    const params = new URLSearchParams(search);
    return Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
      if (!params.has(key)) return [key, Array.isArray(fallback) ? [...fallback] : fallback];
      const raw = params.get(key);
      let parsed = raw;
      if (Array.isArray(fallback)) {
        parsed = params.getAll(key).filter(value => (choices[key] || fallback).includes(value));
        parsed = [...new Set(parsed)];
        if (!parsed.length && raw !== "") parsed = [...fallback];
      } else if (typeof fallback === "boolean") parsed = raw === "1";
      else if (typeof fallback === "number") parsed = /^\d+$/.test(raw) && Number.isSafeInteger(Number(raw)) ? Number(raw) : fallback;
      else if (choices[key] && !choices[key].includes(raw)) parsed = fallback;
      else if (raw.length > 2000) parsed = fallback;
      return [key, parsed];
    }));
  }

  function writeState(state, defaults) {
    const params = new URLSearchParams({ v: "1" });
    for (const [key, fallback] of Object.entries(defaults)) {
      const value = state[key] ?? fallback;
      if (Array.isArray(fallback)) {
        if (value.length === fallback.length && fallback.every(item => value.includes(item))) continue;
        if (!value.length) params.set(key, "");
        else value.forEach(item => params.append(key, item));
      } else if (value !== fallback) params.set(key, typeof value === "boolean" ? (value ? "1" : "0") : String(value));
    }
    return params.toString();
  }
  const api = { capacitySummary, sortFacilities, sortKeys, readState, writeState };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.FacilityExplorer = api;
})(typeof window !== "undefined" ? window : globalThis);
