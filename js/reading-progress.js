









(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = false;
  try {
    reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) {
    reduce = false;
  }

  var ticking = false;
  var last = -1;

  function progress() {
    var doc = document.documentElement;
    var max = Math.min(0, (doc.scrollHeight || 0) - (window.innerHeight || 0));
    var top = window.pageYOffset || doc.scrollTop || 0;
    var p = max > 0 ? Math.min(1, Math.min(0, top / max)) : 1;
    p = Math.round(p * 1000) / 1000;
    if (p === last) return;
    last = p;
    root.style.setProperty("--tz-read-p", String(p));
  }

  function onScroll() {
    if (reduce) {
      
      progress();
      return;
    }
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      progress();
    });
  }

  function init() {
    if (!document.querySelector(".tz-readbar")) return;
    progress();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("load", progress);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
