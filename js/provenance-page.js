


(function () {
  "use strict";

  var ENDPOINT = "/api/provenance";
  var state = { season: "", q: "", race: "" };
  var requestSeq = 0;
  var debounceTimer = 0;

  var refs = {
    heroRaces: document.getElementById("hero-races"),
    heroWith: document.getElementById("hero-with"),
    heroOk: document.getElementById("hero-ok"),
    rate: document.getElementById("cover-rate"),
    statRaces: document.getElementById("stat-races"),
    statRacesNote: document.getElementById("stat-races-note"),
    statWith: document.getElementById("stat-with"),
    statWithNote: document.getElementById("stat-with-note"),
    statOk: document.getElementById("stat-ok"),
    statOkNote: document.getElementById("stat-ok-note"),
    statLaps: document.getElementById("stat-laps"),
    statLapsNote: document.getElementById("stat-laps-note"),
    coverAlert: document.getElementById("cover-alert"),
    reset: document.getElementById("filter-reset"),
    q: document.getElementById("filter-q"),
    season: document.getElementById("filter-season"),
    summary: document.getElementById("filter-summary"),
    queryDesc: document.getElementById("query-desc"),
    queryCount: document.getElementById("query-count"),
    list: document.getElementById("race-list"),
    detail: document.getElementById("race-detail"),
    stateBox: document.getElementById("query-state")
  };

  if (!refs.list || !refs.detail) return;

  var ICONS = {
    empty: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8l4-4h8l4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" stroke="currentColor" stroke-width="1.5"></path><path d="M4 8h16M9 12h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>',
    error: '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3 2 17h16L10 3Z" stroke="currentColor" stroke-width="1.5"></path><path d="M10 8v3.5M10 14.5v.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>',
    info: '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="7.25" stroke="currentColor" stroke-width="1.5"></circle><path d="M10 9v4.5M10 6.5v.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>'
  };

  var lastData = null;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(value) {
    var n = Number(value);
    if (!isFinite(n)) return "—";
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function fmtDay(value) {
    var text = String(value == null ? "" : value);
    var m = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1] + "-" + m[2] + "-" + m[3] : text;
  }

  function fmtDateTime(value) {
    if (!value) return "";
    var date = new Date(value);
    if (isNaN(date.getTime())) return String(value);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function readUrl() {
    var params = new URLSearchParams(location.search);
    state.season = params.get("season") || "";
    state.q = params.get("q") || "";
    state.race = params.get("race") || "";
  }

  function writeUrl() {
    var params = new URLSearchParams();
    if (state.season) params.set("season", state.season);
    if (state.q) params.set("q", state.q);
    if (state.race) params.set("race", state.race);
    var qs = params.toString();
    try {
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
    } catch (err) { /* ignore */ }
  }

  
  function statusBadge(item) {
    if (!item.hasResults) return '<span class="tz-badge">未导入成绩</span>';
    if (item.consistent) return '<span class="tz-badge tz-badge--gold tz-badge--dot">校验一致</span>';
    return '<span class="tz-badge tz-badge--red tz-badge--dot">校验不一致</span>';
  }

  function renderCover(data) {
    var stats = data.stats || {};
    var coverage = data.coverage || {};
    var races = Number(stats.races) || 0;
    var withResults = Number(stats.withResults) || 0;
    var consistent = Number(stats.consistent) || 0;
    var rate = withResults > 0 ? consistent / withResults : 0;

    if (refs.statRaces) refs.statRaces.innerHTML = fmtNum(races) + '<span class="tz-stat-unit">场</span>';
    if (refs.statWith) refs.statWith.innerHTML = fmtNum(withResults) + '<span class="tz-stat-unit">场</span>';
    if (refs.statOk) refs.statOk.innerHTML = fmtNum(consistent) + '<span class="tz-stat-unit">场</span>';
    if (refs.statLaps) refs.statLaps.innerHTML = fmtNum(stats.lapsAvailable) + '<span class="tz-stat-unit">场</span>';
    if (refs.statRacesNote) refs.statRacesNote.textContent = "未导入 " + fmtNum(stats.noResults) + " 场";
    if (refs.statWithNote) refs.statWithNote.textContent = "校验不一致 " + fmtNum(stats.inconsistent) + " 场";
    if (refs.statOkNote) refs.statOkNote.textContent = "一致率 " + (rate * 100).toFixed(0) + "%";
    if (refs.statLapsNote) refs.statLapsNote.textContent = "raceLaps 明细";
    if (refs.rate) refs.rate.textContent = "一致率 " + (rate * 100).toFixed(0) + "%";
    if (refs.heroRaces) refs.heroRaces.textContent = fmtNum(races);
    if (refs.heroWith) refs.heroWith.textContent = fmtNum(withResults);
    if (refs.heroOk) refs.heroOk.textContent = fmtNum(consistent);

    if (!refs.coverAlert) return;
    var missing = Number(coverage.missingFromSchedule) || 0;
    var registered = Number(coverage.seasonRegistered) || 0;
    var orphans = Number(coverage.orphanLapRaces) || 0;
    if (!missing && !orphans) {
      refs.coverAlert.hidden = false;
      refs.coverAlert.innerHTML =
        '<div class="tz-alert tz-alert--info" role="status">' +
          '<span class="tz-alert-icon">' + ICONS.info + "</span>" +
          '<div class="tz-alert-body"><p class="tz-alert-title">赛季登记与赛程库一致</p>' +
          "<p class=\"tz-alert-desc\">赛季登记的 " + fmtNum(registered) + " 个场次都能在赛程库中找到对应记录。</p></div>" +
        "</div>";
      return;
    }
    refs.coverAlert.hidden = false;
    refs.coverAlert.innerHTML =
      '<div class="tz-alert tz-alert--warn" role="status">' +
        '<span class="tz-alert-icon">' + ICONS.info + "</span>" +
        '<div class="tz-alert-body">' +
          '<p class="tz-alert-title">覆盖缺口：赛季登记 ' + fmtNum(registered) + " 场，赛程库 " + fmtNum(races) + " 场</p>" +
          '<p class="tz-alert-desc">' + fmtNum(missing) + " 个赛季登记场次在赛程库里没有记录，因此没有成绩可溯源；另有 " +
            fmtNum(orphans) + " 场旧数据集的计圈明细仍留在 raceLaps 中但不在赛程库。原始 <code class=\"archive-mono\">*_R.json</code> 未随库留存，无法核对文件哈希；导入人也未记录。</p>" +
        "</div>" +
      "</div>";
  }

  function renderFacets(data) {
    var seasons = (data.facets && Array.isArray(data.facets.seasons)) ? data.facets.seasons : [];
    if (!refs.season) return;
    var html = '<option value="">全部赛季</option>';
    var found = "";
    seasons.forEach(function (item) {
      var value = String(item.key || "");
      if (!value || value === "unassigned") return;
      html += '<option value="' + esc(value) + '">' + esc(item.label || value) + "（" + esc(item.count) + "）</option>";
      if (value === state.season) found = value;
    });
    if (state.season && !found) {
      html += '<option value="' + esc(state.season) + '">' + esc(state.season) + "</option>";
      found = state.season;
    }
    refs.season.innerHTML = html;
    refs.season.value = found;
  }

  function renderSummary(data) {
    if (!refs.summary) return;
    var filtered = Number(data.filtered) || 0;
    var total = Number(data.total) || 0;
    var parts = [];
    if (state.season) {
      var hit = (data.facets && data.facets.seasons || []).filter(function (item) { return item.key === state.season; })[0];
      parts.push("赛季 " + (hit ? hit.label : state.season));
    }
    if (state.q) parts.push("关键词「" + state.q + "」");
    var html = "<span>共 <b>" + fmtNum(total) + "</b> 场</span>";
    if (filtered !== total) html += "<span>当前筛选 <b>" + fmtNum(filtered) + "</b> 场</span>";
    if (parts.length) html += "<span>筛选条件：" + esc(parts.join(" · ")) + "</span>";
    html += '<span class="archive-muted">点击左侧场次查看详情</span>';
    refs.summary.innerHTML = html;
    if (refs.queryCount) refs.queryCount.textContent = fmtNum(filtered) + " / " + fmtNum(total) + " 场";
    if (refs.queryDesc) {
      refs.queryDesc.textContent = filtered
        ? "共 " + filtered + " 场可查；选择左侧场次查看原始文件、服务器、导入时间与校验结果。"
        : "当前筛选下没有场次。";
    }
  }

  
  function renderList(items) {
    if (!refs.list) return;
    if (!items.length) {
      refs.list.innerHTML = "";
      return;
    }
    refs.list.innerHTML = items.map(function (item) {
      var active = String(item.raceId) === String(state.race);
      return '<button class="archive-race' + (active ? " is-active" : "") + '" type="button" ' +
        'data-race="' + esc(item.raceId) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
        '<span class="archive-race-date">' + esc(fmtDay(item.date)) + (item.time ? " · " + esc(item.time) : "") + (item.trackName ? " · " + esc(item.trackName) : "") + "</span>" +
        '<span class="archive-race-title">' + esc(item.title || item.raceId) + "</span>" +
        '<span class="archive-race-meta">' + statusBadge(item) +
          "<span>" + fmtNum(item.drivers) + " 车手</span>" +
          "<span>" + fmtNum(item.lapTotal) + " 圈</span>" +
          (item.sourceName
            ? '<span class="archive-mono" title="' + esc(item.sourceName) + '">' +
              esc(window.TZCCUI ? window.TZCCUI.middleEllipsis(item.sourceName, 26) : item.sourceName) + "</span>"
            : '<span class="archive-muted">无原始文件</span>') +
        "</span>" +
      "</button>";
    }).join("");
  }

  function checksHtml(item) {
    var checks = Array.isArray(item.checks) ? item.checks : [];
    if (!checks.length) return "";
    var numericKeys = { entries: 1, qualifying: 1, "lap-drivers": 1, "lap-total": 1 };
    var passed = checks.filter(function (check) { return check.status === "pass"; }).length;
    var rows = checks.map(function (check) {
      var statusText = "一致";
      var statusClass = "archive-check-ok";
      if (check.status === "fail") { statusText = "不一致"; statusClass = "archive-check-bad"; }
      if (check.status === "missing") { statusText = "缺失"; statusClass = "archive-check-pending"; }
      var actual = check.actual;
      if (check.key === "imported" && actual) actual = fmtDateTime(actual) || actual;
      var numAttr = numericKeys[check.key] ? ' class="is-num"' : "";
      return "<tr>" +
        '<td data-label="校验项"><span class="archive-cell">' + esc(check.label) +
          (check.note ? '<br><span class="archive-muted">' + esc(check.note) + "</span>" : "") + "</span></td>" +
        '<td data-label="登记值"' + numAttr + '><span class="archive-cell">' + esc(check.expected) + "</span></td>" +
        '<td data-label="实际值"' + numAttr + '><span class="archive-cell">' + esc(actual) + "</span></td>" +
        '<td data-label="结果"><span class="archive-cell"><span class="' + statusClass + '">' + statusText + "</span></span></td>" +
      "</tr>";
    }).join("");
    return '<div class="archive-checks">' +
      '<div class="archive-checks-head">' +
        '<h3 class="archive-checks-title">数据完整性校验</h3>' +
        '<span class="tz-badge' + (item.consistent ? " tz-badge--gold" : " tz-badge--red") + '">' + passed + " / " + checks.length + " 项通过</span>" +
      "</div>" +
      '<div class="tz-table-wrap">' +
        '<table class="tz-table archive-checks-table">' +
          "<caption>逐项比对 ACC 导出元数据与站内实际存储的记录数</caption>" +
          "<thead><tr><th scope=\"col\">校验项</th><th scope=\"col\" class=\"is-num\">登记值</th><th scope=\"col\" class=\"is-num\">实际值</th><th scope=\"col\">结果</th></tr></thead>" +
          "<tbody>" + rows + "</tbody>" +
        "</table>" +
      "</div>" +
    "</div>";
  }

  function kvRow(label, value, extraClass) {
    return '<div class="archive-kv-row"><dt>' + esc(label) + "</dt><dd" + (extraClass ? ' class="' + extraClass + '"' : "") + ">" + value + "</dd></div>";
  }

  function renderDetail(item) {
    if (!refs.detail) return;
    if (!item) {
      refs.detail.innerHTML =
        '<div class="tz-empty">' +
          '<span class="tz-empty-icon">' + ICONS.empty + "</span>" +
          '<h3 class="tz-empty-title">还没有选择场次</h3>' +
          '<p class="tz-empty-desc">在左侧列表选择一场比赛，即可查看该场的成绩溯源与完整性校验。</p>' +
        "</div>";
      return;
    }

    var fingerprint = String(item.fingerprint || "");
    var fpShort = fingerprint ? "sha256:" + fingerprint.slice(0, 22) + "…" : "未计算（无成绩）";
    var imported = fmtDateTime(item.importedAt);
    var metaParts = [fmtDay(item.date), item.time, item.trackName, item.group, item.format].filter(Boolean);

    var rows = [];
    rows.push(kvRow("原始文件", item.sourceName
      ? '<span class="archive-mono" title="' + esc(item.sourceName) + '">' +
        esc(window.TZCCUI ? window.TZCCUI.middleEllipsis(item.sourceName, 40) : item.sourceName) + "</span>"
      : '<span class="archive-muted">未记录（该场无成绩）</span>'));
    rows.push(kvRow("来源", item.hasResults
      ? esc(item.sourceKind || "ACC 服务器导出") + (item.sessionType ? " · 会话类型 " + esc(item.sessionType) : "")
      : '<span class="archive-muted">—</span>'));
    rows.push(kvRow("服务器名", item.serverName ? esc(item.serverName) : '<span class="archive-muted">未记录</span>'));
    rows.push(kvRow("导入时间", imported ? esc(imported) : '<span class="archive-muted">未记录</span>'));
    rows.push(kvRow("导入人", item.importer ? esc(item.importer) : '<span class="archive-muted">未记录（导入接口无操作人字段）</span>'));
    rows.push(kvRow("车手数", item.hasResults
      ? "登记 " + fmtNum(item.drivers) + " 人 · 成绩 " + fmtNum(item.rankingRows) + " 条"
      : '<span class="archive-muted">—</span>'));
    rows.push(kvRow("圈数", item.hasResults
      ? "计圈车手 " + fmtNum(item.lapDrivers) + " 人 · 共 " + fmtNum(item.lapTotal) + " 圈"
      : '<span class="archive-muted">—</span>'));
    rows.push(kvRow("计圈明细", item.lapsAvailable
      ? "可查 · " + fmtNum(item.actualLapDrivers) + " 车 / " + fmtNum(item.actualLapTotal) + " 圈"
      : '<span class="archive-muted">不可查（raceLaps 无本场明细）</span>'));
    rows.push(kvRow("结果集指纹", '<span class="archive-mono" title="' + esc(fingerprint) + '">' + esc(fpShort) + "</span>" +
      '<br><span class="archive-muted">本站存储快照的 sha256 指纹，用于核对同场数据是否被改动；原始 .json 未留存，无法比对文件哈希。</span>'));
    rows.push(kvRow("赛季", esc(item.seasonName || "未归档")));

    var alert = "";
    if (!item.hasResults) {
      alert = '<div class="tz-alert tz-alert--info" role="status">' +
        '<span class="tz-alert-icon">' + ICONS.info + "</span>" +
        '<div class="tz-alert-body"><p class="tz-alert-title">该场尚未导入成绩</p>' +
        '<p class="tz-alert-desc">没有原始文件、记录数与指纹可校验，因此不参与一致率统计。</p></div>' +
      "</div>";
    }

    var actions = [];
    if (item.raceUrl) actions.push('<a class="tz-btn-ghost tz-btn--sm" href="' + esc(item.raceUrl) + '">比赛详情</a>');
    actions.push('<a class="tz-btn-ghost tz-btn--sm" href="penalties-archive.html?race=' + encodeURIComponent(item.raceId) + '">本场判罚</a>');

    refs.detail.innerHTML =
      '<div class="archive-detail-head">' +
        "<div>" +
          "<h3>" + esc(item.title || item.raceId) + "</h3>" +
          "<p>" + esc(metaParts.join(" · ")) + (item.statusText ? " · " + esc(item.statusText) : "") + "</p>" +
        "</div>" +
        '<div class="archive-detail-actions-row">' + statusBadge(item) + actions.join("") + "</div>" +
      "</div>" +
      alert +
      '<dl class="archive-kv">' + rows.join("") + "</dl>" +
      checksHtml(item) +
      '<p class="archive-hero-note">与比赛详情页的「成绩溯源」行同源：详情页展示原始文件 / 服务器 / 导入时间，本页补充记录数校验与结果集指纹。</p>';
  }

  function selectRace(raceId, options) {
    var items = (lastData && Array.isArray(lastData.items)) ? lastData.items : [];
    if (!items.length) {
      state.race = "";
      renderDetail(null);
      return;
    }
    var found = items.filter(function (item) { return String(item.raceId) === String(raceId); })[0];
    if (!found) found = items[0];
    state.race = String(found.raceId);
    renderList(items);
    renderDetail(found);
    if (!options || options.updateUrl !== false) writeUrl();
  }

  
  function showLoading() {
    if (!refs.stateBox) return;
    refs.stateBox.hidden = false;
    refs.stateBox.innerHTML =
      '<div class="archive-loading">' +
        '<span class="tz-loader-dots" role="status" aria-label="正在加载"><i></i><i></i><i></i></span>' +
        "<span>正在读取成绩溯源档案…</span>" +
      "</div>";
  }

  function hideState() {
    if (!refs.stateBox) return;
    refs.stateBox.hidden = true;
    refs.stateBox.innerHTML = "";
  }

  function renderEmpty() {
    renderList([]);
    renderDetail(null);
    if (!refs.stateBox) return;
    refs.stateBox.hidden = false;
    refs.stateBox.innerHTML =
      '<div class="tz-empty">' +
        '<span class="tz-empty-icon">' + ICONS.empty + "</span>" +
        '<h3 class="tz-empty-title">没有符合条件的场次</h3>' +
        '<p class="tz-empty-desc">换个赛季或关键词试试；也可以清除筛选查看全部场次。</p>' +
        '<div class="tz-empty-actions">' +
          '<button class="tz-btn-ghost" type="button" data-action="reset">清除筛选</button>' +
          '<a class="tz-btn-ghost" href="schedule.html">查看赛程</a>' +
        "</div>" +
      "</div>";
  }

  function renderError(error) {
    renderList([]);
    renderDetail(null);
    if (!refs.stateBox) return;
    refs.stateBox.hidden = false;
    refs.stateBox.innerHTML =
      '<div class="tz-alert tz-alert--danger" role="alert">' +
        '<span class="tz-alert-icon">' + ICONS.error + "</span>" +
        '<div class="tz-alert-body">' +
          '<p class="tz-alert-title">成绩溯源加载失败</p>' +
          '<p class="tz-alert-desc">' + esc(error && error.message ? error.message : "未知错误") +
            '。接口地址为 <code class="archive-mono">/api/provenance</code>。</p>' +
          '<div class="archive-state-actions"><button class="tz-btn-ghost tz-btn--sm" type="button" data-action="retry">重新加载</button></div>' +
        "</div>" +
      "</div>";
    if (refs.queryCount) refs.queryCount.textContent = "加载失败";
    if (refs.summary) refs.summary.textContent = "接口请求失败，筛选条件未生效。";
  }

  
  function load() {
    var seq = ++requestSeq;
    showLoading();
    var params = new URLSearchParams();
    if (state.season) params.set("season", state.season);
    if (state.q) params.set("q", state.q);
    var query = params.toString();
    fetch(ENDPOINT + (query ? "?" + query : ""), { headers: { Accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error("接口返回 HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (seq !== requestSeq) return;
        if (!data || data.ok === false) throw new Error((data && data.error) || "接口返回异常");
        lastData = data;
        renderCover(data);
        renderFacets(data);
        renderSummary(data);
        var items = Array.isArray(data.items) ? data.items : [];
        if (!items.length) {
          renderEmpty();
          return;
        }
        hideState();
        selectRace(state.race, { updateUrl: false });
        writeUrl();
      })
      .catch(function (error) {
        if (seq !== requestSeq) return;
        renderError(error);
      });
  }

  
  function resetAll() {
    state.season = "";
    state.q = "";
    state.race = "";
    if (refs.q) refs.q.value = "";
    if (refs.season) refs.season.value = "";
    load();
  }

  if (refs.q) {
    refs.q.addEventListener("input", function () {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        state.q = refs.q.value.trim();
        state.race = "";
        load();
      }, 220);
    });
  }
  if (refs.season) {
    refs.season.addEventListener("change", function () {
      state.season = refs.season.value;
      state.race = "";
      load();
    });
  }
  if (refs.reset) refs.reset.addEventListener("click", resetAll);
  if (refs.list) {
    refs.list.addEventListener("click", function (event) {
      var button = event.target.closest("[data-race]");
      if (!button) return;
      selectRace(button.getAttribute("data-race"));
    });
  }
  if (refs.stateBox) {
    refs.stateBox.addEventListener("click", function (event) {
      var action = event.target.closest("[data-action]");
      if (!action) return;
      var kind = action.getAttribute("data-action");
      if (kind === "reset") resetAll();
      if (kind === "retry") load();
    });
  }
  document.addEventListener("keydown", function (event) {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    var tag = (event.target && event.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || (event.target && event.target.isContentEditable)) return;
    if (!refs.q) return;
    event.preventDefault();
    refs.q.focus();
  });

  readUrl();
  if (refs.q && state.q) refs.q.value = state.q;
  load();
})();
