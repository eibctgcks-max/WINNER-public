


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


  function fmtTime(value) {
    if (!value) return "--";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value).replace("T", " ").slice(0, 17);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function $(id) {
    return document.getElementById(id);
  }

  var pendingAvatar = ""; 

  

  function renderIdentity(user) {
    $("profile-avatar").textContent = (user.nickname || user.username || "T").slice(0, 1).toUpperCase();
    $("profile-avatar").style.backgroundImage = user.avatar ? "url('" + user.avatar + "')" : "";
    $("profile-nickname").textContent = user.nickname || user.username || "车手";
    $("profile-meta").textContent =
      "@" + user.username + (user.role === "admin" ? " · 组委会管理员" : " · 注册车手");
    $("pf-nickname").value = user.nickname || user.username || "";
    updateAvatarPreview(user.avatar || "");
  }

  function updateAvatarPreview(url) {
    var preview = $("pf-avatar-preview");
    if (!preview) return;
    var letter = ($("pf-nickname").value || "T").slice(0, 1).toUpperCase();
    if (url) {
      preview.style.backgroundImage = "url('" + url + "')";
      preview.textContent = "";
    } else {
      preview.style.backgroundImage = "";
      preview.textContent = letter;
    }
  }

  

  function raceTitle(raceId) {
    var races = window.TZCCScheduleStore ? window.TZCCScheduleStore.load() : [];
    var race = races.find(function (r) { return r.id === raceId; });
    return race ? race.date + " / " + race.title + " / " + race.track : "未关联场次";
  }

  function statusText(status) {
    var map = {
      pending: "待审核",
      approved: "已批准",
      rejected: "已驳回",
    };
    return map[status] || status || "--";
  }

  function renderEntries(list) {
    var total = list.length;
    var approved = list.filter(function (r) { return r.status === "pending"; }).length;
    $("stat-total").textContent = String(total);
    $("stat-approved").textContent = String(approved);

    if (!total) {
      $("profile-entries").innerHTML =
        '<p class="admin-help">暂无参赛记录。预约赛事后，报名记录会在这里同步显示。</p>';
      return;
    }
    $("profile-entries").innerHTML =
      '<div class="media-list">' +
      list
        .slice()
        .reverse()
        .map(function (r) {
          return (
            '<div class="media-row profile-entry-row">' +
            "<strong>" + escapeHtml(raceTitle(r.raceId)) + "</strong>" +
            "<span>" + escapeHtml((r.teamName || "") + " · " + (r.carModel || "") + " · #" + (r.carNumber || "")) + "</span>" +
            '<span class="status ' + escapeHtml(r.status || "pending") + '">' + escapeHtml(statusText(r.status)) + "</span>" +
            "<span>" + escapeHtml(fmtTime(r.createdAt)) + "</span>" +
            (r.status === "pending" ? '<button class="button ghost compact-button" type="button" data-cancel-reg="' + escapeHtml(r.id) + '">取消报名</button>' : "") +
            "</div>"
          );
        })
        .join("") +
      "</div>";
  }

  

  function renderTeams(teams) {
    var mine = teams.filter(function (t) { return String(t.ownerId || "") === String(window.TZCCAuth.getUser().id); });
    $("stat-teams").textContent = String(teams.length);
    if (!mine.length) {
      $("profile-teams").innerHTML =
        '<p class="admin-help">尚未创建车队。前往车队页面创建你的参赛车队。</p>';
      return;
    }
    $("profile-teams").innerHTML =
      '<div class="media-list">' +
      mine
        .map(function (t) {
          return (
            '<div class="media-row">' +
            "<strong>" + escapeHtml(t.name) + "</strong>" +
            "<span>" + escapeHtml((t.code || "") + " · " + (t.platform || "") + " · 成员 " + (t.members || []).length + " 人") + "</span>" +
            '<a class="driver-link" href="teams.html">管理</a>' +
            "</div>"
          );
        })
        .join("") +
      "</div>";
  }

  

  function refresh() {
    var user = window.TZCCAuth ? window.TZCCAuth.getUser() : null;
    var backend = window.TZCCAuth && window.TZCCAuth.isBackend();
    $("profile-gate").hidden = !!user;
    $("profile-hero").hidden = !user;
    $("profile-body").hidden = !user;
    
    var radiusInput = $("pf-radius");
    if (radiusInput && window.TZCCTheme) {
      var rv = window.TZCCTheme.getRadius();
      radiusInput.value = String(rv);
      var rl = $("pf-radius-value");
      if (rl) rl.textContent = Math.round(rv * 100) + "%";
    }
    
    var darkLabel = $("pf-dark-toggle") && $("pf-dark-toggle").querySelector(".dark-toggle-label");
    if (darkLabel && window.TZCCTheme) {
      darkLabel.textContent = window.TZCCTheme.getDark() ? "白天模式" : "暗夜模式";
    }
    
    if (window.TZCCTheme) {
      var glass = window.TZCCTheme.getGlass();
      var blurInput = $("pf-blur");
      if (blurInput) {
        blurInput.value = String(glass.blur);
        var bl = $("pf-blur-value");
        if (bl) bl.textContent = glass.blur + "px";
      }
      var alphaInput = $("pf-alpha");
      if (alphaInput) {
        alphaInput.value = String(glass.alpha);
        var al = $("pf-alpha-value");
        if (al) al.textContent = Math.round(glass.alpha * 100) + "%";
      }
    }
    if (!user) return;

    renderIdentity(user);
    renderAccountMeta(user);
    pendingAvatar = user.avatar || "";
    updateAvatarPreview(pendingAvatar);

    
    if (backend) {
      loadSteam();
    }

    
    if (backend) {
      window.TZCCAuth.api("/api/me/registrations", {}).then(function (res) {
        renderEntries(res.data && Array.isArray(res.data) ? res.data : []);
      });
    }
    
    refreshTeams();
  }

  function refreshTeams() {
    if (!window.TZCCTeamStore) return;
    if (window.TZCCAuth && window.TZCCAuth.isBackend()) {
      window
        .fetch(new URL("/api/teams", window.location.href).href, { cache: "no-store" })
        .then(function (res) { return res.json(); })
        .then(function (list) {
          if (Array.isArray(list) && list.length) {
            window.TZCCTeamStore.saveLocal(list);
            renderTeams(window.TZCCTeamStore.load());
          }
        })
        .catch(function () {
          renderTeams(window.TZCCTeamStore.load());
        });
    } else {
      renderTeams(window.TZCCTeamStore.load());
    }
  }

  

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form) return;
    
    if (form.id === "profile-form") {
      event.preventDefault();
      var nickname = $("pf-nickname").value.trim();
      if (!nickname) {
        $("pf-state").textContent = "昵称不能为空";
        return;
      }
      window.TZCCAuth
        .updateProfile({ nickname: nickname, avatarUrl: pendingAvatar })
        .then(function (res) {
          $("pf-state").textContent = res.ok ? "✅ 资料已保存，全站同步更新" : "❌ " + res.message;
        });
    }
    
    if (form.id === "profile-password-form") {
      event.preventDefault();
      var oldPwd = $("pfp-old").value;
      var newPwd = $("pfp-new").value;
      $("pfp-state").textContent = "正在提交...";
      window.TZCCAuth.api("/api/auth/password", {
        method: "PUT",
        body: { oldPassword: oldPwd, newPassword: newPwd },
      }).then(function (res) {
        if (res.ok) {
          $("pfp-old").value = "";
          $("pfp-new").value = "";
          $("pfp-state").textContent = "✅ 密码修改成功，请妥善保存新密码";
        } else {
          $("pfp-state").textContent = "❌ " + ((res.data && res.data.error) || "修改失败");
        }
      });
    }
  });

  document.addEventListener("input", function (event) {
    if (event.target && event.target.id === "pf-nickname") updateAvatarPreview(pendingAvatar);
    
    if (event.target && event.target.id === "pf-radius") {
      var value = Number(event.target.value) || 1;
      var label = document.getElementById("pf-radius-value");
      if (label) label.textContent = Math.round(value * 100) + "%";
      if (window.TZCCTheme) window.TZCCTheme.setRadius(value);
    }
    
    if (event.target && event.target.id === "pf-blur") {
      var blur = Number(event.target.value) || 18;
      var blurLabel = document.getElementById("pf-blur-value");
      if (blurLabel) blurLabel.textContent = Math.round(blur) + "px";
      if (window.TZCCTheme) window.TZCCTheme.setGlassBlur(blur);
    }
    
    if (event.target && event.target.id === "pf-alpha") {
      var alpha = Number(event.target.value) || 0.72;
      var alphaLabel = document.getElementById("pf-alpha-value");
      if (alphaLabel) alphaLabel.textContent = Math.round(alpha * 100) + "%";
      if (window.TZCCTheme) window.TZCCTheme.setGlassAlpha(alpha);
    }
  });

  
  document.addEventListener("change", function (event) {
    var input = event.target;
    if (!input || input.id !== "pf-avatar-file") return;
    var file = input.files && input.files[0];
    input.value = "";
    if (!file || !window.TZCCMediaStore) return;
    if (file.size > 5 * 1024 * 1024) {
      $("pf-state").textContent = "头像图片不能超过 5MB";
      return;
    }
    $("pf-state").textContent = "正在上传头像...";
    window.TZCCMediaStore
      .putFile({
        id: "avatar-" + Date.now().toString(36) + "-" + Math.random().toString(16).slice(2, 8),
        kind: "avatar",
        fileName: file.name,
        mime: file.type || "image/png",
        size: file.size,
        uploadedAt: new Date().toISOString(),
        blob: file,
      })
      .then(function (saved) {
        pendingAvatar = saved.url || "";
        updateAvatarPreview(pendingAvatar);
        $("pf-state").textContent = saved.url
          ? "头像已上传，点击「保存资料」生效"
          : "头像已选择（本机预览模式），点击「保存资料」生效";
      })
      .catch(function () {
        $("pf-state").textContent = "头像上传失败";
      });
  });

  window.addEventListener("tzcc:auth-changed", refresh);
  window.addEventListener("tzcc:teams-updated", function () {
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) return;
    renderTeams(window.TZCCTeamStore.load());
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", refresh);
  } else {
    refresh();
  }

  

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var btn = target.closest("[data-cancel-reg]");
    if (btn) {
      if (!window.confirm("确认取消该报名？")) return;
      window.TZCCAuth.api("/api/registrations/" + btn.dataset.cancelReg, { method: "DELETE" }).then(function (res) {
        if (res.ok) {
          window.TZCCAuth.showToast("报名已取消");
          refresh();
        } else {
          window.TZCCAuth.showToast((res.data && res.data.error) || "取消失败");
        }
      });
    }
  });

  function renderAppeals() {
    var holder = document.getElementById("profile-appeals-list");
    if (!holder || !window.TZCCAuth || !window.TZCCAuth.getUser()) return;
    window.TZCCAuth.api("/api/appeals", { method: "GET" }).then(function (res) {
      var appeals = res.ok && Array.isArray(res.data) ? res.data : [];
      if (!appeals.length) {
        holder.innerHTML = '<p class="admin-help">暂无申诉记录。</p>';
        return;
      }
      var statusMap = { pending: "待处理", processing: "处理中", resolved: "已处理", rejected: "已驳回" };
      holder.innerHTML = appeals.slice().reverse().map(function (a) {
        return (
          '<div class="media-row">' +
          "<strong>" + escapeHtml(a.raceTitle || a.raceId) + "</strong>" +
          "<span>" + escapeHtml((a.type || "") + "：" + (a.reason || "").slice(0, 50)) + "</span>" +
          '<span class="status ' + escapeHtml(a.status || "pending") + '">' + escapeHtml(statusMap[a.status] || a.status) + "</span>" +
          (a.result ? "<span>" + escapeHtml(a.result) + "</span>" : "") +
          "</div>"
        );
      }).join("");
    });
  }

  function renderDataPanel() {
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) return;
    
    window.TZCCAuth.api("/api/license", { method: "GET" }).then(function (res) {
      var acc = res.ok && res.data && res.data[0];
      var el = document.getElementById("panel-license");
      if (el && acc) {
        el.textContent = acc.banned ? "已禁赛" : (acc.points + " / 12 分");
        if (acc.banned) el.style.color = "var(--primary)";
      }
    renderLicenseChip(acc);
      });
    
    window.TZCCAuth.api("/api/driver-test/score", { method: "GET" }).then(function (res) {
      var scores = res.ok && Array.isArray(res.data) ? res.data : [];
      var el = document.getElementById("panel-test");
      if (el && scores.length) {
        var best = Math.min.apply(null, scores.map(function (s) { return Number(s.score || 0); }));
        el.textContent = best + " 分";
      }
    });
  }

  var origRefresh = refresh;
  refresh = function () {
    origRefresh();
    renderAppeals();
    renderDataPanel();
  };


  

  var steamState = { bound: false, steamId: "", steamId64: "", verified: false, personaName: "" };

  function steamApi(path, options) {
    var opts = options || {};
    var headers = { "Content-Type": "application/json" };
    try {
      var token = window.localStorage.getItem("tzcc.auth.token");
      if (token) headers.Authorization = "Bearer " + token;
    } catch (e) {}
    return window.fetch(new URL(path, window.location.href).href, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store"
    }).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, status: res.status, data: data }; }).catch(function () {
        return { ok: res.ok, status: res.status, data: null };
      });
    }).catch(function () {
      return { ok: false, status: 0, data: null };
    });
  }

  function renderSteam() {
    var badge = document.getElementById("steam-status-badge");
    var summary = document.getElementById("steam-summary");
    var actions = document.getElementById("steam-actions");
    var form = document.getElementById("steam-form");
    var note = document.getElementById("steam-note");
    if (!badge || !summary || !actions) return;

    if (form) form.hidden = true;

    if (!steamState.bound) {
      badge.className = "status soon";
      badge.textContent = "未绑定";
      summary.innerHTML = '<p class="admin-help">绑定 Steam 账号后，组委会可核对你的身份；报名时会自动带出 Steam 信息。</p>';
      actions.innerHTML = '<button class="button primary" type="button" data-steam-action="bind">绑定 Steam 账号</button>';
      if (note) note.textContent = "";
      return;
    }

    badge.className = steamState.verified ? "status open" : "status pending";
    badge.textContent = steamState.verified ? "待核验" : "已验证";
    var idText = steamState.steamId64 || steamState.steamId;
    summary.innerHTML =
      '<div class="steam-id-row">' +
      '<span class="steam-id">' + escapeHtml(idText) + "</span>" +
      (steamState.personaName ? '<span class="steam-persona">' + escapeHtml(steamState.personaName) + "</span>" : "") +
      (steamState.verified
        ? '<span class="status open">Steam 上已核实</span>'
        : '<span class="status pending">未能在线核实，组委会将人工确认</span>') +
      "</div>";
    actions.innerHTML =
      '<button class="button ghost" type="button" data-steam-action="change">更换 Steam</button>' +
      '<button class="button ghost" type="button" data-steam-action="unbind">解绑 Steam</button>';
    if (note) note.textContent = "";
  }

  function loadSteam() {
    return steamApi("/api/me/steam").then(function (res) {
      if (!res.ok || !res.data || !res.data.ok) {
        var summary = document.getElementById("steam-summary");
        if (summary) summary.innerHTML = '<p class="admin-help">读取 Steam 状态失败，请刷新重试。</p>';
        return;
      }
      steamState = {
        bound: !!res.data.bound,
        steamId: res.data.steamId || "",
        steamId64: res.data.steamId64 || "",
        verified: !!res.data.steamVerified,
        personaName: res.data.personaName || ""
      };
      renderSteam();
      renderSteamChip();
      if (typeof renderLicenseChip === "function" && steamState) {
        
      }
    });
  }

  function openSteamForm(action) {
    var form = document.getElementById("steam-form");
    var input = document.getElementById("steam-input");
    var err = document.getElementById("steam-error");
    var submit = document.getElementById("steam-submit");
    if (!form || !input) return;
    form.hidden = false;
    form.dataset.action = action;
    input.value = "";
    if (err) { err.hidden = true; err.textContent = ""; }
    if (submit) submit.textContent = action === "change" ? "更换并验证" : "绑定并验证";
    input.focus();
  }

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    var btn = t.closest("[data-steam-action]");
    if (btn) {
      var action = btn.getAttribute("data-steam-action");
      if (action === "bind" || action === "change") {
        openSteamForm(action);
      } else if (action === "unbind") {
        if (!window.confirm("确定解除 Steam 绑定？解绑后报名时需要重新填写 Steam 信息。")) return;
        steamApi("/api/me/steam", { method: "DELETE" }).then(function (res) {
          if (res.ok && res.data && res.data.ok) {
            steamState = { bound: false, steamId: "", steamId64: "", verified: false, personaName: "" };
            renderSteam();
            renderSteamChip();
            var note = document.getElementById("steam-note");
            if (note) {
              note.textContent = res.data.note || "已解除 Steam 绑定";
              if (res.data.activeRegistrations) note.textContent += "（进行中的报名：" + res.data.activeRegistrations + " 条）";
            }
            if (window.TZCCAuth && window.TZCCAuth.showToast) window.TZCCAuth.showToast("已解绑 Steam");
          } else {
            var note2 = document.getElementById("steam-note");
            if (note2) note2.textContent = (res.data && res.data.error) || "解绑失败，请稍后重试";
          }
        });
      }
      return;
    }
    if (t.closest("#steam-cancel")) {
      var form = document.getElementById("steam-form");
      if (form) form.hidden = true;
    }
  });

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || form.id !== "steam-form") return;
    event.preventDefault();
    var input = document.getElementById("steam-input");
    var err = document.getElementById("steam-error");
    var submit = document.getElementById("steam-submit");
    var value = input ? String(input.value || "").trim() : "";
    if (!value) {
      if (err) { err.textContent = "请填写 Steam ID 或自定义链接名"; err.hidden = false; }
      return;
    }
    if (submit) { submit.disabled = true; submit.textContent = "验证中…"; }
    if (err) err.hidden = true;

    steamApi("/api/me/steam", { method: "PUT", body: { steamId: value } }).then(function (res) {
      if (submit) { submit.disabled = false; submit.textContent = form.dataset.action === "change" ? "更换并验证" : "绑定并验证"; }
      if (res.ok && res.data && res.data.ok) {
        steamState = {
          bound: true,
          steamId: res.data.steamId || value,
          steamId64: res.data.steamId || "",
          verified: !!res.data.steamVerified,
          personaName: res.data.personaName || ""
        };
        renderSteam();
        renderSteamChip();
        var note = document.getElementById("steam-note");
        if (note) {
          note.textContent = res.data.replaced ? "Steam 账号已更换并完成验证。" : "Steam 账号绑定成功。";
          if (res.data.personaName) note.textContent += " 车手名：" + res.data.personaName;
        }
        if (window.TZCCAuth && window.TZCCAuth.showToast) window.TZCCAuth.showToast("Steam 绑定已更新");
        if (window.TZCCBanGuard) window.TZCCBanGuard.check();
      } else {
        if (err) {
          err.textContent = (res.data && res.data.error) || "保存失败，请稍后重试";
          err.hidden = false;
        }
      }
    });
  });


  

  function activateProfileTab(name) {
    var tabs = Array.prototype.slice.call(document.querySelectorAll("[data-profile-tab]"));
    var panels = Array.prototype.slice.call(document.querySelectorAll("[data-profile-panel]"));
    if (!tabs.length) return;
    var found = false;
    tabs.forEach(function (tab) {
      var on = tab.getAttribute("data-profile-tab") === name;
      tab.classList.toggle("active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
      if (on) found = true;
    });
    panels.forEach(function (panel) {
      panel.classList.toggle("active", panel.getAttribute("data-profile-panel") === name);
    });
    if (!found) {
      panels.forEach(function (panel) {
        panel.classList.toggle("active", panel.getAttribute("data-profile-panel") === "account");
      });
      if (tabs[0]) {
        tabs[0].classList.add("active");
        tabs[0].setAttribute("aria-selected", "true");
      }
    }
  }

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    var tab = t.closest("[data-profile-tab]");
    if (!tab) return;
    activateProfileTab(tab.getAttribute("data-profile-tab"));
  });

  
  function syncTabFromHash() {
    var h = String(window.location.hash || "").replace("#", "");
    if (h) activateProfileTab(h);
  }
  window.addEventListener("hashchange", syncTabFromHash);

  
  function renderAccountMeta(user) {
    if (!user) return;
    var u = document.getElementById("profile-username");
    if (u) u.textContent = "@" + (user.username || "");
    var prov = document.getElementById("profile-provider");
    if (prov) {
      var map = { account: "账号密码", qq: "QQ 登录", wechat: "微信登录" };
      prov.textContent = map[user.provider] || user.provider || "账号密码";
    }
    var created = document.getElementById("profile-created");
    if (created) created.textContent = String(user.createdAt || "").slice(0, 10) || "--";
  }

  
  function renderSteamChip() {
    var chip = document.getElementById("profile-chip-steam");
    if (!chip) return;
    if (!steamState.bound) {
      chip.className = "profile-chip";
      chip.innerHTML = '<i class="chip-dot"></i>未绑定 Steam';
      return;
    }
    chip.className = "profile-chip " + (steamState.verified ? "chip-ok" : "chip-warn");
    chip.innerHTML =
      '<i class="chip-dot"></i>' +
      (steamState.verified ? "Steam 已验证" : "Steam 待核验") +
      (steamState.personaName ? " · " + steamState.personaName : "");
  }

  
  function renderLicenseChip(license) {
    var chip = document.getElementById("profile-chip-license");
    if (!chip) return;
    var points = license && license.points !== undefined ? license.points : null;
    var banned = license && license.banned;
    if (points === null) {
      chip.className = "profile-chip";
      chip.innerHTML = '<i class="chip-dot"></i>驾照分 --';
      return;
    }
    chip.className = "profile-chip " + (banned ? "chip-danger" : "chip-ok");
    chip.innerHTML = '<i class="chip-dot"></i>' + (banned ? "禁赛中 · " : "驾照分 ") + points;
  }

  
  function initProfileTabs() {
    syncTabFromHash();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initProfileTabs);
  } else {
    initProfileTabs();
  }


  

  function loadAppealRaces() {
    var sel = document.getElementById("appeal-race");
    if (!sel) return;
    fetch("/api/schedule", { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (list) {
        var races = (Array.isArray(list) ? list : []).filter(function (r) {
          return r.status !== "draft" && r.status !== "soon";
        });
        if (!races.length) {
          sel.innerHTML = '<option value="">暂无可申诉的比赛</option>';
          return;
        }
        sel.innerHTML = '<option value="">请选择比赛</option>' + races
          .map(function (r) {
            return '<option value="' + escapeHtml(r.id) + '">' + escapeHtml((r.date || "") + " · " + (r.title || r.id)) + "</option>";
          })
          .join("");
      })
      .catch(function () {
        sel.innerHTML = '<option value="">比赛列表加载失败</option>';
      });
  }

  function openAppealForm() {
    var form = document.getElementById("appeal-form");
    if (!form) return;
    form.hidden = false;
    loadAppealRaces();
    var reason = document.getElementById("appeal-reason");
    if (reason) { reason.value = ""; reason.focus(); }
    var err = document.getElementById("appeal-error");
    if (err) { err.hidden = true; err.textContent = ""; }
  }

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    if (t.closest("#appeal-open")) { openAppealForm(); return; }
    if (t.closest("#appeal-cancel")) {
      var form = document.getElementById("appeal-form");
      if (form) form.hidden = true;
      return;
    }
  });

  document.addEventListener("submit", function (event) {
    var form = event.target;
    if (!form || form.id !== "appeal-form") return;
    event.preventDefault();

    var raceId = document.getElementById("appeal-race") ? document.getElementById("appeal-race").value : "";
    var reason = document.getElementById("appeal-reason") ? document.getElementById("appeal-reason").value.trim() : "";
    var type = document.getElementById("appeal-type") ? document.getElementById("appeal-type").value : "判罚申诉";
    var err = document.getElementById("appeal-error");
    var submit = document.getElementById("appeal-submit");

    if (!raceId) {
      if (err) { err.textContent = "请选择申诉场次"; err.hidden = false; }
      return;
    }
    if (reason.length < 3) {
      if (err) { err.textContent = "请填写至少 5 个字的申诉理由"; err.hidden = false; }
      return;
    }
    if (submit) { submit.disabled = true; submit.textContent = "提交中…"; }
    if (err) err.hidden = true;

    window.TZCCAuth.api("/api/appeals", { method: "POST", body: { raceId: raceId, reason: reason, type: type } }).then(function (res) {
      if (submit) { submit.disabled = false; submit.textContent = "提交申诉"; }
      if (res.ok) {
        window.TZCCAuth.showToast("申诉已提交，等待赛会处理");
        var form2 = document.getElementById("appeal-form");
        if (form2) form2.hidden = true;
        renderAppeals();
      } else {
        if (err) {
          err.textContent = (res.data && res.data.error) || "提交失败，请稍后重试";
          err.hidden = false;
        }
      }
    });
  });

})();
