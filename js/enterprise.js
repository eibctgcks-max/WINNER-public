









(function () {
  "use strict";

  
  function markCurrentNav() {
    var here = "";
    try {
      here = String(window.location.pathname || "").split("/").pop() || "index.html";
    } catch (err) {
      here = "index.html";
    }
    if (!here) here = "index.html";
    var links = document.querySelectorAll(".site-nav a[href]");
    Array.prototype.forEach.call(links, function (link) {
      var href = String(link.getAttribute("href") || "").split("#")[0].split("?")[0];
      if (!href) return;
      var target = href.split("/").pop() || "";
      if (!target) return;
      var match = target === here;
      
      if (!match && (here === "register.html" || here === "room.html")) {
        match = target === "schedule.html" || target === "race.html";
      }
      if (match) {
        link.setAttribute("data-nav-current", "1");
        link.setAttribute("aria-current", "page");
      }
    });
  }

  
  function addSkipLink() {
    if (document.querySelector(".skip-to-main")) return;
    var main = document.querySelector("main");
    if (!main) return;
    if (!main.id) main.id = "main-content";
    var link = document.createElement("a");
    link.className = "skip-to-main";
    link.href = "#" + main.id;
    link.textContent = "跳到主内容";
    link.style.cssText =
      "position:fixed;left:16px;top:-64px;z-index:9999;padding:10px 16px;border-radius:8px;" +
      "background:#c9a45c;color:#14100a;font:700 13px/1 system-ui,sans-serif;text-decoration:none;" +
      "transition:top .18s ease;";
    link.addEventListener("focus", function () { link.style.top = "16px"; });
    link.addEventListener("blur", function () { link.style.top = "-64px"; });
    
    var host = document.querySelector(".site-header") || document.body;
    host.appendChild(link);
  }

  
  function labelLandmarks() {
    
    var bar = document.querySelector(".topbar");
    if (bar && !bar.getAttribute("role")) {
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "站点信息");
    }

    
    var tools = document.querySelector(".fp-tools");
    if (tools) {
      tools.setAttribute("role", "navigation");
      if (!tools.getAttribute("aria-label")) tools.setAttribute("aria-label", "页面工具");
    }

    
    var foot = document.querySelector(".site-footer");
    if (foot && !foot.querySelector("h2.tz-sr-only")) {
      var h2 = document.createElement("h2");
      h2.className = "tz-sr-only";
      h2.textContent = "站点信息";
      foot.insertBefore(h2, foot.firstChild);
    }

    

    var labels = {
      "tz-ad-rail": "推荐位",
      "admin-sidebar": "管理侧栏",
      "mk-rail": "页面侧栏",
      "reg-side": "报名说明"
    };
    Array.prototype.forEach.call(document.querySelectorAll("aside, [role='complementary']"), function (el) {
      var holder = el.parentElement;
      if (!holder || !holder.closest("main, section")) return;
      if (!el.getAttribute("aria-label") && !el.getAttribute("aria-labelledby")) {
        var cls = String(el.className || "");
        for (var key in labels) {
          if (cls.indexOf(key) >= 0) {
            el.setAttribute("aria-label", labels[key]);
            break;
          }
        }
      }
      if (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")) {
        el.setAttribute("role", "region");
      }
    });
  }

  
  function lazyImages() {
    var imgs = document.querySelectorAll("img:not([loading])");
    Array.prototype.forEach.call(imgs, function (img) {
      
      var cls = String(img.className || "");
      if (/logo|hero|wordmark/i.test(cls) || img.closest(".site-header")) return;
      img.setAttribute("loading", "lazy");
      if (!img.getAttribute("decoding")) img.setAttribute("decoding", "async");
    });
  }


  
  function revealFallback() {
    var reduce = false;
    try {
      reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch (err) { reduce = false; }

    function reveal(el) {
      try {
        el.style.removeProperty("opacity");
        el.style.removeProperty("transform");
        el.setAttribute("data-motion-played", "fallback");
      } catch (err) {}
    }

    function hidden(el) {
      var cs = getComputedStyle(el);
      return Number(cs.opacity) < 0.98;
    }

    function pass() {
      var nodes = document.querySelectorAll("[data-motion], [data-motion] > *, [data-motion] article");
      Array.prototype.forEach.call(nodes, function (el) {
        if (!hidden(el)) return;
        var r = el.getBoundingClientRect();
        var inView = r.top < window.innerHeight + 120 && r.bottom > -120;
        var past = r.bottom <= -120;
        if (reduce || past) { reveal(el); return; }
        if (inView) {
          
          window.setTimeout(function () {
            if (hidden(el)) reveal(el);
          }, 900);
        }
      });
    }

    window.setTimeout(pass, 1200);
    var timer = 0;
    window.addEventListener("scroll", function () {
      if (timer) return;
      timer = window.setTimeout(function () { timer = 0; pass(); }, 320);
    }, { passive: true });
    window.addEventListener("load", function () { window.setTimeout(pass, 600); });
  }

  function scheduleLandmarks() {
    labelLandmarks();
    window.setTimeout(labelLandmarks, 400);
    window.setTimeout(labelLandmarks, 1200);
    window.setTimeout(labelLandmarks, 2600);
    window.addEventListener("load", function () { labelLandmarks(); });
  }

  function boot() {
    markCurrentNav();
    scheduleLandmarks();
    addSkipLink();
    lazyImages();
    revealFallback();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
