




(function () {
  "use strict";

  var T = window.TZCCTools;
  var S = window.TZCCCommunity;
  if (!T || !S) return;

  function user() {
    try {
      return window.TZCCAuth && typeof window.TZCCAuth.getUser === "function" ? window.TZCCAuth.getUser() : null;
    } catch (err) {
      return null;
    }
  }

  function openLogin() {
    if (window.TZCCAuth && typeof window.TZCCAuth.openDialog === "function") {
      window.TZCCAuth.openDialog();
    } else {
      T.showToast("登录服务暂不可用，请稍后重试");
    }
  }

  var dom = {
    form: document.getElementById("create-form"),
    submit: document.getElementById("create-submit"),
    summary: document.getElementById("create-summary"),
    summaryList: document.getElementById("create-summary-list"),
    success: document.getElementById("create-success"),
    successText: document.getElementById("create-success-text"),
    successLink: document.getElementById("create-success-link"),
    mine: document.getElementById("create-mine"),
    desc: document.getElementById("create-description"),
    descCount: document.getElementById("create-desc-count"),
    descRequired: document.getElementById("create-description-required"),
    platform: document.getElementById("create-platform"),
    platformHint: document.getElementById("create-platform-hint"),
    date: document.getElementById("create-date"),
    deadline: document.getElementById("create-deadline")
  };

  var state = {
    submitting: false,
    redirectTimer: 0,
    events: [],
    mineState: "loading",
    mineError: ""
  };

  function setMinDates() {
    var today = T.todayString();
    if (dom.date) {
      dom.date.min = today;
      if (!dom.date.value) dom.date.value = "";
    }
    if (dom.deadline) dom.deadline.min = today;
  }

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function platformValue() {
    return fieldValue("create-platform") || "iRacing";
  }

  function platformLabel(value) {
    if (value === "iRacing") return "iRacing";
    if (/assetto|acc/i.test(value || "")) return "Assetto Corsa Competizione";
    return "其他平台";
  }

  function updatePlatformHints() {
    var platform = platformValue();
    if (dom.descRequired) {
      dom.descRequired.textContent = platform === "其他" ? "（选填，建议填写房间信息）" : "（" + platformLabel(platform) + " 必填）";
    }
    if (dom.platformHint) {
      if (platform === "iRacing") {
        dom.platformHint.textContent = "请在 iRacing 内创建 session 后，把 session 名称与服务器信息填入赛事说明。";
      } else if (platform === "Assetto Corsa Competizione") {
        dom.platformHint.textContent = "请在赛事说明中填写 ACC 服务器名（server name）与密码；无服务器名将无法通过审核。";
      } else {
        dom.platformHint.textContent = "请在赛事说明中写明平台、房间 / 服务器信息与准入要求。";
      }
    }
  }

  function validateField(key) {
    var field = dom.form ? dom.form.querySelector('[data-field="' + key + '"]') : null;
    if (!field) return "";
    var message = "";
    var today = T.todayString();
    if (key === "platform") {
      if (!fieldValue("create-platform")) message = "请选择游戏平台";
    } else if (key === "name") {
      var name = fieldValue("create-name");
      if (!name) message = "请填写赛事名称";
      else if (name.length < 2 || name.length >= 40) message = "赛事名称需 2–40 个字符";
    } else if (key === "track") {
      var track = fieldValue("create-track");
      if (!track) message = "请填写赛道";
      else if (track.length < 2 || track.length >= 40) message = "赛道需 2–40 个字符";
    } else if (key === "group") {
      if (!fieldValue("create-group")) message = "请选择组别";
    } else if (key === "format") {
      if (!fieldValue("create-format")) message = "请选择赛制";
    } else if (key === "date") {
      var date = fieldValue("create-date");
      if (!date) message = "请选择比赛日期";
      else if (!T.parseDate(date)) message = "比赛日期格式不正确";
      else if (date < today) message = "比赛日期不能早于今天（" + today + "）";
    } else if (key === "time") {
      var time = fieldValue("create-time");
      if (!time) message = "请选择开赛时间";
      else if (!T.parseTime(time)) message = "开赛时间格式不正确";
    } else if (key === "maxEntries") {
      var max = fieldValue("create-max");
      if (!max) message = "请填写人数上限";
      else if (!/^\d+$/.test(max) || Number(max) < 2 || Number(max) > 60) message = "人数上限必须是 2–60 的整数";
    } else if (key === "deadline") {
      var deadline = fieldValue("create-deadline");
      if (!deadline) message = "请选择报名截止日期";
      else if (!T.parseDate(deadline)) message = "报名截止日期格式不正确";
      else if (deadline < today) message = "报名截止不能早于今天（" + today + "）";
      else {
        var eventDate = fieldValue("create-date");
        if (eventDate && T.parseDate(eventDate) && deadline > eventDate) message = "报名截止不能晚于比赛日期";
      }
    } else if (key === "contact") {
      var contact = fieldValue("create-contact");
      if (!contact) message = "请填写联系方式";
      else if (contact.length < 2 || contact.length >= 50) message = "联系方式需 2–50 个字符";
    } else if (key === "description") {
      var desc = fieldValue("create-description");
      var platform = platformValue();
      if (desc.length > 500) message = "赛事说明最多 500 字";
      else if (platform === "iRacing" && desc.length < 8) {
        message = "选择 iRacing 时，请在赛事说明中填写 iRacing session 名称与服务器信息";
      } else if (platform === "Assetto Corsa Competizione" && desc.length < 6) {
        message = "选择 ACC 时，请在赛事说明中填写服务器名（server name）";
      }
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
      ["platform", "create-platform"],
      ["name", "create-name"],
      ["track", "create-track"],
      ["group", "create-group"],
      ["date", "create-date"],
      ["time", "create-time"],
      ["format", "create-format"],
      ["maxEntries", "create-max"],
      ["deadline", "create-deadline"],
      ["contact", "create-contact"],
      ["description", "create-description"]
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
    ["platform", "name", "track", "group", "date", "time", "format", "maxEntries", "deadline", "contact", "description"].forEach(function (key) {
      T.clearFieldError(dom.form.querySelector('[data-field="' + key + '"]'));
    });
  }

  function updateDescCount() {
    if (!dom.desc || !dom.descCount) return;
    dom.descCount.textContent = dom.desc.value.length + " / 500";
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
          title: "赛事记录加载失败",
          text: state.mineError,
          actions: [{ label: "重试", primary: true, onClick: loadMine }]
        })
      );
      return;
    }
    if (!state.events.length) {
      dom.mine.innerHTML = "";
      dom.mine.appendChild(
        T.emptyState({
          title: "还没有创建过社区赛事",
          text: "填写上方表单提交审核；创建成功后会在这里显示状态与分享入口。",
          actions: [{ label: "开始创建", primary: true, onClick: function () { document.getElementById("create").scrollIntoView({ behavior: "smooth", block: "start" }); } }]
        })
      );
      return;
    }
    var sorted = state.events.slice().sort(function (a, b) {
      return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
    });
    dom.mine.innerHTML = '<ul class="cp-list">' + sorted.map(function (event) {
      var status = S.statusOf(event);
      var badgeClass = status.code === "pending" ? "cp-badge--neutral" : status.code === "open" ? "cp-badge--solid" : "cp-badge--neutral";
      var url = "community-event.html?id=" + encodeURIComponent(event.id);
      return (
        '<li class="cp-list-item"><div><p class="cp-list-title"><a href="' + url + '">' + T.escapeHtml(event.name) + "</a></p>" +
        '<p class="cp-list-meta">' + T.escapeHtml(event.platform || "iRacing") + " · " +
        T.escapeHtml(T.formatDate(event.date, { weekday: false })) + (event.time ? " " + T.escapeHtml(event.time) : "") +
        " · " + T.escapeHtml(event.track) + " · " + T.escapeHtml(event.group) + " · " + event.maxEntries + " 人</p></div>" +
        '<div class="cp-list-side"><span class="cp-badge ' + badgeClass + '">' + T.escapeHtml(status.label) + "</span>" +
        '<a class="button ghost" href="' + url + '">详情</a>' +
        '<button class="cp-copy-btn" type="button" data-share-event="' + event.id + '">分享</button></div></li>'
      );
    }).join("") + "</ul>";
  }

  function loadMine() {
    state.mineState = "loading";
    renderMine();
    var started = Date.now();
    S.refreshMyCreatedEvents()
      .catch(function (err) {
        state.mineState = "error";
        state.mineError = (err && err.message) || "赛事记录加载失败，请稍后重试";
      })
      .then(function () {
        var wait = Math.max(0, 220 - (Date.now() - started));
        return T.delay(wait);
      })
      .then(function () {
        state.events = S.loadCreatedEvents();
        if (state.mineState !== "error") {
          state.mineState = "ready";
          state.mineError = "";
        }
        renderMine();
      });
  }

  function submit() {
    if (state.submitting) return;
    if (!user()) {
      showSummary([{ message: "创建社区赛事需要登录：请先登录，登录后可继续填写并提交。" }]);
      openLogin();
      return;
    }
    if (!validateAll()) return;
    state.submitting = true;
    dom.submit.disabled = true;
    dom.submit.textContent = "提交中…";
    var payload = {
      platform: platformValue(),
      name: fieldValue("create-name"),
      track: fieldValue("create-track"),
      date: fieldValue("create-date"),
      time: fieldValue("create-time"),
      group: fieldValue("create-group"),
      format: fieldValue("create-format"),
      maxEntries: Number(fieldValue("create-max")),
      deadline: fieldValue("create-deadline"),
      description: fieldValue("create-description"),
      contact: fieldValue("create-contact"),
      host: "社区主办方"
    };
    S.addEvent(payload)
      .then(function (event) {
        state.submitting = false;
        dom.submit.disabled = false;
        dom.submit.textContent = "提交审核";
        dom.form.hidden = true;
        dom.success.hidden = false;
        var url = "community-event.html?id=" + encodeURIComponent(event.id) + "&created=1";
        dom.successLink.href = url;
        dom.successText.textContent = "「" + event.name + "」（" + platformLabel(event.platform) + "）已创建，申请编号 " + event.id + "。状态为「待审核」，审核通过后开放报名。";
        loadMine();
        window.clearTimeout(state.redirectTimer);
        state.redirectTimer = window.setTimeout(function () {
          window.location.href = url;
        }, 1100);
      })
      .catch(function (err) {
        state.submitting = false;
        dom.submit.disabled = false;
        dom.submit.textContent = "提交审核";
        showSummary([{ message: (err && err.message) || "创建失败，请稍后重试" }]);
      });
  }

  function resetForm() {
    if (!dom.form) return;
    dom.form.reset();
    clearErrors();
    setMinDates();
    updatePlatformHints();
    updateDescCount();
    var name = document.getElementById("create-name");
    if (name) name.focus();
  }

  function bindEvents() {
    if (!dom.form) return;
    dom.form.addEventListener("submit", function (event) {
      event.preventDefault();
      submit();
    });
    dom.form.addEventListener("reset", function () {
      window.setTimeout(function () {
        clearErrors();
        setMinDates();
        updatePlatformHints();
        updateDescCount();
      }, 0);
    });
    ["platform", "name", "track", "group", "date", "time", "format", "maxEntries", "deadline", "contact", "description"].forEach(function (key) {
      var field = dom.form.querySelector('[data-field="' + key + '"]');
      if (!field) return;
      var control = field.querySelector("input, select, textarea");
      if (!control) return;
      control.addEventListener("blur", function () { validateField(key); });
      control.addEventListener("input", function () {
        if (field.classList.contains("is-invalid")) validateField(key);
        if (key === "description") updateDescCount();
        if (key === "date" && fieldValue("create-deadline")) validateField("deadline");
      });
      control.addEventListener("change", function () {
        if (field.classList.contains("is-invalid")) validateField(key);
        if (key === "platform") {
          updatePlatformHints();
          var descField = dom.form.querySelector('[data-field="description"]');
          if (descField && descField.classList.contains("is-invalid")) validateField("description");
        }
        if (key === "date" && fieldValue("create-deadline")) validateField("deadline");
      });
    });
    if (dom.mine) {
      dom.mine.addEventListener("click", function (event) {
        var button = event.target.closest("[data-share-event]");
        if (!button) return;
        var id = button.getAttribute("data-share-event");
        var url = window.location.origin + window.location.pathname.replace(/[^/]+$/, "") + "community-event.html?id=" + encodeURIComponent(id);
        T.copyText(url).then(function (ok) {
          T.showToast(ok ? "详情链接已复制" : "复制失败，请打开详情页后手动复制");
        });
      });
    }
    window.addEventListener("tzcc:auth-changed", function () {
      loadMine();
    });
  }

  function init() {
    setMinDates();
    updatePlatformHints();
    updateDescCount();
    bindEvents();
    loadMine();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
