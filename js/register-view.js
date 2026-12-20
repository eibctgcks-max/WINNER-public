




(function () {
  "use strict";

  var form = document.getElementById("registration-form");
  if (!form) return;

  
  var STATUS_TEXT = { pending: "待审核", approved: "已通过", waitlisted: "候补中", rejected: "已驳回", cancelled: "已取消" };
  var RACE_STATUS_TEXT = {
    open: "报名开放",
    soon: "即将开赛",
    racing: "比赛中",
    pending: "席位确认",
    finished: "已完赛",
    appeal: "赛后申诉",
    final: "待公布",
    draft: "草稿"
  };

  var el = {
    modeNote: document.getElementById("registration-mode-note"),
    raceSelect: document.getElementById("reg-race-id"),
    raceRetry: document.getElementById("reg-race-retry"),
    admission: document.getElementById("reg-admission"),
    lastName: document.getElementById("reg-last-name"),
    firstName: document.getElementById("reg-first-name"),
    steamId: document.getElementById("reg-steam-id"),
    teamName: document.getElementById("reg-team-name"),
    teamOptions: document.getElementById("reg-team-options"),
    carModel: document.getElementById("reg-car-model"),
    carNumber: document.getElementById("reg-car-number"),
    driverCode: document.getElementById("reg-driver-code"),
    submit: document.getElementById("reg-submit"),
    error: document.getElementById("form-error"),
    success: document.getElementById("form-success"),
    successLink: document.getElementById("reg-success-link"),
    mineRefresh: document.getElementById("my-registrations-refresh"),
    mineBody: document.getElementById("my-registrations-body")
  };

  var state = {
    mode: "",
    externalUrl: "",
    allRaces: [],
    races: [],
    teams: [],
    selectedRace: null,
    requestedRaceId: "",
    raceNotice: "",
    noticeRaceId: "",
    scheduleFailed: false,
    submitting: false,
    submitted: false,
    mine: [],
    mineLoading: false,
    mineLoaded: false,
    lastRegistration: null
  };

  

  function esc(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function valueOf(node) {
    return node ? String(node.value || "") : "";
  }

  function fetchJson(url, options) {
    if (!window.fetch) return Promise.resolve({ ok: false, status: 0, data: null });
    return window.fetch(url, options || {}).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { data = null; }
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function authHeaders() {
    try {
      if (window.TZCCAuth && typeof window.TZCCAuth.authHeaders === "function") {
        return window.TZCCAuth.authHeaders() || {};
      }
    } catch (error) {}
    return {};
  }

  function hasToken() {
    try {
      if (window.TZCCAuth && typeof window.TZCCAuth.getToken === "function") {
        return Boolean(window.TZCCAuth.getToken());
      }
      var headers = authHeaders();
      return Boolean(headers.Authorization || headers.authorization);
    } catch (error) {
      return false;
    }
  }

  function withAuth(options) {
    var opts = options || {};
    var headers = { "Content-Type": "application/json" };
    var auth = authHeaders();
    Object.keys(auth).forEach(function (key) { headers[key] = auth[key]; });
    var given = opts.headers || {};
    Object.keys(given).forEach(function (key) { headers[key] = given[key]; });
    opts.headers = headers;
    return opts;
  }

  function openLogin() {
    try {
      if (window.TZCCAuth && typeof window.TZCCAuth.openDialog === "function") {
        window.TZCCAuth.openDialog();
        return;
      }
    } catch (error) {}
    showError("请先登录后再提交报名。登录入口在页面右上角，若未显示请刷新页面。");
  }

  function pad2(value) {
    return value < 10 ? "0" + value : String(value);
  }

  function formatDateTime(iso) {
    var date = new Date(iso);
    if (!iso || isNaN(date.getTime())) return "—";
    return date.getFullYear() + "." + pad2(date.getMonth() + 1) + "." + pad2(date.getDate()) +
      " " + pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  }

  function formatRaceDate(race) {
    var date = String((race && race.date) || "").replace(/-/g, ".");
    var time = String((race && race.time) || "");
    return date + (time ? " " + time : "");
  }

  function formatLapMs(ms) {
    var total = Number(ms);
    if (!isFinite(total) || total <= 0) return "";
    var minutes = Math.floor(total / 60000);
    var seconds = (total % 60000) / 1000;
    return minutes + ":" + (seconds < 10 ? "0" : "") + seconds.toFixed(3);
  }

  function findRace(raceId) {
    for (var i = 0; i < state.allRaces.length; i += 1) {
      if (String(state.allRaces[i].id) === String(raceId)) return state.allRaces[i];
    }
    return null;
  }

  function findMine(raceId) {
    for (var i = 0; i < state.mine.length; i += 1) {
      if (String(state.mine[i].raceId) === String(raceId) &&
          state.mine[i].status !== "rejected" && state.mine[i].status !== "cancelled") {
        return state.mine[i];
      }
    }
    return null;
  }

  
  function parseDeadlineMs(value) {
    var raw = String(value || "").trim();
    if (!raw) return 0;
    var text = raw;
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) text += "T00:00:00";
    else text = text.replace(" ", "T");
    var ms = Date.parse(text);
    return isFinite(ms) ? ms : 0;
  }

  function formatDeadline(value) {
    var ms = parseDeadlineMs(value);
    if (!ms) return "";
    var date = new Date(ms);
    return date.getFullYear() + "." + pad2(date.getMonth() + 1) + "." + pad2(date.getDate()) +
      " " + pad2(date.getHours()) + ":" + pad2(date.getMinutes());
  }

  function regDeadlineText(race) {
    var raw = race && (race.regDeadline || race.registrationDeadline || race.deadline);
    return raw ? formatDeadline(raw) : "";
  }

  function deadlinePassed(race) {
    var ms = parseDeadlineMs(race && (race.regDeadline || race.registrationDeadline || race.deadline));
    return Boolean(ms && Date.now() > ms);
  }

  function raceCapacity(race) {
    var number = Number(race && race.capacity);
    return isFinite(number) && number > 0 ? Math.floor(number) : 0;
  }

  function raceSeatCount(race) {
    var number = Number(race && race.registeredCount);
    return isFinite(number) && number > 0 ? Math.floor(number) : 0;
  }

  function raceWaitlistCount(race) {
    var number = Number(race && race.waitlistCount);
    return isFinite(number) && number > 0 ? Math.floor(number) : 0;
  }

  function raceWaitlistEnabled(race) {
    return !(race && race.waitlistEnabled === false);
  }

  function statusBadge(status) {
    var text = STATUS_TEXT[status] || status || "未知状态";
    var cls = "is-unknown";
    if (status === "pending") cls = "is-pending";
    else if (status === "approved") cls = "is-approved";
    else if (status === "waitlisted") cls = "is-pending";
    else if (status === "rejected" || status === "cancelled") cls = "is-rejected";
    return '<span class="reg-badge ' + cls + '">' + esc(text) + "</span>";
  }

  

  function loadConfig() {
    return fetchJson("/api/registration-config", { cache: "no-store" })
      .then(function (res) {
        if (res.ok && res.data) {
          state.mode = res.data.mode === "local" || res.data.mode === "both" ? res.data.mode : "external";
          state.externalUrl = String(res.data.url || "");
          return;
        }
        state.mode = "external";
      })
      .catch(function () {
        state.mode = "external";
        try {
          var store = window.TZCCPageContentStore;
          var content = store && typeof store.load === "function" ? store.load() : null;
          if (content && content.site) {
            state.mode = content.site.registrationMode === "local" || content.site.registrationMode === "both"
              ? content.site.registrationMode : "external";
            state.externalUrl = String(content.site.externalUrl || "");
          }
        } catch (error) {}
      });
  }

  function renderMode() {
    if (!el.modeNote) return;
    var local = state.mode === "local" || state.mode === "both";
    var external = state.mode === "external" || state.mode === "both";
    var html = "";
    if (local) {
      html += '<p class="reg-mode-line"><span class="reg-mode-tag is-local">站内报名</span>' +
        "在 WINNER 站内直接提交报名，由组委会审核席位。</p>";
    }
    if (external) {
      html += '<p class="reg-mode-line"><span class="reg-mode-tag is-external">站外报名</span>';
      if (state.externalUrl) {
        html += '外部报名平台：<a href="' + esc(state.externalUrl) + '" target="_blank" rel="noopener">' +
          esc(state.externalUrl) + "</a>。站内表单作为兜底仍可提交。";
      } else {
        html += "外部报名地址暂不可用，请使用下方站内表单提交。";
      }
      html += "</p>";
    }
    if (!html) {
      html = '<p class="reg-mode-line">报名方式未配置，请使用下方站内表单提交。</p>';
    }
    el.modeNote.innerHTML = html;
  }

  

  function compareRaces(a, b) {
    var dateDiff = String(a.date || "").localeCompare(String(b.date || ""));
    if (dateDiff !== 0) return dateDiff;
    var timeDiff = String(a.time || "").localeCompare(String(b.time || ""));
    if (timeDiff !== 0) return timeDiff;
    return String(a.title || "").localeCompare(String(b.title || ""));
  }

  function applySchedule(list) {
    state.scheduleFailed = false;
    state.allRaces = list.filter(function (race) { return race && race.id; });
    state.races = state.allRaces.filter(function (race) {
      return race.status === "open" || race.status === "soon";
    }).sort(compareRaces);
  }

  function loadSchedule() {
    return fetchJson("/api/schedule?view=summary", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok || !Array.isArray(res.data)) throw new Error("schedule request failed");
        applySchedule(res.data);
      })
      .catch(function () {
        var fallback = [];
        try {
          if (window.TZCCScheduleStore && typeof window.TZCCScheduleStore.load === "function") {
            fallback = window.TZCCScheduleStore.load() || [];
          }
        } catch (error) { fallback = []; }
        if (Array.isArray(fallback) && fallback.length) {
          applySchedule(fallback);
          return;
        }
        state.scheduleFailed = true;
        state.allRaces = [];
        state.races = [];
      });
  }

  function raceOptionLabel(race) {
    var parts = [formatRaceDate(race), String(race.title || race.id || "")];
    if (race.track) parts.push(String(race.track));
    var capacity = raceCapacity(race);
    if (capacity) {
      var seats = raceSeatCount(race);
      parts.push("名额 " + seats + "/" + capacity + (seats >= capacity ? " 已满" : ""));
    }
    if (deadlinePassed(race)) parts.push("报名已截止");
    return parts.filter(function (part) { return part; }).join(" · ");
  }

  function renderRaceOptions() {
    var select = el.raceSelect;
    if (!select) return;

    if (state.scheduleFailed) {
      select.disabled = true;
      select.innerHTML = '<option value="">赛程加载失败</option>';
      if (el.raceRetry) el.raceRetry.hidden = false;
      state.selectedRace = null;
      renderAdmission(null);
      updateSubmitState();
      return;
    }

    if (!state.races.length) {
      select.disabled = true;
      select.innerHTML = '<option value="">暂无可报名场次</option>';
      if (el.raceRetry) el.raceRetry.hidden = true;
      state.selectedRace = null;
      renderAdmission(null);
      updateSubmitState();
      return;
    }

    var html = '<option value="">请选择报名场次</option>';
    state.races.forEach(function (race) {
      html += '<option value="' + esc(race.id) + '">' + esc(raceOptionLabel(race)) + "</option>";
    });
    select.innerHTML = html;
    select.disabled = false;
    if (el.raceRetry) el.raceRetry.hidden = true;

    if (state.requestedRaceId) {
      var wanted = String(state.requestedRaceId);
      var matched = false;
      for (var i = 0; i < state.races.length; i += 1) {
        if (String(state.races[i].id) === wanted) { matched = true; break; }
      }
      if (matched) {
        select.value = state.requestedRaceId;
        state.raceNotice = "";
      } else {
        var known = findRace(state.requestedRaceId);
        state.noticeRaceId = known ? String(known.id || "") : "";
        state.raceNotice = known
          ? (known.status === "racing"
            ? "该场次已进入比赛（" + (known.statusText || "比赛中") + "），报名已关闭。"
            : "你选择的场次当前状态为「" + (known.statusText || RACE_STATUS_TEXT[known.status] || known.status || "未知") +
              "」，不在报名开放范围，请重新选择。")
          : "未找到你选择的场次，请从下方重新选择。";
      }
      state.requestedRaceId = "";
    }

    syncSelectedRace();
  }

  function syncSelectedRace() {
    var raceId = valueOf(el.raceSelect);
    state.selectedRace = null;
    if (raceId) {
      for (var i = 0; i < state.races.length; i += 1) {
        if (String(state.races[i].id) === String(raceId)) { state.selectedRace = state.races[i]; break; }
      }
    }
    renderAdmission(state.selectedRace);
    updateSubmitState();
    if (!state.submitted) clearError();
  }

  function renderAdmission(race) {
    if (!el.admission) return;
    if (!race) {
      var message;
      if (state.scheduleFailed) {
        message = "赛程加载失败，无法确认可报名场次。请点击「重新加载赛程」重试。";
      } else if (state.raceNotice) {
        message = state.raceNotice;
      } else if (!state.races.length) {
        message = "当前没有开放报名的场次（仅显示「报名开放 / 即将开赛」）。可前往赛程查看全部场次。";
      } else {
        message = "请选择场次后查看该场的准入门槛。";
      }
      var noticeLink = state.noticeRaceId
        ? ' <a class="reg-notice-link" href="race.html?id=' + encodeURIComponent(state.noticeRaceId) + '">查看这场比赛 →</a>'
        : "";
      el.admission.innerHTML = '<p class="reg-admission-note">' + esc(message) + noticeLink + "</p>";
      return;
    }

    var html = '<div class="reg-admission-head">' +
      '<span class="reg-admission-tag">' + esc(race.statusText || RACE_STATUS_TEXT[race.status] || race.status || "场次") + "</span>" +
      '<p class="reg-admission-title">' + esc(race.title || race.id) + "</p>" +
      "</div>";

    var meta = [formatRaceDate(race), race.track, race.group, race.format]
      .filter(function (part) { return part; })
      .join(" · ");
    if (meta) html += '<p class="reg-admission-meta">' + esc(meta) + "</p>";

    
    var capacity = raceCapacity(race);
    var seats = raceSeatCount(race);
    var waiting = raceWaitlistCount(race);
    if (capacity) {
      var seatText = "名额 " + seats + "/" + capacity;
      if (seats >= capacity) {
        seatText += raceWaitlistEnabled(race)
          ? " · 已满，提交后进入候补队列（当前第 " + (waiting + 1) + " 位）"
          : " · 已满，本场不设候补";
      } else {
        seatText += " · 余 " + (capacity - seats) + " 个正选名额";
      }
      if (waiting) seatText += " · 候补 " + waiting + " 人";
      html += '<p class="reg-admission-meta"><strong>' + esc(seatText) + "</strong></p>";
    }

    var deadlineText = regDeadlineText(race);
    if (deadlineText) {
      html += '<p class="reg-admission-meta">报名截止：' + esc(deadlineText) +
        (deadlinePassed(race) ? " · <strong>已截止</strong>" : "") + "</p>";
    }

    var admission = race.admission && typeof race.admission === "object" ? race.admission : {};
    var conditions = [];
    if (Number(admission.lapPercent) > 0) {
      var reference = formatLapMs(race.bestReferenceMs);
      conditions.push("圈速 ≤ " + Number(admission.lapPercent) + "%" +
        (reference ? "（该场参考圈速 " + reference + "）" : "（以该场参考圈速为基准）"));
    }
    if (Number(admission.minTestScore) > 0) {
      conditions.push("车手测试分 ≥ " + Number(admission.minTestScore));
    }
    if (Number(admission.minLicensePoints) > 0) {
      conditions.push("驾照分 ≥ " + Number(admission.minLicensePoints));
    }

    if (conditions.length) {
      html += '<ul class="reg-conditions">';
      conditions.forEach(function (item) {
        html += '<li><span class="reg-check" aria-hidden="true">✓</span><span>' + esc(item) + "</span></li>";
      });
      html += "</ul>";
      html += '<p class="reg-admission-note">系统会在提交时自动校验以上条件，未达标将被拒绝。</p>';
    } else {
      html += '<p class="reg-admission-note">该场次未设置额外准入门槛，提交后由组委会审核席位。</p>';
    }

    if (deadlinePassed(race)) {
      html += '<p class="reg-admission-note"><strong>本场报名已截止</strong>，如已提交请到「我的报名」查看状态。</p>';
    } else if (capacity && seats >= capacity) {
      html += raceWaitlistEnabled(race)
        ? '<p class="reg-admission-note">正选名额已满：现在提交将自动进入候补队列，名额释放后按顺序自动升级。</p>'
        : '<p class="reg-admission-note">正选名额已满，本场不设候补队列。</p>';
    }

    var mine = findMine(race.id);
    if (mine) {
      var mineText = statusBadge(mine.status);
      if (mine.status === "waitlisted") {
        mineText += "（第 " + (Number(mine.waitlistPosition) || "—") + " 位）";
      }
      html += '<p class="reg-admission-personal">你已报名该场次，当前状态 ' + mineText + "</p>";
    }

    el.admission.innerHTML = html;
  }

  

  function loadTeams() {
    return fetchJson("/api/teams", { cache: "no-store" })
      .then(function (res) {
        if (!res.ok || !Array.isArray(res.data)) throw new Error("teams request failed");
        state.teams = res.data;
      })
      .catch(function () {
        try {
          state.teams = window.TZCCTeamStore && typeof window.TZCCTeamStore.load === "function"
            ? window.TZCCTeamStore.load() || [] : [];
        } catch (error) { state.teams = []; }
      });
  }

  function fillTeams() {
    if (!el.teamOptions) return;
    var seen = {};
    el.teamOptions.innerHTML = state.teams.map(function (team) {
      var name = String((team && team.name) || "").trim();
      if (!name || seen[name]) return "";
      seen[name] = true;
      return '<option value="' + esc(name) + '"></option>';
    }).join("");
  }

  

  function renderMineLoggedOut(message) {
    if (el.mineRefresh) el.mineRefresh.hidden = true;
    if (!el.mineBody) return;
    el.mineBody.innerHTML = '<div class="reg-mine-empty">' +
      "<p>" + esc(message || "登录后可查看你在本站提交的报名与审核状态。") + "</p>" +
      '<button class="button primary" type="button" data-auth="open">登录查看</button>' +
      "</div>";
  }

  function renderMineLoading() {
    if (el.mineRefresh) el.mineRefresh.hidden = true;
    if (el.mineBody) el.mineBody.innerHTML = '<p class="reg-mine-loading">正在读取我的报名…</p>';
  }

  function renderMineError() {
    if (el.mineRefresh) el.mineRefresh.hidden = false;
    if (!el.mineBody) return;
    el.mineBody.innerHTML = '<div class="reg-mine-empty"><p>报名记录读取失败，请稍后点击「刷新」重试。</p></div>';
  }

  function renderMineList() {
    if (el.mineRefresh) el.mineRefresh.hidden = false;
    if (!el.mineBody) return;
    var list = state.mine.slice().sort(function (a, b) {
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
    if (!list.length) {
      el.mineBody.innerHTML = '<div class="reg-mine-empty">' +
        "<p>还没有报名记录。</p>" +
        '<p class="reg-mine-hint">选择上方场次，提交你的第一场报名。</p>' +
        "</div>";
      return;
    }
    var html = '<ul class="reg-list">';
    list.forEach(function (item) {
      var race = findRace(item.raceId);
      var title = race ? race.title : (item.raceId || "未知场次");
      var meta = [];
      if (race && race.date) meta.push(formatRaceDate(race));
      if (item.teamName) meta.push(item.teamName);
      if (item.carNumber) meta.push("#" + item.carNumber);
      if (item.status === "waitlisted") {
        meta.push("候补第 " + (Number(item.waitlistPosition) || "—") + " 位");
      } else if (item.status === "approved") {
        meta.push("正选");
      } else if (item.status === "pending") {
        meta.push("正选待审核");
      }
      html += '<li class="reg-item">' +
        '<div class="reg-item-main">' +
        '<p class="reg-item-title">' + esc(title) + "</p>" +
        (meta.length ? '<p class="reg-item-meta">' + esc(meta.join(" · ")) + "</p>" : "") +
        "</div>" +
        statusBadge(item.status) +
        '<time class="reg-item-time" datetime="' + esc(item.createdAt || "") + '">提交于 ' +
        esc(formatDateTime(item.createdAt)) + "</time>" +
        "</li>";
    });
    html += "</ul>";
    el.mineBody.innerHTML = html;
  }

  function loadMine(force) {
    if (state.mineLoading) return Promise.resolve();
    if (!hasToken()) {
      state.mine = [];
      state.mineLoaded = true;
      renderMineLoggedOut();
      return Promise.resolve();
    }
    if (state.mineLoaded && !force) return Promise.resolve();
    state.mineLoading = true;
    renderMineLoading();
    return fetchJson("/api/me/registrations", withAuth({ cache: "no-store" }))
      .then(function (res) {
        state.mineLoading = false;
        if (res.status === 401) {
          state.mine = [];
          renderMineLoggedOut("登录状态已失效，请重新登录后查看报名。");
          return;
        }
        if (!res.ok || !Array.isArray(res.data)) {
          renderMineError();
          return;
        }
        state.mine = res.data;
        state.mineLoaded = true;
        renderMineList();
        if (state.selectedRace) renderAdmission(state.selectedRace);
      })
      .catch(function () {
        state.mineLoading = false;
        renderMineError();
      });
  }

  

  function clearError() {
    if (!el.error) return;
    el.error.hidden = true;
    el.error.textContent = "";
  }

  function showError(message) {
    if (!el.error) return;
    el.error.textContent = message;
    el.error.hidden = false;
    if (el.success) el.success.hidden = true;
    try { el.error.scrollIntoView({ block: "nearest" }); } catch (error) {}
  }

  function updateSubmitState() {
    if (!el.submit) return;
    if (state.submitted) {
      el.submit.disabled = true;
      el.submit.textContent = state.lastRegistration && state.lastRegistration.status === "waitlisted"
        ? "已提交，候补中"
        : "已提交，等待审核";
      return;
    }
    if (state.submitting) {
      el.submit.disabled = true;
      el.submit.textContent = "提交中…";
      return;
    }
    if (state.scheduleFailed) {
      el.submit.disabled = true;
      el.submit.textContent = "赛程加载失败";
      return;
    }
    if (!state.races.length) {
      el.submit.disabled = true;
      el.submit.textContent = "暂无可报名场次";
      return;
    }
    var race = state.selectedRace;
    if (race && deadlinePassed(race)) {
      el.submit.disabled = true;
      el.submit.textContent = "报名已截止";
      return;
    }
    if (race && raceCapacity(race) && raceSeatCount(race) >= raceCapacity(race)) {
      if (raceWaitlistEnabled(race)) {
        el.submit.disabled = false;
        el.submit.textContent = "加入候补（第 " + (raceWaitlistCount(race) + 1) + " 位）";
      } else {
        el.submit.disabled = true;
        el.submit.textContent = "名额已满";
      }
      return;
    }
    el.submit.disabled = false;
    el.submit.textContent = "提交报名";
  }

  function collect() {
    return {
      raceId: valueOf(el.raceSelect),
      lastName: valueOf(el.lastName),
      firstName: valueOf(el.firstName),
      steamId: valueOf(el.steamId),
      teamName: valueOf(el.teamName),
      carModel: valueOf(el.carModel),
      carNumber: valueOf(el.carNumber),
      driverCode: valueOf(el.driverCode).toUpperCase()
    };
  }

  function validate(payload) {
    if (!payload.raceId) return "请选择报名场次。";
    if (!payload.lastName || !payload.firstName) return "请填写姓和名。";
    if (payload.steamId && !/^\d{7,20}$/.test(payload.steamId)) {
      return "Steam ID 格式不正确，请填写 6–20 位纯数字。";
    }
    if (payload.driverCode && !/^[A-Z]{2,3}$/.test(payload.driverCode)) {
      return "车手代码必须为三位大写英文字母。";
    }
    if (payload.carNumber && payload.carNumber.length >= 4) {
      return "车号最多 3 位字符。";
    }
    return "";
  }

  function onSuccess(registration) {
    state.submitted = true;
    state.submitting = false;
    state.lastRegistration = registration || null;
    clearError();
    if (registration) {
      var updated = false;
      for (var i = 0; i < state.mine.length; i += 1) {
        if (String(state.mine[i].id) === String(registration.id)) {
          state.mine[i] = registration;
          updated = true;
          break;
        }
      }
      if (!updated) state.mine.push(registration);
      state.mineLoaded = true;
      renderMineList();
    }
    if (el.success) {
      if (registration && registration.status === "waitlisted") {
        var position = Number(registration.waitlistPosition) || 0;
        el.success.textContent = "已进入候补队列" + (position ? "，当前第 " + position + " 位" : "") +
          "。正选名额释放后系统会自动升级，最新状态可在「我的报名」查看。";
      } else if (registration && registration.status === "approved") {
        el.success.textContent = "报名已通过，已获得正选席位。可在「我的报名」查看详情。";
      } else {
        el.success.textContent = "报名已提交，当前为正选待审核。审核进度可在「我的报名」中查看。";
      }
      el.success.hidden = false;
    }
    if (registration && state.selectedRace) {
      if (registration.status === "waitlisted") {
        state.selectedRace.waitlistCount = raceWaitlistCount(state.selectedRace) + 1;
      } else {
        state.selectedRace.registeredCount = raceSeatCount(state.selectedRace) + 1;
      }
      renderAdmission(state.selectedRace);
    }
    if (el.successLink) el.successLink.hidden = false;
    updateSubmitState();
    loadMine(true);
    try { if (el.success) el.success.scrollIntoView({ block: "nearest" }); } catch (error) {}
  }

  function onSubmit() {
    if (state.submitting || state.submitted) return;
    clearError();
    var payload = collect();

    if (!hasToken()) {
      showError("请先登录后再提交报名。");
      openLogin();
      return;
    }

    var problem = validate(payload);
    if (problem) {
      showError(problem);
      return;
    }

    state.submitting = true;
    updateSubmitState();

    fetchJson("/api/registrations", withAuth({
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }))
      .then(function (res) {
        state.submitting = false;
        var data = res && res.data;

        if (res.ok && data && data.ok !== false) {
          onSuccess(data.registration || null);
          return;
        }
        if (res.status === 401) {
          showError("登录状态已失效，请重新登录后再提交。");
          openLogin();
          updateSubmitState();
          return;
        }
        if (res.status === 409) {
          showError((data && data.error) || "你已报名该场比赛，请勿重复提交。");
          updateSubmitState();
          return;
        }
        if (res.status === 403) {
          showError((data && data.error) || "未通过准入校验，无法报名该场次。");
          updateSubmitState();
          return;
        }
        if (res.status === 400) {
          showError((data && data.error) || "报名信息格式有误，请检查后重试。");
          updateSubmitState();
          return;
        }
        showError((data && data.error) ||
          ("报名提交失败（HTTP " + res.status + "），请稍后重试或联系组委会。"));
        updateSubmitState();
      })
      .catch(function () {
        state.submitting = false;
        showError("网络连接失败，报名未提交，请检查网络后重试。");
        updateSubmitState();
      });
  }

  

  function bind() {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      onSubmit();
    });
    if (el.raceSelect) el.raceSelect.addEventListener("change", syncSelectedRace);
    if (el.raceRetry) {
      el.raceRetry.addEventListener("click", function () {
        state.raceNotice = "";
        state.submitted = false;
        renderAdmission(null);
        loadSchedule().then(function () {
          renderRaceOptions();
          if (el.raceSelect) el.raceSelect.focus();
        });
      });
    }
    if (el.mineRefresh) {
      el.mineRefresh.addEventListener("click", function () { loadMine(true); });
    }
    if (el.driverCode) {
      el.driverCode.addEventListener("input", function () {
        this.value = this.value.toUpperCase();
      });
    }
    window.addEventListener("tzcc:auth-changed", function () {
      state.mineLoaded = false;
      loadMine(true);
      if (state.selectedRace) renderAdmission(state.selectedRace);
    });
  }

  function boot() {
    try {
      var params = new URLSearchParams(window.location.search);
      state.requestedRaceId = params.get("race") || params.get("id") || "";
    } catch (error) {
      state.requestedRaceId = "";
    }
    bind();
    Promise.all([loadConfig(), loadSchedule(), loadTeams()]).then(function () {
      renderMode();
      renderRaceOptions();
      fillTeams();
      loadMine();
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
