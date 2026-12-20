




(function () {
  "use strict";

  function pageRaceId() {
    try {
      return String(new URLSearchParams(window.location.search).get("id") || "");
    } catch (err) {
      return "";
    }
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function panel(kind, raceId, raceTitle) {
    var box = document.createElement("div");
    box.className = "room-scope-gate";
    box.setAttribute("role", "status");
    var title = kind === "no-id" ? "赛事房间需从比赛详情进入" : "该场次暂未开房";
    var desc =
      kind === "no-id"
        ? "每个比赛日只有一场比赛会开房。请到赛程里打开对应的那一场，从比赛详情页进入它的赛事房间。"
        : "「" + (raceTitle || "该场次") + "」目前没有对应的服务器房间，等主办方开房后再来。";
    var back =
      kind === "no-id"
        ? '<a class="button primary" href="schedule.html">去赛程选一场</a>'
        : '<a class="button primary" href="race.html?id=' + encodeURIComponent(raceId) + '">回到该场比赛</a>';
    box.innerHTML =
      '<div class="rsg-inner"><p class="kicker">RACE ROOM</p>' +
      "<h2>" + esc(title) + "</h2><p>" + esc(desc) + "</p>" +
      '<div class="rsg-actions">' + back + '<a class="button ghost" href="index.html">返回官网</a></div></div>';
    return box;
  }

  function apply(kind, raceId, raceTitle) {
    var main = document.getElementById("main-content");
    if (!main) return;
    
    main.innerHTML = "";
    main.appendChild(panel(kind, raceId, raceTitle));
    document.body.setAttribute("data-room-gated", kind);
    var rb = document.getElementById("refresh-btn");
    if (rb) rb.hidden = true;
  }

  function boot() {
    var id = pageRaceId();
    if (!id) {
      apply("no-id", "", "");
      return;
    }
    fetch("/api/room?id=" + encodeURIComponent(id), { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (d) {
        var race = (d && d.race) || null;
        
        if (!d || d.available !== true || !race || String(race.id) !== id) {
          apply("mismatch", id, race ? race.title : "");
          return;
        }
        
        var sub = document.querySelector(".kicker");
        if (sub && race.title) {
          var tag = document.createElement("span");
          tag.className = "room-scope-tag";
          tag.textContent = race.title;
          sub.parentNode.appendChild(tag);
        }
      })
      .catch(function () {
        apply("mismatch", id, "");
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
