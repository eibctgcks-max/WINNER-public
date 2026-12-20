


(function () {
  "use strict";

  function escapeHtml(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function openReportDialog() {
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) {
      if (window.TZCCAuth && window.TZCCAuth.showToast) window.TZCCAuth.showToast("请先登录后再提交举报。");
      if (window.TZCCAuth && window.TZCCAuth.openDialog) window.TZCCAuth.openDialog();
      return;
    }
    if (document.querySelector(".auth-overlay")) return;
    var overlay = document.createElement("div");
    overlay.className = "auth-overlay";
    overlay.innerHTML =
      '<div class="auth-dialog team-dialog" role="dialog" aria-modal="true">' +
      '<button class="auth-close" type="button" data-rf-close aria-label="关闭">&times;</button>' +
      '<p class="eyebrow accent">REPORT</p>' +
      "<h3>提交举报</h3>" +
      '<form class="auth-form" id="report-form" novalidate>' +
      '<div class="form-grid">' +
      '<label class="auth-field">目标类型<select id="rf-type">' +
      '<option value="user">用户</option>' +
      '<option value="player">车手</option>' +
      '<option value="page">页面</option>' +
      '<option value="other">其他</option>' +
      "</select></label>" +
      '<label class="auth-field">举报类型<input id="rf-cat" type="text" placeholder="如：作弊 / 辱骂 / 撞车"></label>' +
      "</div>" +
      '<label class="auth-field">举报目标<input id="rf-target" type="text" placeholder="用户名 / Steam ID / 页面地址" required></label>' +
      '<label class="auth-field">举报理由<textarea id="rf-reason" rows="3" required></textarea></label>' +
      '<label class="auth-field">证据链接（每行一条）<textarea id="rf-evidence" rows="2" placeholder="https://..."></textarea></label>' +
      '<p class="auth-error" id="rf-error" hidden></p>' +
      '<div class="team-dialog-actions">' +
      '<button class="button primary" type="submit">提交举报</button>' +
      "</div>" +
      "</form>" +
      '<p class="auth-foot">提交后可在「我的举报」页查看处理进度。</p>' +
      "</div>";
    document.body.appendChild(overlay);
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-report-open]")) {
      openReportDialog();
      return;
    }
    if (target.closest("[data-rf-close]")) {
      var ov = document.querySelector(".auth-overlay");
      if (ov) ov.remove();
    }
  });

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || form.id !== "report-form") return;
    event.preventDefault();
    var target = document.getElementById("rf-target").value;
    var reason = document.getElementById("rf-reason").value;
    if (!target || !reason) {
      document.getElementById("rf-error").textContent = "请填写举报目标与理由";
      document.getElementById("rf-error").hidden = false;
      return;
    }
    var evidence = document.getElementById("rf-evidence").value
      .split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "提交中..."; }
    window.TZCCAuth.api("/api/reports", {
      method: "POST",
      body: {
        targetType: document.getElementById("rf-type").value,
        type: document.getElementById("rf-cat").value.trim(),
        target: target,
        reason: reason,
        evidence: evidence
      }
    }).then(function (res) {
      if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "提交举报"; }
      var ov = document.querySelector(".auth-overlay");
      if (ov) ov.remove();
      if (res.ok) {
        window.TZCCAuth.showToast("举报已提交，可在「我的举报」页查看进度");
      } else {
        window.TZCCAuth.showToast((res.data && res.data.error) || "提交失败");
      }
    });
  });

  
  document.addEventListener("DOMContentLoaded", function () {
    if (document.querySelector(".report-float")) return;
    var btn = document.createElement("button");
    btn.className = "report-float";
    btn.type = "button";
    btn.setAttribute("data-report-open", "");
    btn.title = "举报入口";
    btn.innerHTML = '<span class="report-float-icon">⚑</span><span class="report-float-text">举报</span>';
    document.body.appendChild(btn);
  });
})();
