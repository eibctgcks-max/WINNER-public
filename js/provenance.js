


(function () {
  var TRACE_CLASS = "result-provenance";

  function fmtTime(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function findRace() {
    var store = window.TZCCScheduleStore;
    if (!store) return null;
    var id = new URLSearchParams(location.search).get("id");
    if (!id) return null;
    var list = store.load() || [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }

  function build(race) {
    var res = race && race.results;
    if (!res || !res.finalRanking || !res.finalRanking.length) return null;
    var session = res.session || {};
    var parts = [];
    if (res.sourceName) parts.push("原始文件 " + res.sourceName);
    if (session.serverName) parts.push("服务器 " + session.serverName);
    var t = fmtTime(res.importedAt);
    if (t) parts.push("导入于 " + t);
    if (!parts.length) return null;

    var p = document.createElement("p");
    p.className = TRACE_CLASS;
    p.setAttribute("data-provenance", "1");
    p.textContent = "成绩溯源：" + parts.join(" · ");
    return p;
  }

  function inject() {
    var race = findRace();
    if (!race) return;
    var meta = document.querySelector(".results-meta");
    if (!meta) return;
    if (meta.parentElement.querySelector("." + TRACE_CLASS)) return;
    var node = build(race);
    if (node) meta.parentElement.insertBefore(node, meta.nextSibling);
  }

  function boot() {
    inject();
    
    var root = document.querySelector("main") || document.body;
    var mo = new MutationObserver(function () { inject(); });
    mo.observe(root, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); inject(); }, 6000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
