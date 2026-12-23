(function (root) {
  "use strict";
  const views = ["facilities", "hex", "virginia", "opposition"];
  const facilityViews = new Set(["facilities", "hex", "virginia"]);
  const categories = ["status", "activity", "capacity", "power"];
  const labels = { state:"State", operator:"Operator", timeline:"Timeline", status:"Facility status", recordStatus:"Opposition status", activity:"Activity", capacity:"Capacity category", power:"Power source", land:"Land share", q:"Search", county:"County", topic:"Topic", billStatus:"Bill status", generation:"Power-plant source", action:"Action", review:"Evidence review", pipeline:"Facility-county filter", topicBasis:"Topic evidence", concern:"Source-checked concern", dates:"Reported dates", undated:"Undated records", facility:"Facility context" };
  const noteText = {
    virginia:"This view covers Virginia only.",
    countyDetails:"The selected county is open in details; the Virginia map still shows the statewide sample."
  };
  const cleanSearch = search => {
    const params = new URLSearchParams(search);
    ["navFrom", "navKeep", "navOmit", "navNote", "carry"].forEach(key => params.delete(key));
    return params.toString();
  };
  const countyKey = name => String(name || "").toLowerCase().replace(/\b(county|parish|borough|municipality)\b/g, "").replace(/[^a-z0-9]/g, "");
  function safeContext(context = {}) {
    return Object.fromEntries(["countyFips", "countyKey", "countyName"].filter(key => typeof context[key] === "string" && context[key].length <= 200).map(key => [key, context[key]]));
  }
  function decodeCarry(raw) {
    try {
      const data = JSON.parse(raw);
      if (!views.includes(data.source) || typeof data.search !== "string" || data.search.length > 12000) return null;
      return { source:data.source, search:cleanSearch(data.search), context:safeContext(data.context) };
    } catch (_) { return null; }
  }
  function transfer({ source, target, search = "", context = {} }) {
    const input = new URLSearchParams(cleanSearch(search));
    const params = new URLSearchParams();
    const kept = new Set(), omitted = new Set(), notes = new Set(), consumed = new Set();
    if (!views.includes(source) || ![...views, "sources"].includes(target)) return { params, kept:[], omitted:[], notes:[] };
    if (target === "sources") {
      params.set("carry", JSON.stringify({ source, search:input.toString(), context:safeContext(context) }));
      return { params, kept:[], omitted:[], notes:[] };
    }
    if (target === source) return { params:input, kept:[], omitted:[], notes:[] };
    if (target !== "opposition") params.set("v", "1");
    const copy = (key, label = key) => {
      if (!input.has(key)) return;
      input.getAll(key).forEach(value => params.append(key, value));
      consumed.add(key); kept.add(label);
    };
    const state = source === "virginia" ? "VA" : input.get("state") || (source === "opposition" ? input.get("county")?.split(":")[0] : "");
    if (state && /^[A-Z]{2}$/.test(state)) {
      consumed.add("state");
      if (target === "virginia") {
        if (state !== "VA") { omitted.add("state"); notes.add("virginia"); }
        else kept.add("state");
      } else { params.set("state", state); kept.add("state"); }
    }
    if (facilityViews.has(source) && facilityViews.has(target)) {
      copy("operator"); copy("basis", "timeline"); copy("year", "timeline");
      if (source !== "virginia" && target !== "virginia") categories.forEach(key => copy(key));
    }
    if (source === "virginia" && target === "opposition" && input.get("county") && context.countyKey) {
      params.set("county", `VA:${context.countyKey}`); kept.add("county"); consumed.add("county");
    } else if (source === "opposition" && target === "virginia" && input.get("county") && /^51\d{3}$/.test(context.countyFips || "")) {
      params.set("county", context.countyFips); kept.add("county"); consumed.add("county"); notes.add("countyDetails");
    }
    const filterKeys = source === "opposition"
      ? ["q", "state", "county", "action", "status", "review", "pipeline", "topicBasis", "topic", "concern", "from", "through", "undated", "facility"]
      : ["q", "state", "operator", "basis", "year", ...categories, "land", "topic", "billStatus", "generation", ...(source === "virginia" ? ["county"] : [])];
    for (const key of filterKeys) {
      if (!input.has(key) || consumed.has(key)) continue;
      const value = input.get(key);
      if (source === "opposition") {
        const mode = input.get("map") || "counties";
        if (!value || key === "action" && mode === "counties" && value === "Moratorium" || key === "topicBasis" && value === (mode === "topics" ? "reviewed" : "workbook") || key === "undated" && value !== "0") continue;
      } else if ((!value && !categories.includes(key) && key !== "billStatus") || (key === "basis" && value === "inventory") || (key === "land" && value === "0")) continue;
      omitted.add(source === "opposition" && key === "status" ? "recordStatus" : key === "year" || key === "basis" ? "timeline" : key === "from" || key === "through" ? "dates" : key);
    }
    // Metadata is only an arrival explanation; each view removes it when writing its canonical share link.
    params.set("navFrom", source);
    if (kept.size) params.set("navKeep", [...kept].join(","));
    if (omitted.size) params.set("navOmit", [...omitted].join(","));
    if (notes.size) params.set("navNote", [...notes].join(","));
    return { params, kept:[...kept], omitted:[...omitted], notes:[...notes] };
  }
  const api = { transfer, decodeCarry, countyKey, cleanSearch };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.ViewNavigation = api;
  const nav = document.querySelector(".tracker-nav");
  if (!nav) return;
  const viewFor = url => url.pathname.match(/\/(hex|virginia|opposition|sources)(?:\/index\.html)?\/?$/)?.[1] || "facilities";
  const links = [...nav.querySelectorAll("a")].map(link => ({ link, url:new URL(link.href), target:viewFor(new URL(link.href)) }));
  const source = links.find(item => item.link.hasAttribute("aria-current"))?.target;
  const arrival = new URLSearchParams(location.search);
  const bridge = source === "sources" ? decodeCarry(arrival.get("carry")) : null;
  let getContext = () => ({}), announced = false;
  const knownLabels = raw => [...new Set(String(raw || "").split(","))].filter(key => Object.hasOwn(labels, key));
  function announce() {
    if (announced || !views.includes(arrival.get("navFrom"))) return;
    const host = document.getElementById("activeFilterBar");
    if (!host) return;
    announced = true;
    const kept = knownLabels(arrival.get("navKeep")), omitted = knownLabels(arrival.get("navOmit"));
    const notes = String(arrival.get("navNote") || "").split(",").filter(key => Object.hasOwn(noteText, key)).map(key => noteText[key]);
    const year = document.getElementById("timelineRange")?.value;
    if (arrival.has("year") && year && arrival.get("year") !== year) notes.push(`Timeline adjusted to ${year}, within this view’s available years.`);
    if (arrival.get("state") && source !== "virginia" && !new URLSearchParams(location.search).get("state")) {
      if (!omitted.includes("state")) omitted.push("state");
    }
    if (!omitted.length && !notes.length) return;
    const banner = document.createElement("section");
    banner.className = "view-transfer-note"; banner.setAttribute("role", "status");
    const message = document.createElement("p");
    const applied = kept.filter(key => !omitted.includes(key));
    message.textContent = [applied.length ? `Kept: ${applied.map(key => labels[key]).join(", ")}.` : "", omitted.length ? `Not applied in this view: ${omitted.map(key => labels[key]).join(", ")}.` : "", ...notes].filter(Boolean).join(" ");
    const dismiss = document.createElement("button"); dismiss.type = "button"; dismiss.textContent = "×";
    dismiss.setAttribute("aria-label", "Dismiss filter transfer notice"); dismiss.addEventListener("click", () => banner.remove());
    banner.append(message, dismiss); host.before(banner);
  }
  function sync(ready = true) {
    const snapshot = bridge || { source, search:location.search, context:getContext() };
    for (const { link, url, target } of links) {
      if (source === "sources" && !bridge) continue;
      const result = transfer({ ...snapshot, target });
      const next = new URL(url); next.search = result.params.toString();
      link.href = next.href;
      link.title = result.omitted.length ? `Not carried to this view: ${result.omitted.map(key => labels[key]).join(", ")}` : result.kept.length ? `Keep ${result.kept.map(key => labels[key]).join(", ")}` : "";
    }
    if (ready) announce();
  }
  api.configure = context => { getContext = context; sync(false); };
  api.sync = sync;
  // Capture the latest state for keyboard navigation, new tabs, and copied links.
  nav.addEventListener("pointerdown", () => sync(false), true);
  nav.addEventListener("focusin", () => sync(false));
  root.addEventListener("pageshow", () => sync(false));
  sync(false);
})(typeof window !== "undefined" ? window : globalThis);
