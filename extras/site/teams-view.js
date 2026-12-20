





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

  function me() {
    return window.WINNERAuth ? window.WINNERAuth.getUser() : null;
  }

  function backendOk() {
    return window.WINNERAuth && window.WINNERAuth.isBackend();
  }

  

  function renderHeroActions() {
    var holder = document.getElementById("team-hero-actions");
    if (!holder) return;
    var user = me();
    var parts = ['<a class="button ghost" href="register.html">报名参赛</a>'];
    if (user && backendOk()) {
      parts.push('<button class="button primary" type="button" data-team-create>创建车队</button>');
    }
    holder.innerHTML = parts.join("");
  }

  

  function render() {
    var grid = document.getElementById("teams-grid");
    var empty = document.getElementById("teams-empty");
    if (!grid) return;

    renderHeroActions();

    var teams = window.WINNERTeamStore ? window.WINNERTeamStore.load() : [];
    if (!teams.length) {
      grid.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    var user = me();
    grid.innerHTML = teams
      .map(function (team) {
        var memberNames = (team.members || [])
          .map(function (m) { return m.name; })
          .filter(Boolean);
        var canManage =
          user && backendOk() && String(team.ownerId || "") === String(user.id);
        var manageBtn = canManage
          ? '<button class="button ghost compact-button" type="button" data-team-manage="' + escapeHtml(team.id) + '">管理车队</button>'
          : "";
        return `
          <article class="team-card" style="--team-color: ${escapeHtml(team.themeColor)};">
            <div class="team-card-media">
              <span class="livery-empty" data-livery-slot="${escapeHtml(team.id)}">${team.livery ? "涂装加载中..." : "暂无涂装"}</span>
            </div>
            <div class="team-card-body">
              <div class="team-card-head">
                <span class="team-code">${escapeHtml(team.code || "--")}</span>
                <span class="team-platform">${escapeHtml(team.platform || "--")}</span>
              </div>
              <h3>${escapeHtml(team.name)}</h3>
              <p class="team-captain">队长：${escapeHtml(team.captain || "待公布")}</p>
              ${team.intro ? '<p class="team-intro">' + escapeHtml(team.intro) + "</p>" : ""}
              <div class="team-members">
                <strong>成员（${(team.members || []).length}）</strong>
                <span>${escapeHtml(memberNames.join(" · ") || "待补充")}</span>
              </div>
              ${manageBtn ? '<div class="team-card-foot">' + manageBtn + "</div>" : ""}
            </div>
          </article>
        `;
      })
      .join("");

    fillLiveries(grid, teams);
  }

  function fillLiveries(grid, teams) {
    if (!window.WINNERMediaStore) return;
    teams.forEach(function (team) {
      if (!team.livery) return;
      var slot = grid.querySelector('[data-livery-slot="' + CSS.escape(team.id) + '"]');
      if (!slot) return;
      if (team.livery.url) {
        slot.outerHTML =
          '<img class="livery-img" alt="' + escapeHtml(team.name) + ' 涂装" src="' + escapeHtml(team.livery.url) + '">';
        return;
      }
      window.WINNERMediaStore.getFile(team.livery.id).then(function (record) {
        if (!record || !record.blob || !slot.isConnected) return;
        var url = URL.createObjectURL(record.blob);
        slot.outerHTML =
          '<img class="livery-img" alt="' + escapeHtml(team.name) + ' 涂装" src="' + url + '">';
      });
    });
  }

  

  function teams() {
    return window.WINNERTeamStore ? window.WINNERTeamStore.load() : [];
  }

  function openTeamDialog(teamId) {
    var user = me();
    if (!user) {
      window.WINNERAuth.openDialog();
      return;
    }
    if (!backendOk()) {
      window.WINNERAuth.showToast("车队自助管理需要部署后端服务（node server.js）后使用。");
      return;
    }
    if (document.querySelector(".auth-overlay")) return;

    var team = teamId ? teams().find(function (t) { return t.id === teamId; }) : null;
    if (teamId && (!team || String(team.ownerId || "") !== String(user.id))) {
      window.WINNERAuth.showToast("只能管理自己创建的车队。");
      return;
    }

    var isEdit = Boolean(team);
    editingTeamId = isEdit ? team.id : null;
    liveryRemoved = false;
    var overlay = document.createElement("div");
    overlay.className = "auth-overlay";
    overlay.innerHTML =
      '<div class="auth-dialog team-dialog" role="dialog" aria-modal="true">' +
      '<button class="auth-close" type="button" data-team-close aria-label="关闭">&times;</button>' +
      '<p class="eyebrow accent">' + (isEdit ? "MY TEAM" : "NEW TEAM") + "</p>" +
      "<h3>" + (isEdit ? "管理我的车队" : "创建车队") + "</h3>" +
      '<form class="auth-form" id="team-edit-form" novalidate>' +
      '<div class="form-grid">' +
      '<label class="auth-field">车队名称<input id="te-name" type="text" required placeholder="TBR Racing"></label>' +
      '<label class="auth-field">车队简称<input id="te-code" type="text" required maxlength="4" placeholder="TBR" style="text-transform:uppercase;"></label>' +
      "</div>" +
      '<label class="auth-field">参赛平台<select id="te-platform">' +
      '<option value="ACC">Assetto Corsa Competizione</option>' +
      '<option value="iRacing">iRacing</option>' +
      '<option value="F1">F1 系列</option>' +
      '<option value="Multi">多平台</option>' +
      "</select></label>" +
      '<div class="form-grid">' +
      '<label class="auth-field">队长姓名<input id="te-captain" type="text" required></label>' +
      '<label class="auth-field">队长 SteamID<input id="te-captain-steam" type="text" placeholder="76561198..."></label>' +
      "</div>" +
      '<label class="auth-field">主题色<input id="te-color" type="color" value="#9e1d2e"></label>' +
      '<label class="auth-field">车队介绍<textarea id="te-intro" rows="3" placeholder="车队简介、参赛目标..."></textarea></label>' +
      '<label class="auth-field">成员名单<textarea id="te-members" rows="3" placeholder="每行一位，格式：姓名 / SteamID"></textarea></label>' +
      '<label class="auth-field">涂装图片' +
      '<span class="team-livery-row">' +
      '<span class="livery-thumb-slot" id="te-livery-preview">--</span>' +
      '<label class="button ghost compact-button file-button">选择图片<input id="te-livery-file" type="file" accept="image/png,image/jpeg,image/webp"></label>' +
      (isEdit && team.livery ? '<button class="text-button" type="button" data-team-livery-remove>移除涂装</button>' : "") +
      "</span>" +
      "</label>" +
      '<p class="auth-error" id="team-error" hidden></p>' +
      '<div class="team-dialog-actions">' +
      '<button class="button primary" type="submit">' + (isEdit ? "保存修改" : "创建车队") + "</button>" +
      (isEdit ? '<button class="button ghost" type="button" data-team-delete>删除车队</button>' : "") +
      "</div>" +
      "</form>" +
      '<p class="auth-foot">创建后将由组委会审核并同步至官网车队巡礼。涂装建议 4:3 或 16:9，不超过 5MB。</p>' +
      "</div>";
    document.body.appendChild(overlay);

    if (team) fillTeamForm(team);
  }

  function fillTeamForm(team) {
    document.getElementById("te-name").value = team.name || "";
    document.getElementById("te-code").value = team.code || "";
    document.getElementById("te-platform").value = team.platform || "ACC";
    document.getElementById("te-captain").value = team.captain || "";
    document.getElementById("te-captain-steam").value = team.captainSteamId || "";
    document.getElementById("te-color").value = team.themeColor || "#9e1d2e";
    document.getElementById("te-intro").value = team.intro || "";
    document.getElementById("te-members").value = (team.members || [])
      .map(function (m) { return [m.name, m.steamId].filter(Boolean).join(" / "); })
      .join("\n");
    showLiveryPreview(team.livery || null);
  }

  function showLiveryPreview(livery) {
    var preview = document.getElementById("te-livery-preview");
    if (!preview) return;
    if (!livery) {
      preview.innerHTML = "--";
      return;
    }
    if (livery.url) {
      preview.innerHTML = '<img alt="涂装预览" src="' + escapeHtml(livery.url) + '">';
      return;
    }
    window.WINNERMediaStore.getFile(livery.id).then(function (record) {
      if (!record || !record.blob || !preview.isConnected) return;
      var url = URL.createObjectURL(record.blob);
      preview.innerHTML = '<img alt="涂装预览" src="' + url + '">';
    });
  }

  var pendingLivery = null; // {id, url, fileName, mime, size, uploadedAt}
  var editingTeamId = null;
  var liveryRemoved = false;

  function parseMembers(text) {
    return String(text || "")
      .split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(Boolean)
      .map(function (line) {
        var parts = line.split(/[\/\/,，]/).map(function (s) { return s.trim(); });
        return { name: parts[0] || "", steamId: parts[1] || "" };
      });
  }

  function saveTeamForm(event) {
    event.preventDefault();
    var user = me();
    if (!user) return;
    var name = String(document.getElementById("te-name").value || "").trim();
    var code = String(document.getElementById("te-code").value || "").trim().toUpperCase();
    if (!name || !code) {
      document.getElementById("team-error").textContent = "请填写车队名称与简称";
      document.getElementById("team-error").hidden = false;
      return;
    }
    var editingId = editingTeamId
      ? teams().find(function (t) { return t.id === editingTeamId; })
      : null;
    var isEdit = Boolean(editingId);
    var team = {
      id: editingId ? editingId.id : undefined,
      name: name,
      code: code,
      platform: document.getElementById("te-platform").value,
      captain: String(document.getElementById("te-captain").value || "").trim(),
      captainSteamId: String(document.getElementById("te-captain-steam").value || "").trim(),
      intro: String(document.getElementById("te-intro").value || "").trim(),
      themeColor: document.getElementById("te-color").value,
      members: parseMembers(document.getElementById("te-members").value),
    };
    if (liveryRemoved) {
      team.livery = null;
    } else if (pendingLivery) {
      team.livery = pendingLivery;
    } else if (isEdit && editingId.livery) {
      team.livery = editingId.livery;
    } else {
      team.livery = null;
    }

    var url = isEdit ? "/api/me/team/" + encodeURIComponent(editingId.id) : "/api/me/team";
    var method = isEdit ? "PUT" : "POST";
    window.WINNERAuth.api(url, { method: method, body: team }).then(function (res) {
      if (!res.ok) {
        document.getElementById("team-error").textContent = (res.data && res.data.error) || "保存失败";
        document.getElementById("team-error").hidden = false;
        return;
      }
      refreshFromServer().then(function () {
        var overlay = document.querySelector(".auth-overlay");
        if (overlay) overlay.remove();
        pendingLivery = null;
        window.WINNERAuth.showToast(isEdit ? "车队信息已更新" : "车队创建成功，已同步至官网");
      });
    });
  }

  function deleteOwnTeam() {
    var user = me();
    if (!user) return;
    var team = teams().find(function (t) { return String(t.ownerId || "") === String(user.id); });
    if (!team) return;
    if (!window.confirm("确认删除车队「" + team.name + "」吗？此操作不可撤销。")) return;
    window.WINNERAuth.api("/api/me/team/" + encodeURIComponent(team.id), { method: "DELETE" }).then(function (res) {
      if (!res.ok) {
        window.WINNERAuth.showToast((res.data && res.data.error) || "删除失败");
        return;
      }
      if (team.livery && team.livery.url) {
        window.WINNERAuth.api("/api/files/" + encodeURIComponent(team.livery.id), { method: "DELETE" });
      }
      refreshFromServer().then(function () {
        var overlay = document.querySelector(".auth-overlay");
        if (overlay) overlay.remove();
        window.WINNERAuth.showToast("车队已删除");
      });
    });
  }

  function uploadLivery(file) {
    var user = me();
    if (!user) return;
    if (file.size > 5 * 1024 * 1024) {
      window.WINNERAuth.showToast("涂装图片不能超过 5MB");
      return;
    }
    var id = window.WINNERMediaStore
      ? "liv-" + Date.now().toString(36) + "-" + Math.random().toString(16).slice(2, 10)
      : "liv-" + Date.now();
    var record = {
      id: id,
      kind: "livery",
      fileName: file.name,
      mime: file.type || "image/png",
      size: file.size,
      uploadedAt: new Date().toISOString(),
      blob: file,
    };
    window.WINNERMediaStore.putFile(record).then(function (saved) {
      pendingLivery = {
        id: saved.id,
        url: saved.url || "",
        fileName: file.name,
        mime: saved.mime,
        size: saved.size,
        uploadedAt: saved.uploadedAt,
      };
      showLiveryPreview(pendingLivery);
    });
  }

  function refreshFromServer() {
    return window
      .fetch(new URL("/api/teams", window.location.href).href, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (serverTeams) {
        if (Array.isArray(serverTeams) && serverTeams.length > 0) {
          window.WINNERTeamStore.saveLocal(serverTeams);
        } else {
          
          window.WINNERTeamStore.saveLocal(window.WINNERTeamStore.load());
        }
        render();
      })
      .catch(function () {
        window.WINNERTeamStore.saveLocal(window.WINNERTeamStore.load());
        render();
      });
  }

  

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;

    if (target.closest("[data-team-create]")) {
      openTeamDialog(null);
      return;
    }
    var manage = target.closest("[data-team-manage]");
    if (manage) {
      openTeamDialog(manage.dataset.teamManage);
      return;
    }
    if (target.closest("[data-team-close]")) {
      var overlay = document.querySelector(".auth-overlay");
      if (overlay) overlay.remove();
      pendingLivery = null;
      return;
    }
    if (target.closest("[data-team-delete]")) {
      deleteOwnTeam();
      return;
    }
    if (target.closest("[data-team-livery-remove]")) {
      pendingLivery = null;
      liveryRemoved = true;
      showLiveryPreview(null);
      return;
    }
  });

  document.addEventListener("change", function (event) {
    var input = event.target;
    if (input && input.id === "te-livery-file" && input.files && input.files[0]) {
      uploadLivery(input.files[0]);
      input.value = "";
    }
  });

  document.addEventListener("submit", function (event) {
    if (event.target && event.target.id === "team-edit-form") {
      saveTeamForm(event);
    }
  });

  

  document.addEventListener("DOMContentLoaded", render);
  window.addEventListener("winner:teams-updated", render);
  window.addEventListener("winner:auth-changed", render);
})();
