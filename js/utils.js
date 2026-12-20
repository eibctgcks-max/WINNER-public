



(function () {
  "use strict";

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }

  
  function fmtTime(value) {
    if (!value) return "--";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value).replace("T", " ").slice(0, 17);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  
  function fmtDate(value) {
    if (!value) return "--";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value).slice(0, 10);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  
  function api(path, opts) {
    if (window.TZCCAuth && window.TZCCAuth.api) return window.TZCCAuth.api(path, opts || {});
    var o = opts || {};
    var headers = Object.assign({}, o.headers || {});
    var init = { method: o.method || "GET", headers: headers };
    if (o.body !== undefined) {
      headers["Content-Type"] = "application/json; charset=utf-8";
      init.body = JSON.stringify(o.body);
    }
    var controller = new AbortController();
    init.signal = controller.signal;
    var timer = window.setTimeout(function () { controller.abort(); }, 10000);
    return window.fetch(path, init)
      .then(function (res) {
        window.clearTimeout(timer);
        return res.text().then(function (text) {
          var data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) {}
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .catch(function () {
        window.clearTimeout(timer);
        return { ok: false, status: 0, data: { error: "网络请求失败或超时" } };
      });
  }

  
  function emptyHtml(text) {
    return '<p class="admin-help">' + escapeHtml(text || "暂无数据") + "</p>";
  }

  
  function confirmDialog(message, onOk, danger) {
    var overlay = document.createElement("div");
    overlay.className = "auth-overlay";
    overlay.innerHTML =
      '<div class="auth-dialog team-dialog" role="dialog" aria-modal="true">' +
      '<p class="eyebrow accent">CONFIRM</p>' +
      '<h3>确认操作</h3>' +
      '<p class="admin-help" style="margin:12px 0;">' + escapeHtml(message) + "</p>" +
      '<div class="team-dialog-actions">' +
      '<button class="button ' + (danger ? "primary" : "primary") + '" type="button" data-cf-ok>确认</button>' +
      '<button class="button ghost" type="button" data-cf-cancel>取消</button>' +
      "</div>" +
      "</div>";
    document.body.appendChild(overlay);
    overlay.addEventListener("click", function (e) {
      if (e.target.closest("[data-cf-ok]")) { overlay.remove(); if (onOk) onOk(); }
      if (e.target.closest("[data-cf-cancel]")) overlay.remove();
    });
  }

  window.TZCCUtil = {
    escapeHtml: escapeHtml,
    fmtTime: fmtTime,
    fmtDate: fmtDate,
    api: api,
    emptyHtml: emptyHtml,
    confirmDialog: confirmDialog
  };
})();
