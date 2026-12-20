
(function () {
  "use strict";
  var root = document.getElementById("penalties-list");
  if (!root) return;

  var data = (window.TZCC_PENALTIES || []).slice();
  var filterBox = document.getElementById("penalties-filter");
  var countBox = document.getElementById("penalties-count");
  var currentFilter = "all";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function levelClass(short) {
    if (short === "等级一") return "lv1";
    if (short === "等级二") return "lv2";
    if (short === "等级三") return "lv3";
    return "lv0";
  }

  function render() {
    var list = data.filter(function (d) {
      if (currentFilter === "all") return true;
      return d.level_short === currentFilter;
    });

    if (countBox) {
      countBox.textContent = "共 " + list.length + " 份判罚决定书";
    }

    if (!list.length) {
      root.innerHTML = '<div class="penalty-empty">暂无符合条件的判罚记录</div>';
      return;
    }

    root.innerHTML = list.map(function (d, i) {
      var lv = levelClass(d.level_short);
      var clauses = (d.clauses || []).length ? "第 " + d.clauses.join("、") + " 条" : "";
      var detailId = "pen-detail-" + i;
      return '' +
        '<article class="penalty-card ' + lv + '">' +
          '<div class="penalty-head">' +
            '<div class="penalty-id">' +
              '<span class="penalty-no">' + esc(d.pen_id) + '</span>' +
              '<span class="penalty-date">' + esc(d.date) + '</span>' +
            '</div>' +
            '<span class="penalty-level ' + lv + '">' + esc(d.level_short) + ' · ' + esc(d.level_kind) + '</span>' +
          '</div>' +
          '<div class="penalty-body">' +
            '<div class="penalty-driver">' + esc(d.driver || "—") + '</div>' +
            '<div class="penalty-meta">' +
              (d.location ? '<span><strong>地点</strong>' + esc(d.location) + '</span>' : '') +
              (clauses ? '<span><strong>条款</strong>' + esc(clauses) + '</span>' : '') +
              '<span><strong>处罚</strong>' + esc(d.penalty_clean || d.penalty) + '</span>' +
            '</div>' +
            '<p class="penalty-summary">' + esc(d.summary) + '</p>' +
          '</div>' +
          '<button class="penalty-toggle" type="button" aria-expanded="false" aria-controls="' + detailId + '">展开完整决定书</button>' +
          '<div class="penalty-detail" id="' + detailId + '" hidden>' +
            (d.facts ? '<h3>一、事故事实</h3><p>' + esc(d.facts) + '</p>' : '') +
            (d.liability ? '<h3>二、事故责任认定</h3><p>' + esc(d.liability) + '</p>' : '') +
            (d.reasons ? '<h3>四、从轻判罚理由</h3><p>' + esc(d.reasons) + '</p>' : '') +
            (d.appeal_note ? '<h3>五、决定执行与申诉</h3><p>' + esc(d.appeal_note) + '</p>' : '') +
            '<p class="penalty-source">来源文件：' + esc(d.source) + '</p>' +
          '</div>' +
        '</article>';
    }).join("");

    root.querySelectorAll(".penalty-toggle").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("aria-controls");
        var box = document.getElementById(id);
        if (!box) return;
        var open = btn.getAttribute("aria-expanded") === "true";
        btn.setAttribute("aria-expanded", open ? "false" : "true");
        btn.textContent = open ? "展开完整决定书" : "收起";
        if (open) box.setAttribute("hidden", "");
        else box.removeAttribute("hidden");
      });
    });
  }

  if (filterBox) {
    filterBox.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-pen-filter]");
      if (!btn) return;
      currentFilter = btn.getAttribute("data-pen-filter");
      filterBox.querySelectorAll("[data-pen-filter]").forEach(function (b) {
        b.classList.toggle("active", b === btn);
      });
      render();
    });
  }

  render();
})();
