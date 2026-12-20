



(function () {
  "use strict";

  var WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  var MONTHS = ["1 月", "2 月", "3 月", "4 月", "5 月", "6 月", "7 月", "8 月", "9 月", "10 月", "11 月", "12 月"];

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function normalizeSpace(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ");
  }

  function parseDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!m) return null;
    var date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (Number.isNaN(date.getTime())) return null;
    if (date.getFullYear() !== Number(m[1]) || date.getMonth() !== Number(m[2]) - 1 || date.getDate() !== Number(m[3])) {
      return null;
    }
    return date;
  }

  function parseTime(value) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
    if (!m) return null;
    var h = Number(m[1]);
    var min = Number(m[2]);
    if (h < 0 || h > 23 || min < 0 || min > 59) return null;
    return { hours: h, minutes: min, text: pad(h) + ":" + pad(min) };
  }

  function toDateString(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate());
  }

  function todayString() {
    return toDateString(new Date());
  }

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function formatDate(value, options) {
    var date = value instanceof Date ? value : parseDate(value);
    if (!date) return String(value || "");
    options = options || {};
    var out = date.getFullYear() + " 年 " + MONTHS[date.getMonth()] + date.getDate() + " 日";
    if (options.weekday !== false) out += " " + WEEKDAYS[date.getDay()];
    return out;
  }

  function formatDateShort(value) {
    var date = value instanceof Date ? value : parseDate(value);
    if (!date) return String(value || "");
    return MONTHS[date.getMonth()] + date.getDate() + " 日 " + WEEKDAYS[date.getDay()];
  }

  function formatDateTime(value) {
    if (!value) return "";
    var date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return date.getFullYear() + "." + pad(date.getMonth() + 1) + "." + pad(date.getDate()) + " " +
      pad(date.getHours()) + ":" + pad(date.getMinutes());
  }

  function formatRelativeDeadline(deadline, now) {
    var end = deadlineEnd(deadline);
    if (!end) return "";
    var diff = end.getTime() - (now || Date.now());
    if (diff <= 0) return "已截止";
    var days = Math.ceil(diff / 86400000);
    if (days <= 1) return "今天截止";
    if (days <= 7) return "剩 " + days + " 天";
    return "";
  }

  function deadlineEnd(value) {
    var date = value instanceof Date ? value : parseDate(value);
    if (!date) return null;
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
  }

  function eventStart(event) {
    if (!event) return null;
    var date = parseDate(event.date);
    if (!date) return null;
    var time = parseTime(event.time);
    return new Date(date.getFullYear(), date.getMonth(), date.getDate(), time ? time.hours : 0, time ? time.minutes : 0);
  }

  function debounce(fn, wait) {
    var timer = 0;
    return function () {
      var args = arguments;
      var self = this;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        fn.apply(self, args);
      }, wait || 120);
    };
  }

  function copyText(text) {
    if (!text) return Promise.resolve(false);
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text).then(function () { return true; }).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.left = "-1000px";
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand && document.execCommand("copy");
      document.body.removeChild(area);
      return Boolean(ok);
    } catch (err) {
      return false;
    }
  }

  var toastTimer = 0;

  function showToast(message, tone) {
    var existing = document.querySelector(".cp-toast");
    if (!existing) {
      existing = document.createElement("div");
      existing.className = "cp-toast";
      existing.setAttribute("role", "status");
      existing.setAttribute("aria-live", "polite");
      document.body.appendChild(existing);
    }
    existing.textContent = message;
    existing.setAttribute("data-tone", tone || "info");
    existing.classList.add("is-show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      existing.classList.remove("is-show");
    }, 2600);
  }

  function setPressed(container, activeValue) {
    if (!container) return;
    Array.prototype.forEach.call(container.querySelectorAll("[data-filter]"), function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-filter") === activeValue));
    });
  }

  function visibleFocusable(root) {
    if (!root) return [];
    var nodes = root.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
    );
    return Array.prototype.filter.call(nodes, function (node) {
      if (node.hasAttribute("hidden") || node.closest("[hidden]")) return false;
      var rect = node.getBoundingClientRect();
      var style = window.getComputedStyle(node);
      return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
    });
  }

  function Modal(root, options) {
    this.root = root;
    this.options = options || {};
    this.dialog = root ? root.querySelector(".cp-dialog") : null;
    this.lastFocus = null;
    this.isOpen = false;
    this.onKeyDown = this.onKeyDown.bind(this);
    this.onClick = this.onClick.bind(this);
    if (!root || !this.dialog) return;
    root.addEventListener("click", this.onClick);
    Array.prototype.forEach.call(root.querySelectorAll("[data-modal-close]"), function (button) {
      button.addEventListener("click", this.close.bind(this));
    }, this);
  }

  Modal.prototype.open = function (trigger) {
    if (!this.root || this.isOpen) return;
    this.lastFocus = trigger || document.activeElement;
    this.root.hidden = false;
    this.isOpen = true;
    document.documentElement.classList.add("cp-modal-open");
    var root = this.root;
    

    void root.offsetWidth;
    root.classList.add("is-open");
    document.addEventListener("keydown", this.onKeyDown);
    var target = this.options.initialFocus
      ? this.dialog.querySelector(this.options.initialFocus)
      : null;
    if (!target) target = visibleFocusable(this.dialog)[0] || this.dialog;
    window.setTimeout(function () {
      try { target.focus(); } catch (err) { /* noop */ }
    }, 30);
    if (typeof this.options.onOpen === "function") this.options.onOpen();
  };

  Modal.prototype.close = function () {
    if (!this.root || !this.isOpen) return;
    if (typeof this.options.canClose === "function" && !this.options.canClose()) return;
    var root = this.root;
    this.isOpen = false;
    root.classList.remove("is-open");
    document.removeEventListener("keydown", this.onKeyDown);
    document.documentElement.classList.remove("cp-modal-open");
    window.setTimeout(function () {
      if (!root.classList.contains("is-open")) root.hidden = true;
    }, 200);
    if (typeof this.options.onClose === "function") this.options.onClose();
    if (this.lastFocus && typeof this.lastFocus.focus === "function") {
      try { this.lastFocus.focus(); } catch (err) { /* noop */ }
    }
    this.lastFocus = null;
  };

  Modal.prototype.onClick = function (event) {
    if (event.target === this.root) this.close();
  };

  Modal.prototype.onKeyDown = function (event) {
    if (!this.isOpen) return;
    if (event.key === "Escape") {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key !== "Tab") return;
    var nodes = visibleFocusable(this.dialog);
    if (!nodes.length) {
      event.preventDefault();
      this.dialog.focus();
      return;
    }
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  function fieldControl(field) {
    return field ? field.querySelector("input, select, textarea") : null;
  }

  function fieldError(field) {
    return field ? field.querySelector(".cp-field-error") : null;
  }

  function clearFieldError(field) {
    if (!field) return;
    field.classList.remove("is-invalid");
    var control = fieldControl(field);
    var error = fieldError(field);
    if (control) {
      control.removeAttribute("aria-invalid");
      var base = control.getAttribute("data-describedby") || "";
      if (base) control.setAttribute("aria-describedby", base);
      else control.removeAttribute("aria-describedby");
    }
    if (error) {
      error.hidden = true;
      error.textContent = "";
    }
  }

  function setFieldError(field, message) {
    if (!field) return;
    var control = fieldControl(field);
    var error = fieldError(field);
    if (!message) {
      clearFieldError(field);
      return;
    }
    field.classList.add("is-invalid");
    if (control) {
      control.setAttribute("aria-invalid", "true");
      var base = control.getAttribute("data-describedby") || "";
      var ids = base ? base.split(/\s+/).filter(Boolean) : [];
      if (error && error.id && ids.indexOf(error.id) < 0) ids.push(error.id);
      if (ids.length) control.setAttribute("aria-describedby", ids.join(" "));
    }
    if (error) {
      error.hidden = false;
      error.textContent = message;
    }
  }

  function focusField(field) {
    var control = fieldControl(field);
    if (!control) return;
    try {
      control.focus({ preventScroll: false });
    } catch (err) {
      control.focus();
    }
    if (typeof control.scrollIntoView === "function") {
      control.scrollIntoView({ block: "center", behavior: "auto" });
    }
  }

  function emptyState(options) {
    var el = document.createElement("div");
    el.className = "cp-state" + (options.error ? " cp-state--error" : "");
    var icon = options.error
      ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8v5"/><path d="M12 17h.01"/><circle cx="12" cy="12" r="9"/></svg>'
      : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v12H4z"/><path d="M4 7l4-3h8l4 3"/><path d="M9 12h6"/></svg>';
    el.innerHTML =
      '<span class="cp-state-icon">' + icon + "</span>" +
      '<p class="cp-state-title"></p>' +
      '<p class="cp-state-text"></p>' +
      '<div class="cp-state-actions"></div>';
    el.querySelector(".cp-state-title").textContent = options.title || "";
    el.querySelector(".cp-state-text").textContent = options.text || "";
    var actions = el.querySelector(".cp-state-actions");
    (options.actions || []).forEach(function (action) {
      var node;
      if (action.href) {
        node = document.createElement("a");
        node.href = action.href;
        node.className = "button " + (action.primary ? "primary" : "ghost");
        node.textContent = action.label;
      } else {
        node = document.createElement("button");
        node.type = "button";
        node.className = "button " + (action.primary ? "primary" : "ghost");
        node.textContent = action.label;
        if (action.onClick) node.addEventListener("click", action.onClick);
      }
      actions.appendChild(node);
    });
    if (!(options.actions || []).length) actions.remove();
    return el;
  }

  function skeletonCards(count) {
    var wrap = document.createElement("div");
    wrap.className = "cp-skel-grid";
    wrap.setAttribute("aria-hidden", "true");
    var html = "";
    for (var i = 0; i < (count || 3); i += 1) {
      html +=
        '<div class="cp-skel-card">' +
        '<span class="cp-skel cp-skel--date"></span>' +
        '<div class="cp-skel-stack"><span class="cp-skel cp-skel--title"></span>' +
        '<span class="cp-skel cp-skel--short"></span>' +
        '<span class="cp-skel" style="width:min(320px,84%)"></span></div>' +
        '<span class="cp-skel cp-skel--pill"></span>' +
        "</div>";
    }
    wrap.innerHTML = html;
    return wrap;
  }

  function setRegionBusy(region, busy) {
    if (!region) return;
    if (busy) region.setAttribute("aria-busy", "true");
    else region.removeAttribute("aria-busy");
  }

  function delay(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, ms);
    });
  }

  function formatStatus(status) {
    var map = {
      pending: "待审核",
      approved: "已通过",
      rejected: "已驳回",
      open: "报名开放",
      soon: "即将开放",
      finished: "已完赛",
      appeal: "赛后申诉",
      final: "待公布",
      draft: "草稿"
    };
    return map[status] || status || "未知";
  }

  window.TZCCTools = {
    WEEKDAYS: WEEKDAYS,
    MONTHS: MONTHS,
    pad: pad,
    escapeHtml: escapeHtml,
    normalizeSpace: normalizeSpace,
    parseDate: parseDate,
    parseTime: parseTime,
    toDateString: toDateString,
    todayString: todayString,
    startOfDay: startOfDay,
    formatDate: formatDate,
    formatDateShort: formatDateShort,
    formatDateTime: formatDateTime,
    formatRelativeDeadline: formatRelativeDeadline,
    deadlineEnd: deadlineEnd,
    eventStart: eventStart,
    debounce: debounce,
    copyText: copyText,
    showToast: showToast,
    setPressed: setPressed,
    Modal: Modal,
    clearFieldError: clearFieldError,
    setFieldError: setFieldError,
    focusField: focusField,
    emptyState: emptyState,
    skeletonCards: skeletonCards,
    setRegionBusy: setRegionBusy,
    delay: delay,
    formatStatus: formatStatus
  };
})();
