


(function () {
  "use strict";
  function __tzOnReady(fn) { if (document.readyState === "loading") __tzOnReady(fn); else fn(); }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function render() {
    var list = document.getElementById("changelog-list");
    if (!list || !window.TZCCChangelogStore) return;
    var entries = window.TZCCChangelogStore.load();
    if (!entries.length) {
      list.innerHTML = '<p class="admin-help">暂无更新记录。</p>';
      return;
    }
    
    function versionParts(v) {
      return String(v || "").replace(/^v/i, "").split(".").map(function (n) {
        var num = parseInt(n, 10);
        return isNaN(num) ? 0 : num;
      });
    }
    function compareVersionDesc(a, b) {
      var pa = versionParts(a.version), pb = versionParts(b.version);
      for (var i = 0; i < Math.min(pa.length, pb.length); i++) {
        var x = pa[i] || 0, y = pb[i] || 0;
        if (x !== y) return y - x;
      }
      return 0;
    }
    var sorted = entries.slice().sort(function (a, b) {
      var byDate = String(b.date || "").localeCompare(String(a.date || ""));
      return byDate !== 0 ? byDate : compareVersionDesc(a, b);
    });
    list.innerHTML = sorted
      .map(function (e) {
        var badge = e.badge
          ? '<span class="status approved changelog-badge">' + escapeHtml(e.badge) + "</span>"
          : "";
        var ver = e.version
          ? '<span class="changelog-version">' + escapeHtml(e.version) + "</span>"
          : "";
        var items = (e.items || [])
          .map(function (s) {
            return "<li>" + escapeHtml(s) + "</li>";
          })
          .join("");
        return (
          '<article class="changelog-entry">' +
          '<div class="changelog-meta">' +
          "<time>" + escapeHtml(e.date || "") + "</time>" +
          ver +
          badge +
          "</div>" +
          "<h3>" + escapeHtml(e.title || "") + "</h3>" +
          (items ? '<ul class="changelog-items">' + items + "</ul>" : "") +
          "</article>"
        );
      })
      .join("");
  }

  __tzOnReady(render);
  window.addEventListener("tzcc:changelog-updated", render);
})();
