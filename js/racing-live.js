




(function () {
  "use strict";

  if (!document.getElementById("live-title") || !window.RacingUI) return;
  var UI = window.RacingUI;

  function renderStatus(live) {
    var title = document.getElementById("live-title");
    var badge = document.getElementById("live-badge");
    var note = document.getElementById("live-note");
    var empty = document.getElementById("live-empty");
    var actions = document.getElementById("live-actions");
    var slot = document.getElementById("live-player-slot");

    if (title) {
      title.textContent = live.isLive
        ? (live.title || "WINNER 正在直播")
        : (live.title || "赛事直播");
    }
    if (badge) {
      badge.hidden = !live.isLive;
      badge.textContent = live.isLive ? "正在直播" : "";
      if (live.isLive) badge.className = "racing-badge racing-badge-live";
    }
    if (note) {
      var bits = [];
      if (live.platformLabel) bits.push("平台：" + live.platformLabel);
      if (live.liveRace) bits.push("本场：" + live.liveRace.title + " · " + live.liveRace.track);
      else if (live.nextRace) bits.push("下一场：" + UI.day(live.nextRace.date) + " " + live.nextRace.time + " · " + live.nextRace.title);
      if (live.note) bits.push(live.note);
      note.textContent = bits.join(" ｜ ");
      note.hidden = bits.length === 0;
    }
    if (!live.configured) {
      UI.empty(empty, true);
      if (slot) slot.innerHTML = "";
      if (actions) actions.hidden = true;
      if (title) title.textContent = "赛事直播";
      return;
    }
    UI.empty(empty, false);

    if (slot) {
      if (live.embed) {
        slot.innerHTML =
          '<div class="racing-player"><iframe src="' + UI.esc(live.embed) +
          '" title="WINNER 赛事直播" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>';
      } else {
        slot.innerHTML =
          '<div class="racing-player"><div class="racing-player-fallback">' +
          '<p class="racing-live-title">' + UI.esc(live.isLive ? "直播进行中" : "比赛日开播") + "</p>" +
          '<p class="racing-hint">点击下方按钮前往 ' + UI.esc(live.platformLabel || "直播平台") + " 观看。</p>" +
          "</div></div>";
      }
    }
    if (actions) {
      var buttons = [];
      if (live.url) {
        buttons.push('<a class="button primary" href="' + UI.esc(live.url) + '" target="_blank" rel="noopener">前往 ' +
          UI.esc(live.platformLabel || "直播平台") + " 观看 ↗</a>");
      }
      buttons.push('<a class="button ghost" href="schedule.html">查看赛程</a>');
      actions.innerHTML = buttons.join("");
      actions.hidden = false;
    }
  }

  function renderRaces(list) {
    var wrap = document.getElementById("live-races-wrap");
    var body = document.getElementById("live-races");
    var empty = document.getElementById("live-races-empty");
    if (!body) return;
    var rows = (list || []).slice(0, 4);
    if (!rows.length) {
      UI.empty(wrap, false);
      UI.empty(empty, true);
      return;
    }
    body.innerHTML = rows.map(function (race) {
      return (
        "<tr>" +
        "<td>" + UI.esc(UI.day(race.date)) + "</td>" +
        "<td>" + UI.esc(UI.text(race.time, "—")) + "</td>" +
        '<td><a href="race.html?id=' + encodeURIComponent(race.id) + '">' + UI.esc(UI.text(race.title)) + "</a></td>" +
        "<td>" + UI.esc(UI.text(race.track)) + "</td>" +
        "<td>" + UI.esc(UI.text(race.statusText)) + "</td>" +
        "</tr>"
      );
    }).join("");
    UI.empty(wrap, true);
    UI.empty(empty, false);
  }

  function loadRaces() {
    UI.get("/api/schedule-summary").then(function (res) {
      if (!res.ok || !Array.isArray(res.data)) {
        UI.empty(document.getElementById("live-races-wrap"), false);
        UI.empty(document.getElementById("live-races-empty"), true);
        return;
      }
      var sorted = res.data.slice().sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      renderRaces(sorted);
    }).catch(function () {
      UI.empty(document.getElementById("live-races-empty"), true);
    });
  }

  function start() {
    UI.get("/api/live").then(function (res) {
      if (!res.ok || !res.data) {
        var title = document.getElementById("live-title");
        if (title) title.textContent = res.status === 403 ? "赛事直播当前已关闭" : "直播状态加载失败";
        return;
      }
      renderStatus(res.data);
    }).catch(function () {
      var title = document.getElementById("live-title");
      if (title) title.textContent = "直播状态加载失败，请稍后刷新";
    });
    loadRaces();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
