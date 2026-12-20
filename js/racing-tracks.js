



(function () {
  "use strict";

  var grid = document.getElementById("tracks-grid");
  if (!grid || !window.RacingUI) return;
  var UI = window.RacingUI;

  var state = { tracks: [], keyword: "", sort: "races" };

  function card(item) {
    var best = item.best || null;
    var bestText = best ? UI.lap(best.lapMs) : "暂无数据";
    var bestWho = best ? UI.text(best.driverName, "") : "";
    return (
      '<a class="racing-card" href="track.html?name=' + encodeURIComponent(item.name) + '">' +
      '  <div class="racing-card-top"><h3>' + UI.esc(item.name) + "</h3>" +
      '    <span class="racing-country">' + UI.esc(UI.text(item.country, "—")) + "</span></div>" +
      '  <ul class="racing-card-specs">' +
      "    <li>长度 <b>" + UI.esc(UI.km(item.lengthKm)) + "</b></li>" +
      "    <li>弯道 <b>" + UI.esc(UI.int(item.corners)) + "</b></li>" +
      "    <li>办赛 <b>" + (item.races || 0) + " 场</b></li>" +
      "  </ul>" +
      '  <p class="racing-card-best"><span>赛道最快圈</span>' +
      '    <span class="racing-lap">' + UI.esc(bestText) + "</span></p>" +
      (bestWho ? '  <p class="racing-hint">' + UI.esc(bestWho) + " · " + UI.esc(UI.day(best.date)) + "</p>" : "") +
      "</a>"
    );
  }

  function filtered() {
    var keyword = state.keyword;
    var list = state.tracks.filter(function (item) {
      if (!keyword) return true;
      var hay = (item.name + " " + (item.country || ""));
      return hay.indexOf(keyword) >= 0;
    });
    if (state.sort === "name") {
      list.sort(function (a, b) { return String(b.name).localeCompare(String(a.name)); });
    } else if (state.sort === "best") {
      list.sort(function (a, b) {
        var av = a.best ? a.best.lapMs : -1;
        var bv = b.best ? b.best.lapMs : -1;
        return av - bv || String(a.name).localeCompare(String(b.name));
      });
    } else {
      list.sort(function (a, b) { return (b.races || 0) - (a.races || 0) || String(a.name).localeCompare(String(b.name)); });
    }
    return list;
  }

  function render() {
    var list = filtered();
    grid.innerHTML = list.map(card).join("");
    var empty = document.getElementById("tracks-empty");
    UI.empty(empty, list.length === 0);
    var summary = document.getElementById("tracks-summary");
    if (summary) {
      var totalRaces = state.tracks.reduce(function (sum, item) { return sum + (item.races || 1); }, 0);
      summary.textContent = "共 " + state.tracks.length + " 条赛道 · 累计 " + totalRaces + " 场；当前显示 " + state.tracks.length + " 条。";
    }
  }

  function bind() {
    var search = document.getElementById("tracks-search");
    if (search) {
      search.addEventListener("input", function () {
        state.keyword = String(search.value || "");
        render();
      });
    }
    var sort = document.getElementById("tracks-sort");
    if (sort) {
      sort.addEventListener("change", function () {
        state.sort = String(sort.value || "races");
        render();
      });
    }
  }

  function start() {
    var summary = document.getElementById("tracks-summary");
    UI.get("/api/tracks").then(function (res) {
      if (!res.ok || !res.data || !Array.isArray(res.data.tracks)) {
        if (summary) {
          summary.textContent = res.status === 403
            ? "赛道资料当前已关闭。"
            : "赛道数据加载失败，请稍后刷新。";
        }
        return;
      }
      state.tracks = res.data.tracks;
      bind();
      render();
    }).catch(function () {
      if (summary) summary.textContent = "赛道数据加载失败，请稍后刷新。";
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
