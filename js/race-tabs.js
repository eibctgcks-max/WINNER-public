







(function () {
  "use strict";

  var TAB_KEYS = ["detail", "enroll", "appeal", "penalty"];
  var DEFAULT_TAB = "detail";
  var current = DEFAULT_TAB;

  function tabs() {
    return Array.prototype.slice.call(document.querySelectorAll('[role="tab"][data-rt-tab]'));
  }

  function normalize(value) {
    var key = String(value || "");
    return TAB_KEYS.indexOf(key) >= 0 ? key : DEFAULT_TAB;
  }

  function tabFromUrl() {
    try {
      return normalize(new URLSearchParams(window.location.search).get("tab"));
    } catch (error) {
      return DEFAULT_TAB;
    }
  }

  function panelFor(key) {
    return document.getElementById("rt-panel-" + key);
  }

  function updateUrl(key) {
    try {
      var url = new URL(window.location.href);
      if (key === DEFAULT_TAB) url.searchParams.delete("tab");
      else url.searchParams.set("tab", key);
      var next = url.pathname + (url.search || "") + (url.hash || "");
      var now = window.location.pathname + (window.location.search || "") + (window.location.hash || "");
      if (next !== now) window.history.replaceState(window.history.state, "", next);
    } catch (error) {
      
    }
  }

  function activate(key, options) {
    var target = normalize(key);
    var list = tabs();
    if (!list.length) return;
    var opts = options || {};
    current = target;

    list.forEach(function (tab) {
      var isActive = tab.getAttribute("data-rt-tab") === target;
      tab.setAttribute("aria-selected", isActive ? "true" : "false");
      tab.tabIndex = isActive ? 0 : -1;
      tab.classList.toggle("is-active", isActive);
      var panel = panelFor(tab.getAttribute("data-rt-tab"));
      if (panel) panel.hidden = !isActive;
    });

    if (opts.updateUrl !== false) updateUrl(target);
    if (opts.focus) {
      var activeTab = list.filter(function (tab) {
        return tab.getAttribute("data-rt-tab") === target;
      })[0];
      if (activeTab) activeTab.focus();
    }
    if (opts.announce !== false) {
      document.dispatchEvent(new CustomEvent("tzcc:race-tab-change", { detail: { tab: target } }));
    }
  }

  function init() {
    var list = tabs();
    if (!list.length) return;

    list.forEach(function (tab) {
      tab.addEventListener("click", function () {
        activate(tab.getAttribute("data-rt-tab"));
      });

      tab.addEventListener("keydown", function (event) {
        var index = list.indexOf(tab);
        var next = -1;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (index + 1) % list.length;
        else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (index - 1 + list.length) % list.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = list.length - 2;
        if (next < 0) return;
        event.preventDefault();
        activate(list[next].getAttribute("data-rt-tab"), { focus: true });
      });
    });

    
    window.addEventListener("popstate", function () {
      activate(tabFromUrl(), { updateUrl: false });
    });

    activate(tabFromUrl(), { updateUrl: false });
  }

  window.TZCCRaceTabs = {
    keys: TAB_KEYS.slice(),
    getActive: function () {
      return current;
    },
    activate: function (key) {
      activate(key, { updateUrl: true });
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
