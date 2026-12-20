
















(function (root, factory) {
  "use strict";

  var api = factory();

  if (root) root.TZCCDriverCareer = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var API = {
    entrylist: "/api/entrylist",
    seasons: "/api/seasons",
    standings: "/api/seasons/standings?id=",
    schedule: "/api/schedule"
  };
  var FETCH_TIMEOUT = 8000;
  var INPUT_DEBOUNCE = 180;
  var RECENT_LIMIT = 10;
  
  var MIN_LAP_MS = 1000;
  var MAX_LAP_MS = 3600000;
  var TOTALS_KEYS = ["entries", "points", "wins", "podiums", "poles", "fastestLaps"];
  var DEFAULT_TITLE = "车手生涯 | WINNER";

  var state = {
    baseReady: false,
    seasons: [],
    schedule: [],
    entrylist: [],
    pool: { names: [], entries: {} },
    standings: {},
    standingsPromise: null,
    nameIndex: {},
    requested: "",
    initialName: "",
    renderTimer: 0
  };

  var els = {};

  

  function textValue(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ");
  }

  function normalizeName(value) {
    return textValue(value);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function toNumber(value) {
    var n = Number(value);
    return isFinite(n) ? n : 0;
  }

  function pad2(value) {
    var n = Math.floor(Number(value));
    if (!isFinite(n) || n < 0) return "00";
    return n < 10 ? "0" + String(n) : String(n);
  }

  function pad3(value) {
    var n = Math.floor(Number(value));
    if (!isFinite(n) || n < 0) return "000";
    if (n < 10) return "00" + String(n);
    return n < 100 ? "0" + String(n) : String(n);
  }

  
  function formatLap(value) {
    var ms = Number(value);
    if (!isFinite(ms) || ms < MIN_LAP_MS || ms > MAX_LAP_MS) return "—";
    var total = Math.round(ms);
    var minutes = Math.floor(total / 60000);
    var seconds = Math.floor((total % 60000) / 1000);
    return minutes + ":" + pad2(seconds) + "." + pad3(total % 1000);
  }

  function localIsoDate(date) {
    var d = date instanceof Date ? date : new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  

  function standingsDrivers(standingsById, seasonId) {
    var payload = standingsById ? standingsById[String(seasonId)] : null;
    var drivers = payload && payload.standings && payload.standings.drivers;
    return Array.isArray(drivers) ? drivers : [];
  }

  function seasonDate(season) {
    return textValue(season && (season.startDate || season.endDate));
  }

  
  function sortSeasons(list) {
    return (Array.isArray(list) ? list.slice() : []).sort(function (a, b) {
      var ya = toNumber(a && a.year);
      var yb = toNumber(b && b.year);
      if (ya !== yb) return ya - yb;
      var da = seasonDate(a);
      var db = seasonDate(b);
      if (da !== db) return da.localeCompare(db);
      return textValue(a && a.name).localeCompare(textValue(b && b.name), "zh-CN");
    });
  }

  
  function matchDriverRow(drivers, name) {
    var key = normalizeName(name);
    if (!key) return null;
    for (var i = 0; i < drivers.length; i++) {
      var row = drivers[i];
      if (row && normalizeName(row.name) === key) return row;
    }
    return null;
  }

  
  function aggregateCareer(seasons, standingsById, name) {
    var totals = {};
    TOTALS_KEYS.forEach(function (key) {
      totals[key] = 0;
    });

    var rows = [];
    var seen = Object.create(null);
    var found = false;
    var canonical = "";

    sortSeasons(seasons).forEach(function (season) {
      if (!season || !season.id) return;
      var seasonId = String(season.id);
      if (seen[seasonId]) return;
      seen[seasonId] = true;

      var row = matchDriverRow(standingsDrivers(standingsById, seasonId), name);
      rows.push({ season: season, row: row });
      if (!row) return;

      found = true;
      if (!canonical) canonical = textValue(row.name) || textValue(name);
      TOTALS_KEYS.forEach(function (key) {
        totals[key] += toNumber(row[key]);
      });
    });

    return {
      name: canonical,
      found: found,
      totals: totals,
      seasons: rows
    };
  }

  
  function raceTrack(race) {
    var session = race && race.results && race.results.session;
    return (session ? textValue(session.trackDisplay) : "") || textValue(race && race.track);
  }

  function raceDate(race) {
    var direct = textValue(race && race.date);
    if (direct) return direct;
    var session = race && race.results && race.results.session;
    return session ? textValue(session.date) : "";
  }

  function buildRecentRaces(schedule, name, limit) {
    var key = normalizeName(name);
    if (!key) return [];

    var out = [];
    var seen = Object.create(null);

    (Array.isArray(schedule) ? schedule : []).forEach(function (race) {
      if (!race || typeof race !== "object") return;
      var raceId = textValue(race.id) || raceTrack(race) + "@" + raceDate(race);
      if (!raceId || seen[raceId]) return;
      var ranking = race.results && race.results.finalRanking;
      if (!Array.isArray(ranking) || !ranking.length) return;

      var bestPosition = Infinity;
      var bestLap = Infinity;
      var hit = false;

      ranking.forEach(function (entry) {
        if (!entry || normalizeName(entry.driverName) !== key) return;
        hit = true;
        var position = Number(entry.position);
        if (isFinite(position) && position > 0 && position < bestPosition) bestPosition = position;
        var lap = Number(entry.bestLap);
        if (isFinite(lap) && lap >= MIN_LAP_MS && lap <= MAX_LAP_MS && lap < bestLap) bestLap = lap;
      });

      if (!hit) return;
      seen[raceId] = true;
      out.push({
        id: raceId,
        date: raceDate(race),
        track: raceTrack(race),
        title: textValue(race.title),
        position: isFinite(bestPosition) ? Math.round(bestPosition) : 0,
        bestLap: isFinite(bestLap) ? Math.round(bestLap) : 0
      });
    });

    out.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      if (a.track !== b.track) return a.track < b.track ? 1 : -1;
      return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
    });

    var max = toNumber(limit) || RECENT_LIMIT;
    return out.slice(0, max);
  }

  


  function buildNamePool(entrylist, schedule) {
    var pidNames = Object.create(null);

    (Array.isArray(schedule) ? schedule : []).forEach(function (race) {
      var ranking = race && race.results && race.results.finalRanking;
      if (!Array.isArray(ranking)) return;
      ranking.forEach(function (entry) {
        if (!entry || !entry.driverName) return;
        var pid = textValue(entry.playerId).replace(/^S/, "");
        if (!pid) return;
        if (!pidNames[pid]) pidNames[pid] = Object.create(null);
        var name = textValue(entry.driverName);
        pidNames[pid][name] = (pidNames[pid][name] || 0) + 1;
      });
    });

    var resolved = Object.create(null);
    Object.keys(pidNames).forEach(function (pid) {
      var counter = pidNames[pid];
      var bestName = "";
      var bestCount = -1;
      Object.keys(counter).forEach(function (name) {
        if (counter[name] > bestCount) {
          bestCount = counter[name];
          bestName = name;
        }
      });
      resolved[pid] = bestName;
    });

    var seen = Object.create(null);
    var names = [];
    var entries = Object.create(null);

    (Array.isArray(entrylist) ? entrylist : []).forEach(function (row) {
      if (!row || typeof row !== "object") return;
      var pid = textValue(row.playerID).replace(/^S/, "");
      var name =
        resolved[pid] ||
        (textValue(row.firstName) + " " + textValue(row.lastName)).trim() ||
        textValue(row.shortName) ||
        textValue(row.playerID);
      if (!name) return;
      var key = normalizeName(name);
      if (!key || seen[key]) return;
      seen[key] = true;
      names.push(name);
      entries[key] = row;
    });

    names.sort(function (a, b) {
      return a.localeCompare(b, "zh-CN", { sensitivity: "base" });
    });

    return { names: names, entries: entries };
  }

  
  function buildNameIndex(seasons, standingsById, pool) {
    var index = Object.create(null);
    (Array.isArray(seasons) ? seasons : []).forEach(function (season) {
      if (!season || !season.id) return;
      standingsDrivers(standingsById, season.id).forEach(function (row) {
        var name = textValue(row && row.name);
        if (!name) return;
        var key = normalizeName(name);
        if (!index[key]) index[key] = name;
      });
    });
    ((pool && pool.names) || []).forEach(function (name) {
      var key = normalizeName(name);
      if (!index[key]) index[key] = name;
    });
    return index;
  }

  

  function getJson(url) {
    return new Promise(function (resolve, reject) {
      if (typeof fetch !== "function") {
        reject(new Error("fetch unavailable"));
        return;
      }
      var settled = false;
      var controller = typeof AbortController === "function" ? new AbortController() : null;
      var timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        if (controller) {
          try { controller.abort(); } catch (e) {}
        }
        reject(new Error("timeout"));
      }, FETCH_TIMEOUT);

      fetch(url, {
        cache: "no-store",
        credentials: "same-origin",
        signal: controller ? controller.signal : undefined
      })
        .then(function (response) {
          if (!response.ok) throw new Error("HTTP " + response.status);
          return response.json();
        })
        .then(function (data) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(data);
        })
        .catch(function (error) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(error);
        });
    });
  }

  
  function ensureStandings() {
    if (state.standingsPromise) return state.standingsPromise;

    var ids = state.seasons
      .map(function (season) { return season && season.id ? String(season.id) : ""; })
      .filter(Boolean);

    state.standingsPromise = Promise.all(
      ids.map(function (id) {
        return getJson(API.standings + encodeURIComponent(id))
          .then(function (payload) {
            state.standings[id] = payload || null;
          })
          .catch(function () {
            state.standings[id] = null;
          });
      })
    ).then(function () {
      var missing = ids.filter(function (id) { return !state.standings[id]; });
      if (ids.length && missing.length) throw new Error("standings unavailable: " + missing.join(","));
      state.nameIndex = buildNameIndex(state.seasons, state.standings, state.pool);
      return state.standings;
    });

    return state.standingsPromise;
  }

  /* ------------------------------------------------------------ URL / DOM */

  function readNameFromUrl() {
    try {
      return new URLSearchParams(window.location.search).get("name") || "";
    } catch (error) {
      return "";
    }
  }

  function syncUrl(name) {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    try {
      var url = new URL(window.location.href);
      var clean = textValue(name);
      if (clean) url.searchParams.set("name", clean);
      else url.searchParams.delete("name");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    } catch (error) {}
  }

  function setStatus(message) {
    if (els.status) els.status.textContent = message || "";
  }

  function setDocumentTitle(name) {
    document.title = name ? name + " · " + DEFAULT_TITLE : DEFAULT_TITLE;
  }

  function fillDatalist(names) {
    if (!els.drivers) return;
    var fragment = document.createDocumentFragment();
    (names || []).forEach(function (name) {
      var option = document.createElement("option");
      option.value = name;
      fragment.appendChild(option);
    });
    while (els.drivers.firstChild) els.drivers.removeChild(els.drivers.firstChild);
    els.drivers.appendChild(fragment);
  }

  function showIntro() {
    if (els.content) els.content.hidden = true;
    if (els.empty) els.empty.hidden = false;
    if (els.emptyTitle) els.emptyTitle.textContent = "输入车手名开始查询";
    if (els.emptyHint) {
      els.emptyHint.textContent =
        "候选来自 " + (state.pool.names.length || 203) + " 名 ACC 报名车手与全部赛季的积分榜。可以先搜 SakuLi、TGIFT 或 糖完了。";
    }
    if (els.emptyLink) els.emptyLink.hidden = false;
    setStatus(
      state.baseReady
        ? "共 " + state.pool.names.length + " 名车手 · " + state.seasons.length + " 个赛季"
        : "正在载入…"
    );
    setDocumentTitle("");
  }

  function showMessage(title, hint, showLink, status) {
    if (els.content) els.content.hidden = true;
    if (els.empty) els.empty.hidden = false;
    if (els.emptyTitle) els.emptyTitle.textContent = title;
    if (els.emptyHint) els.emptyHint.textContent = hint;
    if (els.emptyLink) els.emptyLink.hidden = !showLink;
    setStatus(status || "");
    setDocumentTitle("");
  }

  function showNotFound(name) {
    var poolCount = state.pool.names.length || 203;
    showMessage(
      "未找到该车手",
      "在 " + state.seasons.length + " 个赛季的积分榜与 " + poolCount + " 名报名车手里都没有「" + name + "」。检查拼写，或到参赛名单里浏览全部车手。",
      true,
      "未找到 " + name
    );
  }

  function showKnownNoData(name) {
    showMessage(
      "暂无生涯数据",
      "「" + name + "」在报名名单里，但 " + state.seasons.length + " 个赛季的积分榜与赛程结果里还没有比赛记录。",
      true,
      "暂无比赛数据"
    );
  }

  function showLoading(name) {
    showMessage(
      "正在汇总「" + name + "」的生涯数据…",
      "正在读取全部赛季的积分榜与最近比赛，请稍候。",
      false,
      "正在载入…"
    );
  }

  function showError() {
    showMessage(
      "数据加载失败",
      "赛季或积分榜接口暂时不可用，请稍后刷新重试。",
      true,
      "加载失败"
    );
  }

  function metricCard(label, value, unit) {
    return (
      '<article class="dh-metric">' +
      '<span class="dh-metric-label">' + escapeHtml(label) + "</span>" +
      '<strong class="dh-metric-value">' + escapeHtml(String(value)) + "</strong>" +
      '<span class="dh-metric-unit">' + escapeHtml(unit) + "</span>" +
      "</article>"
    );
  }

  function renderIdentity(agg, name) {
    if (!els.identity) return;
    var entry = state.pool.entries[normalizeName(name)] || null;
    var active = agg.seasons.filter(function (item) { return !!item.row; }).length;
    var parts = [];
    if (entry) {
      parts.push("ACC 报名档案");
      if (textValue(entry.raceNumber) !== "") parts.push("车号 " + textValue(entry.raceNumber));
      if (textValue(entry.carModel)) parts.push(textValue(entry.carModel));
    }
    parts.push(state.seasons.length + " 个赛季中 " + active + " 个赛季有积分记录");
    els.identity.innerHTML =
      '<h2 class="dh-name">' + escapeHtml(name) + "</h2>" +
      '<p class="dh-meta">' + escapeHtml(parts.join(" · ")) + "</p>";
  }

  function renderMetrics(totals) {
    if (!els.metrics) return;
    els.metrics.innerHTML =
      metricCard("总场次", totals.entries, "场") +
      metricCard("总积分", totals.points, "分") +
      metricCard("总胜场", totals.wins, "胜") +
      metricCard("总领奖台", totals.podiums, "次") +
      metricCard("总杆位", totals.poles, "次") +
      metricCard("总最快圈", totals.fastestLaps, "次");
  }

  function seasonNumber(value) {
    return escapeHtml(String(toNumber(value)));
  }

  function renderSeasons(agg) {
    if (!els.seasonBody) return;
    var rows = agg.seasons || [];
    var active = rows.filter(function (item) { return !!item.row; }).length;

    els.seasonBody.innerHTML = rows
      .map(function (item) {
        var season = item.season || {};
        var row = item.row;
        var races = Array.isArray(season.races) ? season.races.length : 0;
        var seasonCell =
          '<td class="dh-season">' +
          "<strong>" + escapeHtml(textValue(season.name) || textValue(season.id) || "—") + "</strong>" +
          '<span class="dh-season-meta">' +
          escapeHtml(textValue(season.year) || "—") + " · " + races + " 站" +
          (row ? "" : '<em class="dh-tag">未参赛</em>') +
          "</span></td>";

        if (!row) {
          return (
            '<tr class="dh-row-miss">' +
            seasonCell +
            "<td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td>" +
            "</tr>"
          );
        }
        return (
          "<tr>" +
          seasonCell +
          "<td>" + seasonNumber(row.entries) + "</td>" +
          "<td>" + seasonNumber(row.points) + "</td>" +
          "<td>" + seasonNumber(row.wins) + "</td>" +
          "<td>" + seasonNumber(row.podiums) + "</td>" +
          "<td>" + seasonNumber(row.poles) + "</td>" +
          "<td>" + seasonNumber(row.fastestLaps) + "</td>" +
          "</tr>"
        );
      })
      .join("");

    if (els.seasonNote) {
      els.seasonNote.textContent = "按年份升序 · 共 " + rows.length + " 个赛季，" + active + " 个有记录";
    }
  }

  function renderRecent(name) {
    if (!els.recentBody) return;
    var rows = buildRecentRaces(state.schedule, name, RECENT_LIMIT);

    if (!rows.length) {
      els.recentBody.innerHTML = '<tr><td colspan="4">赛程结果里还没有这位车手的比赛记录。</td></tr>';
      if (els.recentNote) els.recentNote.textContent = "按日期倒序 · 暂无记录";
      return;
    }

    els.recentBody.innerHTML = rows
      .map(function (row) {
        var position = row.position ? "P" + row.position : "—";
        var rankClass = "dh-rank" + (row.position === 1 ? " dh-rank-win" : "");
        return (
          "<tr>" +
          '<td class="dh-date">' + escapeHtml(row.date || "—") + "</td>" +
          '<td class="dh-track"><strong>' + escapeHtml(row.track || "—") + "</strong>" +
          (row.title ? '<span class="dh-race-title">' + escapeHtml(row.title) + "</span>" : "") +
          "</td>" +
          '<td class="' + rankClass + '">' + escapeHtml(position) + "</td>" +
          '<td class="dh-lap">' + escapeHtml(formatLap(row.bestLap)) + "</td>" +
          "</tr>"
        );
      })
      .join("");

    if (els.recentNote) {
      els.recentNote.textContent =
        "最近 " + rows.length + " 场 · 按日期倒序 · 名次取本场最好名次";
    }
  }

  function renderDriver(agg, name) {
    if (els.empty) els.empty.hidden = true;
    if (els.content) els.content.hidden = false;
    if (els.input && els.input.value !== name) els.input.value = name;
    renderIdentity(agg, name);
    renderMetrics(agg.totals);
    renderSeasons(agg);
    renderRecent(name);

    var active = agg.seasons.filter(function (item) { return !!item.row; }).length;
    setStatus(
      "已汇总 " + agg.seasons.length + " 个赛季 · " + active + " 个赛季有记录"
    );
    setDocumentTitle(name);
  }

  

  function requestDriver(raw) {
    var name = textValue(raw);
    state.requested = name;
    if (!state.baseReady) {
      setStatus("正在载入赛季数据…");
      return;
    }
    if (!name) {
      showIntro();
      return;
    }

    
    if (els.content && els.content.hidden) showLoading(name);
    setStatus("正在汇总 " + state.seasons.length + " 个赛季的积分榜…");

    ensureStandings()
      .then(function () {
        if (state.requested !== name) return;
        var agg = aggregateCareer(state.seasons, state.standings, name);
        if (!agg.found) {
          var known = state.nameIndex[normalizeName(name)];
          if (known) showKnownNoData(known);
          else showNotFound(name);
          return;
        }
        var canonical = agg.name || name;
        syncUrl(canonical);
        renderDriver(agg, canonical);
      })
      .catch(function () {
        if (state.requested !== name) return;
        showError();
      });
  }

  function cancelPendingRender() {
    if (state.renderTimer) {
      clearTimeout(state.renderTimer);
      state.renderTimer = 0;
    }
  }

  function bind() {
    if (els.input) {
      els.input.addEventListener("input", function () {
        
        syncUrl(els.input.value);
        cancelPendingRender();
        state.renderTimer = setTimeout(function () {
          state.renderTimer = 0;
          requestDriver(els.input.value);
        }, INPUT_DEBOUNCE);
      });

      els.input.addEventListener("change", function () {
        cancelPendingRender();
        requestDriver(els.input.value);
      });

      els.input.addEventListener("keydown", function (event) {
        if (event.key !== "Enter") return;
        event.preventDefault();
        cancelPendingRender();
        requestDriver(els.input.value);
      });
    }
  }

  function loadBase() {
    return Promise.all([
      getJson(API.entrylist).catch(function () { return []; }),
      getJson(API.schedule).catch(function () { return []; }),
      getJson(API.seasons)
    ]).then(function (results) {
      state.entrylist = Array.isArray(results[0]) ? results[0] : [];
      state.schedule = Array.isArray(results[1]) ? results[1] : [];
      state.seasons = sortSeasons(results[2]);
      state.pool = buildNamePool(state.entrylist, state.schedule);
      state.baseReady = true;

      if (els.seasonCount) els.seasonCount.textContent = String(state.seasons.length);
      if (els.poolCount) els.poolCount.textContent = String(state.pool.names.length);
      fillDatalist(state.pool.names);

      if (!state.seasons.length) throw new Error("no seasons");

      var pending = els.input ? textValue(els.input.value) : state.initialName;
      if (pending) requestDriver(pending);
      else showIntro();
    });
  }

  function start() {
    if (typeof document === "undefined") return;

    els = {
      input: document.getElementById("dh-name"),
      drivers: document.getElementById("dh-drivers"),
      status: document.getElementById("dh-status"),
      empty: document.getElementById("dh-empty"),
      emptyTitle: document.getElementById("dh-empty-title"),
      emptyHint: document.getElementById("dh-empty-hint"),
      emptyLink: document.getElementById("dh-empty-link"),
      content: document.getElementById("dh-content"),
      identity: document.getElementById("dh-identity"),
      metrics: document.getElementById("dh-metrics"),
      seasonBody: document.getElementById("dh-season-body"),
      seasonNote: document.getElementById("dh-season-note"),
      recentBody: document.getElementById("dh-recent-body"),
      recentNote: document.getElementById("dh-recent-note"),
      seasonCount: document.getElementById("dh-season-count"),
      poolCount: document.getElementById("dh-pool-count")
    };

    state.initialName = readNameFromUrl();
    if (els.input) els.input.value = state.initialName;

    bind();
    setStatus("正在载入赛季与车手名单…");
    if (state.initialName) showLoading(state.initialName);

    loadBase().catch(function () {
      state.baseReady = true;
      showError();
    });
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
      start();
    }
  }

  return {
    API: API,
    RECENT_LIMIT: RECENT_LIMIT,
    formatLap: formatLap,
    localIsoDate: localIsoDate,
    sortSeasons: sortSeasons,
    matchDriverRow: matchDriverRow,
    aggregateCareer: aggregateCareer,
    buildRecentRaces: buildRecentRaces,
    buildNamePool: buildNamePool,
    buildNameIndex: buildNameIndex
  };
});
