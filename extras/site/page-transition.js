







(function () {
  "use strict";

  var doc = document;
  var body = doc.body;

  var reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var anim = !reduced;

  

  function showPage() {
    body.classList.add("page-ready");
  }

  
  window.addEventListener("pageshow", function (event) {
    if (!event.persisted) return;
    body.classList.remove("page-exit");
    body.classList.remove("page-ready");
    void body.offsetWidth; 
    body.classList.add("page-ready");
  });

  

  var navigating = false;

  function isInternalHref(href) {
    if (!href) return false;
    if (/^(mailto:|tel:|javascript:|data:|#)/i.test(href)) return false;
    var a = doc.createElement("a");
    a.href = href;
    if (a.origin !== window.location.origin) return false;
    
    if (a.pathname === window.location.pathname && a.hash) return false;
    return true;
  }

  doc.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var link = target.closest("a[href]");
    if (!link) return;
    if (link.target === "_blank" || link.hasAttribute("download")) return;
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    var href = link.getAttribute("href");
    if (!isInternalHref(href)) return;

    if (!anim || navigating) {
      window.location.href = link.href;
      return;
    }

    event.preventDefault();
    navigating = true;
    body.classList.add("page-exit");
    window.setTimeout(function () {
      window.location.href = link.href;
    }, 360);
  });

  

  function countUp(el) {
    el.dataset.counted = "1";
    var match = (el.textContent || "").trim().match(/^(\d+(?:\.\d+)?)(.*)$/);
    if (!match) return;
    var target = parseFloat(match[1]);
    var suffix = match[2];
    var duration = 900;
    var start = null;

    function frame(now) {
      if (start === null) start = now;
      var progress = Math.min(1, (now - start) / duration);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased) + suffix;
      if (progress < 1) {
        window.requestAnimationFrame(frame);
      } else {
        el.textContent = target + suffix;
      }
    }

    window.requestAnimationFrame(frame);
  }

  function initReveal() {
    if (!anim) return;
    
    if (body.classList.contains("admin-page")) return;

    var selector = [
      ".section-heading",
      ".section-grid > *",
      ".metric",
      ".feature-card",
      ".team-card",
      ".standards-grid article",
      ".race-row",
      ".timeline article",
      ".cta-band > *",
      ".admin-hero",
      ".notice-bar",
      ".admin-form",
      ".admin-panel"
    ].join(",");

    var els = doc.querySelectorAll(selector);
    if (!els.length) return;

    if (!("IntersectionObserver" in window)) {
      els.forEach(function (el) {
        el.classList.add("reveal", "in");
      });
      return;
    }

    var batch = 0;
    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          var el = entry.target;
          if (el.classList.contains("in")) return;
          el.classList.add("in");

          
          var delay = (batch % 6) * 70;
          batch += 1;
          if (delay) {
            el.style.transitionDelay = delay + "ms";
            el.addEventListener(
              "transitionend",
              function handler(ev) {
                if (ev.propertyName === "opacity") {
                  el.style.transitionDelay = "";
                  el.removeEventListener("transitionend", handler);
                }
              }
            );
          }

          if (el.classList.contains("metric")) {
            var strong = el.querySelector("strong");
            if (strong && !strong.dataset.counted) countUp(strong);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" }
    );

    els.forEach(function (el) {
      el.classList.add("reveal");
      observer.observe(el);
    });
  }

  

  function initHeaderShadow() {
    var header = doc.querySelector(".site-header");
    if (!header) return;
    function onScroll() {
      header.classList.toggle("scrolled", window.scrollY > 8);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  

  
  window.setTimeout(function () {
    if (!body.classList.contains("page-ready")) body.classList.add("page-ready");
  }, 2000);

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", function () {
      showPage();
      initReveal();
      initHeaderShadow();
    });
  } else {
    showPage();
    initReveal();
    initHeaderShadow();
  }
})();
