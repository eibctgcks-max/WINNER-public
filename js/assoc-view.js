


(function () {
  "use strict";
  function __tzOnReady(fn) { if (document.readyState === "loading") __tzOnReady(fn); else fn(); }

  function $(id) { return document.getElementById(id); }
  function escapeHtml(v) {
    return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  function render(list) {
    var holder = $("assoc-list");
    if (!holder) return;
    if (!(list && list.length)) {
      holder.innerHTML = '<p class="admin-help">暂无赛会信息。</p>';
      return;
    }
    holder.innerHTML = list
      .map(function (a) {
        return (
          '<article class="season-card">' +
          "<h3>" + escapeHtml(a.name || "") + "</h3>" +
          (a.intro ? '<p class="season-note">' + escapeHtml(a.intro) + "</p>" : "") +
          '<p class="season-meta">成员：' + escapeHtml((a.members || []).join(" · ")) + "</p>" +
          "</article>"
        );
      })
      .join("");
  }

  __tzOnReady(function () {
    window.fetch(new URL("/api/associations", window.location.href).href, { cache: "no-store" })
      .then(function (res) { return res.json(); })
      .then(function (list) { render(Array.isArray(list) ? list : []); });
  });
})();
