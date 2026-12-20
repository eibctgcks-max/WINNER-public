


(function () {
  "use strict";
  function __tzOnReady(fn) { if (document.readyState === "loading") __tzOnReady(fn); else fn(); }

  function $(id) { return document.getElementById(id); }
  function escapeHtml(v) {
    return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }


  function fmtTime(value) {
    if (!value) return "--";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value).replace("T", " ").slice(0, 17);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  var statusMap = { pending: "待处理", processing: "处理中", resolved: "已解决" };

  function render(list) {
    var holder = $("reports-list");
    if (!holder) return;
    if (!(list && list.length)) {
      holder.innerHTML = '<p class="admin-help">暂无举报记录。可在右上角「举报」入口提交。</p>';
      return;
    }
    holder.innerHTML = list
      .slice()
      .reverse()
      .map(function (r) {
        return (
          '<article class="season-card">' +
          '<div class="season-card-head"><h3>' + escapeHtml(r.targetType + ": " + r.target) + "</h3>" +
          '<span class="status ' + escapeHtml(r.status || "pending") + '">' + escapeHtml(statusMap[r.status] || r.status) + "</span></div>" +
          '<p class="season-note">类型：' + escapeHtml(r.type || "") + " · " + escapeHtml(r.reason || "") + "</p>" +
          (r.evidence && r.evidence.length ? '<p class="season-meta">证据：' + escapeHtml(r.evidence.join(" · ")) + "</p>" : "") +
          (r.result ? '<p class="season-meta">处理结果：' + escapeHtml(r.result) + "</p>" : "") +
          '<p class="season-meta">' + escapeHtml(fmtTime(r.createdAt)) + "</p>" +
          (r.status === "pending" ? '<button class="button ghost compact-button" type="button" data-del-report="' + escapeHtml(r.id) + '">删除</button>' : "") +
          "</article>"
        );
      })
      .join("");
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var del = target.closest("[data-del-report]");
    if (del && window.TZCCAuth) {
      window.TZCCAuth.api("/api/reports/" + del.dataset.delReport, { method: "DELETE" }).then(function () {
        load();
      });
    }
  });

  function load() {
    var holder = $("reports-list");
    if (!holder) return;
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) {
      holder.innerHTML = '<p class="admin-help">请先登录后查看我的举报。</p>';
      return;
    }
    window.TZCCAuth.api("/api/reports", { method: "GET" }).then(function (res) {
      render(res.ok && Array.isArray(res.data) ? res.data : []);
    });
  }

  __tzOnReady(load);
})();
