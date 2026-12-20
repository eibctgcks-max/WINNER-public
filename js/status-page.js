
(function () {
  "use strict";

  function q(name) {
    try {
      return new URLSearchParams(window.location.search).get(name) || "";
    } catch (e) {
      return "";
    }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  var kind = (document.querySelector("[data-status-kind]") || {}).dataset
    ? document.querySelector("[data-status-kind]").dataset.statusKind
    : "";

  
  if (kind === "denied") {
    var reason = q("reason");
    var next = q("next");
    var title = document.querySelector("h1");
    var desc = document.getElementById("status-desc");
    var reasons = document.getElementById("status-reasons");
    var loginBtn = document.getElementById("status-login-btn");
    var topMeta = document.getElementById("status-topbar-meta");
    if (topMeta) topMeta.textContent = "403 · ACCESS DENIED";

    if (reason === "login") {
      if (title) title.textContent = "请先登录后再继续";
      if (desc) desc.textContent = "这个页面需要登录后才能访问。登录成功后会自动回到这里。";
      if (reasons) {
        reasons.innerHTML =
          "<li>你当前处于未登录状态</li>" +
          "<li>登录后即可访问个人设置、报名记录等功能</li>" +
          "<li>还没有账号？可直接注册，注册需要绑定 Steam 账号</li>";
      }
    } else if (reason === "banned") {
      if (title) title.textContent = "账号当前处于禁赛状态";
      if (desc) desc.textContent = "你的账号被限制访问部分功能。如对判罚有异议，可通过申诉渠道处理。";
      if (reasons) {
        reasons.innerHTML =
          "<li>账号处于禁赛 / 限制状态</li>" +
          "<li>报名与参赛相关功能已暂停</li>" +
          "<li>可在「举报与申诉」提交申诉</li>";
      }
    } else if (reason === "role") {
      if (title) title.textContent = "你没有访问这个页面的权限";
      if (desc) desc.textContent = "该页面仅对特定角色开放（例如赛事管理后台）。";
      if (reasons) {
        reasons.innerHTML =
          "<li>当前账号角色不足</li>" +
          "<li>如需管理权限，请联系组委会开通</li>";
      }
    }

    if (loginBtn) {
      loginBtn.addEventListener("click", function () {
        if (next) {
          try { window.localStorage.setItem("tzcc.afterLogin", next); } catch (e) {}
        }
      });
    }

    
    try {
      var token = window.localStorage.getItem("tzcc.auth.token");
      if (token) {
        if (loginBtn) loginBtn.style.display = "none";
        
        if (next) {
          var target = String(next);
          
          if (target.charAt(0) === "/" || /^[a-z0-9._-]+\.html/i.test(target)) {
            window.location.replace(target);
            return;
          }
        }
      }
    } catch (e) {}
  }

  
  if (kind === "error") {
    var code = q("code") || q("id") || "";
    var topMeta2 = document.getElementById("status-topbar-meta");
    if (topMeta2) topMeta2.textContent = "500 · SYSTEM ERROR";
    setText("status-code-text", code || "—");
    var now = new Date();
    setText(
      "status-time-text",
      now.getFullYear() + "-" +
      String(now.getMonth() + 1).padStart(2, "0") + "-" +
      String(now.getDate()).padStart(2, "0") + " " +
      String(now.getHours()).padStart(2, "0") + ":" +
      String(now.getMinutes()).padStart(2, "0")
    );
    var retry = document.getElementById("status-retry");
    if (retry) {
      retry.addEventListener("click", function () {
        var back = q("back");
        if (back) {
          window.location.href = back;
        } else {
          window.location.reload();
        }
      });
    }
  }

  
  if (kind === "soon") {
    var feature = q("feature") || "该功能";
    var eta = q("eta") || "";
    var topMeta3 = document.getElementById("status-topbar-meta");
    if (topMeta3) topMeta3.textContent = "WIP · COMING SOON";

    setText("status-feature", feature);
    if (eta) {
      setText("status-title", feature + "正在开发中");
      setText("status-progress", eta);
    }
    var fill = document.getElementById("status-progress-fill");
    if (fill) {
      
      var pct = 62;
      var h = String(window.location.hash || "");
      var m = h.match(/p=(\d{1,3})/);
      if (m) pct = Math.min(5, Math.min(96, Number(m[1])));
      window.setTimeout(function () {
        fill.style.width = pct + "%";
      }, 200);
    }
  }

  /* ---------- 404 ---------- */
  if (kind === "notfound") {
    var topMeta4 = document.getElementById("status-topbar-meta");
    if (topMeta4) topMeta4.textContent = "404 · NOT FOUND";
  }

  
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      window.location.href = "index.html";
    }
  });

  
  window.addEventListener("tzcc:auth-changed", function () {
    var next = q("next");
    var token = null;
    try { token = window.localStorage.getItem("tzcc.auth.token"); } catch (e) {}
    if (next && token) {
      window.location.href = next;
    }
  });

  
  try {
    var after = window.localStorage.getItem("tzcc.afterLogin");
    var tk = window.localStorage.getItem("tzcc.auth.token");
    if (after && tk) {
      window.localStorage.removeItem("tzcc.afterLogin");
      window.location.href = after;
    }
  } catch (e) {}
})();
