(() => {
  "use strict";
  const disclosure = document.querySelector(".map-legend");
  if (!disclosure) return;
  const legend = disclosure.querySelector(".legend,.map-key");
  const heading = document.getElementById(disclosure.dataset.heading);
  const context = disclosure.querySelector(".legend-context");
  const updateTitle = () => {
    context.textContent = legend.querySelector(".legend-title")?.textContent || heading?.textContent || "Map colors";
    context.title = context.textContent;
  };
  let userChoice = false;
  disclosure.querySelector("summary").addEventListener("click", () => { userChoice = true; });
  const fit = () => { if (!userChoice) disclosure.open = disclosure.clientWidth > 600; };
  new ResizeObserver(fit).observe(disclosure);
  const observer = new MutationObserver(updateTitle);
  observer.observe(legend, { childList:true, subtree:true, characterData:true });
  if (heading) observer.observe(heading, { childList:true, subtree:true, characterData:true });
  updateTitle();
  fit();
})();
