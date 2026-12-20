













(function () {
  "use strict";

  var API_SCHEDULE = "/api/schedule";
  var API_LAPS = "/api/race-laps?id=";
  var FETCH_TIMEOUT = 9000;
  var MIN_LAP_MS = 2000;
  var MAX_LAP_MS = 3600000;
  var SVG_NS = "http://www.w3.org/2000/svg";

  var state = {
    races: [],
    raceId: "",
    entries: [],
    drivers: [],
    byKey: {},
    loadedRaceId: "",
    sortKey: "best",
    sortDir: "asc",
    validOnly: false,
    open: {},
    cache: {},
    chartSignature: ""
  };

  var els = {};

  

  function $(id) {
    return document.getElementById(id);
  }

  function textValue(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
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

  function isNum(value) {
    return typeof value === "number" && isFinite(value);
  }

  
  function formatLap(ms) {
    if (!isNum(ms) || ms < MIN_LAP_MS || ms > MAX_LAP_MS) return "—";
    var total = Math.round(ms);
    var minutes = Math.floor(total / 60000);
    var seconds = Math.floor((total % 60000) / 1000);
    return minutes + ":" + pad2(seconds) + "." + pad3(total % 1000);
  }

  
  function formatSector(ms) {
    if (!isNum(ms) || ms <= 0) return "—";
    if (ms >= 60000) return formatLap(ms);
    var total = Math.round(ms);
    return Math.floor(total / 1000) + "." + pad3(total % 1000);
  }

  
  function formatGap(ms) {
    if (!isNum(ms)) return "+0.000";
    if (ms < 0) ms = 0;
    if (ms >= 60000) return "+" + formatLap(ms);
    var total = Math.round(ms);
    return "+" + Math.floor(total / 1000) + "." + pad3(total % 1000);
  }

  
  function formatSpread(ms) {
    if (!isNum(ms)) return "—";
    var total = Math.round(ms);
    var sign = total < 0 ? "-" : "";
    total = Math.abs(total);
    return sign + "±" + Math.floor(total / 1000) + "." + pad3(total % 1000);
  }

  function formatSeconds(ms, digits) {
    if (!isNum(ms)) return "—";
    var d = typeof digits === "number" ? digits : 2;
    return (ms / 1000).toFixed(d);
  }

  function signedSeconds(ms, digits) {
    if (!isNum(ms)) return "—";
    var d = typeof digits === "number" ? digits : 1;
    var v = ms / 1000;
    var sign = v > 0 ? "+" : v < 0 ? "-" : "±";
    return sign + Math.abs(v).toFixed(d) + "s";
  }

  function fetchJson(url) {
    if (typeof window.fetch !== "function") {
      return Promise.reject(new Error("fetch-unsupported"));
    }
    var controller = typeof window.AbortController === "function" ? new window.AbortController() : null;
    var timer = null;
    var opt = { cache: "no-store", credentials: "same-origin" };
    if (controller) opt.signal = controller.signal;
    if (controller) {
      timer = window.setTimeout(function () {
        try {
          controller.abort();
        } catch (err) {
          /* ignore */
        }
      }, FETCH_TIMEOUT);
    }
    return window
      .fetch(url, opt)
      .then(function (res) {
        if (timer) window.clearTimeout(timer);
        if (!res.ok) throw new Error("http-" + res.status);
        return res.json();
      })
      .catch(function (err) {
        if (timer) window.clearTimeout(timer);
        throw err;
      });
  }

  

  function trackOf(race) {
    var session = race && race.results && race.results.session;
    return textValue(session && session.trackDisplay) || textValue(race && race.track);
  }

  function hasTiming(race) {
    var results = race && race.results;
    if (!results || typeof results !== "object") return false;
    return results.hasLaps !== false;
  }

  function raceTime(race) {
    var session = race.results && race.results.session;
    return textValue(session && session.time) || textValue(race.time);
  }

  function raceLabel(race) {
    var parts = [textValue(race.date), trackOf(race), textValue(race.group) || textValue(race.format)];
    return parts.filter(Boolean).join(" · ");
  }

  function buildRaceList(schedule) {
    var list = (Array.isArray(schedule) ? schedule : []).filter(hasTiming);
    list.sort(function (a, b) {
      var da = textValue(a.date);
      var db = textValue(b.date);
      if (da !== db) return da < db ? 1 : -1;
      var ta = raceTime(a);
      var tb = raceTime(b);
      if (ta !== tb) return ta < tb ? 1 : -1;
      return 0;
    });
    return list;
  }

  function fillRaceSelect() {
    var html = "";
    state.races.forEach(function (race) {
      html +=
        '<option value="' +
        escapeHtml(race.id) +
        '">' +
        escapeHtml(raceLabel(race)) +
        "</option>";
    });
    els.race.innerHTML = html;
    if (state.raceId) els.race.value = state.raceId;
  }

  function raceParam() {
    try {
      var search = window.location.search || "";
      var match = /[?&]race=([^&]+)/.exec(search);
      return match ? decodeURIComponent(match[1]) : "";
    } catch (err) {
      return "";
    }
  }

  function syncUrl(raceId) {
    if (!window.history || typeof window.history.replaceState !== "function") return;
    try {
      var url = window.location.pathname + "?race=" + encodeURIComponent(raceId);
      window.history.replaceState(null, "", url);
    } catch (err) {
      
    }
  }

  

  function isValidLap(lap) {
    if (!lap || typeof lap !== "object") return false;
    if (lap.isValidForBest === false) return false;
    if (lap.isValid === false) return false;
    return isNum(lap.lapTime) && lap.lapTime >= MIN_LAP_MS && lap.lapTime <= MAX_LAP_MS;
  }

  function splitsOf(lap) {
    var sp = lap && lap.splits;
    if (!Array.isArray(sp) || sp.length <= 3) return null;
    var out = [];
    for (var i = 0; i < 3; i += 1) {
      if (!isNum(sp[i]) || sp[i] <= 0) return null;
      out.push(sp[i]);
    }
    return out;
  }

  function classMapOf(race) {
    var map = {};
    var ranking = race && race.results && race.results.finalRanking;
    if (!Array.isArray(ranking)) return map;
    ranking.forEach(function (row) {
      if (!row) return;
      var cls = textValue(row.carClass);
      if (!cls) return;
      var carId = String(row.carId);
      if (!map[carId]) map[carId] = cls;
      var name = textValue(row.driverName).toLowerCase();
      if (name) map[carId + "|" + name] = cls;
    });
    return map;
  }

  function classFromName(carName) {
    var m = /(GT3|GT4|GT2|TCX|GTC|ST)\b/i.exec(String(carName || ""));
    return m ? m[1].toUpperCase() : "";
  }

  function computeDrivers(entries, race) {
    var clsMap = classMapOf(race);
    var fallbackClass = textValue(race && race.group);
    var out = [];

    entries.forEach(function (entry) {
      if (!entry) return;
      var laps = Array.isArray(entry.laps) ? entry.laps : [];
      var name = textValue(entry.driverName) || "—";
      var carId = String(entry.carId == null ? "" : entry.carId);
      var driverIndex = Number(entry.driverIndex);
      if (!isFinite(driverIndex)) driverIndex = 0;
      var key = carId + ":" + driverIndex + ":" + name.toLowerCase();

      var validLaps = [];
      var best = null;
      var bestLapNumber = null;
      var segBest = [null, null, null];
      var segMin = [null, null, null];
      var segMax = [null, null, null];
      var sum = 0;

      laps.forEach(function (lap) {
        if (!lap) return;
        var lapNumber = Number(lap.lapNumber);
        if (!isFinite(lapNumber)) lapNumber = 0;
        if (!isValidLap(lap)) return;
        validLaps.push(lap);
        sum += lap.lapTime;
        if (best === null || lap.lapTime < best) {
          best = lap.lapTime;
          bestLapNumber = lapNumber;
        }
        var sp = splitsOf(lap);
        if (!sp) return;
        for (var i = 0; i < 3; i += 1) {
          if (segBest[i] === null || sp[i] < segBest[i]) segBest[i] = sp[i];
          if (segMin[i] === null || sp[i] < segMin[i]) segMin[i] = sp[i];
          if (segMax[i] === null || sp[i] > segMax[i]) segMax[i] = sp[i];
        }
      });

      var theoretical = null;
      if (segBest[0] !== null && segBest[1] !== null && segBest[2] !== null) {
        theoretical = segBest[0] + segBest[1] + segBest[2];
      }

      var average = validLaps.length ? sum / validLaps.length : null;
      var deviation = null;
      if (validLaps.length >= 1 && average !== null) {
        var acc = 0;
        validLaps.forEach(function (lap) {
          var diff = lap.lapTime - average;
          acc += diff * diff;
        });
        deviation = Math.sqrt(acc / (validLaps.length - 1));
      }

      var carName = textValue(entry.carName);
      var carClass =
        clsMap[carId + "|" + name.toLowerCase()] ||
        clsMap[carId] ||
        classFromName(carName) ||
        fallbackClass ||
        "—";

      out.push({
        key: key,
        name: name,
        nameLower: name.toLowerCase(),
        no: isNum(Number(entry.raceNumber)) ? Number(entry.raceNumber) : null,
        carName: carName,
        carClass: carClass,
        laps: laps,
        validLaps: validLaps,
        best: best,
        bestLapNumber: bestLapNumber,
        segBest: segBest,
        segMin: segMin,
        segMax: segMax,
        theoretical: theoretical,
        average: average,
        deviation: deviation,
        totalLaps: laps.length,
        validCount: validLaps.length,
        gap: null,
        pos: null
      });
    });

    return out;
  }

  function rankDrivers(drivers) {
    var ranked = drivers.slice().sort(function (a, b) {
      return compare(a, b, "best", "asc");
    });
    var leader = null;
    for (var i = 0; i < ranked.length; i += 1) {
      if (ranked[i].best !== null) {
        leader = ranked[i].best;
        break;
      }
    }
    var pos = 0;
    ranked.forEach(function (d) {
      if (d.best === null) {
        d.pos = null;
        d.gap = null;
        return;
      }
      pos += 1;
      d.pos = pos;
      d.gap = leader === null ? 0 : d.best - leader;
    });
  }

  

  function valueOf(driver, key) {
    switch (key) {
      case "no":
        return driver.no;
      case "driver":
        return driver.nameLower;
      case "best":
        return driver.best;
      case "gap":
        return driver.best;
      case "theo":
        return driver.theoretical;
      case "laps":
        return state.validOnly ? driver.validCount : driver.totalLaps;
      case "car":
        return driver.carName;
      case "avg":
        return driver.average;
      case "sd":
        return driver.deviation;
      default:
        return driver.best;
    }
  }

  function compare(a, b, key, dir) {
    var va = valueOf(a, key);
    var vb = valueOf(b, key);
    if (typeof va === "string" || typeof vb === "string") {
      var sa = String(va == null ? "" : va);
      var sb = String(vb == null ? "" : vb);
      var res = sa.localeCompare(sb, "zh-Hans-CN");
      return dir === "desc" ? -res : res;
    }
    var na = isNum(va) ? va : null;
    var nb = isNum(vb) ? vb : null;
    if (na === null && nb === null) return 0;
    if (na === null) return 1;
    if (nb === null) return -1;
    var diff = dir === "desc" ? nb - na : na - nb;
    if (diff !== 0) return diff;
    return 0;
  }

  function sortedDrivers() {
    var list = state.drivers.slice();
    list.sort(function (a, b) {
      var res = compare(a, b, state.sortKey, state.sortDir);
      if (res !== 0) return res;
      res = compare(a, b, "best", "asc");
      if (res !== 0) return res;
      return compare(a, b, "driver", "asc");
    });
    return list;
  }

  

  function setText(id, value) {
    var node = $(id);
    if (node) node.textContent = value == null ? "—" : String(value);
  }

  function computeSummary(drivers) {
    var summary = {
      best: null,
      bestDriver: null,
      sectors: [null, null, null],
      sectorOwners: [null, null, null],
      theoretical: null,
      theoreticalDelta: null,
      validLaps: 0
    };

    drivers.forEach(function (d) {
      summary.validLaps += d.validCount;
      if (d.best !== null && (summary.best === null || d.best < summary.best)) {
        summary.best = d.best;
        summary.bestDriver = d;
      }
      for (var i = 0; i < 3; i += 1) {
        var v = d.segBest[i];
        if (v === null) continue;
        if (summary.sectors[i] === null || v < summary.sectors[i]) {
          summary.sectors[i] = v;
          summary.sectorOwners[i] = d;
        }
      }
    });

    if (summary.sectors[0] !== null && summary.sectors[1] !== null && summary.sectors[2] !== null) {
      summary.theoretical = summary.sectors[0] + summary.sectors[1] + summary.sectors[2];
    }
    if (summary.theoretical !== null && summary.best !== null) {
      summary.theoreticalDelta = summary.best - summary.theoretical;
    }
    return summary;
  }

  function renderSummary(summary) {
    setText("tm-st-best", summary.best === null ? "—" : formatLap(summary.best));
    setText(
      "tm-st-best-sub",
      summary.bestDriver ? summary.bestDriver.name + " · 第 " + summary.bestDriver.bestLapNumber + " 圈" : "无有效圈"
    );
    setText(
      "tm-st-theo",
      summary.theoretical === null ? "—" : formatLap(summary.theoretical)
    );
    setText(
      "tm-st-theo-sub",
      summary.theoreticalDelta === null
        ? "三段最佳相加"
        : "比实测快 " + formatSeconds(summary.theoreticalDelta, 3) + "s"
    );

    ["s1", "s2", "s3"].forEach(function (id, index) {
      var value = summary.sectors[index];
      var owner = summary.sectorOwners[index];
      setText("tm-st-" + id, value === null ? "—" : formatSector(value));
      setText("tm-st-" + id + "-sub", owner ? owner.name : "—");
    });

    var totalLaps = 0;
    state.drivers.forEach(function (d) {
      totalLaps += d.totalLaps;
    });
    setText("tm-st-count", String(state.drivers.length));
    setText("tm-st-count-sub", "车手 · " + totalLaps + " 圈（有效 " + summary.validLaps + " 圈）");
  }

  

  function rowHtml(driver, index) {
    var cls = "tm-row";
    if (index % 2 === 1) cls += " tm-row--alt";
    if (driver.pos === 1) cls += " tm-row--lead";
    if (state.open[driver.key]) cls += " is-open";

    var posHtml =
      driver.pos === null
        ? "<small>—</small>"
        : '<span class="tm-pos' + (driver.pos <= 3 ? " calm-gold" : "") + '">' + driver.pos + "</span>";

    var noHtml = driver.no === null ? "<small>—</small>" : '<span class="tm-no">' + driver.no + "</span>";

    var bestHtml = driver.best === null ? "<small>—</small>" : "<span>" + formatLap(driver.best) + "</span>";

    var gapHtml;
    if (driver.best === null) {
      gapHtml = "<small>—</small>";
    } else if (driver.pos === 1) {
      gapHtml = "<small>领先</small>";
    } else {
      gapHtml = '<span class="calm-gold">' + formatGap(driver.gap) + "</span>";
    }

    var theoHtml =
      driver.theoretical === null ? "<small>—</small>" : "<span>" + formatLap(driver.theoretical) + "</span>";

    var lapCount = state.validOnly ? driver.validCount : driver.totalLaps;
    var lapsTitle = "有效 " + driver.validCount + " / 共 " + driver.totalLaps + " 圈";
    var lapsHtml =
      '<span title="' + escapeHtml(lapsTitle) + '">' + lapCount + "</span>";

    var carHtml =
      '<span class="tm-car" title="' +
      escapeHtml(driver.carName) +
      '">' +
      escapeHtml(driver.carName || "—") +
      "</span>" +
      '<small class="tm-class calm-gold">' +
      escapeHtml(driver.carClass) +
      "</small>";

    var avgHtml =
      driver.average === null ? "<small>—</small>" : "<span>" + formatLap(driver.average) + "</span>";

    var sdHtml =
      driver.deviation === null ? "<small>—</small>" : "<span>" + formatSpread(driver.deviation) + "</span>";

    return (
      '<tr class="' +
      cls +
      '" data-key="' +
      escapeHtml(driver.key) +
      '" tabindex="0" data-expanded="' +
      (state.open[driver.key] ? "true" : "false") +
      '">' +
      '<td class="tm-c-pos">' +
      posHtml +
      "</td>" +
      '<td class="tm-num tm-c-no">' +
      noHtml +
      "</td>" +
      '<td class="tm-c-driver"><span class="tm-name">' +
      escapeHtml(driver.name) +
      '</span><i class="tm-caret" aria-hidden="true"></i></td>' +
      '<td class="tm-num tm-c-best">' +
      bestHtml +
      "</td>" +
      '<td class="tm-num tm-c-gap">' +
      gapHtml +
      "</td>" +
      '<td class="tm-num tm-c-theo">' +
      theoHtml +
      "</td>" +
      '<td class="tm-num tm-c-laps">' +
      lapsHtml +
      "</td>" +
      '<td class="tm-c-car">' +
      carHtml +
      "</td>" +
      '<td class="tm-num tm-c-avg">' +
      avgHtml +
      "</td>" +
      '<td class="tm-num tm-c-sd">' +
      sdHtml +
      "</td>" +
      "</tr>" +
      '<tr class="tm-detail" data-for="' +
      escapeHtml(driver.key) +
      '"' +
      (state.open[driver.key] ? "" : " hidden") +
      "><td colspan=\"10\"></td></tr>"
    );
  }

  function renderTable() {
    var rows = sortedDrivers();
    var html = "";
    rows.forEach(function (driver, index) {
      html += rowHtml(driver, index);
    });
    els.body.innerHTML = html;
    rows.forEach(function (driver) {
      if (state.open[driver.key]) fillDetail(driver);
    });
    els.tableSub.textContent =
      rows.length +
      " 位车手 · 排序：" +
      sortLabel(state.sortKey, state.sortDir) +
      " · 点击行展开逐圈";
  }

  function sortLabel(key, dir) {
    var names = {
      no: "车号",
      driver: "车手",
      best: "最快圈",
      gap: "差距",
      theo: "理论最快",
      laps: "完成圈数",
      car: "车型",
      avg: "平均圈",
      sd: "一致性"
    };
    return (names[key] || "最快圈") + (dir === "desc" ? " ↓" : " ↑");
  }

  function updateSortHeaders() {
    var ths = els.table.querySelectorAll("thead th");
    Array.prototype.forEach.call(ths, function (th) {
      var button = th.querySelector(".tm-sort");
      if (!button) {
        th.removeAttribute("aria-sort");
        return;
      }
      if (button.getAttribute("data-sort") === state.sortKey) {
        th.setAttribute("aria-sort", state.sortDir === "desc" ? "descending" : "ascending");
      } else {
        th.removeAttribute("aria-sort");
      }
    });
  }

  

  function sectorCell(driver, lap, index) {
    var sp = splitsOf(lap);
    if (!sp) {
      return '<td class="tm-num tm-seg"><small>—</small></td>';
    }
    var value = sp[index];
    var min = driver.segMin[index];
    var max = driver.segMax[index];
    var ratio = 1;
    if (isNum(min) && isNum(max) && max > min) {
      ratio = (max - value) / (max - min);
    }
    ratio = Math.max(0, Math.min(1, ratio));
    var width = Math.round(28 + ratio * 72);
    var opacity = (0.16 + ratio * 0.84).toFixed(2);
    var deltaTitle = isNum(min) ? "本人该段最快 " + formatSector(min) + "，本圈 +" + formatSeconds(value - min, 3) + "s" : "";
    return (
      '<td class="tm-num tm-seg" title="' +
      escapeHtml(deltaTitle) +
      '"><span class="tm-seg-val">' +
      formatSector(value) +
      '</span><span class="tm-seg-bar" aria-hidden="true"><i style="width:' +
      width +
      "%;opacity:" +
      opacity +
      '"></i></span></td>'
    );
  }

  function buildDetail(driver) {
    var isBestLap = driver.best;
    var hiddenInvalid = 0;
    var rowsHtml = "";

    driver.laps.forEach(function (lap) {
      if (!lap) return;
      var valid = isValidLap(lap);
      if (!valid && state.validOnly) {
        hiddenInvalid += 1;
        return;
      }
      var lapNumber = Number(lap.lapNumber);
      if (!isFinite(lapNumber)) lapNumber = 0;
      var isBest = valid && isNum(isBestLap) && lap.lapTime === isBestLap;
      var cls = "tm-lap-row";
      if (!valid) cls += " is-invalid";
      if (isBest) cls += " is-best";
      var flag = "";
      if (isBest) flag = '<small class="tm-tag calm-gold">个人最快</small>';
      else if (!valid) flag = '<small class="tm-tag">无效圈</small>';
      rowsHtml +=
        '<tr class="' +
        cls +
        '"><td class="tm-num"><span>' +
        lapNumber +
        '</span></td><td class="tm-num"><span class="tm-lap-time">' +
        formatLap(lap.lapTime) +
        "</span></td>" +
        sectorCell(driver, lap, 0) +
        sectorCell(driver, lap, 1) +
        sectorCell(driver, lap, 2) +
        "<td>" +
        flag +
        "</td></tr>";
    });

    if (!rowsHtml) {
      rowsHtml = '<tr><td colspan="6"><small>该车手没有可显示的圈（有效圈 0）。</small></td></tr>';
    }

    var headNote = "有效 " + driver.validCount + " / 共 " + driver.totalLaps + " 圈";
    if (state.validOnly && hiddenInvalid > 0) {
      headNote += " · 已隐藏 " + hiddenInvalid + " 个无效圈";
    }

    return (
      '<div class="tm-detail-inner">' +
      '<div class="tm-detail-head">' +
      "<small>" +
      escapeHtml(driver.name) +
      " · 逐圈分段</small>" +
      "<small>" +
      escapeHtml(headNote) +
      " · 分段条越长越接近本人该段最快</small>" +
      "</div>" +
      '<div class="tm-detail-scroll"><table class="tm-lap-table">' +
      "<thead><tr>" +
      "<th scope=\"col\"><small>圈</small></th>" +
      '<th scope="col" class="tm-num"><small>圈速</small></th>' +
      '<th scope="col" class="tm-num"><small>S1</small></th>' +
      '<th scope="col" class="tm-num"><small>S2</small></th>' +
      '<th scope="col" class="tm-num"><small>S3</small></th>' +
      "<th scope=\"col\"><small>备注</small></th>" +
      "</tr></thead><tbody>" +
      rowsHtml +
      "</tbody></table></div></div>"
    );
  }

  function fillDetail(driver) {
    var row = els.body.querySelector('tr.tm-detail[data-for="' + cssEscape(driver.key) + '"]');
    if (!row) return;
    var cell = row.querySelector("td");
    if (!cell) return;
    cell.innerHTML = buildDetail(driver);
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") return window.CSS.escape(value);
    return String(value).replace(/["\\]/g, "\\$&");
  }

  function toggleRow(tr) {
    var key = tr.getAttribute("data-key");
    if (!key) return;
    var driver = state.byKey[key];
    if (!driver) return;
    var open = !state.open[key];
    if (open) state.open[key] = true;
    else delete state.open[key];
    tr.classList.toggle("is-open", open);
    tr.setAttribute("data-expanded", open ? "true" : "false");
    var detail = els.body.querySelector('tr.tm-detail[data-for="' + cssEscape(key) + '"]');
    if (!detail) return;
    if (open) {
      fillDetail(driver);
      detail.removeAttribute("hidden");
    } else {
      detail.setAttribute("hidden", "");
    }
    updateExpandAll();
  }

  function openCount() {
    return Object.keys(state.open).length;
  }

  function updateExpandAll() {
    var all = state.drivers.length;
    var open = openCount();
    var pressed = all > 0 && open >= all;
    els.expandAll.setAttribute("aria-pressed", pressed ? "true" : "false");
    els.expandAll.textContent = pressed ? "收起全部" : "展开全部";
  }

  function toggleAll() {
    var all = state.drivers.length;
    var pressed = all > 0 && openCount() >= all;
    if (pressed) {
      state.open = {};
      Array.prototype.forEach.call(els.body.querySelectorAll("tr.tm-detail"), function (row) {
        row.setAttribute("hidden", "");
      });
      Array.prototype.forEach.call(els.body.querySelectorAll("tr.tm-row"), function (row) {
        row.classList.remove("is-open");
        row.setAttribute("data-expanded", "false");
      });
    } else {
      state.open = {};
      state.drivers.forEach(function (d) {
        state.open[d.key] = true;
      });
      renderTable();
    }
    updateExpandAll();
  }

  

  function lapMap(driver) {
    var map = {};
    driver.validLaps.forEach(function (lap) {
      var n = Number(lap.lapNumber);
      if (!isFinite(n) || n <= 0) return;
      if (!map[n] || lap.lapTime < map[n]) map[n] = lap.lapTime;
    });
    return map;
  }

  function fillCompareSelects() {
    var options = state.drivers
      .slice()
      .sort(function (a, b) {
        return compare(a, b, "best", "asc");
      })
      .map(function (d) {
        var no = d.no === null ? "" : "#" + d.no + " ";
        return (
          '<option value="' +
          escapeHtml(d.key) +
          '">' +
          escapeHtml(no + d.name) +
          "</option>"
        );
      })
      .join("");
    els.cmpA.innerHTML = options;
    els.cmpB.innerHTML = options;

    var currentA = els.cmpA.value;
    var currentB = els.cmpB.value;
    var keys = state.drivers.map(function (d) {
      return d.key;
    });
    if (keys.indexOf(currentA) < 0) currentA = keys[0] || "";
    if (keys.indexOf(currentB) < 0 || currentB === currentA) {
      currentB = keys[1] || keys[0] || "";
    }
    els.cmpA.value = currentA;
    els.cmpB.value = currentB;
  }

  function svgEl(name, attrs) {
    var node = document.createElementNS(SVG_NS, name);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        node.setAttribute(key, attrs[key]);
      });
    }
    return node;
  }

  function chartWidth() {
    var style = window.getComputedStyle ? window.getComputedStyle(els.chart) : null;
    var padLeft = style ? parseFloat(style.paddingLeft) || 0 : 0;
    var padRight = style ? parseFloat(style.paddingRight) || 0 : 0;
    var width = els.chart.clientWidth - padLeft - padRight;
    return Math.max(280, Math.round(width || 0));
  }

  function renderChart() {
    var host = els.chart;
    host.innerHTML = "";
    var a = state.byKey[els.cmpA.value];
    var b = state.byKey[els.cmpB.value];
    var note = els.chartNote;

    if (!a || !b) {
      note.textContent = "请选择两位车手。";
      return;
    }
    if (a.key === b.key) {
      note.textContent = "请选择两位不同的车手进行对比。";
      return;
    }

    var mapA = lapMap(a);
    var mapB = lapMap(b);
    var laps = Object.keys(mapA)
      .filter(function (key) {
        return mapB[key] !== undefined;
      })
      .map(Number)
      .sort(function (x, y) {
        return x - y;
      });

    if (laps.length < 2) {
      note.textContent = "「" + a.name + "」与「" + b.name + "」没有足够的共同有效圈（需要至少 2 圈）。";
      return;
    }

    var deltas = laps.map(function (n) {
      return mapA[n] - mapB[n];
    });
    var maxAbs = 0;
    var sumDelta = 0;
    deltas.forEach(function (d) {
      if (Math.abs(d) > maxAbs) maxAbs = Math.abs(d);
      sumDelta += d;
    });
    
    maxAbs = Math.max(500, Math.ceil((maxAbs * 1.12) / 500) * 500);
    var avgDelta = sumDelta / deltas.length;
    var minDelta = Math.min.apply(null, deltas);
    var maxDelta = Math.max.apply(null, deltas);

    var width = chartWidth();
    var mobile = width < 480;
    var height = mobile ? 190 : 230;
    var padLeft = mobile ? 48 : 56;
    var padRight = 14;
    var padTop = 16;
    var padBottom = 28;
    var plotW = Math.max(80, width - padLeft - padRight);
    var plotH = height - padTop - padBottom;
    var zeroY = padTop + plotH / 2;

    function xAt(index) {
      if (laps.length === 1) return padLeft + plotW / 2;
      return padLeft + (index * plotW) / (laps.length - 1);
    }

    function yAt(value) {
      return padTop + ((maxAbs - value) / (2 * maxAbs)) * plotH;
    }

    var svg = svgEl("svg", {
      viewBox: "0 0 " + width + " " + height,
      width: width,
      height: height,
      role: "img",
      "aria-label": a.name + " 与 " + b.name + " 的逐圈用时差曲线"
    });
    var title = svgEl("title");
    title.textContent = "逐圈用时差：" + a.name + " 相对 " + b.name;
    svg.appendChild(title);

    var gridValues = [maxAbs, maxAbs / 2, 0, -maxAbs / 2, -maxAbs];
    gridValues.forEach(function (value) {
      var y = yAt(value);
      svg.appendChild(
        svgEl("line", {
          x1: padLeft,
          x2: width - padRight,
          y1: y,
          y2: y,
          stroke: value === 0 ? "rgba(201,164,92,0.55)" : "rgba(255,255,255,0.10)",
          "stroke-width": value === 0 ? 1 : 1,
          "stroke-dasharray": value === 0 ? "4 4" : "0"
        })
      );
      var label = svgEl("text", {
        x: padLeft - 8,
        y: y + 4,
        "text-anchor": "end",
        "font-size": mobile ? 9 : 10,
        "font-family": "SFMono-Regular, Consolas, monospace",
        fill: "rgba(255,255,255,0.42)"
      });
      label.textContent = value === 0 ? "0" : signedSeconds(value, 1);
      svg.appendChild(label);
    });

    
    var areaPoints = [padLeft + "," + zeroY];
    laps.forEach(function (n, index) {
      areaPoints.push(xAt(index) + "," + yAt(deltas[index]));
    });
    areaPoints.push(xAt(laps.length - 1) + "," + zeroY);
    svg.appendChild(
      svgEl("polygon", {
        points: areaPoints.join(" "),
        fill: "rgba(201,164,92,0.10)",
        stroke: "none"
      })
    );

    
    var linePoints = laps
      .map(function (n, index) {
        return xAt(index) + "," + yAt(deltas[index]);
      })
      .join(" ");
    svg.appendChild(
      svgEl("polyline", {
        points: linePoints,
        fill: "none",
        stroke: "#c9a45c",
        "stroke-width": 2,
        "stroke-linejoin": "round",
        "stroke-linecap": "round"
      })
    );

    
    if (laps.length <= 80) {
      laps.forEach(function (n, index) {
        var dot = svgEl("circle", {
          cx: xAt(index),
          cy: yAt(deltas[index]),
          r: mobile ? 2 : 2.6,
          fill: "#e8c987"
        });
        var tip = svgEl("title");
        tip.textContent =
          "第 " + n + " 圈：" + a.name + " " + formatLap(mapA[n]) + " / " + b.name + " " + formatLap(mapB[n]) + "（" + signedSeconds(deltas[index], 3) + "）";
        dot.appendChild(tip);
        svg.appendChild(dot);
      });
    }

    
    var tickIndexes = [0, Math.floor((laps.length - 1) / 2), laps.length - 1].filter(function (v, i, arr) {
      return arr.indexOf(v) === i;
    });
    tickIndexes.forEach(function (index) {
      var x = xAt(index);
      var anchor = index === 0 ? "start" : index === laps.length - 1 ? "end" : "middle";
      var t = svgEl("text", {
        x: x,
        y: height - 8,
        "text-anchor": anchor,
        "font-size": mobile ? 9 : 10,
        "font-family": "SFMono-Regular, Consolas, monospace",
        fill: "rgba(255,255,255,0.42)"
      });
      t.textContent = "L" + laps[index];
      svg.appendChild(t);
    });

    host.appendChild(svg);

    var legend = document.createElement("div");
    legend.className = "tm-chart-legend";
    legend.innerHTML =
      '<small><i class="tm-legend-dot"></i>A · ' +
      escapeHtml(a.name) +
      "</small><small>B · " +
      escapeHtml(b.name) +
      "</small>";
    host.appendChild(legend);

    var faster = avgDelta > 0 ? b.name : a.name;
    note.textContent =
      "共 " + laps.length + " 圈可对比 · A 平均 " + signedSeconds(avgDelta, 3) + "（" +
      (avgDelta > 0 ? "A 偏慢" : "A 偏快") + "，更快的一方：" + faster + "）· 单圈差距区间 " +
      signedSeconds(minDelta, 3) + " ~ " + signedSeconds(maxDelta, 3) +
      " · 纵轴为 A − B，零线以上 A 慢、以下 A 快。";
  }

  

  function setStatus(text) {
    if (els.status) els.status.textContent = text;
  }

  function setMeta(race, drivers) {
    if (!race) {
      els.metaLine.textContent = "—";
      return;
    }
    var parts = [textValue(race.date)];
    if (raceTime(race)) parts.push(raceTime(race));
    if (trackOf(race)) parts.push(trackOf(race));
    if (textValue(race.group)) parts.push(textValue(race.group));
    if (textValue(race.format)) parts.push(textValue(race.format));
    if (drivers) parts.push(drivers.length + " 位车手");
    els.metaLine.textContent = parts.filter(Boolean).join(" · ");
    els.metaLine.title = parts.filter(Boolean).join(" · ");
  }

  function showEmpty(title, hint) {
    els.empty.innerHTML =
      "<strong>" + escapeHtml(title) + "</strong><small>" + escapeHtml(hint) + "</small>";
    els.empty.removeAttribute("hidden");
    els.wrap.setAttribute("hidden", "");
    els.stats.setAttribute("hidden", "");
  }

  function hideEmpty() {
    els.empty.setAttribute("hidden", "");
    els.wrap.removeAttribute("hidden");
    els.stats.removeAttribute("hidden");
  }

  function currentRace() {
    for (var i = 0; i < state.races.length; i += 1) {
      if (state.races[i].id === state.raceId) return state.races[i];
    }
    return null;
  }

  function applyEntries(race, entries) {
    state.entries = entries;
    state.drivers = computeDrivers(entries, race);
    state.byKey = {};
    state.drivers.forEach(function (d) {
      state.byKey[d.key] = d;
    });
    rankDrivers(state.drivers);

    hideEmpty();
    renderTable();
    updateSortHeaders();
    renderSummary(computeSummary(state.drivers));
    fillCompareSelects();
    renderChart();
    updateExpandAll();

    var totalLaps = 0;
    var validLaps = 0;
    state.drivers.forEach(function (d) {
      totalLaps += d.totalLaps;
      validLaps += d.validCount;
    });
    setStatus(
      "已载入 " +
        state.drivers.length +
        " 位车手 · " +
        totalLaps +
        " 圈（有效 " +
        validLaps +
        "）· 场次 " +
        textValue(race.title || race.id)
    );
  }

  function loadRace(raceId) {
    var race = null;
    state.races.forEach(function (item) {
      if (item.id === raceId) race = item;
    });
    if (!race) {
      showEmpty("该场次暂无计时数据", "请选择其它场次，或稍后刷新重试。");
      setStatus("未找到该场次");
      return;
    }

    state.raceId = raceId;
    state.open = {};
    state.loadedRaceId = raceId;
    els.race.value = raceId;
    syncUrl(raceId);
    setMeta(race, null);
    renderSummaryPlaceholder();

    if (state.cache[raceId]) {
      applyEntries(race, state.cache[raceId]);
      if (!state.drivers.length) {
        showEmpty("该场次暂无计时数据", "这场比赛的逐圈计时尚未导入，请选择其它场次。");
        setStatus("该场次暂无计时数据");
      }
      return;
    }

    setStatus("正在载入计时数据…");
    els.wrap.setAttribute("hidden", "");
    els.empty.setAttribute("hidden", "");
    els.stats.setAttribute("hidden", "");
    els.body.innerHTML =
      '<tr><td colspan="10" class="tm-placeholder"><small>正在载入计时数据…</small></td></tr>';

    fetchJson(API_LAPS + encodeURIComponent(raceId))
      .then(function (payload) {
        if (state.raceId !== raceId) return;
        var entries = payload && Array.isArray(payload.lapsByDriver) ? payload.lapsByDriver : [];
        state.cache[raceId] = entries;
        if (!entries.length) {
          showEmpty("该场次暂无计时数据", "这场比赛的逐圈计时尚未导入，请选择其它场次。");
          setStatus("该场次暂无计时数据");
          els.tableSub.textContent = "0 位车手";
          state.drivers = [];
          state.byKey = {};
          fillCompareSelects();
          renderChart();
          return;
        }
        applyEntries(race, entries);
      })
      .catch(function () {
        if (state.raceId !== raceId) return;
        showEmpty("计时数据加载失败", "接口暂时不可用，请稍后重试或换成其它场次。");
        setStatus("计时数据加载失败");
        els.tableSub.textContent = "加载失败";
      });
  }

  function renderSummaryPlaceholder() {
    setText("tm-st-best", "—");
    setText("tm-st-best-sub", "载入中…");
    setText("tm-st-theo", "—");
    setText("tm-st-theo-sub", "载入中…");
    ["s1", "s2", "s3"].forEach(function (id) {
      setText("tm-st-" + id, "—");
      setText("tm-st-" + id + "-sub", "载入中…");
    });
    setText("tm-st-count", "—");
    setText("tm-st-count-sub", "载入中…");
  }

  function bindEvents() {
    els.race.addEventListener("change", function () {
      var value = els.race.value;
      if (!value || value === state.raceId) return;
      loadRace(value);
    });

    els.validOnly.addEventListener("change", function () {
      state.validOnly = !!els.validOnly.checked;
      if (!state.drivers.length) return;
      renderTable();
      updateSortHeaders();
      renderChart();
    });

    els.expandAll.addEventListener("click", toggleAll);

    els.body.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var row = target.closest("tr.tm-row");
      if (!row) return;
      toggleRow(row);
    });

    els.body.addEventListener("keydown", function (event) {
      if (event.key !== "Enter" && event.key !== " ") return;
      var target = event.target;
      if (!target || !target.closest) return;
      var row = target.closest("tr.tm-row");
      if (!row) return;
      event.preventDefault();
      toggleRow(row);
    });

    els.table.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || !target.closest) return;
      var button = target.closest(".tm-sort");
      if (!button) return;
      var key = button.getAttribute("data-sort");
      if (!key) return;
      if (state.sortKey === key) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortKey = key;
        state.sortDir = key === "driver" || key === "car" || key === "no" ? "asc" : "asc";
      }
      renderTable();
      updateSortHeaders();
    });

    els.cmpA.addEventListener("change", renderChart);
    els.cmpB.addEventListener("change", renderChart);
    els.cmpSwap.addEventListener("click", function () {
      var a = els.cmpA.value;
      els.cmpA.value = els.cmpB.value;
      els.cmpB.value = a;
      renderChart();
    });

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        if (state.drivers.length) renderChart();
      }, 180);
    });
  }

  function init() {
    els.race = $("tm-race");
    els.metaLine = $("tm-meta-line");
    els.validOnly = $("tm-valid-only");
    els.expandAll = $("tm-expand-all");
    els.status = $("tm-status");
    els.stats = $("tm-stats");
    els.table = $("tm-table");
    els.body = $("tm-body");
    els.wrap = $("tm-wrap");
    els.empty = $("tm-empty");
    els.tableSub = $("tm-table-sub");
    els.cmpA = $("tm-cmp-a");
    els.cmpB = $("tm-cmp-b");
    els.cmpSwap = $("tm-cmp-swap");
    els.chart = $("tm-chart");
    els.chartNote = $("tm-chart-note");

    if (!els.race || !els.body) return;

    bindEvents();
    setStatus("正在载入场次…");

    fetchJson(API_SCHEDULE)
      .then(function (schedule) {
        state.races = buildRaceList(schedule);
        if (!state.races.length) {
          showEmpty("该场次暂无计时数据", "赛程接口里还没有带计时数据的场次。");
          setStatus("暂无可用场次");
          return;
        }
        var wanted = raceParam();
        var matched = null;
        state.races.forEach(function (race) {
          if (race.id === wanted) matched = race;
        });
        state.raceId = matched ? matched.id : state.races[0].id;
        fillRaceSelect();
        loadRace(state.raceId);
      })
      .catch(function () {
        showEmpty("场次加载失败", "赛程接口暂时不可用，请稍后重试。");
        setStatus("场次加载失败");
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
