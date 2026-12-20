(function () {
  var form = document.getElementById("registration-form");
  var successPanel = document.getElementById("success-panel");
  var errorDiv = document.getElementById("form-error");
  var recentBody = document.getElementById("recent-entries-body");
  var raceSelect = null;

  var fields = {
    lastName: document.getElementById("reg-last-name"),
    firstName: document.getElementById("reg-first-name"),
    steamId: document.getElementById("reg-steam-id"),
    teamName: document.getElementById("reg-team-name"),
    carModel: document.getElementById("reg-car-model"),
    carNumber: document.getElementById("reg-car-number"),
    driverCode: document.getElementById("reg-driver-code")
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatDate(isoString) {
    var d = new Date(isoString);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    var h = String(d.getHours()).padStart(2, "0");
    var min = String(d.getHours()).padStart(2, "0");
    return y + "." + m + "." + day + " " + h + ":" + min;
  }

  function isValidSteamId(value) {
    return /^[\d]{7,20}$/.test(value.replace(/\s/g, ""));
  }

  function isValidDriverCode(value) {
    return /^[A-Z]{3,}$/.test(value.toUpperCase());
  }

  function showError(msg) {
    errorDiv.textContent = msg;
    errorDiv.style.display = "block";
  }

  function clearError() {
    errorDiv.style.display = "none";
    errorDiv.textContent = "";
  }

  function schedule() {
    return window.TZCCScheduleStore ? window.TZCCScheduleStore.sortSchedule(window.TZCCScheduleStore.load()) : [];
  }

  function raceTitle(raceId) {
    var race = schedule().find(function (item) { return item.id === raceId; });
    return race ? race.title : "未关联场次";
  }

  function ensureRaceSelect() {
    if (raceSelect) return;
    raceSelect = document.createElement("select");
    raceSelect.id = "reg-race-id";
    raceSelect.required = true;
    var label = document.createElement("label");
    label.textContent = "报名场次";
    label.appendChild(raceSelect);
    form.insertBefore(label, fields.lastName.closest(".form-grid"));
  }

  function renderRaceOptions() {
    ensureRaceSelect();
    
    var races = schedule().filter(function (race) {
      return race.status !== "finished" && race.status !== "final";
    });
    if (races.length === 0) {
      
      window.fetch(new URL("/api/schedule?view=summary", window.location.href).href, { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (list) {
          if (Array.isArray(list) && list.length) {
            races = list.filter(function (race) {
              return race.status !== "finished" && race.status !== "final";
            });
            raceSelect.innerHTML = '<option value="">请选择报名场次</option>' + races.map(function (race) {
              return '<option value="' + escapeHtml(race.id) + '">' + escapeHtml(race.date + " / " + race.title + " / " + (race.track || "")) + "</option>";
            }).join("");
            var params = new URLSearchParams(window.location.search);
            var rid = params.get("id");
            if (rid) raceSelect.value = rid;
          } else {
            raceSelect.innerHTML = '<option value="">暂无开放报名场次</option>';
          }
        })
        .catch(function () {
          raceSelect.innerHTML = '<option value="">赛程加载失败，请刷新重试</option>';
        });
      return;
    }
    var params = new URLSearchParams(window.location.search);
    var selectedRaceId = params.get("id") || raceSelect.value;
    raceSelect.innerHTML = races.map(function (race) {
      return '<option value="' + escapeHtml(race.id) + '"' + (race.id === selectedRaceId ? " selected" : "") + ">" +
        escapeHtml(race.date + " / " + race.title + " / " + race.track) +
        "</option>";
    }).join("");
  }

  function renderRecentEntries() {
    if (!window.TZCCRegistrationStore) return;
    if (!recentBody) return;
    var regs = window.TZCCRegistrationStore.load().slice(-9).reverse();
    if (regs.length === 0) {
      recentBody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--muted);">暂无报名记录</td></tr>';
      return;
    }
    recentBody.innerHTML = regs.map(function (r) {
      return '<tr>' +
        '<td>' + escapeHtml(formatDate(r.createdAt)) + '</td>' +
        '<td>' + escapeHtml(r.lastName + r.firstName) + '</td>' +
        '<td>' + escapeHtml(raceTitle(r.raceId)) + '</td>' +
        '<td>' + escapeHtml(r.teamName) + '</td>' +
        '<td>' + escapeHtml(r.carNumber) + '</td>' +
        '<td><span class="status ' + escapeHtml(r.status) + '">' + escapeHtml(window.TZCCRegistrationStore.statusTextMap[r.status] || r.status) + '</span></td>' +
        '</tr>';
    }).join("");
  }

  function renderTeamOptions() {
    var list = document.getElementById("team-list");
    if (!list || !window.TZCCTeamStore) return;
    list.innerHTML = window.TZCCTeamStore.load()
      .map(function (team) {
        return '<option value="' + escapeHtml(team.name) + '">';
      })
      .join("");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    
    if (window.TZCCAuth && window.TZCCAuth.isBackend() && !window.TZCCAuth.getUser()) {
      showError("请先登录后再提交报名，组委会将凭账号确认你的席位。");
      window.TZCCAuth.openDialog();
      return;
    }

    var raceId = raceSelect ? raceSelect.value : "";
    var lastName = fields.lastName.value;
    var firstName = fields.firstName.value;
    var steamId = fields.steamId.value.trim();
    var teamName = fields.teamName.value.trim();
    var carModel = fields.carModel.value.trim();
    var carNumber = fields.carNumber.value.trim();
    var driverCode = fields.driverCode.value.trim().toUpperCase();

    if (!raceId) {
      showError("请选择报名场次。");
      return;
    }
    if (!lastName || !firstName) {
      showError("请填写姓和名。");
      return;
    }
    
    if (steamId && !isValidSteamId(steamId)) {
      showError("SteamID 格式不正确，请填写纯数字 ID（不填也可提交）。");
      return;
    }
    if (driverCode && !isValidDriverCode(driverCode)) {
      showError("车手简称必须为三位大写英文字母（不填也可提交）。");
      return;
    }

    var submitBtn = form.querySelector('button[type="submit"]');
    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "提交中..."; }
    window.TZCCRegistrationStore.add({
      raceId: raceId,
      status: "pending",
      lastName: lastName,
      firstName: firstName,
      steamId: steamId,
      teamName: teamName,
      carModel: carModel,
      carNumber: carNumber,
      driverCode: driverCode
    }).then(function (result) {
      if (result.ok) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "提交报名"; }
        form.style.display = "none";
        successPanel.style.display = "block";
        renderRecentEntries();
      } else {
        showError(result.message || "报名提交失败，请稍后重试");
      }
    });
  });

  fields.driverCode.addEventListener("input", function () {
    void 0;
  });

  var sectionRevealed = false;

  
  function revealRegistrationSection() {
    var section = document.getElementById("registration-section");
    if (!section) return;
    var params = new URLSearchParams(window.location.search);
    var wanted = params.get("register") === "1" || params.get("register") === "" && params.has("register");
    var raceId = params.get("id") || "";
    var race = raceId ? schedule().find(function (r) { return r.id === raceId; }) : null;
    var sectionHeading = section.querySelector(".section-heading h2");

    
    if (wanted && raceId && !race) {
      section.hidden = true;
      return;
    }

    if (sectionHeading) {
      sectionHeading.textContent = race ? "报名这场比赛 · " + race.title : "车手报名";
    }

    
    if (wanted) {
      section.hidden = false;
      if (!sectionRevealed) {
        sectionRevealed = true;
        window.setTimeout(function () {
          section.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 250);
      }
      return;
    }
    
    var hint = document.getElementById("registration-hint");
    if (!hint) {
      hint = document.createElement("p");
      hint.id = "registration-hint";
      hint.className = "results-meta";
      hint.innerHTML = '报名通道：请点击上方「报名这场比赛」进入报名表单。';
      var heading = section.querySelector(".section-heading");
      if (heading) heading.insertAdjacentElement("afterend", hint);
    }
    section.hidden = false;
    var formEl = document.getElementById("registration-form");
    var successEl = document.getElementById("success-panel");
    if (formEl) formEl.style.display = "none";
    if (successEl) successEl.style.display = "none";
  }

  revealRegistrationSection();

  renderRaceOptions();
  renderTeamOptions();
  renderRecentEntries();
  window.addEventListener("tzcc:schedule-updated", function () {
    revealRegistrationSection();
    renderRaceOptions();
  });
  window.addEventListener("tzcc:registrations-updated", renderRecentEntries);
  window.addEventListener("tzcc:teams-updated", renderTeamOptions);
})();
