(() => {
  "use strict";
  const workspace = document.querySelector(".workspace");
  const toggle = document.getElementById("controlsToggle");
  const panel = document.getElementById("detailPanel");
  const narrow = window.matchMedia("(max-width: 900px)");
  const setControls = collapsed => {
    workspace.classList.toggle("controls-collapsed", collapsed);
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.textContent = `${collapsed ? "Show" : "Hide"} ${toggle.dataset.label}`;
  };
  setControls(narrow.matches);
  toggle.addEventListener("click", () => setControls(!workspace.classList.contains("controls-collapsed")));
  narrow.addEventListener("change", event => setControls(event.matches));

  let opened = false;
  let returnFocus = null;
  new MutationObserver(() => {
    const isOpen = panel.classList.contains("open");
    if (isOpen && !opened) {
      returnFocus = document.activeElement;
      panel.scrollTop = 0;
      panel.querySelector(".close-detail")?.focus({ preventScroll:true });
    } else if (!isOpen && opened && returnFocus?.isConnected) {
      returnFocus.focus({ preventScroll:true });
    }
    opened = isOpen;
  }).observe(panel, { attributes:true, attributeFilter:["class"] });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !document.body.classList.contains("guide-open") && panel.classList.contains("open")) {
      panel.querySelector(".close-detail")?.click();
    }
  }, { capture:true });
})();
