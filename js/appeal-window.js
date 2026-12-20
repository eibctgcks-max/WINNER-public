

(function () {
  var WINDOW_HOURS = 24;

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function fmt(d) {
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  function raceStart(race) {
    if (!race || !race.date) return null;
    var t = race.time && /^\d{1,2}:\d{2}$/.test(race.time) ? race.time : "00:00";
    var parts = t.split(":");
    var d = new Date(race.date + "T" + pad(Number(parts[0])) + ":" + parts[1] + ":00");
    return isNaN(d.getTime()) ? null : d;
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

  function inject() {
    var panel = document.querySelector('[role="tabpanel"] [data-rt-panel="appeal"], #race-appeal-root');
    if (!panel) return;
    if (panel.querySelector(".appeal-window")) return;
    var race = findRace();
    var start = raceStart(race);
    if (!start) return;

    var deadline = new Date(start.getTime() + WINDOW_HOURS * 3600 * 1000);
    var closed = Date.now() > deadline.getTime();

    var p = document.createElement("p");
    p.className = "appeal-window";
    p.textContent = closed
      ? "申诉期已于 " + fmt(deadline) + " 截止（比赛结束后 " + WINDOW_HOURS + " 小时），当前仅可查看历史申诉。"
      : "申诉截止时间：" + fmt(deadline) + "（比赛结束后 " + WINDOW_HOURS + " 小时），逾期不再受理。";

    var head = panel.querySelector(".section-heading") || panel.firstElementChild;
    if (head && head.parentElement === panel) {
      head.insertAdjacentElement("afterend", p);
    } else {
      panel.insertBefore(p, panel.firstChild);
    }
  }

  function boot() {
    inject();
    var root = document.querySelector("main") || document.body;
    var mo = new MutationObserver(function () { inject(); });
    mo.observe(root, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); inject(); }, 8000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
