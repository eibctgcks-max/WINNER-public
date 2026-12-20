




(function () {
  "use strict";

  var T = window.TZCCTools;
  var S = window.TZCCCommunity;
  if (!T || !S) return;

  var dom = {
    loading: document.getElementById("event-loading"),
    content: document.getElementById("event-content"),
    state: document.getElementById("event-state"),
    title: document.getElementById("page-title"),
    crumb: document.getElementById("event-crumb"),
    lead: document.getElementById("event-lead"),
    status: document.getElementById("event-status"),
    platform: document.getElementById("event-platform"),
    host: document.getElementById("event-host"),
    factDate: document.getElementById("event-fact-date"),
    factTime: document.getElementById("event-fact-time"),
    factTrack: document.getElementById("event-fact-track"),
    factGroup: document.getElementById("event-fact-group"),
    infoGrid: document.getElementById("event-info-grid"),
    descPanel: document.getElementById("event-desc-panel"),
    desc: document.getElementById("event-desc"),
    count: document.getElementById("event-count"),
    max: document.getElementById("event-max"),
    remaining: document.getElementById("event-remaining"),
    progress: document.getElementById("event-progress"),
    progressBar: document.getElementById("event-progress-bar"),
    badge: document.getElementById("event-register-badge"),
    hint: document.getElementById("event-register-hint"),
    registered: document.getElementById("event-registered"),
    registeredMeta: document.getElementById("event-registered-meta"),
    actions: document.getElementById("event-register-actions"),
    registerBtn: document.getElementById("event-register-btn"),
    registerNote: document.getElementById("event-register-note"),
    share: document.getElementById("event-share"),
    shareStatus: document.getElementById("event-share-status"),
    copyFallback: document.getElementById("event-copy-fallback"),
    copyInput: document.getElementById("event-copy-input"),
    createdBanner: document.getElementById("created-banner-section"),
    createdShare: document.getElementById("created-share"),
    createdShareStatus: document.getElementById("created-share-status"),
    createdCopyFallback: document.getElementById("created-copy-fallback"),
    createdCopyInput: document.getElementById("created-copy-input"),
    modal: document.getElementById("event-modal"),
    modalRace: document.getElementById("event-modal-race"),
    modalError: document.getElementById("event-modal-error"),
    modalErrorText: document.getElementById("event-modal-error-text"),
    modalSuccess: document.getElementById("event-modal-success"),
    modalDone: document.getElementById("event-modal-done"),
    form: document.getElementById("event-register-form"),
    submit: document.getElementById("event-submit"),
    foot: document.getElementById("event-dialog-foot")
  };

  var state = {
    id: "",
    event: null,
    loading: true,
    error: "",
    notFound: false,
    submitting: false,
    pendingOpen: false,
    created: false
  };

  var modal = dom.modal ? new T.Modal(dom.modal, { initialFocus: "#event-team", canClose: function () { return !state.submitting; } }) : null;

  function user() {
    return window.TZCCAuth && typeof window.TZCCAuth.getUser === "function" ? window.TZCCAuth.getUser() : null;
  }

  function platformOf(event) {
    return S.normalizePlatform ? S.normalizePlatform(event && event.platform) : ((event && event.platform) || "iRacing");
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

  function platformClass(event) {
    var key = platformKey(event);
    return key === "iRacing" ? "cp-platform cp-platform--iracing" : key === "acc" ? "cp-platform cp-platform--acc" : "cp-platform cp-platform--other";
  }

  function modalUrl() {
    return window.location.origin + window.location.pathname + "?id=" + encodeURIComponent(state.id);
  }

  function scrollToEl(el) {
    if (!el) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }

  function statusInfo() {
    if (!state.event) return { code: "not-found", label: "赛事不存在", canRegister: false };
    try {
      return S.statusOf(state.event);
    } catch (err) {
      return { code: "error", label: "数据异常", canRegister: false };
    }
  }

  function badgeClass(code) {
    if (code === "open") return "cp-badge";
    if (code === "full" || code === "closed") return "cp-badge cp-badge--red";
    return "cp-badge cp-badge--neutral";
  }

  function showLoading() {
    if (dom.loading) dom.loading.hidden = false;
    if (dom.content) dom.content.hidden = true;
    if (dom.state) dom.state.hidden = true;
  }

  function showState(title, text, options) {
    if (!dom.state) return;
    if (dom.loading) dom.loading.hidden = true;
    if (dom.content) dom.content.hidden = true;
    dom.state.hidden = false;
    dom.state.innerHTML = "";
    dom.state.appendChild(
      T.emptyState({
        error: Boolean(options && options.error),
        title: title,
        text: text,
        actions: (options && options.actions) || []
      })
    );
    if (dom.title) dom.title.textContent = title;
    if (dom.status) {
      dom.status.className = "cp-badge cp-badge--red";
      dom.status.textContent = (options && options.statusLabel) || "赛事不可用";
    }
    if (dom.host) dom.host.textContent = "—";
    if (dom.platform) {
      dom.platform.className = "cp-platform";
      dom.platform.textContent = "—";
    }
    if (dom.factDate) dom.factDate.textContent = "—";
    if (dom.factTime) dom.factTime.textContent = "—";
    if (dom.factTrack) dom.factTrack.textContent = "—";
    if (dom.factGroup) dom.factGroup.textContent = "—";
    document.title = title + " | WINNER";
  }

  function buildInfo() {
    if (!dom.infoGrid || !state.event) return;
    var event = state.event;
    var rows = [];
    function add(label, value, wide) {
      if (!value) return;
      rows.push(
        '<div class="cp-info' + (wide ? " cp-info--wide" : "") + '"><dt>' + T.escapeHtml(label) + "</dt><dd>" +
        T.escapeHtml(value) + "</dd></div>"
      );
    }
    add("游戏平台", platformShort(event));
    add("比赛日期", T.formatDate(event.date, { weekday: true }));
    add("开赛时间", event.time || "");
    add("赛道", event.track);
    add("组别", event.group);
    add("赛制", event.format);
    add("人数上限", event.maxEntries + " 人");
    add("报名截止", event.deadline ? T.formatDate(event.deadline, { weekday: false }) + " 23:59" : "");
    add("联系方式", event.contact, true);
    dom.infoGrid.innerHTML = rows.join("");
  }

  function renderRegister() {
    if (!state.event) return;
    var event = state.event;
    var status = statusInfo();
    var count = 0;
    var remaining = event.maxEntries;
    var registered = false;
    var registration = null;
    try {
      count = S.countFor(event);
      remaining = S.remaining(event);
      registered = S.hasRegistered(event.id);
      registration = S.registrationsFor(event.id)[0] || null;
    } catch (err) {
      if (dom.hint) dom.hint.textContent = "报名数据读取失败，请刷新页面后重试。";
      if (dom.badge) {
        dom.badge.className = "cp-badge cp-badge--red";
        dom.badge.textContent = "数据异常";
      }
      if (dom.registerBtn) {
        dom.registerBtn.disabled = true;
        dom.registerBtn.className = "button ghost";
        dom.registerBtn.textContent = "报名暂不可用";
      }
      return;
    }
    var percent = event.maxEntries ? Math.min(100, Math.round((count / event.maxEntries) * 100)) : 0;

    if (dom.count) dom.count.textContent = String(count);
    if (dom.max) dom.max.textContent = String(event.maxEntries);
    if (dom.remaining) {
      if (status.code === "ended") dom.remaining.textContent = "赛事已结束";
      else if (status.code === "closed") dom.remaining.textContent = "报名已截止";
      else if (status.code === "pending") dom.remaining.textContent = "待审核";
      else dom.remaining.textContent = remaining > 0 ? "剩余 " + remaining + " 个名额" : "名额已满";
    }
    if (dom.progress) {
      dom.progress.setAttribute("aria-valuenow", String(percent));
      dom.progress.setAttribute("aria-valuetext", count + " / " + event.maxEntries + " 人");
    }
    if (dom.progressBar) {
      dom.progressBar.style.width = percent + "%";
      dom.progressBar.classList.toggle("is-full", percent >= 100);
    }
    if (dom.badge) {
      dom.badge.className = badgeClass(status.code);
      dom.badge.textContent = status.label;
    }

    if (dom.registered) dom.registered.hidden = !registered;
    if (registered && dom.registeredMeta) {
      dom.registeredMeta.textContent = "状态：待主办方确认" + (registration && registration.teamName ? " · " + registration.teamName : "");
    }

    var button = dom.registerBtn;
    if (!button) return;
    button.disabled = false;
    button.className = "button primary";
    button.hidden = false;

    if (status.code === "pending") {
      button.disabled = true;
      button.className = "button ghost";
      button.textContent = "赛事待审核";
      if (dom.hint) dom.hint.textContent = "赛事正在等待组委会审核，审核通过后会开放报名。你可以先分享详情链接给车手。";
      if (dom.registerNote) dom.registerNote.textContent = "审核通过后，本页会自动显示报名入口。";
    } else if (registered) {
      button.disabled = true;
      button.className = "button ghost";
      button.textContent = "你已报名本场赛事";
      if (dom.hint) dom.hint.textContent = "主办方确认前，报名状态为待确认；如需修改信息，请联系主办方。";
      if (dom.registerNote) dom.registerNote.textContent = "如需修改报名信息，请联系赛事主办方。";
    } else if (status.code === "ended") {
      button.disabled = true;
      button.className = "button ghost";
      button.textContent = "赛事已结束";
      if (dom.hint) dom.hint.textContent = "本场赛事已经结束，报名与成绩仅作展示。";
      if (dom.registerNote) dom.registerNote.textContent = "可以浏览其它仍在报名中的社区赛事。";
    } else if (status.code === "closed") {
      button.disabled = true;
      button.className = "button ghost";
      button.textContent = "报名已截止";
      if (dom.hint) dom.hint.textContent = "本场赛事的报名已截止，请联系主办方确认是否还有候补席位。";
      if (dom.registerNote) dom.registerNote.textContent = "截止时间以主办方公告为准。";
    } else if (status.code === "full") {
      button.disabled = true;
      button.className = "button ghost";
      button.textContent = "名额已满";
      if (dom.hint) dom.hint.textContent = "本场赛事报名人数已达上限；可联系主办方加入候补。";
      if (dom.registerNote) dom.registerNote.textContent = "如有车手退赛，名额可能重新释放。";
    } else if (!user()) {
      button.textContent = "登录后报名";
      if (dom.hint) dom.hint.textContent = "本场赛事仍在报名中；登录后填写车队、车辆与 SteamID 即可提交。";
      if (dom.registerNote) dom.registerNote.textContent = "登录成功后会自动继续报名流程。";
    } else {
      button.textContent = "立即报名";
      if (dom.hint) dom.hint.textContent = "本场赛事仍在报名中；提交后由主办方确认席位。";
      if (dom.registerNote) dom.registerNote.textContent = "提交后状态为「待主办方确认」。";
    }
    if (button.disabled) button.setAttribute("aria-disabled", "true");
    else button.removeAttribute("aria-disabled");
  }

  function renderEvent() {
    if (!state.event) return;
    var event = state.event;
    var status = statusInfo();
    if (dom.loading) dom.loading.hidden = true;
    if (dom.state) dom.state.hidden = true;
    if (dom.content) dom.content.hidden = false;
    if (dom.title) dom.title.textContent = event.name;
    if (dom.crumb) dom.crumb.textContent = event.name;
    if (dom.lead) dom.lead.textContent = "由 " + event.host + " 主办 · " + platformShort(event) + " · 社区赛事，非官方锦标赛。报名、规则、判罚与成绩由主办方负责。";
    if (dom.status) {
      dom.status.className = badgeClass(status.code);
      dom.status.textContent = status.label;
    }
    if (dom.host) dom.host.textContent = event.host;
    if (dom.platform) {
      dom.platform.className = platformClass(event);
      dom.platform.textContent = platformShort(event);
    }
    if (dom.factDate) dom.factDate.textContent = T.formatDate(event.date, { weekday: false });
    if (dom.factTime) dom.factTime.textContent = event.time || "待公布";
    if (dom.factTrack) dom.factTrack.textContent = event.track || "待公布";
    if (dom.factGroup) dom.factGroup.textContent = event.group || "待公布";
    buildInfo();
    if (dom.desc && dom.descPanel) {
      if (event.description) {
        dom.desc.textContent = event.description;
        dom.descPanel.hidden = false;
      } else {
        dom.descPanel.hidden = true;
      }
    }
    document.title = event.name + " · 社区赛事 | WINNER";
    if (dom.copyInput) dom.copyInput.value = modalUrl();
    if (dom.createdCopyInput) dom.createdCopyInput.value = modalUrl();
    if (state.created && dom.createdBanner) {
      dom.createdBanner.hidden = false;
      try {
        window.history.replaceState(null, "", "community-event.html?id=" + encodeURIComponent(state.id));
      } catch (err) {
        /* noop */
      }
      window.setTimeout(function () {
        dom.createdBanner.scrollIntoView({ block: "nearest", behavior: "auto" });
      }, 260);
    }
    renderRegister();
  }

  function loadEvent() {
    if (!state.id) {
      state.loading = false;
      state.notFound = true;
      showState("赛事不存在或已下线", "链接中没有赛事编号。请返回社区赛事列表重新选择，或创建一场新的社区比赛。", {
        statusLabel: "缺少赛事编号",
        actions: [
          { label: "返回社区赛事", href: "community-register.html", primary: true },
          { label: "创建社区比赛", href: "community-create.html" }
        ]
      });
      return;
    }
    state.loading = true;
    state.error = "";
    state.notFound = false;
    showLoading();
    var started = Date.now();
    S.refreshEvent(state.id)
      .then(function (event) {
        return T.delay(Math.max(0, 220 - (Date.now() - started))).then(function () { return event; });
      })
      .then(function (event) {
        if (!event) {
          state.loading = false;
          state.notFound = true;
          showState("赛事不存在或已下线", "链接可能已失效，或该赛事已被主办方删除。请返回社区赛事列表重新选择，或创建一场新的社区比赛。", {
            statusLabel: "赛事不存在",
            actions: [
              { label: "返回社区赛事", href: "community-register.html", primary: true },
              { label: "创建社区比赛", href: "community-create.html" }
            ]
          });
          return;
        }
        state.event = event;
        state.loading = false;
        try {
          renderEvent();
        } catch (err) {
          showState("赛事展示失败", "数据读取异常，请重试；如果问题持续，请稍后刷新页面。", {
            error: true,
            statusLabel: "数据异常",
            actions: [
              { label: "重试", primary: true, onClick: loadEvent },
              { label: "返回社区赛事", href: "community-register.html" }
            ]
          });
        }
      })
      .catch(function (err) {
        state.loading = false;
        state.error = err.message || "赛事数据加载失败";
        showState("赛事加载失败", state.error + " 你可以重试，或返回社区赛事列表。", {
          error: true,
          statusLabel: "加载失败",
          actions: [
            { label: "重新加载", primary: true, onClick: loadEvent },
            { label: "返回社区赛事", href: "community-register.html" }
          ]
        });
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

  function openModal() {
    if (!modal || !state.event) return;
    var status = statusInfo();
    if (status.code === "pending") {
      T.showToast("赛事仍在审核中，暂不可报名");
      return;
    }
    if (S.hasRegistered(state.event.id)) {
      T.showToast("你已报名本场赛事");
      renderRegister();
      return;
    }
    if (!status.canRegister) {
      T.showToast("当前不可报名：" + status.label);
      renderRegister();
      return;
    }
    if (!user()) {
      state.pendingOpen = true;
      openLogin();
      return;
    }
    dom.form.hidden = false;
    dom.submit.hidden = false;
    if (dom.foot) dom.foot.hidden = false;
    dom.submit.disabled = false;
    dom.submit.textContent = "提交报名";
    dom.modalSuccess.hidden = true;
    dom.modalError.hidden = true;
    dom.modalRace.innerHTML =
      "<strong>" + T.escapeHtml(state.event.name) + "</strong>" +
      '<span class="' + platformClass(state.event) + '">' + T.escapeHtml(platformShort(state.event)) + "</span>" +
      "<span>" + T.escapeHtml(T.formatDate(state.event.date, { weekday: true }) + (state.event.time ? " " + state.event.time : "")) + "</span>" +
      "<span>" + T.escapeHtml([state.event.track, state.event.group, state.event.format].filter(Boolean).join(" · ")) + "</span>";
    dom.form.reset();
    ["teamName", "carNumber", "carModel", "steamId"].forEach(function (key) {
      T.clearFieldError(dom.form.querySelector('[data-field="' + key + '"]'));
    });
    modal.open(dom.registerBtn);
  }

  function fieldValue(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function validateField(key) {
    var field = dom.form ? dom.form.querySelector('[data-field="' + key + '"]') : null;
    if (!field) return "";
    var message = "";
    if (key === "teamName") {
      var team = fieldValue("event-team");
      if (!team) message = "请填写车队名称";
      else if (team.length <= 2 || team.length >= 30) message = "车队名称需 2–30 个字符";
    } else if (key === "carNumber") {
      var number = fieldValue("event-car-number");
      if (!number) message = "请填写车号";
      else if (!/^[0-9A-Za-z-]{1,10}$/.test(number)) message = "车号需为 1–10 位字母、数字或短横线";
    } else if (key === "carModel") {
      var model = fieldValue("event-car-model");
      if (!model) message = "请填写车型";
      else if (model.length < 2 || model.length >= 40) message = "车型需 2–40 个字符";
    } else if (key === "steamId") {
      var steam = fieldValue("event-steam");
      if (!steam) message = "请填写 SteamID";
      else if (!/^\d{6,20}$/.test(steam)) message = "SteamID 应为 6–20 位数字";
    }
    T.setFieldError(field, message);
    return message;
  }

  function validateAll() {
    var first = null;
    ["teamName", "carNumber", "carModel", "steamId"].forEach(function (key) {
      var message = validateField(key);
      if (message && !first) first = key;
    });
    if (first) {
      T.focusField(dom.form.querySelector('[data-field="' + first + '"]'));
      return false;
    }
    return true;
  }

  function showModalError(message) {
    if (!dom.modalError || !dom.modalErrorText) return;
    dom.modalErrorText.textContent = message;
    dom.modalError.hidden = false;
    dom.modalError.scrollIntoView({ block: "nearest", behavior: "auto" });
  }

  function submit() {
    if (state.submitting || !state.event) return;
    if (!validateAll()) return;
    var u = user();
    if (!u) {
      state.pendingOpen = true;
      openLogin();
      return;
    }
    state.submitting = true;
    dom.submit.disabled = true;
    dom.submit.textContent = "提交中…";
    dom.modalError.hidden = true;
    var payload = {
      eventId: state.event.id,
      platform: platformOf(state.event),
      teamName: fieldValue("event-team"),
      carNumber: fieldValue("event-car-number"),
      carModel: fieldValue("event-car-model"),
      steamId: fieldValue("event-steam"),
      userId: String(u.id || u.username || ""),
      nickname: u.nickname || u.username || ""
    };
    S.addRegistration(payload).then(function (result) {
      state.submitting = false;
      dom.submit.disabled = false;
      dom.submit.textContent = "提交报名";
      if (!result.ok) {
        showModalError(result.message || "提交失败，请稍后重试");
        renderRegister();
        return;
      }
      dom.form.hidden = true;
      dom.submit.hidden = true;
      if (dom.foot) dom.foot.hidden = true;
      dom.modalSuccess.hidden = false;
      if (state.event && typeof state.event.registrationCount === "number") {
        state.event.registrationCount += 1;
      }
      renderRegister();
      T.showToast("社区报名已提交");
    });
  }

  function copyLink(button, statusEl, fallbackEl, inputEl) {
    var url = modalUrl();
    if (!statusEl) return;
    statusEl.textContent = "复制中…";
    T.copyText(url).then(function (ok) {
      if (ok) {
        statusEl.textContent = "链接已复制";
        if (fallbackEl) fallbackEl.hidden = true;
        T.showToast("链接已复制");
      } else {
        statusEl.textContent = "复制失败，请手动复制下面的链接";
        if (fallbackEl && inputEl) {
          fallbackEl.hidden = false;
          inputEl.value = url;
          inputEl.focus();
          inputEl.select();
        }
      }
      window.setTimeout(function () {
        if (statusEl.textContent === "链接已复制") statusEl.textContent = "";
      }, 2600);
    });
  }

  function bindEvents() {
    if (dom.registerBtn) {
      dom.registerBtn.addEventListener("click", function () {
        var status = statusInfo();
        if (!user()) {
          state.pendingOpen = true;
          openLogin();
          return;
        }
        if (status.canRegister && !S.hasRegistered(state.event.id)) openModal();
        else renderRegister();
      });
    }
    if (dom.form) {
      dom.form.addEventListener("submit", function (event) {
        event.preventDefault();
        submit();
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
    }
    if (dom.share) {
      dom.share.addEventListener("click", function () {
        copyLink(dom.share, dom.shareStatus, dom.copyFallback, dom.copyInput);
      });
    }
    if (dom.createdShare) {
      dom.createdShare.addEventListener("click", function () {
        copyLink(dom.createdShare, dom.createdShareStatus, dom.createdCopyFallback, dom.createdCopyInput);
      });
    }
    if (dom.modalDone) {
      dom.modalDone.addEventListener("click", function () {
        if (modal) modal.close();
        var panel = document.getElementById("event-register-title");
        if (panel) scrollToEl(panel);
      });
    }
    window.addEventListener("tzcc:auth-changed", function () {
      S.refreshMyRegistrations().catch(function () { return null; }).then(function () {
        if (state.event) renderRegister();
        if (state.pendingOpen && user()) {
          state.pendingOpen = false;
          window.setTimeout(openModal, 180);
        }
      });
    });
    window.addEventListener("storage", function (event) {
      if (event.key === S.EVENT_KEY || event.key === S.REG_KEY) loadEvent();
    });
  }

  function init() {
    var params = new URLSearchParams(window.location.search);
    state.id = params.get("id") || "";
    state.created = params.get("created") === "1";
    if (dom.modal && dom.modal.parentNode !== document.body) {
      dom.modal.classList.add("cp-page");
      document.body.appendChild(dom.modal);
    }
    bindEvents();
    loadEvent();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
