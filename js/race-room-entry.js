




(function () {
  "use strict";

  var strip = document.getElementById("race-room-strip");
  if (!strip) return;

  var REFRESH_MS = 30000;
  var timer = null;
  var inFlight = false;

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pageRaceId() {
    try {
      return String(new URLSearchParams(window.location.search).get("id") || "");
    } catch (err) {
      return "";
    }
  }

  function hide() {
    var heroBtn = document.querySelector("[data-room-entry]");
    if (heroBtn) {
      var pid = pageRaceId();
      heroBtn.setAttribute("href", "room.html" + (pid ? "?id=" + encodeURIComponent(pid) : ""));
    }
    strip.hidden = true;
    strip.className = "race-room-strip";
    strip.innerHTML = "";
  }

  function paint(data) {
    var race = data && data.race;
    var target = pageRaceId();
    if (!race || !race.id || (target && String(race.id) !== target)) {
      hide();
      return;
    }

    var server = (data && data.server) || {};
    var live = (data && data.live) || {};
    var phase = (data && data.session) || null;
    var online = !!(data && data.online);
    var players = Math.max(0, Number(live.players) || 0);
    var sessionName = String(live.sessionName || server.sessionName || "");
    var raceTime = [String(race.date || ""), String(race.time || "")].filter(Boolean).join(" ");

    var detail = "";
    if (phase && phase.finished) {
      detail = "比赛已结束" + (sessionName ? " · " + sessionName : "");
    } else if (phase && phase.label) {
      var bits = [phase.label + (online ? "进行中" : "（待开服）")];
      if (Number(phase.remainingMin) > 0) bits.push("剩余 " + Number(phase.remainingMin) + " 分钟");
      if (online) bits.push(players ? players + " 人在线" : "暂无车手在跑");
      detail = bits.join(" · ");
    } else if (online) {
      var parts = ["服务器在线"];
      if (sessionName) parts.push(sessionName);
      parts.push(players ? players + " 人在线" : "暂无车手在跑");
      detail = parts.join(" · ");
    } else {
      detail = "服务器未上线";
      if (raceTime) detail += " · 开服时间 " + raceTime;
      if (sessionName) detail += " · " + sessionName;
    }

    
    var heroBtn = document.querySelector("[data-room-entry]");
    if (heroBtn) {
      heroBtn.setAttribute("href", "room.html?id=" + encodeURIComponent(String(race.id)));
      heroBtn.removeAttribute("aria-disabled");
    }

    strip.className = "race-room-strip" + (online ? " is-live" : "");
    strip.innerHTML =
      '<span class="rrs-dot" aria-hidden="true"></span>' +
      '<span class="rrs-text">' + esc(detail) + "</span>" +
      '<a class="rrs-link" href="room.html?id=' + encodeURIComponent(String(race.id)) + '">进入赛事房间 →</a>';
    strip.hidden = false;
  }

  function load() {
    if (inFlight || document.hidden) return;
    inFlight = true;
    var pid = pageRaceId();
    var roomUrl = "/api/room" + (pid ? "?id=" + encodeURIComponent(pid) : "");
    window
      .fetch(roomUrl, { headers: { Accept: "application/json" }, credentials: "same-origin", cache: "no-store" })
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.json();
      })
      .then(function (data) {
        if (!data || data.ok === false) throw new Error((data && data.error) || "读取失败");
        paint(data);
      })
      .catch(function () {
        hide();
      })
      .then(function () {
        inFlight = false;
      });
  }

  function start() {
    load();
    if (timer) window.clearInterval(timer);
    timer = window.setInterval(load, REFRESH_MS);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) load();
  });
})();
