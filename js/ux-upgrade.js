/* WINNER v5.9 UX upgrade: lightweight, dependency-free progressive enhancements. */
(function () {
  "use strict";
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };

  function addCount(target, text) {
    if (!target) return;
    var node = $("#" + target + "-count");
    if (!node) {
      node = document.createElement("p");
      node.id = target + "-count";
      node.className = "tzcc-result-count";
      node.setAttribute("aria-live", "polite");
      var host = target === "schedule" ? $(".schedule-toolbar") : target === "teams" ? $("#teams-grid") : $("#season-list");
      if (host && target !== "teams") host.insertAdjacentElement("afterend", node);
      else if (host) host.insertAdjacentElement("beforebegin", node);
    }
    node.textContent = text;
  }

  function enhanceSchedule() {
    var tbody = $("#schedule-table-body");
    if (!tbody) return;
    var search = $("#schedule-search");
    var select = $("#schedule-filter");
    function refresh() {
      var rows = $$("tr", tbody);
      var kw = (search && search.value || "").trim().toLocaleLowerCase();
      var status = select && select.value || "all";
      var shown = 0;
      rows.forEach(function (row) {
        var text = (row.innerText || row.textContent || "").toLocaleLowerCase();
        var rowStatus = row.getAttribute("data-status") || "";
        var show = (!kw || text.indexOf(kw) !== -1) &&
          (status === "all" || rowStatus === status || (status === "open" && /报名开放|报名中/.test(text)) ||
           (status === "finished" && /已完赛|已结束/.test(text)) ||
           (status === "soon" && /即将开赛|未开始/.test(text)) ||
           (status === "pending" && /席位确认|待确认/.test(text)));
        row.hidden = !show;
        if (show) shown++;
      });
      addCount("schedule", "显示 " + shown + " / " + rows.length + " 场赛事");
      var empty = $("#tzcc-schedule-empty");
      if (!empty) {
        empty = document.createElement("div");
        empty.id = "tzcc-schedule-empty";
        empty.className = "tzcc-empty-state";
        empty.textContent = "没有找到符合条件的赛事，请调整搜索关键词或筛选条件。";
        var tableWrap = tbody.closest(".table-wrap");
        if (tableWrap) tableWrap.insertAdjacentElement("afterend", empty);
      }
      empty.hidden = shown > 0;
    }
    if (search) search.addEventListener("input", refresh);
    if (select) select.addEventListener("change", refresh);
    var observer = new MutationObserver(refresh);
    observer.observe(tbody, { childList: true, subtree: true });
    refresh();

    var toolbar = $(".schedule-toolbar");
    if (toolbar && !$("#tzcc-export-schedule")) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.id = "tzcc-export-schedule";
      btn.className = "button ghost";
      btn.textContent = "导出赛程 CSV";
      btn.addEventListener("click", function () {
        var visible = $$("tr", tbody).filter(function (r) { return !r.hidden && r.style.display !== "none"; });
        if (!visible.length) { alert("当前没有可导出的赛事。"); return; }
        var table = $("#schedule-table-body").closest("table");
        var headers = table ? $$("thead th", table).map(function (th) { return th.innerText.trim(); }) : [];
        var lines = [headers].concat(visible.map(function (row) {
          return $$("td", row).map(function (td) { return td.innerText.trim().replace(/\s+/g, " "); });
        }));
        var csv = "\uFEFF" + lines.map(function (line) {
          return line.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(",");
        }).join("\r\n");
        var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        var url = URL.createObjectURL(blob);
        var a = document.createElement("a");
        a.href = url; a.download = "TZCC-赛程.csv";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
      toolbar.appendChild(btn);
    }
  }

  function addCollectionSearch(opts) {
    var container = $(opts.container);
    if (!container) return;
    var toolbar = document.createElement("div");
    toolbar.className = "tzcc-tool-row";
    var input = document.createElement("input");
    input.type = "search";
    input.className = "tzcc-collection-search";
    input.placeholder = opts.placeholder;
    input.setAttribute("aria-label", opts.placeholder);
    input.autocomplete = "off";
    toolbar.appendChild(input);
    container.insertAdjacentElement("beforebegin", toolbar);

    function apply() {
      var keyword = input.value.trim().toLocaleLowerCase();
      var cards = $$(opts.items, container);
      var count = 0;
      cards.forEach(function (card) {
        var show = !keyword || (card.innerText || card.textContent || "").toLocaleLowerCase().indexOf(keyword) !== -1;
        card.hidden = !show;
        if (show) count++;
      });
      var empty = $("#" + opts.id + "-empty");
      if (empty && keyword) empty.hidden = count > 0;
      var label = $(".tzcc-result-count", toolbar);
      if (!label) {
        label = document.createElement("span");
        label.className = "tzcc-result-count";
        label.setAttribute("aria-live", "polite");
        toolbar.appendChild(label);
      }
      label.textContent = "显示 " + count + " / " + cards.length + " 项";
    }
    input.addEventListener("input", apply);
    var observer = new MutationObserver(apply);
    observer.observe(container, { childList: true, subtree: true });
    apply();
  }

  function enhanceSorting() {
    $$(".schedule-table, .standings-table").forEach(function (table) {
      $$("thead th", table).forEach(function (th, index) {
        if (th.dataset.noSort === "true") return;
        th.setAttribute("aria-sort", "none");
        th.setAttribute("tabindex", "0");
        th.title = "点击排序";
        th.setAttribute("aria-label", (th.innerText || "列") + "，点击排序");
        function sort() {
          var tbody = $("tbody", table);
          if (!tbody) return;
          var rows = $$("tr", tbody).filter(function (r) { return r.children.length > index; });
          var asc = th.getAttribute("aria-sort") !== "ascending";
          $$("thead th", table).forEach(function (other) { other.setAttribute("aria-sort", "none"); });
          th.setAttribute("aria-sort", asc ? "ascending" : "descending");
          rows.sort(function (a, b) {
            var av = (a.children[index].innerText || a.children[index].textContent || "").trim();
            var bv = (b.children[index].innerText || b.children[index].textContent || "").trim();
            var an = Number(av.replace(/[^\d.-]/g, ""));
            var bn = Number(bv.replace(/[^\d.-]/g, ""));
            var cmp = av && bv && Number.isFinite(an) && Number.isFinite(bn) ? an - bn : av.localeCompare(bv, "zh-CN", { numeric: true, sensitivity: "base" });
            return asc ? cmp : -cmp;
          });
          rows.forEach(function (row) { tbody.appendChild(row); });
        }
        th.addEventListener("click", sort);
        th.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sort(); } });
      });
    });
  }

  function enhanceNavigation() {
    var path = (location.pathname.split("/").pop() || "index.html");
    $$(".site-nav a").forEach(function (a) {
      var href = (a.getAttribute("href") || "").split("?")[0].split("#")[0];
      if (href && href === path) a.setAttribute("aria-current", "page");
      a.addEventListener("click", function () {
        var toggle = $("#nav-toggle");
        if (toggle) toggle.checked = false;
      });
    });
    var top = document.createElement("button");
    top.type = "button";
    top.className = "tzcc-back-top";
    top.setAttribute("aria-label", "返回页面顶部");
    top.title = "返回顶部";
    top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/><path d="M12 9v12"/></svg>';
    top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
    document.body.appendChild(top);
    var update = function () { top.classList.toggle("is-visible", window.scrollY > 480); };
    window.addEventListener("scroll", update, { passive: true });
    update();

    document.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      var el = e.target;
      if (el && (/INPUT|TEXTAREA|SELECT/.test(el.tagName) || el.isContentEditable)) {
        if (e.key === "Escape" && el.type === "search") { el.value = ""; el.dispatchEvent(new Event("input", { bubbles: true })); }
        return;
      }
      if (e.key === "/") {
        var search = $('input[type="search"]');
        if (search) { e.preventDefault(); search.focus(); }
      }
    });
  }

  function init() {
    enhanceNavigation();
    enhanceSchedule();
    addCollectionSearch({ id: "teams", container: "#teams-grid", items: ".team-card", placeholder: "搜索车队名称、车手或平台…" });
    addCollectionSearch({ id: "seasons", container: "#season-list", items: ".season-card", placeholder: "搜索赛季名称或状态…" });
    enhanceSorting();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();