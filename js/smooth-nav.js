





(function () {
  "use strict";

  

  var prefetched = {};
  var PREFETCHABLE = /\.html(\?.*)?$/i;

  function prefetch(href) {
    if (!href) return;
    var clean = String(href).split("#")[0];
    if (!clean || clean.indexOf("http") === 0 || clean.indexOf("javascript") === 0) return;
    if (!PREFETCHABLE.test(clean)) return;
    if (prefetched[clean]) return;
    prefetched[clean] = true;
    var link = document.createElement("link");
    link.rel = "prefetch";
    link.as = "document";
    link.href = clean;
    document.head.appendChild(link);
  }

  document.addEventListener(
    "mouseover",
    function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var a = t.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href");
      if (href) prefetch(href);
    },
    { passive: true }
  );

  document.addEventListener(
    "touchstart",
    function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var a = t.closest("a[href]");
      if (a) prefetch(a.getAttribute("href"));
    },
    { passive: true }
  );

  function idlePrefetch() {
    ["index.html", "schedule.html", "teams.html", "rules.html", "seasons.html", "about.html"].forEach(prefetch);
  }
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(idlePrefetch, { timeout: 2500 });
  } else {
    window.setTimeout(idlePrefetch, 1800);
  }

  

  var bar = null;
  var barTimer = null;
  var barProgress = 0;

  function ensureBar() {
    if (bar) return bar;
    bar = document.createElement("div");
    bar.className = "nav-progress";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<span class="nav-progress-fill"></span>';
    document.body.appendChild(bar);
    return bar;
  }

  function startBar() {
    ensureBar();
    barProgress = 8;
    bar.classList.add("active");
    bar.style.opacity = "1";
    var fill = bar.querySelector(".nav-progress-fill");
    fill.style.width = barProgress + "%";
    clearInterval(barTimer);
    barTimer = window.setInterval(function () {
      
      barProgress += (88 - barProgress) * 0.12;
      fill.style.width = barProgress.toFixed(1) + "%";
    }, 160);
  }

  function finishBar() {
    if (!bar) return;
    var fill = bar.querySelector(".nav-progress-fill");
    clearInterval(barTimer);
    fill.style.width = "100%";
    window.setTimeout(function () {
      bar.style.opacity = "0";
      window.setTimeout(function () {
        if (bar) {
          bar.classList.remove("active");
          fill.style.width = "0%";
        }
      }, 240);
    }, 120);
  }

  
  document.addEventListener(
    "click",
    function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest("[data-no-progress]")) return;
      var a = t.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href");
      if (!href || href.indexOf("#") === 0 || href.indexOf("javascript") === 0) return;
      if (/^(https?:)?\/\//.test(href)) return;
      if (a.target === "_blank") return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!PREFETCHABLE.test(href) && href.indexOf(".html") < 0) return;
      startBar();
    },
    { passive: true }
  );

  
  window.addEventListener("pageshow", function () {
    if (bar) {
      finishBar();
    }
  });

  
  window.addEventListener("load", function () {
    if (bar) finishBar();
  });

  

  function pageFadeIn() {
    if (!document.body) return;
    document.body.classList.add("nav-fade-in");
    window.setTimeout(function () {
      document.body.classList.remove("nav-fade-in");
    }, 260);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", pageFadeIn);
  } else {
    pageFadeIn();
  }
})();
