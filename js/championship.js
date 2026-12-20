




(function () {
  "use strict";

  var T = window.TZCCTools;
  if (!T) return;

  var dom = {
    races: document.getElementById("champ-races"),
    statsOpen: document.getElementById("stat-open"),
    statsMine: document.getElementById("stat-mine"),
    statsPlatform: document.getElementById("stat-platform"),
    mine: document.getElementById("champ-mine"),
    modal: document.getElementById("champ-modal"),
    modalTitle: document.getElementById("champ-modal-title"),
    modalRace: document.getElementById("champ-modal-race"),
    modalError: document.getElementById("champ-modal-error"),
    modalErrorText: document.getElementById("champ-modal-error-text"),
    modalSuccess: document.getElementById("champ-modal-success"),
    modalSuccessText: document.getElementById("champ-success-text"),
    form: document.getElementById("champ-form"),
    submit: document.getElementById("champ-submit"),
    foot: document.getElementById("champ-dialog-foot"),
    successView: document.getElementById("champ-success-view")
  };

  var state = {
    schedule: [],
    registrations: [],
    races: [],
    mine: [],
    user: null,
    loading: true,
    error: "",
    mineState: "loading",
    mineError: "",
    currentRace: null,
    trigger: null,
    pendingRaceId: "",
    pendingTrigger: null,
    submitting: false
  };

  var modal = dom.modal ? new T.Modal(dom.modal, { initialFocus: "#champ-last-name", canClose: function () { return !state.submitting; } }) : null;

  function user() {
    return window.TZCCAuth && typeof window.TZCCAuth.getUser === "function" ? window.TZCCAuth.getUser() : null;
  }

  function token() {
    try {
      return window.localStorage.getItem("tzcc.auth.token") || "";
    } catch (err) {
      return "";
    }
  }

  function authHeaders() {
    var t = token();
    return t ? { Authorization: "Bearer " + t } : {};
  }

  function fetchJson(url, options) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var opts = Object.assign({ cache: "no-store", credentials: "same-origin" }, options || {});
    if (controller) {
      opts.signal = controller.signal;
      window.setTimeout(function () { controller.abort(); }, 12000);
    }
    return window.fetch(url, opts).then(function (res) {
      return res.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (err) { data = null; }
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function raceById(id) {
    for (var i = 0; i < state.schedule.length; i += 1) {
      if (String(state.schedule[i].id) === String(id)) return state.schedule[i];
    }
    return null;
  }

  
  var STATUS_LABELS = {
    pending: "待审核",
    approved: "已通过",
    waitlisted: "候补中",
    rejected: "已驳回",
    cancelled: "已取消"
  };

  function statusLabel(status) {
    return STATUS_LABELS[status] || (T && typeof T.formatStatus === "function" ? T.formatStatus(status) : status) || "未知";
  }

  function isActiveStatus(status) {
    return String(status || "") === "pending" || String(status || "") === "approved";
  }

  function countFor(raceId) {
    return state.registrations.filter(function (reg) {
      return String(reg.raceId) === String(raceId) && isActiveStatus(reg.status);
    }).length;
  }

  function waitlistCountFor(raceId) {
    return state.registrations.filter(function (reg) {
      return String(reg.raceId) === String(raceId) && String(reg.status || "") === "waitlisted";
    }).length;
  }

  function capacityOf(race) {
    var number = Number(race && race.capacity);
    return isFinite(number) && number > 0 ? Math.floor(number) : 0;
  }

  function parseDeadlineMs(value) {
    var raw = String(value || "").trim();
    if (!raw) return 0;
    var text = raw;
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) text += "T23:59:00";
    else text = text.replace(" ", "T");
    var ms = Date.parse(text);
    return isFinite(ms) ? ms : 0;
  }

  function deadlineTextOf(race) {
    var raw = String((race && (race.regDeadline || race.registrationDeadline || race.deadline)) || "").trim();
    if (!raw) return "";
    var ms = parseDeadlineMs(raw);
    if (!ms) return raw;
    var date = new Date(ms);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return date.getFullYear() + "." + pad(date.getMonth() + 1) + "." + pad(date.getDate()) +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function deadlineRelativeText(race) {
    var raw = String((race && (race.regDeadline || race.registrationDeadline || race.deadline)) || "").trim();
    if (!raw || !T || typeof T.formatRelativeDeadline !== "function") return "";
    try {
      return T.formatRelativeDeadline(raw.slice(0, 7));
    } catch (err) {
      return "";
    }
  }

  function myRegistrationFor(raceId) {
    for (var i = 0; i < state.mine.length; i += 1) {
      if (String(state.mine[i].raceId) === String(raceId) && String(state.mine[i].status || "") !== "rejected" &&
          String(state.mine[i].status || "") !== "cancelled") {
        return state.mine[i];
      }
    }
    return null;
  }

  function parseSortTime(race) {
    var date = T.parseDate(race.date);
    if (!date) return 0;
    var time = T.parseTime(race.time);
    return date.getTime() + (time ? time.hours * 3600000 + time.minutes * 60000 : 0);
  }

  function openRaces() {
    return state.schedule
      .filter(function (race) {
        return race && (race.status === "open" || race.status === "soon");
      })
      .sort(function (a, b) { return parseSortTime(a) - parseSortTime(b); });
  }

  function statusBadge(race) {
    if (race.status === "open") return '<span class="cp-badge cp-badge--solid">报名开放</span>';
    return '<span class="cp-badge cp-badge--neutral">即将开放</span>';
  }

  function deadlineOf(race) {
    return race.registrationDeadline || race.regDeadline || race.deadline || "";
  }

  function admissionChips(race) {
    var admission = race.admission;
    if (!admission || typeof admission !== "object") {
      return '<span class="cp-tag">无额外准入门槛</span>';
    }
    var chips = [];
    if (Number(admission.lapPercent) > 0) chips.push("圈速 ≤ " + Number(admission.lapPercent) + "%");
    if (Number(admission.minTestScore) > 0) chips.push("测试分 ≥ " + Number(admission.minTestScore));
    if (Number(admission.minLicensePoints) > 0) chips.push("驾照分 ≥ " + Number(admission.minLicensePoints));
    if (!chips.length) return '<span class="cp-tag">无额外准入门槛</span>';
    return chips.map(function (text) { return '<span class="cp-tag">' + T.escapeHtml(text) + "</span>"; }).join("");
  }

  function raceCard(race) {
    var date = T.parseDate(race.date);
    var month = date ? T.MONTHS[date.getMonth()] : "";
    var day = date ? String(date.getDate()).padStart(2, "0") : "--";
    var weekday = date ? T.WEEKDAYS[date.getDay()] : "";
    var count = countFor(race.id);
    var waiting = waitlistCountFor(race.id);
    var capacity = capacityOf(race);
    var waitlistEnabled = race.waitlistEnabled !== false;
    var full = capacity > 0 && count >= capacity;
    var deadlineText = deadlineTextOf(race) || "以组委会公告为准";
    var relative = deadlineRelativeText(race);
    var mine = myRegistrationFor(race.id);
    var seatText = capacity
      ? (count + "/" + capacity + (waiting ? " · 候补 " + waiting + " 人" : ""))
      : ("已报名 " + count + " 人");
    var actionText = race.status === "open" ? "报名" : "预登记";
    var sideText = race.status === "open" ? "席位审核制" : "预登记";
    if (full) {
      sideText = waitlistEnabled ? "候补中" : "名额已满";
      actionText = waitlistEnabled ? "加入候补" : "名额已满";
    }
    if (mine) {
      sideText = mine.status === "waitlisted"
        ? "状态：候补第 " + (Number(mine.waitlistPosition) || "—") + " 位"
        : "状态：" + statusLabel(mine.status);
      actionText = mine.status === "waitlisted" ? "已候补" : "已报名";
    }
    var actionHtml;
    if (mine) {
      actionHtml = '<a class="button ghost" href="#my-entries">查看我的报名</a>';
    } else if (full && !waitlistEnabled) {
      actionHtml = '<span class="cp-badge cp-badge--red">名额已满</span>';
    } else {
      actionHtml = '<button class="' + (race.status === "open" || full ? "tz-btn-gold" : "button ghost") +
        '" type="button" data-race-action="' + T.escapeHtml(race.id) + '">' + T.escapeHtml(actionText) + "</button>";
    }
    return (
      '<li class="cp-event">' +
      '<div class="cp-event-date" aria-hidden="true"><span class="cp-event-month">' + T.escapeHtml(month) + "</span>" +
      '<span class="cp-event-day">' + T.escapeHtml(day) + "</span>" +
      '<span class="cp-event-weekday">' + T.escapeHtml(weekday) + "</span></div>" +
      '<div class="cp-event-main">' +
      '<div class="cp-event-head"><h3 class="cp-event-title">' + T.escapeHtml(race.title || "未命名场次") + "</h3>" + statusBadge(race) + "</div>" +
      '<p class="cp-event-sub">' + T.escapeHtml([race.track, race.group, race.format].filter(Boolean).join(" · ") || "赛道与组别待公布") + "</p>" +
      '<ul class="cp-meta">' +
      "<li><span>日期</span>" + T.escapeHtml(T.formatDate(race.date, { weekday: true })) + (race.time ? " " + T.escapeHtml(race.time) : "") + "</li>" +
      "<li><span>报名截止</span>" + T.escapeHtml(deadlineText) + (relative ? " · " + T.escapeHtml(relative) : "") + "</li>" +
      "<li><span>名额</span>" + T.escapeHtml(seatText) + "</li>" +
      "</ul>" +
      '<div class="cp-event-tags" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;">' + admissionChips(race) + "</div>" +
      "</div>" +
      '<div class="cp-event-side">' +
      '<span class="cp-event-count">' + T.escapeHtml(sideText) + "</span>" +
      '<div class="cp-event-actions">' + actionHtml + "</div></div></li>"
    );
  }

  function renderRaces() {
    if (!dom.races) return;
    T.setRegionBusy(dom.races, false);
    if (state.loading) {
      dom.races.innerHTML = "";
      dom.races.appendChild(T.skeletonCards(2));
      dom.races.setAttribute("aria-busy", "true");
      return;
    }
    if (state.error) {
      dom.races.innerHTML = "";
      dom.races.appendChild(
        T.emptyState({
          error: true,
          title: "赛程加载失败",
          text: state.error,
          actions: [
            { label: "重新加载", primary: true, onClick: function () { loadData(); } },
            { label: "查看完整赛程", href: "schedule.html" }
          ]
        })
      );
      return;
    }
    state.races = openRaces();
    if (!state.races.length) {
      dom.races.innerHTML = "";
      dom.races.appendChild(
        T.emptyState({
          title: "当前没有开放报名的官方场次",
          text: "新赛季赛程发布后，开放报名的场次会自动出现在这里。你仍可以查看完整赛程，或先浏览社区赛事。",
          actions: [
            { label: "查看完整赛程", href: "schedule.html", primary: true },
            { label: "浏览社区赛事", href: "community-register.html" },
            { label: "查看我的报名", onClick: function () { document.getElementById("my-entries").scrollIntoView({ behavior: "smooth", block: "start" }); } }
          ]
        })
      );
      updateStats();
      return;
    }
    dom.races.innerHTML = '<ul class="cp-event-list">' + state.races.map(raceCard).join("") + "</ul>";
    updateStats();
  }

  function updateStats() {
    if (dom.statsOpen) dom.statsOpen.textContent = state.loading || state.error ? "—" : String(openRaces().length);
    if (dom.statsMine) {
      if (!state.user) dom.statsMine.textContent = "—";
      else if (state.mineState === "ready") dom.statsMine.textContent = state.mine.length + " 条";
      else dom.statsMine.textContent = "—";
    }
    if (dom.statsPlatform) dom.statsPlatform.textContent = "ACC";
  }

  function mineSkeleton() {
    if (!dom.mine) return;
    dom.mine.innerHTML = '<div class="cp-skel-stack" aria-hidden="true"><span class="cp-skel cp-skel--title"></span><span class="cp-skel cp-skel--short"></span></div>';
    dom.mine.setAttribute("aria-busy", "true");
  }

  function renderMine() {
    if (!dom.mine) return;
    T.setRegionBusy(dom.mine, false);
    if (!state.user) {
      dom.mine.innerHTML = "";
      dom.mine.appendChild(
        T.emptyState({
          title: "登录后查看官方报名",
          text: "使用 WINNER 官方账号登录，即可查看提交过的场次、车辆信息与审核状态。",
          actions: [
            { label: "登录 / 注册", primary: true, onClick: openLogin },
            { label: "浏览可报名场次", onClick: function () { document.getElementById("open-races").scrollIntoView({ behavior: "smooth", block: "start" }); } }
          ]
        })
      );
      updateStats();
      return;
    }
    if (state.mineState === "loading") {
      mineSkeleton();
      updateStats();
      return;
    }
    if (state.mineState === "error") {
      dom.mine.innerHTML = "";
      dom.mine.appendChild(
        T.emptyState({
          error: true,
          title: "我的报名加载失败",
          text: state.mineError,
          actions: [{ label: "重新加载", primary: true, onClick: loadMine }]
        })
      );
      updateStats();
      return;
    }
    if (!state.mine.length) {
      dom.mine.innerHTML = "";
      dom.mine.appendChild(
        T.emptyState({
          title: "还没有官方报名记录",
          text: "选择一场开放报名的官方赛事提交报名，审核结果会显示在这里。",
          actions: [{ label: "查看可报名场次", primary: true, onClick: function () { document.getElementById("open-races").scrollIntoView({ behavior: "smooth", block: "start" }); } }]
        })
      );
      updateStats();
      return;
    }
    var sorted = state.mine.slice().sort(function (a, b) {
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
    dom.mine.innerHTML = '<ul class="cp-reg-list">' + sorted.map(function (reg) {
      var race = raceById(reg.raceId);
      var title = race ? race.title : (reg.raceId || "未知场次");
      var when = race ? T.formatDate(race.date, { weekday: false }) + (race.time ? " " + race.time : "") : "";
      var vehicle = [reg.teamName, reg.carModel, reg.carNumber].filter(Boolean).join(" · ") || "未填写车辆信息";
      var badgeClass = reg.status === "approved" ? "cp-badge--solid" : (reg.status === "rejected" || reg.status === "cancelled") ? "cp-badge--red" : "cp-badge--neutral";
      var seatText = reg.status === "waitlisted"
        ? " · 候补第 " + (Number(reg.waitlistPosition) || "—") + " 位"
        : reg.status === "approved" ? " · 正选" : reg.status === "pending" ? " · 正选待审核" : "";
      return (
        '<li class="cp-reg">' +
        '<div><p class="cp-reg-title">' + T.escapeHtml(title) + "</p>" +
        '<p class="cp-reg-meta">' + T.escapeHtml(when || "场次时间待公布") + " · 提交于 " + T.escapeHtml(T.formatDateTime(reg.createdAt)) + T.escapeHtml(seatText) + "</p></div>" +
        '<div class="cp-reg-veh">' + T.escapeHtml(vehicle) + "<br>" + T.escapeHtml(reg.lastName || "") + T.escapeHtml(reg.firstName || "") + (reg.driverCode ? " · " + T.escapeHtml(reg.driverCode) : "") + "</div>" +
        '<span class="cp-badge ' + badgeClass + '">' + T.escapeHtml(statusLabel(reg.status)) + "</span>" +
        "</li>"
      );
    }).join("") + "</ul>";
    updateStats();
  }

  function loadData() {
    state.loading = true;
    state.error = "";
    renderRaces();
    return Promise.all([
      fetchJson("/api/schedule"),
      fetchJson("/api/registrations")
    ]).then(function (results) {
      var scheduleRes = results[0];
      var regsRes = results[1];
      if (!scheduleRes.ok || !Array.isArray(scheduleRes.data)) {
        throw new Error("无法读取官方赛程（HTTP " + scheduleRes.status + "），请稍后重试");
      }
      state.schedule = scheduleRes.data;
      state.registrations = regsRes.ok && Array.isArray(regsRes.data) ? regsRes.data : [];
      state.loading = false;
      renderRaces();
      loadMine();
    }).catch(function (err) {
      state.loading = false;
      state.error = err && err.name === "AbortError"
        ? "请求超时，请检查网络后重试"
        : (err && /fetch|network/i.test(String(err.message || "")) ? "网络连接失败，请检查网络后重试" : (err && err.message) || "网络异常，请稍后重试");
      renderRaces();
      loadMine();
    });
  }

  function loadMine() {
    state.user = user();
    if (!state.user || !token()) {
      state.mine = [];
      state.mineState = "ready";
      renderMine();
      return;
    }
    state.mineState = "loading";
    renderMine();
    fetchJson("/api/me/registrations", { headers: authHeaders() }).then(function (res) {
      if (res.status === 401) {
        state.mine = [];
        state.mineState = "error";
        state.mineError = "登录状态已过期，请重新登录后查看。";
        renderMine();
        return;
      }
      if (!res.ok || !Array.isArray(res.data)) {
        state.mineState = "error";
        state.mineError = "我的报名读取失败（HTTP " + res.status + "），请稍后重试";
        renderMine();
        return;
      }
      state.mine = res.data;
      state.mineState = "ready";
      state.mineError = "";
      renderMine();
      renderRaces();
    }).catch(function (err) {
      state.mineState = "error";
      state.mineError = err && err.name === "AbortError"
        ? "请求超时，请重试"
        : (err && /fetch|network/i.test(String(err.message || "")) ? "网络连接失败，请检查网络后重试" : "网络异常，请稍后重试");
      renderMine();
    });
  }

  function openLogin() {
    if (window.TZCCAuth && typeof window.TZCCAuth.openDialog === "function") {
      window.TZCCAuth.openDialog();
      window.setTimeout(function () {
        var input = document.getElementById("auth-username");
        if (input) input.focus();
      }, 80);
    } else {
      T.showToast("登录服务暂不可用，请稍后重试");
    }
  }

  function clearModalErrors() {
    if (dom.modalError) dom.modalError.hidden = true;
    if (dom.modalErrorText) dom.modalErrorText.textContent = "";
    ["lastName", "firstName", "steamId", "carNumber", "teamName", "carModel", "driverCode"].forEach(function (key) {
      var field = dom.form.querySelector('[data-field="' + key + '"]');
      T.clearFieldError(field);
    });
  }

  function showModalError(message) {
    if (!dom.modalError || !dom.modalErrorText) return;
    dom.modalErrorText.textContent = message;
    dom.modalError.hidden = false;
    dom.modalError.scrollIntoView({ block: "nearest", behavior: "auto" });
  }

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function validateField(key) {
    var field = dom.form.querySelector('[data-field="' + key + '"]');
    if (!field) return "";
    var message = "";
    if (key === "lastName") {
      var last = fieldValue("champ-last-name");
      if (!last) message = "请填写姓";
      else if (last.length > 20) message = "姓最多 20 个字符";
    } else if (key === "firstName") {
      var first = fieldValue("champ-first-name");
      if (!first) message = "请填写名";
      else if (first.length > 20) message = "名最多 20 个字符";
    } else if (key === "steamId") {
      var steam = fieldValue("champ-steam");
      if (steam && !/^\d{6,20}$/.test(steam)) message = "SteamID 应为 6–20 位数字，可不填";
    } else if (key === "carNumber") {
      var number = fieldValue("champ-car-number");
      if (number && !/^[0-9A-Za-z-]{1,10}$/.test(number)) message = "车号应为 1–10 位字母、数字或短横线";
    } else if (key === "driverCode") {
      var code = fieldValue("champ-driver-code").toUpperCase();
      if (code && !/^[A-Z]{3}$/.test(code)) message = "车手简称必须为 3 位英文字母";
    } else if (key === "teamName") {
      if (fieldValue("champ-team").length > 60) message = "车队名称最多 60 个字符";
    } else if (key === "carModel") {
      if (fieldValue("champ-car-model").length > 60) message = "车型最多 60 个字符";
    }
    T.setFieldError(field, message);
    return message;
  }

  function validateAll() {
    var keys = ["lastName", "firstName", "steamId", "carNumber", "teamName", "carModel", "driverCode"];
    var first = null;
    var firstKey = "";
    keys.forEach(function (key) {
      var message = validateField(key);
      if (message && !first) {
        first = dom.form.querySelector('[data-field="' + key + '"]');
        firstKey = key;
      }
    });
    if (first) {
      T.focusField(first);
      showModalError(firstKey === "lastName" ? "请填写姓后再提交" : firstKey === "firstName" ? "请填写名后再提交" : "请修正表单中标红的字段后再提交");
      return false;
    }
    clearModalErrors();
    return true;
  }

  function prefillFromMine() {
    var last = state.mine.slice().sort(function (a, b) {
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    })[0];
    if (!last) return;
    var map = {
      "champ-steam": last.steamId,
      "champ-car-number": last.carNumber,
      "champ-team": last.teamName,
      "champ-car-model": last.carModel,
      "champ-driver-code": last.driverCode
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.value && map[id]) el.value = map[id];
    });
  }

  function openModal(race, trigger) {
    if (!race || !modal || !dom.form) return;
    state.currentRace = race;
    state.trigger = trigger || null;
    dom.form.hidden = false;
    dom.modalSuccess.hidden = true;
    dom.submit.hidden = false;
    if (dom.foot) dom.foot.hidden = false;
    dom.submit.disabled = false;
    dom.submit.textContent = "提交报名";
    clearModalErrors();
    dom.modalRace.innerHTML =
      "<strong>" + T.escapeHtml(race.title || "官方场次") + "</strong>" +
      "<span>" + T.escapeHtml(T.formatDate(race.date, { weekday: true }) + (race.time ? " " + race.time : "")) + "</span>" +
      "<span>" + T.escapeHtml([race.track, race.group, race.format].filter(Boolean).join(" · ")) + "</span>" +
      "<span>" + T.escapeHtml(capacityOf(race) ? (countFor(race.id) + "/" + capacityOf(race) + " 名额") : "不限名额") +
        (deadlineTextOf(race) ? " · 截止 " + T.escapeHtml(deadlineTextOf(race)) : "") + "</span>" +
      statusBadge(race);
    prefillFromMine();
    modal.open(trigger);
  }

  function closeModal() {
    if (modal) modal.close();
    state.currentRace = null;
  }

  function submitRegistration() {
    if (state.submitting || !state.currentRace) return;
    if (!validateAll()) return;
    var race = state.currentRace;
    var payload = {
      raceId: race.id,
      status: "pending",
      lastName: fieldValue("champ-last-name"),
      firstName: fieldValue("champ-first-name"),
      steamId: fieldValue("champ-steam"),
      teamName: fieldValue("champ-team"),
      carModel: fieldValue("champ-car-model"),
      carNumber: fieldValue("champ-car-number"),
      driverCode: fieldValue("champ-driver-code").toUpperCase()
    };
    if (!payload.lastName || !payload.firstName) return;
    state.submitting = true;
    dom.submit.disabled = true;
    dom.submit.textContent = "提交中…";
    if (dom.modalError) dom.modalError.hidden = true;

    fetchJson("/api/registrations", {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
      body: JSON.stringify(payload)
    }).then(function (res) {
      state.submitting = false;
      dom.submit.disabled = false;
      dom.submit.textContent = "提交报名";
      if (res.ok && res.data && res.data.ok) {
        onSubmitted(race, res.data.registration);
        return;
      }
      if (res.status === 401) {
        closeModal();
        state.pendingRaceId = race.id;
        T.showToast("登录状态已过期，请重新登录后报名");
        openLogin();
        return;
      }
      if (res.status === 409) {
        loadMine();
        renderRaces();
      }
      showModalError((res.data && res.data.error) || "报名提交失败（HTTP " + res.status + "），请稍后重试");
    }).catch(function (err) {
      state.submitting = false;
      dom.submit.disabled = false;
      dom.submit.textContent = "提交报名";
      showModalError(err && err.name === "AbortError" ? "提交超时，请检查网络后重试" : "网络连接失败，请检查网络后重试");
    });
  }

  function onSubmitted(race, registration) {
    state.currentRace = race;
    if (registration) {
      state.mine.push(registration);
      state.mineState = "ready";
      var exists = state.registrations.some(function (item) { return String(item.id) === String(registration.id); });
      if (!exists) state.registrations.push(registration);
    }
    dom.form.hidden = true;
    dom.submit.hidden = true;
    if (dom.foot) dom.foot.hidden = true;
    dom.modalSuccess.hidden = false;
    if (dom.modalSuccessText) {
      if (registration && registration.status === "waitlisted") {
        dom.modalSuccessText.textContent =
          "已加入「" + (race.title || "官方场次") + "」的候补队列，当前第 " +
          (Number(registration.waitlistPosition) || 1) + " 位。正选名额释放后系统会自动升级为正选。";
      } else if (registration && registration.status === "approved") {
        dom.modalSuccessText.textContent =
          "「" + (race.title || "官方场次") + "」的报名已通过，已获得正选席位。";
      } else {
        dom.modalSuccessText.textContent =
          "已提交「" + (race.title || "官方场次") + "」的报名，当前状态为待审核（正选）。组委会审核后会更新我的报名状态。";
      }
    }
    renderMine();
    renderRaces();
    loadMine();
  }

  function bindForm() {
    if (!dom.form) return;
    dom.form.addEventListener("submit", function (event) {
      event.preventDefault();
      submitRegistration();
    });
    ["lastName", "firstName", "steamId", "carNumber", "teamName", "carModel", "driverCode"].forEach(function (key) {
      var field = dom.form.querySelector('[data-field="' + key + '"]');
      if (!field) return;
      var control = field.querySelector("input");
      if (!control) return;
      control.addEventListener("blur", function () { validateField(key); });
      control.addEventListener("input", function () {
        if (field.classList.contains("is-invalid")) validateField(key);
        if (key === "driverCode") control.value = control.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
        if (key === "steamId") control.value = control.value.replace(/[^\d]/g, "");
      });
    });
  }

  function bindEvents() {
    if (dom.races) {
      dom.races.addEventListener("click", function (event) {
        var button = event.target.closest("[data-race-action]");
        if (!button) return;
        var race = raceById(button.getAttribute("data-race-action"));
        if (!race) return;
        if (!state.user) {
          state.pendingRaceId = race.id;
          state.pendingTrigger = button;
          openLogin();
          return;
        }
        openModal(race, button);
      });
    }
    if (dom.successView) {
      dom.successView.addEventListener("click", function () {
        closeModal();
        var target = document.getElementById("my-entries");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        loadMine();
      });
    }
    window.addEventListener("tzcc:auth-changed", function () {
      state.user = user();
      loadMine();
      renderRaces();
      if (state.user && state.pendingRaceId) {
        var race = raceById(state.pendingRaceId);
        var trigger = state.pendingTrigger;
        state.pendingRaceId = "";
        state.pendingTrigger = null;
        if (race) {
          T.showToast("登录成功，请继续填写报名");
          openModal(race, trigger || document.getElementById("open-races"));
        }
      }
    });
    window.addEventListener("tzcc:schedule-updated", function () {
      if (!state.loading) loadData();
    });
    bindForm();
  }

  function init() {
    state.user = user();
    

    if (dom.modal && dom.modal.parentNode !== document.body) {
      dom.modal.classList.add("cp-page");
      document.body.appendChild(dom.modal);
    }
    if (dom.modalSuccess) dom.modalSuccess.hidden = true;
    bindEvents();
    renderRaces();
    renderMine();
    loadData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
