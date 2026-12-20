




(function () {
  "use strict";
  function __tzOnReady(fn) { if (document.readyState === "loading") __tzOnReady(fn); else fn(); }

  var SCOPE_LABEL = { login: "禁登录", entry: "禁报名", both: "全部禁止" };
  var SCOPE_CLASS = { login: "soon", entry: "pending", both: "banned" };

  function $(id) { return document.getElementById(id); }

  function escapeHtml(v) {
    return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  function scopeOf(b) {
    var s = String((b && b.scope) || "both").trim().toLowerCase();
    return SCOPE_LABEL[s] ? s : "both";
  }

  
  function untilMs(b) {
    var raw = String((b && b.until) || "").trim();
    if (!raw) return 0;
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      var p = raw.split("-").map(Number);
      var ms = new Date(p[0], p[1] - 1, p[2], 23, 59, 59, 999).getTime();
      return isFinite(ms) ? ms : 0;
    }
    var t = Date.parse(raw);
    return isFinite(t) ? t : 0;
  }

  
  function isExpired(b) {
    if (b && typeof b.expired === "boolean") return b.expired;
    var u = untilMs(b);
    return !!u && u < Date.now();
  }

  function scopeLabel(b) { return SCOPE_LABEL[scopeOf(b)]; }
  function scopeClass(b) { return SCOPE_CLASS[scopeOf(b)]; }

  function durationText(b) {
    var until = String((b && b.until) || "").trim();
    return until ? "至 " + escapeHtml(until) : "永久";
  }

  function createdText(b) {
    var raw = String((b && b.createdAt) || "").trim();
    return raw ? escapeHtml(raw.replace("T", " ").slice(0, 7)) : "—";
  }

  function render(list) {
    var holder = $("bans-list");
    if (!holder) return;
    if (!(list && list.length)) {
      holder.innerHTML = '<tr><td colspan="6" class="bans-empty">当前没有封禁公示。</td></tr>';
      return;
    }
    holder.innerHTML = list
      .map(function (b) {
        var expired = isExpired(b);
        var target = (b.targetType === "id" ? "Steam ID：" : "用户：") + (b.userSteam || "");
        return (
          '<tr class="bans-row' + (expired ? " is-expired" : "") + '">' +
          '<td class="bans-target">' + escapeHtml(target) + "</td>" +
          '<td><span class="status ' + scopeClass(b) + '">' + scopeLabel(b) + "</span></td>" +
          "<td>" + durationText(b) + "</td>" +
          '<td class="bans-reason">' + escapeHtml(b.reason || "") + "</td>" +
          "<td>" + createdText(b) + "</td>" +
          '<td><span class="status ' + (expired ? "finished" : "banned") + '">' + (expired ? "已过期" : "生效中") + "</span></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  __tzOnReady(function () {
    window.fetch(new URL("/api/blacklist", window.location.href).href, { cache: "no-store" })
      .then(function (res) { return res.json(); })
      .then(function (list) { render(Array.isArray(list) ? list : []); })
      .catch(function () { render([]); });
  });
})();
