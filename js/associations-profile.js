








(function (root, factory) {
  "use strict";

  var api = factory();

  if (root) root.TZCCAssociationsProfile = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";

  var API_URL = "/api/schedule";
  var FETCH_TIMEOUT = 4500;
  var TRACK_LIMIT = 8;
  var CHAMPION_LIMIT = 10;
  var CAR_LIMIT = 8;
  var MONTH_COUNT = 12;
  var CSV_HEADERS = [
    "日期",
    "赛道",
    "组别",
    "名次",
    "车手",
    "车队",
    "车型",
    "组别(车)",
    "最快圈ms",
    "总时间ms",
    "圈数",
    "差距ms"
  ];

  var state = {
    schedule: null,
    loaded: false
  };

  

  function textValue(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function keyValue(value) {
    return textValue(value).toLowerCase();
  }

  function pad2(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return "00";
    return n < 10 ? "0" + n : String(n);
  }

  function formatNumber(value) {
    var n = Number(value);
    if (!isFinite(n)) return "—";
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function formatAverage(value) {
    var n = Number(value);
    if (!isFinite(n)) return "—";
    return (Math.round(n * 10) / 10).toFixed(1);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function numericOrEmpty(value) {
    if (value === null || value === undefined) return "";
    if (typeof value === "string" && value.trim() === "") return "";
    var n = Number(value);
    return isFinite(n) ? n : "";
  }

  function getRaces(schedule) {
    if (!Array.isArray(schedule)) return [];
    return schedule.filter(function (race) {
      return race && typeof race === "object";
    });
  }

  function getRanking(race) {
    var results = race && race.results;
    return results && Array.isArray(results.finalRanking) ? results.finalRanking : [];
  }

  function getSession(race) {
    var results = race && race.results;
    return results && results.session && typeof results.session === "object"
      ? results.session
      : null;
  }

  function entrantKey(entry) {
    if (!entry || typeof entry !== "object") return "";
    var playerId = textValue(entry.playerId);
    if (playerId) return "id:" + playerId.toLowerCase();
    var name = keyValue(entry.driverName);
    return name ? "name:" + name : "";
  }

  function isWet(session) {
    if (!session) return false;
    var value = session.isWetSession;
    if (value === true) return true;
    var normalized = String(value == null ? "" : value).trim().toLowerCase();
    return normalized === "1" || normalized === "true";
  }

  function cleanDate(value) {
    var date = textValue(value).slice(0, 7);
    return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "";
  }

  function sortedRaces(schedule) {
    return getRaces(schedule).slice().sort(function (a, b) {
      var dateDiff = cleanDate(a.date).localeCompare(cleanDate(b.date));
      if (dateDiff !== 0) return dateDiff;
      var timeDiff = textValue(a.time).localeCompare(textValue(b.time));
      if (timeDiff !== 0) return timeDiff;
      return textValue(a.title).localeCompare(textValue(b.title));
    });
  }

  

  function combineCount(map, key, name) {
    if (!key) return;
    var current = map.get(key);
    if (current) {
      current.count += 1;
      if (name && !current.name) current.name = name;
    } else {
      map.set(key, { name: name || key, count: 1 });
    }
  }

  function topList(map, limit) {
    return Array.from(map.values())
      .sort(function (a, b) {
        if (b.count !== a.count) return b.count - a.count;
        return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
      })
      .slice(0, limit)
      .map(function (item) {
        return { name: item.name, count: item.count };
      });
  }

  function currentMonthKey() {
    var now = new Date();
    return now.getFullYear() + "-" + pad2(now.getMonth() + 1);
  }

  function buildMonths(races, latestDate) {
    var counts = Object.create(null);
    var firstDate = "";
    var lastDate = "";

    races.forEach(function (race) {
      var date = cleanDate(race.date);
      if (!date) return;
      var key = date.slice(0, 7);
      counts[key] = (counts[key] || 0) + 1;
      if (!firstDate || date < firstDate) firstDate = date;
      if (!lastDate || date > lastDate) lastDate = date;
    });

    var latest = latestDate || lastDate || firstDate;
    var base = latest && /^\d{4}-\d{2}$/.test(latest.slice(0, 7))
      ? latest.slice(0, 7)
      : currentMonthKey();
    var parts = base.split("-");
    var year = Number(parts[0]);
    var month = Number(parts[1]);
    var baseIndex = year * 12 + (month - 1);
    var items = [];
    var max = 0;

    for (var i = MONTH_COUNT - 1; i >= 0; i -= 1) {
      var index = baseIndex - i;
      var itemYear = Math.floor(index / 12);
      var itemMonth = (index % 12) + 1;
      var key = itemYear + "-" + pad2(itemMonth);
      var count = counts[key] || 0;
      if (count > max) max = count;
      items.push({
        key: key,
        year: itemYear,
        month: itemMonth,
        label: pad2(itemMonth),
        count: count
      });
    }

    return {
      items: items,
      max: max,
      firstDate: firstDate,
      lastDate: lastDate,
      latestDate: latest
    };
  }

  function computeProfile(schedule) {
    var races = sortedRaces(schedule);
    var finishEntries = 0;
    var drivers = new Set();
    var tracks = new Map();
    var cars = new Map();
    var champions = new Map();
    var racesWithResults = 0;
    var wetSessions = 0;
    var firstDate = "";
    var lastDate = "";

    races.forEach(function (race) {
      var track = textValue(race.track);
      var trackKey = keyValue(track);
      if (trackKey) combineCount(tracks, trackKey, track);

      var date = cleanDate(race.date);
      if (date) {
        if (!firstDate || date < firstDate) firstDate = date;
        if (!lastDate || date > lastDate) lastDate = date;
      }

      var ranking = getRanking(race);
      var session = getSession(race);

      if (session && isWet(session)) wetSessions += 1;
      if (!ranking.length) return;

      racesWithResults += 1;
      finishEntries += ranking.length;

      var winner = null;
      ranking.forEach(function (entry) {
        if (!entry || typeof entry !== "object") return;
        var driverKey = entrantKey(entry);
        if (driverKey) drivers.add(driverKey);

        var car = textValue(entry.carName);
        var carKey = keyValue(car);
        if (carKey) combineCount(cars, carKey, car);

        if (!winner && (Number(entry.position) === 1 || entry.isWinner === true)) {
          winner = entry;
        }
      });

      if (winner) {
        var championKey = entrantKey(winner);
        if (championKey) {
          var championName = textValue(winner.driverName) || "未知车手";
          var current = champions.get(championKey);
          if (current) {
            current.count += 1;
            current.name = championName;
          } else {
            champions.set(championKey, { name: championName, count: 1 });
          }
        }
      }
    });

    var months = buildMonths(races, lastDate);

    return {
      raceCount: races.length,
      finishEntries: finishEntries,
      driverCount: drivers.size,
      trackCount: tracks.size,
      carCount: cars.size,
      championCount: champions.size,
      racesWithResults: racesWithResults,
      averageEntries: racesWithResults ? finishEntries / racesWithResults : null,
      wetSessions: racesWithResults ? wetSessions : null,
      topTracks: topList(tracks, TRACK_LIMIT),
      topChampions: topList(champions, CHAMPION_LIMIT),
      topCars: topList(cars, CAR_LIMIT),
      months: months,
      firstDate: firstDate,
      lastDate: lastDate
    };
  }

  

  function csvCell(value) {
    var text = value == null ? "" : String(value);
    if (/[",\r\n]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function buildCsvBody(schedule) {
    var lines = [CSV_HEADERS.join(",")];

    sortedRaces(schedule).forEach(function (race) {
      var ranking = getRanking(race).slice().sort(function (a, b) {
        return (numericOrEmpty(a.position) === "" ? 999999 : Number(a.position)) -
          (numericOrEmpty(b.position) === "" ? 999999 : Number(b.position));
      });

      ranking.forEach(function (entry) {
        if (!entry || typeof entry !== "object") return;
        lines.push(
          [
            cleanDate(race.date),
            textValue(race.track),
            textValue(race.group),
            numericOrEmpty(entry.position),
            textValue(entry.driverName),
            textValue(entry.team),
            textValue(entry.carName),
            textValue(entry.carClass),
            numericOrEmpty(entry.bestLap),
            numericOrEmpty(entry.officialTime),
            numericOrEmpty(entry.lapCount),
            numericOrEmpty(entry.gapToLeaderMs)
          ]
            .map(csvCell)
            .join(",")
        );
      });
    });

    return lines.join("\r\n") + "\r\n";
  }

  
  function buildCsv(schedule) {
    return "\uFEFF" + buildCsvBody(schedule);
  }

  
  function buildJson(schedule) {
    return sortedRaces(schedule).map(function (race) {
      return {
        id: textValue(race.id),
        date: cleanDate(race.date),
        title: textValue(race.title),
        track: textValue(race.track),
        group: textValue(race.group),
        format: textValue(race.format),
        status: textValue(race.status),
        results: race.results
      };
    });
  }

  function dateStamp(date) {
    var d = date || new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }

  function exportFileName(extension) {
    return "tzcc-results-" + dateStamp(new Date()) + "." + extension;
  }

  

  function $(id) {
    return typeof document === "undefined" ? null : document.getElementById(id);
  }

  function setText(id, text) {
    var node = $(id);
    if (node) node.textContent = text;
  }

  function renderRanking(container, items, unit) {
    if (!container) return;
    if (!items.length) {
      container.innerHTML = '<p class="assoc-empty">暂无数据</p>';
      return;
    }

    var max = items[0].count || 1;
    container.innerHTML =
      '<ol class="assoc-ranking">' +
      items
        .map(function (item, index) {
          var ratio = Math.max(0.04, item.count / max);
          return (
            '<li class="assoc-ranking-item">' +
            '<span class="assoc-ranking-pos">' + pad2(index + 1) + "</span>" +
            '<div class="assoc-ranking-body">' +
            '<div class="assoc-ranking-line">' +
            '<span class="assoc-ranking-name" title="' + escapeHtml(item.name) + '">' +
            escapeHtml(item.name) +
            "</span>" +
            '<span class="assoc-ranking-value">' +
            formatNumber(item.count) +
            " " +
            unit +
            "</span>" +
            "</div>" +
            '<span class="assoc-ranking-track" aria-hidden="true">' +
            '<span class="assoc-ranking-fill" style="transform:scaleX(' + ratio.toFixed(4) + ')"></span>' +
            "</span>" +
            "</div>" +
            "</li>"
          );
        })
        .join("") +
      "</ol>";
  }

  function renderMonths(months) {
    var holder = $("assoc-months");
    if (!holder) return;
    if (!months.items.length || !months.max) {
      holder.innerHTML = '<p class="assoc-empty">暂无数据</p>';
      return;
    }

    holder.innerHTML = months.items
      .map(function (item) {
        var ratio = months.max ? item.count / months.max : 0;
        var title = item.key + " · " + item.count + " 场";
        return (
          '<div class="assoc-month" title="' + escapeHtml(title) + '">' +
          '<span class="assoc-month-value">' + item.count + "</span>" +
          '<span class="assoc-month-track" aria-hidden="true">' +
          '<span class="assoc-month-bar" style="transform:scaleY(' + ratio.toFixed(4) + ')"></span>' +
          "</span>" +
          '<span class="assoc-month-label">' + item.label + "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  function metricValue(value) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? formatNumber(n) : "—";
  }

  function fillMetrics(profile) {
    setText("assoc-metric-races", metricValue(profile.raceCount));
    setText("assoc-metric-entries", metricValue(profile.finishEntries));
    setText("assoc-metric-drivers", metricValue(profile.driverCount));
    setText("assoc-metric-tracks", metricValue(profile.trackCount));
  }

  function showState(message) {
    var stateNode = $("assoc-profile-state");
    var body = $("assoc-profile-body");
    if (stateNode) {
      stateNode.textContent = message;
      stateNode.hidden = false;
    }
    if (body) body.hidden = true;
    setExportEnabled(false, false);
  }

  function setExportEnabled(csvEnabled, jsonEnabled) {
    var csv = $("assoc-export-csv");
    var json = $("assoc-export-json");
    if (csv) csv.disabled = !csvEnabled;
    if (json) json.disabled = !jsonEnabled;
  }

  function renderProfile(schedule) {
    var profile = computeProfile(schedule);
    if (!profile.raceCount) {
      showState("暂无数据");
      return;
    }

    fillMetrics(profile);
    renderRanking($("assoc-tracks"), profile.topTracks, "场");
    renderRanking($("assoc-champions"), profile.topChampions, "胜");
    renderRanking($("assoc-cars"), profile.topCars, "人次");
    renderMonths(profile.months);

    setText("assoc-average", formatAverage(profile.averageEntries));
    setText("assoc-wet", profile.wetSessions == null ? "—" : formatNumber(profile.wetSessions));

    setText(
      "assoc-tracks-foot",
      profile.trackCount ? "覆盖 " + formatNumber(profile.trackCount) + " 条赛道" : "暂无数据"
    );
    setText(
      "assoc-champions-foot",
      profile.championCount ? "共 " + formatNumber(profile.championCount) + " 位分站冠军" : "暂无数据"
    );
    setText(
      "assoc-cars-foot",
      profile.carCount
        ? formatNumber(profile.finishEntries) + " 人次 · " + formatNumber(profile.carCount) + " 款车型"
        : "暂无数据"
    );

    var range = profile.firstDate && profile.lastDate
      ? profile.firstDate + " 至 " + profile.lastDate
      : "日期未标注";
    var note = $("assoc-export-note");
    if (note) {
      note.textContent =
        "数据源 /api/schedule · " +
        formatNumber(profile.racesWithResults) +
        " 场有成绩 · " +
        range;
    }

    var stateNode = $("assoc-profile-state");
    var body = $("assoc-profile-body");
    if (stateNode) stateNode.hidden = true;
    if (body) body.hidden = false;

    var hasRows = profile.finishEntries > 0;
    setExportEnabled(hasRows, hasRows);
  }

  

  function fetchSchedule() {
    if (typeof window === "undefined" || !window.fetch) return Promise.resolve(null);

    var options = {
      cache: "no-store",
      headers: { Accept: "application/json" }
    };
    var timer = 0;
    var controller = null;

    if (typeof window.AbortController === "function") {
      controller = new window.AbortController();
      options.signal = controller.signal;
      timer = window.setTimeout(function () {
        try {
          controller.abort();
        } catch (error) {
          /* ignore */
        }
      }, FETCH_TIMEOUT);
    }

    return window
      .fetch(API_URL, options)
      .then(function (response) {
        if (!response || !response.ok) return null;
        return response.json();
      })
      .catch(function () {
        return null;
      })
      .then(function (data) {
        if (timer) window.clearTimeout(timer);
        return data;
      });
  }

  function download(content, fileName, mime) {
    if (typeof document === "undefined") return;
    var blob = new Blob([content], { type: mime });
    var url = window.URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () {
      window.URL.revokeObjectURL(url);
    }, 1200);
  }

  function bindExports() {
    var csv = $("assoc-export-csv");
    var json = $("assoc-export-json");

    if (csv) {
      csv.addEventListener("click", function () {
        if (!state.schedule) return;
        download(buildCsv(state.schedule), exportFileName("csv"), "text/csv;charset=utf-8");
      });
    }

    if (json) {
      json.addEventListener("click", function () {
        if (!state.schedule) return;
        download(
          JSON.stringify(buildJson(state.schedule), null, 2),
          exportFileName("json"),
          "application/json;charset=utf-8"
        );
      });
    }
  }

  function loadProfile() {
    fetchSchedule()
      .then(function (schedule) {
        state.loaded = true;
        state.schedule = Array.isArray(schedule) ? schedule : null;
        if (!state.schedule || !state.schedule.length) {
          showState("暂无数据");
          return;
        }
        renderProfile(state.schedule);
      })
      .catch(function () {
        showState("暂无数据");
      });
  }

  function start() {
    if (typeof document === "undefined") return;
    bindExports();
    loadProfile();
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
      start();
    }
  }

  return {
    API_URL: API_URL,
    CSV_HEADERS: CSV_HEADERS,
    computeProfile: computeProfile,
    buildCsv: buildCsv,
    buildCsvBody: buildCsvBody,
    buildJson: buildJson,
    exportFileName: exportFileName,
    sortedRaces: sortedRaces,
    getRanking: getRanking
  };
});
