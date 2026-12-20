









(function () {
  "use strict";

  var GROUPS = [
    { key: "race", label: "赛务", tabs: ["schedule", "results", "registrations", "reg-stats", "community", "entrylist", "seasons", "racing"] },
    { key: "teams", label: "车队与资料", tabs: ["teams", "replays", "liveries", "associations"] },
    { key: "content", label: "内容", tabs: ["pages", "gallery", "news", "feed", "changelog", "ads"] },
    { key: "people", label: "用户与治理", tabs: ["users", "jobs", "drivertest", "license", "reports", "appeals", "blacklist"] },
    { key: "system", label: "系统", tabs: ["features", "settings", "tasks", "logs", "monitor"] }
  ];

  var STORE_KEY = "tzcc.calm.sidebar.collapsed";

  function readCollapsed() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function writeCollapsed(map) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(map));
    } catch (e) {
      
    }
  }

  
  function groupSidebar() {
    var nav = document.querySelector(".admin-tabs");
    if (!nav || nav.querySelector(".calm-group")) return;

    var byKey = {};
    Array.prototype.forEach.call(nav.querySelectorAll(".admin-tab"), function (tab) {
      byKey[tab.dataset.adminTab] = tab;
    });
    if (!Object.keys(byKey).length) return;

    var collapsed = readCollapsed();
    var used = {};
    var frag = document.createDocumentFragment();

    GROUPS.forEach(function (group) {
      var members = group.tabs.map(function (k) { return byKey[k]; }).filter(Boolean);
      if (!members.length) return;

      var wrap = document.createElement("div");
      wrap.className = "calm-group";
      wrap.dataset.group = group.key;
      if (collapsed[group.key]) wrap.dataset.collapsed = "1";

      var head = document.createElement("button");
      head.type = "button";
      head.className = "calm-group-head";
      head.setAttribute("aria-expanded", collapsed[group.key] ? "false" : "true");
      head.appendChild(document.createTextNode(group.label + "（" + members.length + "）"));
      head.addEventListener("click", function () {
        var nowCollapsed = wrap.dataset.collapsed !== "1";
        if (nowCollapsed) {
          wrap.dataset.collapsed = "1";
        } else {
          delete wrap.dataset.collapsed;
        }
        head.setAttribute("aria-expanded", nowCollapsed ? "false" : "true");
        var map = readCollapsed();
        map[group.key] = nowCollapsed;
        writeCollapsed(map);
      });

      var body = document.createElement("div");
      body.className = "calm-group-body";
      members.forEach(function (tab) {
        body.appendChild(tab);
        used[tab.dataset.adminTab] = true;
      });

      wrap.appendChild(head);
      wrap.appendChild(body);
      frag.appendChild(wrap);
    });

    
    var leftovers = [];
    Array.prototype.forEach.call(nav.querySelectorAll(".admin-tab"), function (tab) {
      if (!used[tab.dataset.adminTab]) leftovers.push(tab);
    });
    var keep = document.createDocumentFragment();
    leftovers.forEach(function (tab) { keep.appendChild(tab); });

    nav.innerHTML = "";
    nav.appendChild(keep);
    nav.appendChild(frag);

    
    var input = document.getElementById("admin-quick-search");
    if (input) {
      input.addEventListener("input", function () {
        var kw = String(input.value || "").trim().toLowerCase();
        Array.prototype.forEach.call(nav.querySelectorAll(".calm-group"), function (wrapEl) {
          var any = Array.prototype.some.call(wrapEl.querySelectorAll(".admin-tab"), function (tab) {
            return tab.style.display !== "none";
          });
          wrapEl.style.display = any ? "" : "none";
          if (kw && any) {
            delete wrapEl.dataset.collapsed;
            var h = wrapEl.querySelector(".calm-group-head");
            if (h) h.setAttribute("aria-expanded", "true");
          }
        });
      });
    }
  }

  
  function foldDashboard() {
    var panel = document.getElementById("admin-tab-dashboard");
    if (!panel || panel.querySelector(".calm-fold")) return;

    var keep = [];
    var fold = [];

    Array.prototype.forEach.call(panel.children, function (child) {
      var cls = (child.className || "").toString();
      if (/admin-module-head/.test(cls) || /(^|\s)dash-kpi(\s|$)/.test(cls)) {
        keep.push(child);
      } else if (/(^|\s)dash-charts(\s|$)/.test(cls)) {
        keep.push(child);
        
        Array.prototype.slice.call(child.children, 1).forEach(function (chart) {
          fold.push(chart);
          child.removeChild(chart);
        });
      } else {
        fold.push(child);
      }
    });

    if (!fold.length) return;

    var box = document.createElement("div");
    box.className = "calm-fold";
    fold.forEach(function (el) { box.appendChild(el); });

    var toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "calm-fold-toggle";
    toggle.setAttribute("aria-expanded", "false");
    toggle.appendChild(document.createTextNode("展开更多图表与数据（" + fold.length + " 块）"));
    toggle.addEventListener("click", function () {
      var open = !box.classList.contains("is-open");
      box.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.textContent = (open ? "收起更多图表（" : "展开更多图表与数据（") + fold.length + " 块）";
    });

    panel.appendChild(toggle);
    panel.appendChild(box);
  }

  function init() {
    try {
      groupSidebar();
    } catch (e) {
      
    }
    try {
      foldDashboard();
    } catch (e) {
      
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
