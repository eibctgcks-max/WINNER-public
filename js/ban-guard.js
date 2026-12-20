






(function () {
  "use strict";

  var state = { checked: false, banned: false, info: null };
  var checking = null;

  function token() {
    try { return window.localStorage.getItem("tzcc.auth.token") || ""; } catch (e) { return ""; }
  }

  function escapeHtml(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  

  function showBanDialog(info) {
    if (document.querySelector(".ban-guard-overlay")) return;
    var overlay = document.createElement("div");
    overlay.className = "auth-overlay ban-guard-overlay";
    var reasons = (info.reasons && info.reasons.length ? info.reasons : ["参赛资格已暂停"]).map(function (r) {
      return "<li>" + escapeHtml(r) + "</li>";
    }).join("");
    var untilText = info.permanent
      ? "永久"
      : (info.until ? "至 " + escapeHtml(info.until) : "以赛会公告为准");
    overlay.innerHTML =
      '<div class="auth-dialog ban-guard-dialog" role="dialog" aria-modal="true" aria-label="参赛资格提示">' +
      '<button class="auth-close" type="button" data-ban-close aria-label="关闭">&times;</button>' +
      '<p class="eyebrow accent">PARTICIPATION SUSPENDED</p>' +
      "<h3>参赛资格已暂停</h3>" +
      '<p class="ban-guard-lead">你的账号当前处于禁赛状态，暂时无法报名或参加 WINNER 赛事。</p>' +
      '<ul class="ban-guard-reasons">' + reasons + "</ul>" +
      '<p class="ban-guard-meta">禁赛期限：<strong>' + untilText + "</strong></p>" +
      (info.licensePoints !== null && info.licensePoints !== undefined
        ? '<p class="ban-guard-meta">当前驾照分：<strong>' + escapeHtml(info.licensePoints) + "</strong></p>"
        : "") +
      '<div class="ban-guard-actions">' +
      '<a class="button primary" href="reports.html">提交申诉</a>' +
      '<button class="button ghost" type="button" data-ban-close>我知道了</button>' +
      "</div>" +
      '<p class="auth-foot">如有异议，可在「我的举报与申诉」提交申诉，组委会将在核实后处理。</p>' +
      "</div>";
    document.body.appendChild(overlay);
  }

  

  function check() {
    if (checking) return checking;
    var t = token();
    if (!t) {
      state = { checked: true, banned: false, info: null };
      return Promise.resolve(state);
    }
    checking = window
      .fetch(new URL("/api/me/status", window.location.href).href, {
        cache: "no-store",
        headers: { Authorization: "Bearer " + t },
      })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        state.checked = true;
        state.info = data;
        state.banned = Boolean(data && data.banned);
        if (state.banned) {
          var key = "tzcc.ban.notified";
          var notified = false;
          try { notified = window.sessionStorage.getItem(key) === "1"; } catch (e) {}
          if (!notified) {
            showBanDialog(data);
            try { window.sessionStorage.setItem(key, "1"); } catch (e) {}
          }
        } else {
          try { window.sessionStorage.removeItem("tzcc.ban.notified"); } catch (e) {}
        }
        return state;
      })
      .catch(function () {
        state.checked = true;
        return state;
      })
      .then(function (s) {
        checking = null;
        return s;
      });
    return checking;
  }

  

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    if (t.closest("[data-ban-close]")) {
      var overlay = document.querySelector(".ban-guard-overlay");
      if (overlay) overlay.remove();
      return;
    }
    
    if (t.classList && t.classList.contains("ban-guard-overlay")) {
      t.remove();
    }
  });

  

  window.TZCCBanGuard = {
    check: check,
    isBanned: function () { return state.banned; },
    getInfo: function () { return state.info; },
    showBanDialog: function () { showBanDialog(state.info || {}); },
  };

  
  function boot() {
    window.setTimeout(function () { check(); }, 300);
  }
  if (document.readyState === "complete") boot();
  else window.addEventListener("load", boot);
  window.addEventListener("tzcc:auth-changed", function () { check(); });
})();
