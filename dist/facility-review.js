(function (root) {
  const escape = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
  const safeUrl = url => /^https?:\/\//i.test(url || "");
  const sourceLinks = sources => (sources || []).filter(source => safeUrl(source.url)).map(source => `<a href="${escape(source.url)}" target="_blank" rel="noopener noreferrer">${escape(source.label)}</a>`).join(" · ");

  function searchText(facility) {
    return [facility.address, ...(facility.facilityReview?.connections || []).map(connection => connection.company)].filter(Boolean).join(" ");
  }

  function render(facility) {
    const review = facility.facilityReview;
    if (!review) return "";
    return `<section class="detail-section facility-review"><h3>Company connections &amp; source review</h3>
      <p class="policy-note">Reviewed ${escape(review.reviewedAt)} · Facility operator: ${escape(facility.operator || "Unknown")}</p>
      ${(review.connections || []).map(connection => `<article class="connection-card">
        <h4>${escape(connection.company)}</h4><p class="connection-status">${escape(connection.status)}</p>
        <p>${escape(connection.relationship)} · ${escape(connection.scope)}</p><p class="policy-note">${escape(connection.note)}</p>
        <p class="connection-sources">${sourceLinks(connection.sources)}</p>
        ${/^dc_[a-f0-9]+$/.test(connection.relatedFacilityId || "") ? `<a href="?facility=${escape(connection.relatedFacilityId)}">View the related facility →</a>` : ""}
      </article>`).join("")}
      <p class="policy-note">${escape(review.note)}</p><p class="connection-sources">${sourceLinks(review.sources)}</p>
    </section>`;
  }

  function csvFields(facility) {
    const review = facility.facilityReview;
    return [facility.address, facility.operator,
      (review?.connections || []).map(c => `${c.company}: ${c.relationship}; ${c.status}; ${c.scope}. ${c.note}`).join(" | "),
      review?.reviewedAt, review?.note,
      [...new Set([...(review?.sources || []), ...(review?.connections || []).flatMap(c => c.sources || [])].map(s => s.url))].join(" | ")];
  }

  const api = { searchText, render, csvFields };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FacilityReview = api;
})(typeof window === "undefined" ? globalThis : window);
