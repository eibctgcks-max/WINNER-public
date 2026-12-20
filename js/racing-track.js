



(function () {
  "use strict";

  if (!document.getElementById("track-title") || !window.RacingUI) return;
  var UI = window.RacingUI;

  function param(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || "";
    } catch (err) {
      return "";
    }
  }

  function stat(label, value) {
    return '<div class="racing-stat"><span>' + UI.esc(label) + "</span><strong>" + UI.esc(value) + "</strong></div>";
  }

  function renderStats(track) {
    var host = document.getElementById("track-stats");
    if (!host) return;
    host.innerHTML = [
      stat("国家 / 地区", UI.text(track.country, "—")),
      stat("赛道长度", UI.km(track.lengthKm)),
      stat("弯道数", UI.int(track.corners)),
      stat("办赛场次", (track.races || 0) + " 场"),
      stat("赛道最快圈", track.best ? UI.lap(track.best.lapMs) : "暂无"),
      stat("最近办赛", track.lastDate ? UI.day(track.lastDate) : "—"),
    ].join("");
  }

  function renderPanels(track) {
    var host = document.getElementById("track-panels");
    if (!host) return;
    var parts = [];
    if (track.intro) {
      parts.push(
        '<div class="racing-panel"><h3>赛道简介</h3><p>' + UI.esc(track.intro) + "</p></div>"
      );
    }
    if (track.best) {
      parts.push(
        '<div class="racing-panel"><h3>最快单圈</h3><p><span class="racing-lap">' +
        UI.esc(UI.lap(track.best.lapMs)) + "</span><br>" + UI.esc(UI.text(track.best.driverName, "—")) +
        " · " + UI.esc(UI.text(track.best.carName, "—")) +
        "<br>" + UI.esc(track.best.raceTitle || "") + " · " + UI.esc(UI.day(track.best.date)) +
        "</p></div>"
      );
    }
    var groups = (track.groups || []).join(" / ");
    var classes = (track.classes || []).join(" / ");
    if (groups || classes) {
      parts.push(
        '<div class="racing-panel"><h3>办赛组别</h3><p>赛事组别：' + UI.esc(classes || "—") +
        "<br>赛车组别：" + UI.esc(groups || "—") + "</p></div>"
      );
    }
    if (track.image) {
      parts.push(
        '<div class="racing-panel"><h3>赛道图</h3><img class="racing-photo" loading="lazy" decoding="async" src="' +
        UI.esc(track.image) + '" alt="' + UI.esc(track.name) + ' 赛道图"></div>'
      );
    }
    host.innerHTML = parts.join("");
    host.hidden = parts.length === 0;
  }

  function renderLaps(track) {
    var wrap = document.getElementById("track-laps-wrap");
    var body = document.getElementById("track-laps");
    var empty = document.getElementById("track-laps-empty");
    var note = document.getElementById("track-laps-note");
    var laps = Array.isArray(track.topLaps) ? track.topLaps : [];
    if (!laps.length) {
      UI.empty(wrap, false);
      UI.empty(empty, true);
      return;
    }
    if (body) {
      body.innerHTML = laps.map(function (lap, index) {
        return (
          "<tr>" +
          '<td class="racing-pos">' + index + "</td>" +
          "<td>" + UI.esc(UI.text(lap.driverName)) + "</td>" +
          '<td class="racing-num racing-lap">' + UI.esc(UI.lap(lap.lapMs)) + "</td>" +
          "<td>" + UI.esc(UI.text(lap.carName)) + "</td>" +
          "<td>" + UI.esc(UI.text(lap.carClass)) + "</td>" +
          "<td>" + UI.esc(UI.text(lap.raceTitle)) + " · " + UI.esc(UI.day(lap.date)) + "</td>" +
          "</tr>"
        );
      }).join("");
    }
    UI.empty(wrap, true);
    UI.empty(empty, false);
    if (note) {
      note.hidden = false;
      note.textContent = "取该赛道所有已导入成绩中的最快 " + laps.length + " 个单圈。";
    }
  }

  function renderRaces(track) {
    var wrap = document.getElementById("track-races-wrap");
    var body = document.getElementById("track-races");
    var empty = document.getElementById("track-races-empty");
    var races = Array.isArray(track.raceList) ? track.raceList : [];
    if (!races.length) {
      UI.empty(wrap, false);
      UI.empty(empty, true);
      return;
    }
    if (body) {
      body.innerHTML = races.map(function (race) {
        return (
          "<tr>" +
          "<td>" + UI.esc(UI.day(race.date)) + " " + UI.esc(UI.text(race.time, "")) + "</td>" +
          '<td><a href="race.html?id=' + race.id + '">' + UI.esc(UI.text(race.title)) + "</a></td>" +
          "<td>" + UI.esc(UI.text(race.group)) + "</td>" +
          "<td>" + UI.esc(UI.text(race.format)) + "</td>" +
          "<td>" + UI.esc(UI.text(race.statusText)) + "</td>" +
          "</tr>"
        );
      }).join("");
    }
    UI.empty(wrap, true);
    UI.empty(empty, false);
  }

  function render(track) {
    var title = document.getElementById("track-title");
    var sub = document.getElementById("track-sub");
    if (title) title.textContent = track.name;
    document.title = track.name + " · 赛道资料 | WINNER";
    if (sub) {
      sub.textContent =
        [UI.text(track.country, ""), UI.km(track.lengthKm), UI.int(track.corners) + " 弯", (track.races || 0) + " 场比赛"]
          .filter(function (part) { return part && part !== "—"; })
          .join(" · ");
    }
    renderStats(track);
    renderPanels(track);
    renderLaps(track);
    renderRaces(track);
  }

  function fail(text) {
    var title = document.getElementById("track-title");
    var sub = document.getElementById("track-sub");
    if (title) title.textContent = "赛道资料";
    if (sub) sub.textContent = text;
    UI.empty(document.getElementById("track-stats"), false);
  }

  function start() {
    var name = param("name");
    if (!name) {
      fail("缺少赛道参数。请从赛道库进入，或检查链接是否完整。");
      return;
    }
    UI.get("/api/tracks/detail?name=" + encodeURIComponent(name)).then(function (res) {
      if (!res.ok || !res.data || !res.data.track) {
        fail(res.status === 404 ? "没有找到这条赛道：" + name : (res.status === 403 ? "赛道资料当前已关闭。" : "赛道资料加载失败，请稍后刷新。"));
        return;
      }
      render(res.data.track);
    }).catch(function () {
      fail("赛道资料加载失败，请稍后刷新。");
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
