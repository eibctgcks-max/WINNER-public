


(function () {
  "use strict";

  var ENDPOINT = "/api/penalties";
  var state = { season: "", type: "", track: "", q: "", race: "" };
  var requestSeq = 0;
  var debounceTimer = 0;
  var lastData = null;

  var refs = {
    heroTotal: document.getElementById("hero-total"),
    heroRaces: document.getElementById("hero-races"),
    panelBadge: document.getElementById("panel-total-badge"),
    statTotal: document.getElementById("stat-total"),
    statNote: document.getElementById("stat-total-note"),
    barsType: document.getElementById("bars-type"),
    barsSeason: document.getElementById("bars-season"),
    reset: document.getElementById("filter-reset"),
    q: document.getElementById("filter-q"),
    season: document.getElementById("filter-season"),
    track: document.getElementById("filter-track"),
    types: document.getElementById("filter-types"),
    summary: document.getElementById("filter-summary"),
    tableDesc: document.getElementById("table-desc"),
    tableCount: document.getElementById("table-count"),
    tableCaption: document.getElementById("table-caption"),
    scrollHint: document.getElementById("table-scroll-hint"),
    rows: document.getElementById("penalty-rows"),
    stateBox: document.getElementById("penalty-state")
  };

  if (!refs.rows) return;

  var ICONS = {
    expand: "\u25B8",
    expandOpen: "\u25BE",
    empty: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8l4-4h8l4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" stroke="currentColor" stroke-width="1.5"></path><path d="M4 8h16M9 12h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>',
    error: '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 3 2 17h16L10 3Z" stroke="currentColor" stroke-width="1.5"></path><path d="M10 8v3.5M10 14.5v.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"></path></svg>'
  };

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
    var date = new Date(value);
    if (isNaN(date.getTime())) return String(value == null ? "" : value);
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function setText(node, text) {
    if (node) node.textContent = text;
  }

  function readUrl() {
    var params = new URLSearchParams(location.search);
    state.season = params.get("season") || "";
    state.type = params.get("type") || "";
    state.track = params.get("track") || "";
    state.q = params.get("q") || "";
    state.race = params.get("race") || "";
  }

  function writeUrl() {
    var params = new URLSearchParams();
    ["season", "type", "track", "q", "race"].forEach(function (key) {
      if (state[key]) params.set(key, state[key]);
    });
    var qs = params.toString();
    try {
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + location.hash);
    } catch (err) {  }
  }

  function buildQuery() {
    var params = new URLSearchParams();
    ["season", "type", "track", "q", "race"].forEach(function (key) {
      if (state[key]) params.set(key, state[key]);
    });
    return params.toString();
  }

  
  function renderBars(container, list, emptyText) {
    if (!container) return;
    var head = container.querySelector(".archive-bars-head");
    container.innerHTML = "";
    if (head) container.appendChild(head);
    if (!list || !list.length) {
      var note = document.createElement("p");
      note.className = "archive-bars-empty";
      note.textContent = emptyText || "暂无数据";
      container.appendChild(note);
      return;
    }
    var max = list.reduce(function (maxValue, item) { return Math.max(maxValue, Number(item.count) || 0); }, 0);
    list.forEach(function (item) {
      var count = Number(item.count) || 0;
      var ratio = max > 0 ? count / max : 0;
      var row = document.createElement("div");
      row.className = "archive-bar-row";
      row.title = item.label + "：" + count + " 条";
      var label = document.createElement("span");
      label.className = "archive-bar-label";
      label.textContent = item.label;
      var progress = document.createElement("div");
      progress.className = "tz-progress is-gold";
      progress.setAttribute("role", "progressbar");
      progress.setAttribute("aria-valuemin", "0");
      progress.setAttribute("aria-valuemax", String(max));
      progress.setAttribute("aria-valuenow", String(count));
      progress.setAttribute("aria-label", item.label + " " + count + " 条");
      progress.style.setProperty("--tz-progress", String(ratio));
      var fill = document.createElement("span");
      progress.appendChild(fill);
      var countNode = document.createElement("span");
      countNode.className = "archive-bar-count";
      countNode.textContent = String(count);
      row.appendChild(label);
      row.appendChild(progress);
      row.appendChild(countNode);
      container.appendChild(row);
    });
  }

  
  function renderFacets(data) {
    var facets = data.facets || {};
    var seasons = Array.isArray(facets.seasons) ? facets.seasons : [];
    var tracks = Array.isArray(facets.tracks) ? facets.tracks : [];

    [["season", refs.season, seasons, "全部赛季"], ["track", refs.track, tracks, "全部赛道"]].forEach(function (spec) {
      var key = spec[0];
      var select = spec[1];
      if (!select) return;
      var keep = state[key];
      var html = '<option value="">' + spec[3] + "</option>";
      var found = "";
      spec[2].forEach(function (item) {
        var value = String(item.key || "");
        if (!value) return;
        html += '<option value="' + esc(value) + '">' + esc(item.label || value) + "（" + esc(item.count) + "）</option>";
        if (value === keep) found = value;
      });
      if (keep && !found) {
        html += '<option value="' + esc(keep) + '">' + esc(keep) + "</option>";
        found = keep;
      }
      select.innerHTML = html;
      select.value = found;
    });

    if (refs.types) {
      var types = Array.isArray(facets.types) ? facets.types : [];
      var chips = ['<button class="tz-chip' + (state.type ? "" : " is-active") + '" type="button" data-type="" aria-pressed="' + (state.type ? "false" : "true") + '">全部</button>'];
      types.forEach(function (item) {
        var value = String(item.key || "");
        if (!value) return;
        var active = value === state.type;
        chips.push(
          '<button class="tz-chip' + (active ? " is-active" : "") + '" type="button" data-type="' + esc(value) + '" aria-pressed="' + (active ? "true" : "false") + '">' +
          esc(item.label || value) + ' <span class="archive-chip-count">' + esc(item.count) + "</span></button>"
        );
      });
      refs.types.innerHTML = chips.join("");
    }
  }

  function activeFilterText(data) {
    var parts = [];
    if (state.season) {
      var seasonHit = (data.facets && data.facets.seasons || []).filter(function (item) { return item.key === state.season; })[0];
      parts.push("赛季 " + (seasonHit ? seasonHit.label : state.season));
    }
    if (state.type) {
      var typeHit = (data.facets && data.facets.types || []).filter(function (item) { return item.key === state.type; })[0];
      parts.push("类型 " + (typeHit ? typeHit.label : state.type));
    }
    if (state.track) parts.push("赛道 " + state.track);
    if (state.q) parts.push("关键词「" + state.q + "」");
    if (state.race) {
      var raceHit = (data.items || [])[0];
      parts.push("场次 " + (raceHit && raceHit.raceTitle ? raceHit.raceTitle : state.race));
    }
    return parts;
  }

  function renderSummary(data) {
    if (!refs.summary) return;
    var filtered = Number(data.filtered) || 0;
    var total = Number(data.total) || 0;
    var parts = activeFilterText(data);
    var html = "<span>共 <b>" + fmtNum(total) + "</b> 条档案</span>";
    if (filtered !== total) html += "<span>当前筛选 <b>" + fmtNum(filtered) + "</b> 条</span>";
    if (parts.length) html += "<span>筛选条件：" + esc(parts.join(" · ")) + "</span>";
    else html += "<span>未设置筛选条件</span>";
    if (data.generatedAt) html += '<span class="archive-muted">接口返回 ' + esc(fmtDateTime(data.generatedAt)) + "</span>";
    refs.summary.innerHTML = html;
  }

  
  function clausesText(clauses) {
    var list = Array.isArray(clauses) ? clauses.filter(Boolean) : [];
    if (!list.length) return "";
    return "第 " + list.join("、") + " 条";
  }

  function badgeClass(item) {
    if (item.type === "level-3" || item.type === "dsq") return "tz-badge tz-badge--red tz-badge--dot";
    return "tz-badge tz-badge--gold tz-badge--dot";
  }

  function detailHtml(item, index) {
    var detail = item.detail || {};
    var blocks = [];
    if (detail.facts) blocks.push("<section><h3>一、事故事实</h3><p>" + esc(detail.facts) + "</p></section>");
    if (detail.liability) blocks.push("<section><h3>二、事故责任认定</h3><p>" + esc(detail.liability) + "</p></section>");
    if (detail.reasons) blocks.push("<section><h3>四、从轻判罚理由</h3><p>" + esc(detail.reasons) + "</p></section>");
    if (detail.appealNote) blocks.push("<section><h3>五、决定执行与申诉</h3><p>" + esc(detail.appealNote) + "</p></section>");
    if (!blocks.length && item.reason) blocks.push("<section><h3>判罚理由</h3><p>" + esc(item.reason) + "</p></section>");

    var meta = [];
    if (detail.penId || item.id) meta.push("编号 " + esc(detail.penId || item.id));
    if (detail.incId) meta.push("事故编号 " + esc(detail.incId));
    if (item.typeLabel) meta.push("类型 " + esc(item.typeLabel));
    if (item.matchNote) meta.push("场次匹配 " + esc(item.matchNote));
    if (detail.location) meta.push("位置 " + esc(detail.location));
    if (detail.raceTime) meta.push("比赛时间 " + esc(detail.raceTime));
    if (detail.complainant) meta.push("举报人 " + esc(detail.complainant));
    if (item.source) meta.push("来源文件 " + esc(item.source));
    if (item.originLabel) meta.push("来源 " + esc(item.originLabel));
    if (detail.pages) meta.push("决定书 " + esc(detail.pages) + " 页");

    var actions = [];
    if (item.raceId) {
      actions.push('<a class="tz-btn-ghost tz-btn--sm" href="race.html?id=' + encodeURIComponent(item.raceId) + '">查看比赛详情</a>');
      actions.push('<a class="tz-btn-ghost tz-btn--sm" href="provenance.html?race=' + encodeURIComponent(item.raceId) + '">本场成绩溯源</a>');
    }
    actions.push('<a class="tz-btn-ghost tz-btn--sm" href="penalties.html">判罚公示</a>');

    return '<tr class="archive-detail-row" id="pen-detail-' + index + '" hidden>' +
      '<td colspan="10" class="archive-detail-cell">' +
        '<div class="archive-detail">' +
          '<div class="archive-detail-meta">' + meta.map(function (text) { return "<span>" + text + "</span>"; }).join("") + "</div>" +
          blocks.join("") +
          '<div class="archive-detail-actions">' + actions.join("") + "</div>" +
          '<p class="archive-muted">判定人：' + (item.steward ? esc(item.steward) : "数据未记录") +
          " · 公示时间：" + (item.publishedAt ? esc(fmtDay(item.publishedAt)) + "（" + esc(item.publishedLabel || "记录时间") + "）" : "数据未记录") +
          "</p>" +
        "</div>" +
      "</td>" +
    "</tr>";
  }

  function cell(label, inner, className) {
    return '<td data-label="' + esc(label) + '"' + (className ? ' class="' + className + '"' : "") + ">" +
      '<span class="archive-cell">' + inner + "</span></td>";
  }

  function rowHtml(item, index) {
    var clauses = clausesText(item.clauses);
    var raceCell;
    if (item.raceId) {
      raceCell = '<a class="archive-link" href="race.html?id=' + encodeURIComponent(item.raceId) + '">' + esc(item.raceTitle || item.raceId) + "</a>" +
        "<br>" + '<span class="archive-muted">' + esc(fmtDay(item.date)) + (item.seasonName ? " · " + esc(item.seasonName) : "") + "</span>";
    } else {
      raceCell = '<span class="archive-muted">未关联场次</span>' +
        (item.track ? "<br>" + '<span class="archive-muted">' + esc(item.track) + "</span>" : "");
    }
    var teamCell = item.team ? esc(item.team) : '<span class="archive-muted" title="成绩数据未记录车队">—</span>';
    var stewardCell = item.steward ? esc(item.steward) : '<span class="archive-muted" title="本库未记录署名判定人">未记录</span>';
    var publishedCell = item.publishedAt
      ? '<span class="archive-cell-date">' + esc(fmtDay(item.publishedAt)) + "</span><br>" +
        '<span class="archive-muted">' + esc(item.publishedLabel || "") + "</span>"
      : '<span class="archive-muted">未记录</span>';
    var linkCell = item.raceId
      ? '<a class="archive-link" href="race.html?id=' + encodeURIComponent(item.raceId) + '">比赛详情</a>'
      : '<span class="archive-muted">未关联</span>';

    return '<tr class="archive-row" data-open="' + index + '">' +
      cell("日期",
        '<button class="archive-expand" type="button" aria-expanded="false" aria-controls="pen-detail-' + index + '" aria-label="展开判罚原文" data-open="' + index + '">' + ICONS.expand + "</button>" +
        (item.date ? esc(fmtDay(item.date)) : '<span class="archive-muted">—</span>'),
        "archive-cell-date") +
      cell("场次", raceCell, "archive-cell-race") +
      cell("车手", item.driver ? esc(item.driver) : '<span class="archive-muted">—</span>', "archive-cell-driver") +
      cell("车队", teamCell) +
      cell("判罚类型", '<span class="' + badgeClass(item) + '">' + esc(item.typeLabel || item.type || "—") + "</span>", "archive-cell-penalty") +
      cell("依据条款", clauses ? esc(clauses) : '<span class="archive-muted">—</span>', "archive-cell-clause") +
      cell("罚则", item.penalty ? '<span title="' + esc(item.penalty) + '">' + esc(item.penalty) + "</span>" : '<span class="archive-muted">—</span>') +
      cell("判定人", stewardCell) +
      cell("公示时间", publishedCell) +
      cell("关联比赛", linkCell, "archive-cell-link") +
    "</tr>" + detailHtml(item, index);
  }

  function syncScrollHint() {
    if (!refs.scrollHint) return;
    var wrap = refs.rows.closest(".tz-table-wrap");
    var scrollable = wrap ? wrap.scrollWidth > wrap.clientWidth + 4 : false;
    refs.scrollHint.hidden = !scrollable;
  }

  function renderTable(data) {
    var items = Array.isArray(data.items) ? data.items : [];
    var total = Number(data.total) || 0;
    var filtered = Number(data.filtered) || 0;

    if (refs.tableCount) refs.tableCount.textContent = fmtNum(filtered) + " / " + fmtNum(total) + " 条";
    if (refs.tableDesc) {
      refs.tableDesc.textContent = items.length
        ? "按日期倒序排列，共 " + filtered + " 条；点击行首箭头展开决定书全文。"
        : "当前筛选条件下没有记录。";
    }
    if (refs.tableCaption) {
      refs.tableCaption.textContent = "判罚档案 · 当前 " + filtered + " 条 · 数据源：场次判罚录入 + 已发布判罚决定书";
    }
    if (refs.panelBadge) refs.panelBadge.textContent = fmtNum(filtered) + " 条";
    setText(refs.heroTotal, fmtNum(total));
    if (refs.heroRaces) {
      var races = {};
      (data.items || []).forEach(function (item) { if (item.raceId) races[item.raceId] = 1; });
      refs.heroRaces.textContent = String(Object.keys(races).length || (data.global && data.global.races) || 0);
    }

    var stats = data.stats || {};
    if (refs.statTotal) {
      refs.statTotal.innerHTML = fmtNum(stats.total) + '<span class="tz-stat-unit">条</span>';
    }
    if (refs.statNote) {
      refs.statNote.textContent = "全部档案 " + fmtNum(data.total) + " 条 · 覆盖场次 " + fmtNum((data.global && data.global.races) || 0) + " 场";
    }
    renderBars(refs.barsType, stats.byType || [], "当前筛选下没有类型分布");
    renderBars(refs.barsSeason, stats.bySeason || [], "当前筛选下没有赛季分布");

    if (!items.length) {
      refs.rows.innerHTML = "";
      syncScrollHint();
      renderEmpty(data);
      return;
    }
    hideState();
    refs.rows.innerHTML = items.map(rowHtml).join("");
    syncScrollHint();
  }

  
  function hideState() {
    if (!refs.stateBox) return;
    refs.stateBox.hidden = true;
    refs.stateBox.innerHTML = "";
  }

  function showLoading() {
    if (!refs.stateBox) return;
    refs.stateBox.hidden = false;
    refs.stateBox.innerHTML =
      '<div class="archive-loading">' +
        '<span class="tz-loader-dots" role="status" aria-label="正在加载"><i></i><i></i><i></i></span>' +
        "<span>正在读取判罚档案…</span>" +
      "</div>";
  }

  function renderEmpty(data) {
    if (!refs.stateBox) return;
    var filters = activeFilterText(data || {});
    var desc = filters.length
      ? "当前条件：" + filters.join(" · ") + "。可以清除筛选后重新查看全部档案。"
      : "站内还没有可公开的判罚记录；后台录入判罚或发布决定书后会自动出现在这里。";
    refs.stateBox.hidden = false;
    refs.stateBox.innerHTML =
      '<div class="tz-empty">' +
        '<span class="tz-empty-icon">' + ICONS.empty + "</span>" +
        '<h3 class="tz-empty-title">没有符合条件的判罚记录</h3>' +
        '<p class="tz-empty-desc">' + esc(desc) + "</p>" +
        '<div class="tz-empty-actions">' +
          '<button class="tz-btn-ghost" type="button" data-action="reset">清除筛选</button>' +
          '<a class="tz-btn-ghost" href="penalties.html">查看判罚公示</a>' +
        "</div>" +
      "</div>";
  }

  function renderError(error) {
    if (!refs.stateBox) return;
    refs.rows.innerHTML = "";
    refs.stateBox.hidden = false;
    refs.stateBox.innerHTML =
      '<div class="tz-alert tz-alert--danger" role="alert">' +
        '<span class="tz-alert-icon">' + ICONS.error + "</span>" +
        '<div class="tz-alert-body">' +
          '<p class="tz-alert-title">判罚数据加载失败</p>' +
          '<p class="tz-alert-desc">' + esc(error && error.message ? error.message : "未知错误") +
            "。请检查网络或稍后重试；接口地址为 <code class=\"archive-mono\">/api/penalties</code>。</p>" +
          '<div class="archive-state-actions"><button class="tz-btn-ghost tz-btn--sm" type="button" data-action="retry">重新加载</button></div>' +
        "</div>" +
      "</div>";
    if (refs.tableCount) refs.tableCount.textContent = "加载失败";
    if (refs.panelBadge) refs.panelBadge.textContent = "加载失败";
    if (refs.summary) refs.summary.textContent = "接口请求失败，筛选条件未生效。";
  }

  
  function load() {
    var seq = ++requestSeq;
    showLoading();
    writeUrl();
    var query = buildQuery();
    fetch(ENDPOINT + (query ? "?" + query : ""), { headers: { Accept: "application/json" } })
      .then(function (response) {
        if (!response.ok) throw new Error("接口返回 HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        if (seq !== requestSeq) return;
        if (!data || data.ok === false) throw new Error((data && data.error) || "接口返回异常");
        lastData = data;
        renderFacets(data);
        renderSummary(data);
        renderTable(data);
      })
      .catch(function (error) {
        if (seq !== requestSeq) return;
        renderError(error);
      });
  }

  
  function setState(patch) {
    Object.keys(patch).forEach(function (key) { state[key] = patch[key]; });
    load();
  }

  function resetAll() {
    state.season = "";
    state.type = "";
    state.track = "";
    state.q = "";
    state.race = "";
    if (refs.q) refs.q.value = "";
    if (refs.season) refs.season.value = "";
    if (refs.track) refs.track.value = "";
    load();
  }

  if (refs.q) {
    refs.q.addEventListener("input", function () {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () { setState({ q: refs.q.value }); }, 220);
    });
  }
  if (refs.season) refs.season.addEventListener("change", function () { setState({ season: refs.season.value }); });
  if (refs.track) refs.track.addEventListener("change", function () { setState({ track: refs.track.value }); });
  if (refs.types) {
    refs.types.addEventListener("click", function (event) {
      var chip = event.target.closest("[data-type]");
      if (!chip) return;
      setState({ type: chip.getAttribute("data-type") || "" });
    });
  }
  if (refs.reset) refs.reset.addEventListener("click", resetAll);
  if (refs.stateBox) {
    refs.stateBox.addEventListener("click", function (event) {
      var action = event.target.closest("[data-action]");
      if (!action) return;
      var kind = action.getAttribute("data-action");
      if (kind === "reset") resetAll();
      if (kind === "retry") load();
    });
  }
  if (refs.rows) {
    refs.rows.addEventListener("click", function (event) {
      if (event.target.closest("a") && !event.target.closest(".archive-expand")) return;
      var row = event.target.closest("tr[data-open]");
      if (!row) return;
      event.preventDefault();
      var index = row.getAttribute("data-open");
      var detail = document.getElementById("pen-detail-" + index);
      var button = row.querySelector(".archive-expand");
      if (!detail) return;
      var open = detail.hidden !== true;
      detail.hidden = open;
      if (button) {
        button.setAttribute("aria-expanded", open ? "false" : "true");
        button.textContent = open ? ICONS.expand : ICONS.expandOpen;
      }
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
    var tag = (event.target && event.target.tagName || "");
    if (tag === "input" || tag === "textarea" || tag === "select" || (event.target && event.target.isContentEditable)) return;
    if (!refs.q) return;
    event.preventDefault();
    refs.q.focus();
  });

  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(syncScrollHint, 180);
  });

  readUrl();
  if (refs.q && state.q) refs.q.value = state.q;
  load();
})();
