








(function () {
  "use strict";

  var INNER_LINKS = [
    ["index.html", "主页"],
    ["schedule.html", "赛程"],
    ["teams.html", "车队"],
    ["seasons.html", "赛季"],
    ["associations.html", "赛会"],
    ["calendar.html", "赛历"],
    ["about.html", "关于"]
  ];

  
  var FILE_ALIASES = {
    "register.html": ["schedule.html", "race.html"],
    "room.html": ["schedule.html", "race.html"]
  };

  function token() {
    try { return window.localStorage.getItem("tzcc.auth.token") || ""; } catch (e) { return ""; }
  }

  function isVisible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    var s = window.getComputedStyle(el);
    return s.display !== "none" && s.visibility !== "hidden" && s.opacity !== "0";
  }

  function openLogin() {
    if (window.TZCCAuth && typeof window.TZCCAuth.openDialog === "function") {
      window.TZCCAuth.openDialog();
      return;
    }
    
    window.location.href = "index.html";
  }

  function injectAuthLink(nav) {
    
    if (document.querySelector("#nav-auth")) return;
    var old = nav.querySelector(".nav-auth-link");
    if (old) old.remove();
    var topBtn = document.querySelector("[data-auth='open']");
    if (isVisible(topBtn)) return; 

    var loggedIn = token() !== "";
    var a = document.createElement("a");
    a.className = "nav-auth-link";
      a.setAttribute("data-auth-state", "out");
    if (loggedIn) {
      a.href = "profile.html";
      a.textContent = "我的账号";
        a.className = "nav-auth-link is-account";
        a.setAttribute("data-auth-state", "in");
    } else {
      a.href = "javascript:void(0)";
      a.setAttribute("role", "button");
      a.textContent = "登录 / 注册";
      a.addEventListener("click", function (e) {
        e.preventDefault();
        openLogin();
        var tg = document.getElementById("nav-toggle");
        if (tg) tg.checked = false;
      });
    }
    nav.appendChild(a);
  }

  function injectInnerLinks(nav) {
    if (!nav.classList.contains("nav-return")) return;
    INNER_LINKS.forEach(function (pair) {
      if (nav.querySelector('a.nav-extra[href="' + pair[0] + '"]')) return;
      var a = document.createElement("a");
      a.className = "nav-extra";
      a.href = pair[0];
      a.textContent = pair[1];
      nav.appendChild(a);
    });
  }

  

  function currentFile() {
    var here = "";
    try { here = String(window.location.pathname || "").split("/").pop() || ""; } catch (e) { here = ""; }
    return here || "index.html";
  }

  
  function linkTarget(link) {
    var href = String(link.getAttribute("href") || "");
    if (!href || href.charAt(0) === "#") return null;
    if (/^(?:[a-z]+:)?\/\//i.test(href) || /^(?:mailto|tel|javascript):/i.test(href)) return null;
    var path = href.split("#")[0].split("?")[0];
    var file = path.split("/").pop() || "";
    if (!file) return null;
    return { file: file, hash: href.indexOf("#") >= 0 };
  }

  function markCurrent(nav) {
    










    var links = Array.prototype.slice.call(nav.querySelectorAll("a[href]"));
    var allMarked = Array.prototype.slice.call(nav.querySelectorAll("[data-nav-current], [aria-current]"));
    
    links.forEach(function (a) {
      a.removeAttribute("aria-current");
      a.removeAttribute("data-nav-current");
    });
    allMarked.forEach(function (el) {
      el.removeAttribute("aria-current");
      el.removeAttribute("data-nav-current");
    });

    var here = currentFile();
    var aliases = FILE_ALIASES[here] || null;
    var direct = null;
    var nested = null;
    var nestedHash = null;

    links.forEach(function (a) {
      
      if (a.classList.contains("nav-auth-link") || a.classList.contains("nav-extra")) return;
      var t = linkTarget(a);
      if (!t) return;
      var hit = t.file === here;
      if (!hit && aliases && aliases.indexOf(t.file) >= 0) hit = true;
      if (!hit) return;
      var top = a.parentNode === nav;
      if (top && !direct) { direct = a; return; }
      if (!top && !t.hash && !nested) { nested = a; return; }
      if (!top && t.hash && !nestedHash) nestedHash = a;
    });

    
    var current = direct || nested || nestedHash;
    if (!current) return;
    
    if (current.classList.contains("nav-promo") || current.closest(".nav-dropdown--promo")) return;
    current.setAttribute("data-nav-current", "1");
    current.setAttribute("aria-current", "page");
  }

  function run() {
    var nav = document.querySelector(".site-nav");
    if (!nav) return;
    injectInnerLinks(nav);
    injectAuthLink(nav);
    markCurrent(nav);
  }

  function schedule() { window.setTimeout(run, 300); }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", schedule);
  } else {
    schedule();
  }
  window.addEventListener("load", schedule);
  window.addEventListener("tzcc:auth-changed", schedule);
  window.addEventListener("resize", schedule);

  
  window.TZCCNavAuth = { refresh: run };
})();
