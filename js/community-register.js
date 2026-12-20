




(function () {
  "use strict";

  var T = window.TZCCTools;
  var S = window.TZCCCommunity;
  if (!T || !S) return;

  var dom = {
    list: document.getElementById("community-events"),
    filters: document.getElementById("event-filters"),
    note: document.getElementById("event-filter-note"),
    select: document.getElementById("community-event-select"),
    gate: document.getElementById("community-form-gate"),
    gateHint: document.getElementById("community-gate-hint"),
    form: document.getElementById("community-register-form"),
    submit: document.getElementById("community-submit"),
    success: document.getElementById("community-success"),
    successId: document.getElementById("community-success-id"),
    successDetail: document.getElementById("community-success-detail"),
    again: document.getElementById("community-again"),
    summary: document.getElementById("community-error-summary"),
    summaryList: document.getElementById("community-error-list"),
    mine: document.getElementById("community-mine"),
    loginLine: document.getElementById("community-login-line"),
    loginButton: document.getElementById("community-login-button")
  };

  var state = {
    events: [],
    filter: "all",
    loading: true,
    error: "",
    mine: [],
    mineState: "loading",
    mineError: "",
    submitting: false,
    pendingSubmit: false,
    pendingTimer: 0,
    urlEventApplied: false
  };

  var GATE_HINT_IDLE = "请先选择要报名的社区赛事，选好后即可填写报名信息。";

  function user() {
    return window.TZCCAuth && typeof window.TZCCAuth.getUser === "function" ? window.TZCCAuth.getUser() : null;
  }

  function nickname() {
    var u = user();
    return u ? (u.nickname || u.username || "已登录用户") : "";
  }

  function updateLoginLine() {
    if (!dom.loginLine) return;
    if (user()) {
      dom.loginLine.innerHTML =
        '<p>已登录：<strong>' + T.escapeHtml(nickname()) + "</strong>。提交将以该账号记录，便于主办方核对。</p>" +
        '<a class="button ghost" href="profile.html">我的账号</a>';
    } else {
      dom.loginLine.innerHTML =
        '<p>当前未登录。社区报名提交前需要登录，便于主办方核对车队与车手信息。</p>' +
        '<button class="button ghost" type="button" id="community-login-button">登录 / 注册</button>';
      var button = document.getElementById("community-login-button");
      if (button) button.addEventListener("click", openLogin);
    }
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

  function setGateHint(text) {
    if (dom.gateHint) dom.gateHint.textContent = text;
  }

  function gateOpen() {
    return !!(dom.gate && !dom.gate.hidden);
  }

  function focusFirstField() {
    window.setTimeout(function () {
      if (!gateOpen()) return;
      var target = document.getElementById("community-team");
      if (target && typeof target.focus === "function") target.focus({ preventScroll: true });
    }, 210);
  }

  function setGate(open, options) {
    if (!dom.gate) return;
    if (!open) {
      dom.gate.hidden = true;
      dom.gate.classList.remove("is-revealed");
      if (dom.gateHint) dom.gateHint.hidden = false;
      return;
    }
    var wasOpen = gateOpen();
    dom.gate.hidden = false;
    if (dom.gateHint) dom.gateHint.hidden = true;
    if (wasOpen) return;
    dom.gate.classList.remove("is-revealed");
    void dom.gate.offsetWidth;
    dom.gate.classList.add("is-revealed");
    if (!options || options.focus !== false) focusFirstField();
  }

  function syncGate() {
    var value = dom.select ? dom.select.value : "";
    setGate(!!value, { focus: false });
    return !!value;
  }

  function applyUrlEvent() {
    if (state.urlEventApplied || !dom.select) return;
    state.urlEventApplied = true;
    if (dom.success && !dom.success.hidden) return;
    var id = "";
    try {
      var params = new URLSearchParams(window.location.search);
      id = params.get("event") || params.get("eventId") || "";
    } catch (err) {
      id = "";
    }
    if (!id) return;
    var found = null;
    Array.prototype.slice.call(dom.select.options).forEach(function (option) {
      if (!found && option.value === id && !option.disabled) found = option;
    });
    if (!found) return;
    dom.select.value = id;
    setGate(true);
  }

  function eventStatus(event) {
    return S.statusOf(event);
  }

  function platformOf(event) {
    return S.normalizePlatform ? S.normalizePlatform(event.platform) : (event.platform || "iRacing");
  }

  function platformKey(event) {
    var value = platformOf(event);
    if (/iracing/i.test(value)) return "iRacing";
    if (/assetto|acc/i.test(value)) return "acc";
    return "other";
  }

  function platformShort(event) {
    var key = platformKey(event);
    return key === "iRacing" ? "iRacing" : key === "acc" ? "ACC" : "其他";
  }

  function platformBadge(event) {
    var key = platformKey(event);
    var cls = key === "iRacing" ? "cp-platform--iracing" : key === "acc" ? "cp-platform--acc" : "cp-platform--other";
    return '<span class="cp-platform ' + cls + '">' + T.escapeHtml(platformShort(event)) + "</span>";
  }

  function badgeFor(event) {
    var status = eventStatus(event);
    if (status.code === "open") return '<span class="cp-badge">' + status.label + "</span>";
    if (status.code === "pending") return '<span class="cp-badge cp-badge--neutral">待审核</span>';
    if (status.code === "full") return '<span class="cp-badge cp-badge--red">名额已满</span>';
    if (status.code === "closed") return '<span class="cp-badge cp-badge--red">报名已截止</span>';
    if (status.code === "ended") return '<span class="cp-badge cp-badge--neutral">已结束</span>';
    return '<span class="cp-badge cp-badge--neutral">' + T.escapeHtml(status.label) + "</span>";
  }

  function eventCard(event) {
    var date = T.parseDate(event.date);
    var month = date ? T.MONTHS[date.getMonth()] : "";
    var day = date ? String(date.getDate()).padStart(2, "0") : "--";
    var weekday = date ? T.WEEKDAYS[date.getDay()] : "";
    var status = eventStatus(event);
    var count = S.countFor(event);
    var remaining = S.remaining(event);
    var mine = S.hasRegistered(event.id);
    var deadlineText = event.deadline ? T.formatDate(event.deadline, { weekday: false }) + " 23:59" : "以主办方公告为准";
    var relative = event.deadline ? T.formatRelativeDeadline(event.deadline) : "";
    var action;
    if (mine) {
      action = '<a class="button ghost" href="#mine">查看我的报名</a>';
    } else if (status.canRegister) {
      action = '<button class="tz-btn-gold" type="button" data-register-event="' + T.escapeHtml(event.id) + '">报名</button>';
    } else {
      action = '<button class="button ghost" type="button" disabled>' + T.escapeHtml(status.label) + "</button>";
    }
    return (
      '<li class="cp-event">' +
      '<div class="cp-event-date" aria-hidden="true"><span class="cp-event-month">' + T.escapeHtml(month) + "</span>" +
      '<span class="cp-event-day">' + T.escapeHtml(day) + "</span>" +
      '<span class="cp-event-weekday">' + T.escapeHtml(weekday) + "</span></div>" +
      '<div class="cp-event-main">' +
      '<div class="cp-event-head"><h3 class="cp-event-title"><a href="community-event.html?id=' + encodeURIComponent(event.id) + '">' +
      T.escapeHtml(event.name || "未命名社区赛事") + "</a></h3>" + platformBadge(event) + badgeFor(event) + "</div>" +
      '<p class="cp-event-sub">' + T.escapeHtml([event.group, event.format, event.host].filter(Boolean).join(" · ")) + "</p>" +
      '<ul class="cp-meta">' +
      "<li><span>平台</span>" + T.escapeHtml(platformShort(event)) + "</li>" +
      "<li><span>赛道</span>" + T.escapeHtml(event.track || "待公布") + "</li>" +
      "<li><span>日期</span>" + T.escapeHtml(T.formatDate(event.date, { weekday: true })) + (event.time ? " " + T.escapeHtml(event.time) : "") + "</li>" +
      "<li><span>报名截止</span>" + T.escapeHtml(deadlineText) + (relative ? " · " + T.escapeHtml(relative) : "") + "</li>" +
      "<li><span>已报名</span>" + count + " / " + event.maxEntries + " 人" + (remaining > 0 && status.code === "open" ? " · 余 " + remaining : "") + "</li>" +
      "</ul></div>" +
      '<div class="cp-event-side"><span class="cp-event-count">' + (mine ? "已报名" : "社区主办") + "</span>" +
      '<div class="cp-event-actions"><a class="button ghost" href="community-event.html?id=' + encodeURIComponent(event.id) + '">查看详情</a>' + action + "</div></div></li>"
    );
  }

  function counts() {
    var result = { all: state.events.length, iRacing: 0, acc: 0, other: 0 };
    state.events.forEach(function (event) {
      var key = platformKey(event);
      if (key === "iRacing") result.iRacing += 1;
      else if (key === "acc") result.acc += 1;
      else result.other += 1;
    });
    return result;
  }

  function updateCounts() {
    var c = counts();
    var map = { "event-count-all": c.all, "event-count-iracing": c.iRacing, "event-count-acc": c.acc };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(map[id]);
    });
    if (dom.note) {
      dom.note.textContent = state.filter === "all"
        ? "社区赛事 · 共 " + c.all + " 场（iRacing " + c.iRacing + " · ACC " + c.acc + "）"
        : "筛选结果 · " + (state.filter === "iRacing" ? "iRacing " : "ACC ") + (c[state.filter] || 0) + " 场";
    }
  }

  function renderEvents() {
    if (!dom.list) return;
    T.setRegionBusy(dom.list, false);
    if (state.loading) {
      dom.list.innerHTML = "";
      dom.list.appendChild(T.skeletonCards(2));
      dom.list.setAttribute("aria-busy", "true");
      return;
    }
    if (state.error) {
      dom.list.innerHTML = "";
      dom.list.appendChild(
        T.emptyState({
          error: true,
          title: "社区赛事加载失败",
          text: state.error,
          actions: [
            { label: "重新加载", primary: true, onClick: loadAll },
            { label: "创建社区比赛", href: "community-create.html" }
          ]
        })
      );
      return;
    }
    var list = state.events.filter(function (event) {
      if (state.filter === "all") return true;
      if (state.filter === "iRacing") return platformKey(event) === "iRacing";
      if (state.filter === "acc") return platformKey(event) === "acc";
      return true;
    });
    if (!list.length) {
      dom.list.innerHTML = "";
      dom.list.appendChild(
        T.emptyState({
          title: "该平台暂无社区赛事",
          text: "可以切换平台筛选，或创建一场属于你们社区的 iRacing / ACC 赛事。",
          actions: [
            { label: "查看全部赛事", primary: true, onClick: function () { state.filter = "all"; T.setPressed(dom.filters, "all"); updateCounts(); renderEvents(); } },
            { label: "创建社区比赛", href: "community-create.html" }
          ]
        })
      );
      return;
    }
    dom.list.innerHTML = '<ul class="cp-event-list">' + list.map(eventCard).join("") + "</ul>";
  }

  function fillSelect() {
    if (!dom.select) return;
    var open = state.events.filter(function (event) { return eventStatus(event).canRegister; });
    var options = ['<option value="">请选择报名场次</option>'];
    state.events.forEach(function (event) {
      var status = eventStatus(event);
      var label = platformShort(event) + " · " + T.formatDate(event.date, { weekday: false }) + " · " + event.name + " · " + status.label;
      options.push(
        '<option value="' + T.escapeHtml(event.id) + '"' + (status.canRegister ? "" : " disabled") + ">" +
        T.escapeHtml(label) + "</option>"
      );
    });
    dom.select.innerHTML = options.join("");
    var hasValue = dom.select.value;
    if (hasValue && !state.events.some(function (event) { return event.id === hasValue && eventStatus(event).canRegister; })) {
      dom.select.value = "";
    }
    if (!open.length) {
      dom.select.innerHTML = '<option value="">当前没有可报名的社区赛事</option>';
      dom.select.disabled = true;
      if (dom.submit) dom.submit.disabled = true;
      setGateHint("当前没有可报名的社区赛事，请稍后再来查看。");
    } else {
      dom.select.disabled = false;
      if (dom.submit) dom.submit.disabled = false;
      setGateHint(GATE_HINT_IDLE);
    }
    syncGate();
  }

  function loadAll() {
    state.loading = true;
    state.error = "";
    renderEvents();
    var started = Date.now();
    return S.refreshEvents()
      .then(function () {
        return T.delay(Math.max(0, 220 - (Date.now() - started)));
      })
      .then(function () {
        state.events = S.loadPublicEvents();
        state.loading = false;
        updateCounts();
        renderEvents();
        fillSelect();
        applyUrlEvent();
        loadMine();
      })
      .catch(function (err) {
        state.loading = false;
        state.error = (err && err.message) || "社区赛事加载失败";
        if (dom.select) {
          dom.select.innerHTML = '<option value="">赛事加载失败，请重试</option>';
          dom.select.disabled = true;
        }
        setGateHint("社区赛事加载失败，请刷新页面后重试。");
        syncGate();
        if (dom.submit) dom.submit.disabled = true;
        renderEvents();
        loadMine();
      });
  }

  function loadMine() {
    state.mineState = "loading";
    renderMine();
    var started = Date.now();
    S.refreshMyRegistrations()
      .catch(function (err) {
        state.mine = [];
        state.mineState = "error";
        state.mineError = (err && err.message) || "报名记录加载失败，请稍后重试";
      })
      .then(function () {
        return T.delay(Math.max(0, 220 - (Date.now() - started)));
      })
      .then(function () {
        if (state.mineState !== "error") {
          state.mine = S.loadMyRegistrations();
          state.mineState = "ready";
          state.mineError = "";
        }
        renderMine();
      });
  }

  function renderMine() {
    if (!dom.mine) return;
    T.setRegionBusy(dom.mine, false);
    if (state.mineState === "loading") {
      dom.mine.innerHTML = '<div class="cp-skel-stack" aria-hidden="true"><span class="cp-skel cp-skel--title"></span><span class="cp-skel cp-skel--short"></span></div>';
      dom.mine.setAttribute("aria-busy", "true");
      return;
    }
    if (state.mineState === "error") {
      dom.mine.innerHTML = "";
      dom.mine.appendChild(
        T.emptyState({
          error: true,
          title: "报名记录加载失败",
          text: state.mineError,
          actions: [{ label: "重试", primary: true, onClick: loadMine }]
        })
      );
      return;
    }
    if (!state.mine.length) {
      dom.mine.innerHTML = "";
      dom.mine.appendChild(
        T.emptyState({
          title: "还没有社区报名",
          text: "选择一场仍在报名中的社区赛事提交报名，记录会显示在这里。",
          actions: [{ label: "查看社区赛事", primary: true, onClick: function () { document.getElementById("events").scrollIntoView({ behavior: "smooth", block: "start" }); } }]
        })
      );
      return;
    }
    var sorted = state.mine.slice().sort(function (a, b) {
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
    dom.mine.innerHTML = '<ul class="cp-reg-list">' + sorted.map(function (reg) {
      var event = null;
      try { event = S.getEvent(reg.eventId); } catch (err) { event = null; }
      var title = event ? event.name : (reg.eventName || "未知赛事");
      var when = event ? T.formatDate(event.date, { weekday: false }) + (event.time ? " " + event.time : "") : "";
      var vehicle = [reg.teamName, reg.carModel, reg.carNumber].filter(Boolean).join(" · ");
      return (
        '<li class="cp-reg"><div><p class="cp-reg-title"><a href="community-event.html?id=' + encodeURIComponent(reg.eventId) + '">' +
        T.escapeHtml(title) + "</a></p>" +
        '<p class="cp-reg-meta">' + T.escapeHtml(event ? platformShort(event) : (reg.platform || "社区赛事")) + " · " + T.escapeHtml(when || "时间待公布") + " · 提交于 " + T.escapeHtml(T.formatDateTime(reg.createdAt)) + "</p></div>" +
        '<div class="cp-reg-veh">' + T.escapeHtml(vehicle || "车辆信息未填写") + "</div>" +
        '<span class="cp-badge cp-badge--neutral">待主办方确认</span></li>'
      );
    }).join("") + "</ul>";
  }

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function validateField(key) {
    var field = dom.form ? dom.form.querySelector('[data-field="' + key + '"]') : null;
    if (!field) return "";
    var message = "";
    if (key === "eventId") {
      var eventId = dom.select ? dom.select.value : "";
      if (!eventId) message = "请选择要报名的社区赛事";
      else {
        var event = null;
        try { event = S.getEvent(eventId); } catch (err) { event = null; }
        if (!event) message = "所选赛事不存在或已下线";
        else {
          var status = eventStatus(event);
          if (!status.canRegister) message = "该赛事当前不可报名：" + status.label;
        }
      }
    } else if (key === "teamName") {
      var team = fieldValue("community-team");
      if (!team) message = "请填写车队名称";
      else if (team.length <= 2 || team.length >= 30) message = "车队名称需 2–30 个字符";
    } else if (key === "carNumber") {
      var number = fieldValue("community-car-number");
      if (!number) message = "请填写车号";
      else if (!/^[0-9A-Za-z-]{1,10}$/.test(number)) message = "车号需为 1–10 位字母、数字或短横线";
    } else if (key === "carModel") {
      var model = fieldValue("community-car-model");
      if (!model) message = "请填写车型";
      else if (model.length < 2 || model.length >= 40) message = "车型需 2–40 个字符";
    } else if (key === "steamId") {
      var steam = fieldValue("community-steam");
      if (!steam) message = "请填写 SteamID";
      else if (!/^\d{6,20}$/.test(steam)) message = "SteamID 应为 6–20 位数字";
    }
    T.setFieldError(field, message);
    return message;
  }

  function hideSummary() {
    if (dom.summary) dom.summary.hidden = true;
    if (dom.summaryList) dom.summaryList.innerHTML = "";
  }

  function showSummary(problems) {
    if (!dom.summary || !dom.summaryList) return;
    dom.summaryList.innerHTML = "";
    problems.forEach(function (problem) {
      var li = document.createElement("li");
      if (problem.field) {
        var link = document.createElement("a");
        link.href = "#" + problem.field;
        link.textContent = problem.message;
        link.addEventListener("click", function (event) {
          event.preventDefault();
          var control = document.getElementById(problem.field);
          if (control) {
            control.focus();
            control.scrollIntoView({ block: "center", behavior: "auto" });
          }
        });
        li.appendChild(link);
      } else {
        li.textContent = problem.message;
      }
      dom.summaryList.appendChild(li);
    });
    dom.summary.hidden = false;
    dom.summary.scrollIntoView({ block: "nearest", behavior: "auto" });
  }

  function validateAll() {
    var pairs = [
      ["eventId", "community-event-select"],
      ["teamName", "community-team"],
      ["carNumber", "community-car-number"],
      ["carModel", "community-car-model"],
      ["steamId", "community-steam"]
    ];
    var problems = [];
    pairs.forEach(function (pair) {
      var message = validateField(pair[0]);
      if (message) problems.push({ field: pair[1], message: message });
    });
    if (problems.length) {
      showSummary(problems);
      var first = document.getElementById(problems[0].field);
      if (first) first.focus();
      return false;
    }
    hideSummary();
    return true;
  }

  function clearErrors() {
    hideSummary();
    if (!dom.form) return;
    ["eventId", "teamName", "carNumber", "carModel", "steamId"].forEach(function (key) {
      T.clearFieldError(dom.form.querySelector('[data-field="' + key + '"]'));
    });
  }

  function addRegistration() {
    var eventId = dom.select ? dom.select.value : "";
    var event = null;
    try { event = S.getEvent(eventId); } catch (err) { event = null; }
    if (!event) {
      showSummary([{ message: "赛事读取失败，请刷新页面后重试" }]);
      return;
    }
    var u = user();
    var payload = {
      eventId: eventId,
      platform: event.platform,
      teamName: fieldValue("community-team"),
      carNumber: fieldValue("community-car-number"),
      carModel: fieldValue("community-car-model"),
      steamId: fieldValue("community-steam"),
      userId: u ? String(u.id || u.username || "") : "",
      nickname: u ? (u.nickname || u.username || "") : ""
    };
    state.submitting = true;
    dom.submit.disabled = true;
    dom.submit.textContent = "提交中…";
    S.addRegistration(payload).then(function (result) {
      state.submitting = false;
      dom.submit.disabled = false;
      dom.submit.textContent = "提交社区报名";
      if (!result.ok) {
        if (result.code === "duplicate" || result.code === "full" || result.code === "closed" || result.code === "ended") {
          var field = dom.form.querySelector('[data-field="eventId"]');
          T.setFieldError(field, result.message);
          showSummary([{ field: "community-event-select", message: result.message }]);
        } else {
          showSummary([{ message: result.message || "提交失败，请稍后重试" }]);
        }
        return;
      }
      state.mine = S.loadMyRegistrations();
      state.mineState = "ready";
      dom.success.hidden = false;
      dom.successId.textContent = result.registration.id;
      dom.successDetail.href = "community-event.html?id=" + encodeURIComponent(result.registration.eventId);
      dom.form.hidden = true;
      setGate(false);
      renderMine();
      loadAll();
      dom.success.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  function submit() {
    if (state.submitting) return;
    if (dom.select && dom.select.value && !gateOpen()) setGate(true, { focus: false });
    if (!validateAll()) return;
    var u = user();
    if (!u) {
      state.pendingSubmit = true;
      window.clearTimeout(state.pendingTimer);
      state.pendingTimer = window.setTimeout(function () {
        state.pendingSubmit = false;
      }, 120000);
      T.showToast("请先登录，登录后将自动提交本次报名");
      openLogin();
      return;
    }
    addRegistration();
  }

  function resetForm() {
    if (!dom.form) return;
    dom.form.reset();
    clearErrors();
    fillSelect();
    var opened = syncGate();
    if (!opened) {
      if (dom.select && !dom.select.disabled) dom.select.focus({ preventScroll: true });
      return;
    }
    var team = document.getElementById("community-team");
    if (team) team.focus();
  }

  function bindEvents() {
    if (dom.filters) {
      dom.filters.addEventListener("click", function (event) {
        var button = event.target.closest("[data-filter]");
        if (!button) return;
        state.filter = button.getAttribute("data-filter");
        T.setPressed(dom.filters, state.filter);
        renderEvents();
        updateCounts();
      });
    }
    if (dom.list) {
      dom.list.addEventListener("click", function (event) {
        var button = event.target.closest("[data-register-event]");
        if (!button) return;
        var id = button.getAttribute("data-register-event");
        if (dom.select) {
          dom.select.value = id;
          setGate(true, { focus: false });
          validateField("eventId");
        }
        var target = document.getElementById("register");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        var team = document.getElementById("community-team");
        window.setTimeout(function () {
          if (team) team.focus({ preventScroll: true });
        }, 350);
      });
    }
    if (dom.form) {
      dom.form.addEventListener("submit", function (event) {
        event.preventDefault();
        submit();
      });
      dom.form.addEventListener("reset", function () {
        window.setTimeout(function () {
          clearErrors();
          syncGate();
        }, 0);
      });
      ["teamName", "carNumber", "carModel", "steamId"].forEach(function (key) {
        var field = dom.form.querySelector('[data-field="' + key + '"]');
        if (!field) return;
        var control = field.querySelector("input");
        control.addEventListener("blur", function () { validateField(key); });
        control.addEventListener("input", function () {
          if (key === "steamId") control.value = control.value.replace(/[^\d]/g, "");
          if (field.classList.contains("is-invalid")) validateField(key);
        });
      });
      if (dom.select) {
        dom.select.addEventListener("change", function () {
          setGate(!!dom.select.value, { focus: !!dom.select.value });
          validateField("eventId");
          var event = null;
          try { event = S.getEvent(dom.select.value); } catch (err) { event = null; }
          if (event && event.description) {
            T.showToast("已选择：" + event.name);
          }
        });
      }
    }
    if (dom.again) {
      dom.again.addEventListener("click", function () {
        dom.success.hidden = true;
        dom.form.hidden = false;
        resetForm();
      });
    }
    window.addEventListener("tzcc:auth-changed", function () {
      updateLoginLine();
      if (state.pendingSubmit && user()) {
        state.pendingSubmit = false;
        window.clearTimeout(state.pendingTimer);
        T.showToast("登录成功，正在提交报名…");
        window.setTimeout(addRegistration, 200);
      }
    });
  }

  function init() {
    updateLoginLine();
    bindEvents();
    renderEvents();
    renderMine();
    loadAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
