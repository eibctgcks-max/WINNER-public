



(function () {
  "use strict";

  var KEY = "tzcc.theme.v1";
  var USER_FORCED_DEFAULT = "apple"; 
  var current = "apple";

  

  var DKEY = "tzcc.darkmode.v1";
  var dark = true; 

  function applyDark() {
    
    document.documentElement.classList.add("theme-dark");
    document.documentElement.style.colorScheme = "dark";
    try {
      window.localStorage.removeItem(DKEY);
    } catch (err) {
      
    }
  }

  function setDark(on) {
    
    dark = true;
    applyDark();
  }

  var darkMorphing = false; 

  function toggleDark(event) {
    
    return;
    if (darkMorphing) return;
    darkMorphing = true;
    var nextDark = !dark;
    try {
      playDarkMorph(event, nextDark, function () {
        setDark(nextDark);
        showToast("已切换为「" + (nextDark ? "暗夜" : "白天") + "」模式");
      });
    } catch (err) {
      darkMorphing = false;
      setDark(nextDark);
      showToast("已切换为「" + (nextDark ? "暗夜" : "白天") + "」模式");
    }
  }

  
  function playDarkMorph(event, toDark, done) {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      done();
      darkMorphing = false;
      return;
    }
    var x = window.innerWidth - 60;
    var y = 36;
    var target = event && event.target && event.target.closest ? event.target.closest(".dark-toggle") : null;
    if (target) {
      var rect = target.getBoundingClientRect();
      if (rect && rect.width) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
    }
    
    var ringClasses = ["", " ring-2", " ring-3"];
    ringClasses.forEach(function (cls) {
      var ring = document.createElement("div");
      ring.className = "dark-morph-ring" + cls;
      ring.style.left = x + "px";
      ring.style.top = y + "px";
      document.body.appendChild(ring);
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          ring.classList.add("pulse");
        });
      });
    });

    var morph = document.createElement("div");
    morph.className = "dark-morph " + (toDark ? "to-dark" : "to-light");
    morph.style.setProperty("--mx", x + "px");
    morph.style.setProperty("--my", y + "px");
    document.body.appendChild(morph);
    
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        morph.classList.add("grow");
      });
    });
    window.setTimeout(function () {
      done();
      
      document.documentElement.classList.add("theme-flash");
      window.setTimeout(function () {
        document.documentElement.classList.remove("theme-flash");
        document.body.classList.add("theme-flash-down");
        window.setTimeout(function () {
          document.body.classList.remove("theme-flash-down");
        }, 520);
      }, 60);
      
      morph.style.transition =
        "clip-path 0.72s var(--ease-out-soft), opacity 0.5s var(--ease-ios)";
      morph.style.opacity = "0";
      window.setTimeout(function () {
        if (morph.parentNode) morph.parentNode.removeChild(morph);
        document.querySelectorAll(".dark-morph-ring").forEach(function (r) {
          if (r.parentNode) r.parentNode.removeChild(r);
        });
        darkMorphing = false;
      }, 550);
    }, 760);
  }

  function apply() {
    var theme = current;
    document.documentElement.classList.toggle("theme-apple", theme === "apple");
    document.documentElement.classList.toggle("theme-classic", theme !== "apple");
    renderButtons();
  }

  function set(theme) {
    current = theme === "classic" ? "classic" : "apple";
    try {
      window.localStorage.setItem(KEY, current);
    } catch (err) {
      
    }
    apply();
  }

  var toggling = false; 

  
  function toggle(event) {
    if (toggling) return;
    toggling = true;

    
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(current === "apple" ? "classic" : "apple");
      showToast("已切换为「" + (current === "apple" ? "苹果风味" : "官方原版") + "」外观");
      toggling = false;
      return;
    }

    
    var x = window.innerWidth / 2;
    var y = window.innerHeight / 2;
    var target = event && event.target && event.target.closest ? event.target.closest(".theme-toggle") : null;
    if (target) {
      var rect = target.getBoundingClientRect();
      if (rect && rect.width) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      }
    }

    var veil = document.createElement("div");
    veil.className = "theme-unveil";
    veil.style.setProperty("--ux", x + "px");
    veil.style.setProperty("--uy", y + "px");
    veil.innerHTML =
      '<span class="theme-unveil-mark">WINNER</span>';
    document.body.appendChild(veil);

    
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        veil.classList.add("grow");
      });
    });

    
    window.setTimeout(function () {
      set(current === "apple" ? "classic" : "apple");
      showToast("已切换为「" + (current === "apple" ? "苹果风味" : "官方原版") + "」外观");
      veil.classList.add("fadeout");
      window.setTimeout(function () {
        if (veil.parentNode) veil.parentNode.removeChild(veil);
        toggling = false;
      }, 560);
    }, 900);
  }

  function label() {
    return current === "apple" ? "官方原版" : "苹果风味";
  }

  function showToast(text) {
    if (window.TZCCAuth && window.TZCCAuth.showToast) {
      window.TZCCAuth.showToast(text);
    }
  }

  
  function renderButtons() {
    var stale = document.querySelectorAll(".topbar-meta > .theme-toggle:not(.fullscreen-toggle), #nav-icons > .theme-toggle:not(.fullscreen-toggle)");
    for (var i = 0; i < stale.length; i++) {
      if (stale[i].parentNode) stale[i].parentNode.removeChild(stale[i]);
    }
  }

  
  function renderFooter() {
    var stale = document.querySelectorAll(".footer-theme, [data-theme-footer]");
    for (var i = 0; i < stale.length; i++) {
      if (stale[i].parentNode) stale[i].parentNode.removeChild(stale[i]);
    }
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    
    if (target.closest(".dark-toggle") || target.closest("[data-dark-footer]")) {
      toggleDark(event);
      return;
    }
    if (target.closest(".fullscreen-toggle")) return; 
    if (target.closest(".theme-toggle") || target.closest("[data-theme-footer]")) {
      toggle(event);
    }
  });

  var initialized = false;

  function init() {
    if (initialized) return;
    initialized = true;
    try {
      current = USER_FORCED_DEFAULT; 
      try {
        window.localStorage.removeItem(KEY);
      } catch (e) {
        
      }
      dark = true;
    } catch (err) {
      current = "apple";
    }
    apply();
    applyDark();
    renderFooter();
    applyRadius();
    applyGlass();
    initCursorGlow();
    initFullscreen();
    initReturn();
    initHeroTitle();
  }

  

  function initHeroTitle() {
    var titles = document.querySelectorAll(".hero h1:not([data-title]), .home-hero h1:not([data-title]), .schedule-hero h1:not([data-title])");
    for (var i = 0; i < titles.length; i++) {
      var text = (titles[i].textContent || "");
      if (text) titles[i].setAttribute("data-title", text);
    }
  }

  

  function initFullscreen() {
    var meta = document.querySelector("#nav-icons") || document.querySelector(".topbar-meta");
    if (!meta || meta.querySelector(".fullscreen-toggle")) return;
    var btn = document.createElement("button");
    btn.className = "theme-toggle fullscreen-toggle";
    btn.type = "button";
    btn.title = "全屏 / 退出全屏";
    btn.innerHTML = '<span class="fs-icon"></span><span class="fullscreen-label">全屏</span>';
    meta.appendChild(btn);

    document.addEventListener("click", function (event) {
      if (!event.target.closest(".fullscreen-toggle")) return;
      var doc = document;
      if (doc.fullscreenElement) {
        if (doc.exitFullscreen) doc.exitFullscreen();
      } else if (doc.documentElement.requestFullscreen) {
        doc.documentElement.requestFullscreen().catch(function () {
          
        });
      }
    });

    document.addEventListener("fullscreenchange", function () {
      var on = !!document.fullscreenElement;
      var label = btn.querySelector(".fullscreen-label");
      if (label) label.textContent = on ? "退出全屏" : "全屏";
      document.documentElement.classList.toggle("page-fullscreen", on);
    });
  }

  document.addEventListener("DOMContentLoaded", init);
  if (document.readyState !== "loading") init();

  

  var RKEY = "tzcc.radius.v1";

  function applyRadius() {
    var value = 1;
    try {
      var saved = Number(window.localStorage.getItem(RKEY));
      if (Number.isFinite(saved) && saved >= 0.5 && saved <= 1.5) value = saved;
    } catch (err) {
      
    }
    document.documentElement.style.setProperty("--r-scale", String(value));
  }

  function setRadius(value) {
    value = Math.min(1.5, Math.max(0.5, Number(value) || 1));
    try {
      window.localStorage.setItem(RKEY, String(value));
    } catch (err) {
      
    }
    applyRadius();
  }

  

  var GBKEY = "tzcc.glassblur.v1";
  var GAKEY = "tzcc.glassalpha.v1";

  function applyGlass() {
    var blur = 18;
    var alpha = 0.72;
    try {
      var savedBlur = Number(window.localStorage.getItem(GBKEY));
      if (Number.isFinite(savedBlur) && savedBlur >= 4 && savedBlur <= 28) blur = savedBlur;
      var savedAlpha = Number(window.localStorage.getItem(GAKEY));
      if (Number.isFinite(savedAlpha) && savedAlpha >= 0.3 && savedAlpha <= 1) alpha = savedAlpha;
    } catch (err) {
      
    }
    document.documentElement.style.setProperty("--glass-blur", blur + "px");
    document.documentElement.style.setProperty("--glass-alpha", String(alpha));
  }

  function setGlassBlur(value) {
    var blur = Math.min(28, Math.max(4, Math.round(Number(value) || 18)));
    try {
      window.localStorage.setItem(GBKEY, String(blur));
    } catch (err) {
      
    }
    applyGlass();
  }

  function setGlassAlpha(value) {
    var alpha = Math.min(1, Math.max(0.3, Number(value) || 0.72));
    try {
      window.localStorage.setItem(GAKEY, String(alpha));
    } catch (err) {
      
    }
    applyGlass();
  }

  function getGlass() {
    var blur = 18;
    var alpha = 0.72;
    try {
      var savedBlur = Number(window.localStorage.getItem(GBKEY));
      if (Number.isFinite(savedBlur) && savedBlur >= 4 && savedBlur <= 28) blur = savedBlur;
      var savedAlpha = Number(window.localStorage.getItem(GAKEY));
      if (Number.isFinite(savedAlpha) && savedAlpha >= 0.3 && savedAlpha <= 1) alpha = savedAlpha;
    } catch (err) {}
    return { blur: blur, alpha: alpha };
  }

  

  function initCursorGlow() {
    if (window.__tzccGlow) return; 
    if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    window.__tzccGlow = true;
    var glow = document.createElement("div");
    glow.className = "cursor-glow";
    document.body.appendChild(glow);

    var targetX = -400, targetY = -400, x = -400, y = -400;
    var active = false;

    document.addEventListener("mousemove", function (event) {
      targetX = event.clientX;
      targetY = event.clientY;
      if (!active) {
        active = true;
        glow.classList.add("on");
      }
    });

    function tick() {
      x += (targetX - x) * 0.14;
      y += (targetY - y) * 0.14;
      glow.style.transform = "translate3d(" + (x - 160) + "px, " + (y - 160) + "px, 0)";
      window.requestAnimationFrame(tick);
    }
    window.requestAnimationFrame(tick);
  }

  

  function initReturn() {
    document.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var link = target.closest("[data-nav-back]");
      if (!link) return;
      event.preventDefault();
      if (window.history && window.history.length >= 1) {
        window.history.back();
      } else {
        window.location.href = link.getAttribute("href") || "index.html";
      }
    });
  }

  window.TZCCTheme = {
    get: function () {
      return current;
    },
    set: set,
    toggle: toggle,
    setRadius: setRadius,
    getRadius: function () {
      var v = 1;
      try {
        var saved = Number(window.localStorage.getItem(RKEY));
        if (Number.isFinite(saved) && saved >= 0.5 && saved <= 1.5) v = saved;
      } catch (err) {}
      return v;
    },
    
    getDark: function () {
      return dark;
    },
    setDark: setDark,
    toggleDark: toggleDark,
    
    setGlassBlur: setGlassBlur,
    setGlassAlpha: setGlassAlpha,
    getGlass: getGlass,
  };

  

  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    var overlay = document.querySelector(".auth-overlay");
    if (overlay) overlay.remove();
  });

  document.addEventListener("click", function (event) {
    if (event.target && event.target.classList && event.target.classList.contains("auth-overlay")) {
      event.target.remove();
    }
  });

})();
