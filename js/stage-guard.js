







(function () {
  var APPEAL_PAGE = "reports.html";

  function currentRaceId() {
    try { return new URLSearchParams(location.search).get("id") || ""; } catch (e) { return ""; }
  }

  function raceIdOf(href) {
    try {
      var u = new URL(href, location.href);
      if (!/register=1/.test(u.search)) return "";
      return u.searchParams.get("id") || "";
    } catch (e) { return ""; }
  }

  function findRace(id) {
    var store = window.TZCCScheduleStore;
    if (!store || !store.load) return null;
    var list = store.load() || [];
    for (var i = 0; i < list.length; i++) {
      if (String(list[i].id) === String(id)) return list[i];
    }
    return null;
  }

  function apply(link, race) {
    if (!link || !race) return;
    var st = String(race.status || "");
    if (st === "appeal") {
      link.href = APPEAL_PAGE + "?race=" + encodeURIComponent(race.id);
      link.textContent = "提交申诉";
      link.setAttribute("data-stage", "appeal");
    } else if (st === "finished" || st === "final" || st === "closed") {
      link.href = "race.html?id=" + encodeURIComponent(race.id);
      link.textContent = "查看成绩";
      link.setAttribute("data-stage", st);
    }
  }

  function sweep() {
    var pageId = currentRaceId();
    var pageRace = pageId ? findRace(pageId) : null;
    var links = document.querySelectorAll('a[href*="register=1"], a[data-reg-action]');
    for (var i = 0; i < links.length; i++) {
      var link = links[i];
      var id = raceIdOf(link.getAttribute("href") || "");
      var race = id ? findRace(id) : pageRace;   
      apply(link, race);
    }
  }

  function boot() {
    sweep();
    var root = document.querySelector("main") || document.body;
    var mo = new MutationObserver(function () { sweep(); });
    mo.observe(root, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); sweep(); }, 8000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
