(function (root) {
  "use strict";
  const maxScale = 64;
  function zoomAt(view, factor, x = 500, y = 300) {
    const scale = Math.max(1, Math.min(maxScale, view.scale * factor));
    if (scale === view.scale) return { ...view };
    const ratio = scale / view.scale;
    return { x:x - (x - view.x) * ratio, y:y - (y - view.y) * ratio, scale };
  }
  const markerRadius = (radius, scale) => radius / scale;
  const located = records => records.filter(record => Number.isFinite(record.x) && Number.isFinite(record.y));
  function fitPoints(records) {
    const points = located(records);
    if (!points.length) return null;
    const xs = points.map(point => point.x), ys = points.map(point => point.y);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
    // Keep results clear of map controls; a single coordinate gets some geographic context.
    const limit = left === right && top === bottom ? 24 : maxScale;
    const scale = Math.min(limit, 880 / Math.max(right - left, 1), 420 / Math.max(bottom - top, 1));
    if (scale < 1) return { x:0, y:0, scale:1 };
    return { x:500 - (left + right) / 2 * scale, y:330 - (top + bottom) / 2 * scale, scale };
  }
  function bindResults({ button, status, read, apply }) {
    function update() {
      const count = located(read()).length;
      button.disabled = !count;
      button.title = count ? `Focus on ${count.toLocaleString("en-US")} facilities matching the map filters` : "No matching facilities to zoom to";
      status.textContent = count ? "" : "No matching facilities to zoom to.";
    }
    button.addEventListener("click", () => {
      const records = located(read()), view = fitPoints(records);
      if (!view) { update(); return; }
      apply(view);
      status.textContent = `Map focused on ${records.length.toLocaleString("en-US")} matching ${records.length === 1 ? "facility" : "facilities"}.`;
    });
    return { update };
  }
  function point(svg, event) {
    const position = svg.createSVGPoint();
    position.x = event.clientX; position.y = event.clientY;
    return position.matrixTransform(svg.getScreenCTM().inverse());
  }
  const renderedScales = new WeakMap();
  function render(svg, viewport, view) {
    viewport.setAttribute("transform", `translate(${view.x} ${view.y}) scale(${view.scale})`);
    // Keep marker sizes stable without rebuilding the map or disturbing selection.
    if (renderedScales.get(svg) !== view.scale) {
      svg.querySelectorAll("circle[data-map-radius]").forEach(marker => {
        marker.setAttribute("r", markerRadius(Number(marker.dataset.mapRadius), view.scale));
      });
      renderedScales.set(svg, view.scale);
    }
  }
  function bindPan(svg, { read, apply, hideTooltip }) {
    let drag = null, moved = false;
    svg.addEventListener("pointerdown", event => {
      if (event.button !== 0 || !event.isPrimary) return;
      moved = false;
      drag = { id:event.pointerId, start:point(svg, event), clientX:event.clientX, clientY:event.clientY, view:{ ...read() } };
    });
    svg.addEventListener("pointermove", event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!moved && Math.hypot(event.clientX - drag.clientX, event.clientY - drag.clientY) <= 4) return;
      if (!moved) {
        moved = true;
        svg.setPointerCapture(event.pointerId);
        svg.classList.add("dragging");
      }
      const current = point(svg, event);
      apply({ ...drag.view, x:drag.view.x + current.x - drag.start.x, y:drag.view.y + current.y - drag.start.y });
      hideTooltip();
    });
    const finish = event => {
      if (!drag || event.pointerId !== drag.id) return;
      drag = null;
      svg.classList.remove("dragging");
      if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    };
    svg.addEventListener("pointerup", finish);
    svg.addEventListener("pointercancel", event => { finish(event); moved = false; });
    svg.addEventListener("lostpointercapture", finish);
    // Capture before any point or polygon click handler: a drag must not select an area.
    svg.addEventListener("click", event => {
      if (!moved || event.detail === 0) return;
      moved = false;
      event.preventDefault(); event.stopImmediatePropagation();
    }, true);
    return { isDragging:() => !!drag };
  }
  const api = { maxScale, zoomAt, markerRadius, fitPoints, bindResults, point, render, bindPan };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MapZoom = api;
})(typeof window !== "undefined" ? window : globalThis);
