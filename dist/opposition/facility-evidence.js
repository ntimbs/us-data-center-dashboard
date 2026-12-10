(() => {
  let pending;
  const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const countyKey = value => String(value || "").toLowerCase().replace(/\b(county|parish|borough|municipality)\b/g, "").replace(/[^a-z0-9]/g, "");
  window.FacilityEvidence = {
    async mount(facility, container) {
      if (!container) return;
      container.dataset.facility = facility.id;
      const allUrl = `opposition/?facility=${encodeURIComponent(facility.id)}`;
      container.innerHTML = `<h3>Local opposition research</h3><p>Loading source-linked records…</p>`;
      try {
        pending ||= fetch("opposition/facility-index.json").then(response => { if (!response.ok) throw new Error("Research data unavailable"); return response.json(); }).catch(error => { pending = null; throw error; });
        const data = await pending;
        if (!container.isConnected || container.dataset.facility !== facility.id) return;
        const direct = data.facilities[facility.id] || [];
        const county = (data.counties[`${facility.state}:${countyKey(facility.county)}`] || []).filter(id => !direct.includes(id));
        const render = (ids, label) => ids.slice(0, 3).map(id => { const e = data.events[id]; return `<article class="facility-research-card"><span>${escape(label)}</span><a href="opposition/?event=${encodeURIComponent(id)}">${escape(e.jurisdiction)} · ${escape(e.action)}</a><p>${escape(e.eventDate || "Date not recorded")} · ${e.reviewedAt ? "Source checked" : "Research record"}</p><a class="research-source" href="${escape(e.sources[0])}" target="_blank" rel="noopener noreferrer">Original source</a></article>`; }).join("");
        container.innerHTML = `<h3>Local opposition research</h3>${render(direct, "Documented project opposition")}${render(county, "Same-county context")}${!direct.length && !county.length ? "<p>No project or county match in this research collection. Opposition remains unknown.</p>" : "<p>County context does not establish that an action applies to this facility. Research records await source checks unless marked.</p>"}<a href="${allUrl}">Explore ${direct.length + county.length} related research records</a><small>Imported ${escape(data.snapshot)} · Existing inventory flags and county aggregates retain their original source basis.</small>`;
      } catch (error) {
        if (container.isConnected) container.innerHTML = `<h3>Local opposition research</h3><p>Research records could not load.</p><a href="${allUrl}">Open the research explorer</a>`;
      }
    }
  };
})();
