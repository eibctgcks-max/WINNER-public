











(function () {
  "use strict";

  var doc = document;
  var reduced = !!(
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  var BEHAVIOR = reduced ? "auto" : "smooth";
  var CARD_SELS = [".feature-card", ".team-card", ".season-card", ".sponsor-card", ".gallery-card"];
  var CARD_SEL = CARD_SELS.join(", ");
  var BTN_SEL = ".button.primary, .button.ghost, .button.outline-dark, .button.compact-button";

  var path = (location.pathname || "").replace(/\/+$/, "");
  var isHome = path === "" || /\/index(\.html?)?$/i.test(path);

  
  if (!doc.documentElement.id) doc.documentElement.id = "fp-skin";
  else if (doc.documentElement.id !== "fp-skin") doc.documentElement.classList.add("fp-skin-fallback");

  


  function el(tag, cls, text) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function icon(paths) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = doc.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    var p = doc.createElementNS(ns, "path");
    p.setAttribute("d", paths);
    svg.appendChild(p);
    return svg;
  }

  function topOf(node) {
    if (!node) return 0;
    var rect = node.getBoundingClientRect();
    return rect.top + window.pageYOffset;
  }

  function scrollToY(y) {
    try {
      window.scrollTo({ top: y, behavior: BEHAVIOR });
    } catch (err) {
      window.scrollTo(0, y);
    }
  }

  
  function headerOffset() {
    var header = doc.querySelector(".site-header");
    var h = header ? header.getBoundingClientRect().height : 0;
    return (h || 68) + 36 + 12;
  }

  function toast(message) {
    var box = doc.querySelector(".fp-toast");
    if (!box) {
      box = el("div", "fp-toast", "");
      box.setAttribute("role", "status");
      box.setAttribute("aria-live", "polite");
      doc.body.appendChild(box);
    }
    box.textContent = message;
    void box.offsetWidth;
    box.classList.add("is-on");
    window.clearTimeout(box.__fpTimer);
    box.__fpTimer = window.setTimeout(function () {
      box.classList.remove("is-on");
    }, 1600);
  }

  


  function findHead(section) {
    var direct = section.querySelector(":scope > .section-heading");
    if (direct) return direct;

    var grids = section.querySelectorAll(":scope > .section-grid");
    for (var i = 0; i < grids.length; i++) {
      var kids = grids[i].children;
      for (var j = 0; j < kids.length; j++) {
        var box = kids[j];
        if (!box || !box.querySelector) continue;
        if (box.querySelector(":scope > .eyebrow") && box.querySelector(":scope > h2")) return box;
      }
    }

    
    var divs = section.querySelectorAll(":scope > div");
    for (var k = 0; k < divs.length; k++) {
      var d = divs[k];
      if (d.querySelector(":scope > .eyebrow") && d.querySelector(":scope > h2")) return d;
    }
    return null;
  }

  
  function reuseCta(section, head) {
    var row = head.parentElement;
    if (row && row !== section && row.classList.contains("section-grid")) {
      var beside = row.querySelector(":scope > .button");
      if (beside) beside.classList.add("fp-cta");
    }

    var compacts = section.querySelectorAll(":scope > .section-grid.compact");
    for (var i = 0; i < compacts.length; i++) {
      var btns = compacts[i].querySelectorAll(":scope > .button");
      if (btns.length !== 1) continue;
      var btn = btns[0];
      btn.classList.add("fp-cta");
      head.appendChild(btn);
      return;
    }
  }

  function enhanceHeads() {
    var sections = doc.querySelectorAll("main > section");
    var seq = 0;

    Array.prototype.forEach.call(sections, function (section) {
      var head = findHead(section);
      if (!head) return;

      var eyebrow = head.querySelector(":scope > .eyebrow");
      if (!eyebrow) return;

      head.classList.add("fp-head");

      
      if (!eyebrow.getAttribute("data-fp-no")) {
        seq += 1;
        eyebrow.setAttribute("data-fp-no", seq < 10 ? "0" + seq : String(seq));
      }

      

      var wrap = eyebrow.querySelector(":scope > .fp-eb");
      if (!wrap) {
        var raw = (eyebrow.textContent || "").replace(/\s+/g, " ");
        wrap = el("span", "fp-eb", raw);
        while (eyebrow.firstChild) eyebrow.removeChild(eyebrow.firstChild);
        eyebrow.appendChild(wrap);
      }
      if (wrap.getAttribute("data-fp-no") !== eyebrow.getAttribute("data-fp-no")) {
        wrap.setAttribute("data-fp-no", eyebrow.getAttribute("data-fp-no") || "");
      }

      if (!eyebrow.querySelector(":scope > .fp-eb-rule")) {
        eyebrow.appendChild(el("i", "fp-eb-rule"));
      }

      reuseCta(section, head);
    });
  }

  


  function enhanceCards() {
    Array.prototype.forEach.call(doc.querySelectorAll(CARD_SEL), function (card) {
      if (card.querySelector(":scope > .fp-card-no")) return;

      var order = 0;
      var parent = card.parentElement;
      if (parent) {
        var kids = parent.children;
        for (var i = 0; i < kids.length; i++) {
          var kid = kids[i];
          if (kid === card) break;
          if (!kid.matches) continue;
          for (var s = 0; s < CARD_SELS.length; s++) {
            if (kid.matches(CARD_SELS[s])) {
              order += 1;
              break;
            }
          }
        }
      }
      order += 1;

      var no = el("i", "fp-card-no", order < 10 ? "0" + order : String(order));
      no.setAttribute("aria-hidden", "true");
      var go = el("i", "fp-card-go", "↗");
      go.setAttribute("aria-hidden", "true");

      card.insertBefore(no, card.firstChild);
      card.appendChild(go);
    });
  }

  function enhanceButtons() {
    Array.prototype.forEach.call(doc.querySelectorAll(BTN_SEL), function (btn) {
      if (btn.querySelector(":scope > .fp-btn-go")) return;
      var go = el("i", "fp-btn-go", "↗");
      go.setAttribute("aria-hidden", "true");
      btn.appendChild(go);
    });
  }

  

  function mountCurb() {
    var hero = doc.querySelector(".hero, .admin-hero");
    if (!hero || hero.querySelector(":scope > .fp-curb")) return;
    if (window.getComputedStyle(hero).position === "static") return;
    var curb = el("div", "fp-curb");
    curb.setAttribute("aria-hidden", "true");
    hero.appendChild(curb);
  }

  


  

  var RAIL = [
    { label: "首页", sel: ".hero" },
    { label: "赛事体系", sel: "#series" },
    { label: "赛事日历", sel: ".schedule-preview" },
    { label: "办赛标准", sel: "#standards" },
    { label: "合作伙伴", sel: "#partners" },
    { label: "报名", sel: "#contact" }
  ];

  var railSpy = [];

  function mountIndex() {
    if (!isHome || doc.querySelector(".fp-index")) return;

    var entries = [];
    RAIL.forEach(function (item) {
      var target = doc.querySelector(item.sel);
      if (target) entries.push({ item: item, target: target });
    });
    if (entries.length <= 2) return;

    var nav = el("nav", "fp-index");
    nav.setAttribute("aria-label", "页面区块索引");
    var list = el("ol", "fp-index-list");

    entries.forEach(function (entry, index) {
      var li = el("li");
      var link = el("a", "fp-index-link");
      var no = index < 9 ? "0" + (index + 1) : String(index + 1);
      link.href = "#" + (entry.target.id || entry.item.sel.replace(/[#.]/g, ""));
      link.setAttribute("data-fp-jump", String(index));
      link.appendChild(el("span", "fp-index-no", no));
      link.appendChild(el("span", "fp-index-label", entry.item.label));
      li.appendChild(link);
      list.appendChild(li);
      entry.link = link;
    });

    nav.appendChild(list);
    doc.body.appendChild(nav);

    
    railSpy = entries.slice().sort(function (a, b) {
      return topOf(a.target) - topOf(b.target);
    });

    nav.addEventListener("click", function (event) {
      var link = event.target.closest("[data-fp-jump]");
      if (!link) return;
      event.preventDefault();
      var entry = entries[Number(link.getAttribute("data-fp-jump"))];
      if (!entry) return;
      var y = entry.item.sel === ".hero" ? 0 : Math.max(0, topOf(entry.target) - headerOffset());
      scrollToY(y);
      if (window.history && window.history.replaceState && entry.target.id) {
        window.history.replaceState(null, "", "#" + entry.target.id);
      }
      paintIndex(entry);
    });

    window.requestAnimationFrame(function () {
      nav.classList.add("is-ready");
      paintIndex();
    });
  }

  function paintIndex(forced) {
    if (!railSpy.length) return;

    var active = forced || null;
    if (!active) {
      var line = window.pageYOffset + window.innerHeight * 0.36;
      for (var i = 0; i < railSpy.length; i++) {
        if (topOf(railSpy[i].target) <= line) active = railSpy[i];
      }
      if (!active) active = railSpy[0];
    }

    railSpy.forEach(function (entry) {
      if (!entry.link) return;
      entry.link.classList.toggle("is-active", entry === active);
      if (entry === active) entry.link.setAttribute("aria-current", "true");
      else entry.link.removeAttribute("aria-current");
    });
  }

  


  var ICONS = {
    up: "M12 19V5M5 12l7-7 7 7",
    reload: "M20.5 12a8.5 8.5 0 1 1-2.6-6.1M20.5 4.5v4.2h-4.2",
    share: "M12 3.5v11M8.2 7.3 12 3.5l3.8 3.8M5.5 13.5v5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5v-5",
    mail: "M3.5 6.5h17v11h-17zM3.5 7l8.5 6 8.5-6",
    flag: "M5.5 20.5V4.5M5.5 4.5h10l-1.6 3.4 1.6 3.4h-10"
  };

  var TOOLS = [
    { key: "top", label: "返回", title: "返回顶部", icon: ICONS.up },
    { key: "reload", label: "刷新", title: "刷新页面", icon: ICONS.reload },
    { key: "share", label: "分享", title: "复制本页链接", icon: ICONS.share },
    { key: "contact", label: "联系", title: "联系组委会", icon: ICONS.mail },
    { key: "report", label: "举报", title: "举报与申诉", icon: ICONS.flag, report: true }
  ];

  


  function contactHref() {
    var link = doc.querySelector('a[href^="mailto:"]');
    var href = link ? link.getAttribute("href") : "";
    var validMail = /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(href || "");
    if (validMail) return href;
    return "help.html#contact";
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        var area = el("textarea");
        area.value = text;
        area.setAttribute("readonly", "readonly");
        area.style.position = "fixed";
        area.style.top = "-1000px";
        area.style.opacity = "0";
        doc.body.appendChild(area);
        area.select();
        var ok = doc.execCommand("copy");
        doc.body.removeChild(area);
        ok ? resolve() : reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function mountTools() {
    if (doc.querySelector(".fp-tools")) return;

    var bar = el("div", "fp-tools");
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "页面工具");

    TOOLS.forEach(function (tool) {
      var node = el("button", "fp-tool");
      node.type = "button";
      node.setAttribute("data-fp-tool", tool.key);
      node.setAttribute("title", tool.title);
      node.setAttribute("aria-label", tool.title);
      node.appendChild(icon(tool.icon));
      node.appendChild(el("span", null, tool.label));

      if (tool.report) {
        
        node.setAttribute("data-report-open", "");
        node.addEventListener("click", function () {
          window.setTimeout(function () {
            if (!doc.querySelector(".auth-overlay") && !doc.querySelector(".report-dialog")) {
              var footer = doc.querySelector(".site-footer");
              if (footer) scrollToY(Math.max(0, topOf(footer) - 80));
            }
          }, 80);
        });
      }

      bar.appendChild(node);
    });

    doc.body.appendChild(bar);

    bar.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-fp-tool]");
      if (!btn) return;
      var key = btn.getAttribute("data-fp-tool");

      if (key === "top") {
        event.preventDefault();
        scrollToY(0);
      } else if (key === "reload") {
        event.preventDefault();
        window.location.reload();
      } else if (key === "share") {
        event.preventDefault();
        copyText(location.href).then(
          function () {
            toast("链接已复制");
          },
          function () {
            toast("复制失败，请手动复制地址栏");
          }
        );
      } else if (key === "contact") {
        event.preventDefault();
        window.location.href = contactHref();
      }
    });

    window.requestAnimationFrame(function () {
      bar.classList.add("is-ready");
      paintTools();
    });
  }

  function paintTools() {
    var topBtn = doc.querySelector('.fp-tool[data-fp-tool="top"]');
    if (!topBtn) return;
    var idle = window.pageYOffset < 160;
    topBtn.classList.toggle("is-idle", idle);
    topBtn.setAttribute("aria-disabled", idle ? "true" : "false");
  }

  


  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      paintIndex();
      paintTools();
    });
  }

  function onResize() {
    if (railSpy.length) {
      railSpy.sort(function (a, b) {
        return topOf(a.target) - topOf(b.target);
      });
    }
    onScroll();
  }

  


  function pass() {
    if (!doc.body) return;
    enhanceHeads();
    enhanceCards();
    enhanceButtons();
    mountCurb();
    if (isHome) mountIndex();
    mountTools();
    paintIndex();
  }

  function boot() {
    if (!doc.body) return;
    pass();

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    
    var pending = 0;
    function laterPass() {
      window.clearTimeout(pending);
      pending = window.setTimeout(pass, 120);
    }

    if (window.MutationObserver) {
      try {
        new MutationObserver(laterPass).observe(doc.body, { childList: true, subtree: true });
      } catch (err) {
        /* ignore */
      }
    }

    window.addEventListener("load", function () {
      laterPass();
      window.setTimeout(laterPass, 600);
      window.setTimeout(laterPass, 1600);
    });

    window.setTimeout(laterPass, 400);
    window.setTimeout(laterPass, 1200);

    if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) {
      doc.fonts.ready.then(onResize);
    }
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
