(function (root) {
  "use strict";
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const operatorName = record => String(record.operator ?? "").trim() || "Unknown";
  const matchesOperator = (record, selected) => !selected || operatorName(record) === selected;
  function choices(records) {
    return ["", ...new Set(records.map(operatorName))].sort((a, b) => {
      if (!a || !b) return a ? 1 : b ? -1 : 0;
      if (a === "Unknown" || b === "Unknown") return a === b ? 0 : a === "Unknown" ? 1 : -1;
      return a.localeCompare(b, "en", { numeric: true, sensitivity: "base" }) || a.localeCompare(b);
    });
  }
  function searchChoices(values, query) {
    const term = String(query ?? "").trim().toLocaleLowerCase("en-US");
    return values.filter(value => value && value.toLocaleLowerCase("en-US").includes(term));
  }
  function optionsMarkup(values, selected, query = "") {
    const matches = searchChoices(values, query);
    const shown = ["", ...(selected && !matches.includes(selected) ? [selected] : []), ...matches];
    return shown.map(value => `<option value="${escape(value)}"${value === selected ? " selected" : ""}>${escape(value || "All operators")}</option>`).join("");
  }
  function csvCell(value) {
    let text = String(value ?? "");
    if (typeof value === "string" && (/^\s*[=+@-]/.test(text) || /^[\t\r\n]/.test(text))) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  }
  function createFilter(container, records, onChange, retainedOperator = "") {
    const values = choices(records);
    // A carried operator with no records in this geography must produce an empty selection, not all operators.
    if (typeof retainedOperator === "string" && retainedOperator.length <= 2000 && !values.includes(retainedOperator)) values.push(retainedOperator);
    let selected = "";
    container.innerHTML = `<label for="operatorFilter">Operator</label><input id="operatorSearch" type="search" aria-label="Search operator list" placeholder="Find an operator…" autocomplete="off" aria-controls="operatorFilter"><select id="operatorFilter" aria-describedby="operatorHelp"></select><small id="operatorMatches" role="status"></small><small id="operatorHelp">Choose a listed operator to filter the map. Related companies and tenants are separate.</small>`;
    const search = container.querySelector("input"), select = container.querySelector("select"), status = container.querySelector("[role=status]");
    function renderOptions() {
      select.innerHTML = optionsMarkup(values, selected, search.value);
      const count = searchChoices(values, search.value).length;
      status.textContent = search.value.trim() ? `${count} operator${count === 1 ? "" : "s"} found. Choose an operator to apply.` : selected && !records.some(record => matchesOperator(record, selected)) ? "No facilities for this operator in this view." : "";
    }
    function setValue(value) {
      selected = values.includes(value) ? value : "";
      search.value = "";
      renderOptions();
    }
    search.addEventListener("input", renderOptions);
    select.addEventListener("change", () => { setValue(select.value); onChange(); });
    renderOptions();
    return { values, getValue: () => selected, setValue };
  }
  const api = { operatorName, matchesOperator, choices, searchChoices, optionsMarkup, csvCell, createFilter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OperatorFilter = api;
})(typeof window !== "undefined" ? window : globalThis);
