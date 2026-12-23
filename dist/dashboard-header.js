(() => {
  "use strict";
  const nav = document.querySelector(".tracker-nav");
  const current = nav?.querySelector('[aria-current="page"]');
  if (!current) return;
  const revealCurrent = () => {
    const navBounds = nav.getBoundingClientRect();
    const currentBounds = current.getBoundingClientRect();
    nav.scrollLeft += currentBounds.left - navBounds.left - (nav.clientWidth - currentBounds.width) / 2;
  };
  revealCurrent();
  new ResizeObserver(revealCurrent).observe(nav);
})();
