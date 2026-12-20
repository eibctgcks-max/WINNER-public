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
    var min = String(d.getMinutes()).padStart(2, "0");
    return y + "." + m + "." + day + " " + h + ":" + min;
  }

  function isValidSteamId(value) {
    return /^[\d]{6,20}$/.test(value.replace(/\s/g, ""));
  }

  function isValidDriverCode(value) {
    return /^[A-Z]{3}$/.test(value.toUpperCase());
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
    return window.WINNERScheduleStore ? window.WINNERScheduleStore.sortSchedule(window.WINNERScheduleStore.load()) : [];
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
      return race.status === "open" || race.statusText.indexOf("报名") >= 0;
    });
    if (races.length === 0) {
      raceSelect.innerHTML = '<option value="">暂无开放报名场次</option>';
      return;
    }
    var params = new URLSearchParams(window.location.search);
    var selectedRaceId = params.get("race") || raceSelect.value;
    raceSelect.innerHTML = races.map(function (race) {
      return '<option value="' + escapeHtml(race.id) + '"' + (race.id === selectedRaceId ? " selected" : "") + ">" +
        escapeHtml(race.date + " / " + race.title + " / " + race.track) +
        "</option>";
    }).join("");
  }

  function renderRecentEntries() {
    if (!window.WINNERRegistrationStore) return;
    if (!recentBody) return;
    var regs = window.WINNERRegistrationStore.load().slice(-10).reverse();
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
        '<td><span class="status ' + escapeHtml(r.status) + '">' + escapeHtml(window.WINNERRegistrationStore.statusTextMap[r.status] || r.status) + '</span></td>' +
        '</tr>';
    }).join("");
  }

  function renderTeamOptions() {
    var list = document.getElementById("team-list");
    if (!list || !window.WINNERTeamStore) return;
    list.innerHTML = window.WINNERTeamStore.load()
      .map(function (team) {
        return '<option value="' + escapeHtml(team.name) + '">';
      })
      .join("");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    clearError();

    var raceId = raceSelect.value;
    var lastName = fields.lastName.value.trim();
    var firstName = fields.firstName.value.trim();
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
    if (!steamId || !isValidSteamId(steamId)) {
      showError("SteamID 格式不正确，请填写纯数字 ID。");
      return;
    }
    if (!teamName || !carModel || !carNumber) {
      showError("请完整填写车队、车辆和车号。");
      return;
    }
    if (!driverCode || !isValidDriverCode(driverCode)) {
      showError("车手简称必须为三位大写英文字母。");
      return;
    }

    window.WINNERRegistrationStore.add({
      raceId: raceId,
      status: "pending",
      lastName: lastName,
      firstName: firstName,
      steamId: steamId,
      teamName: teamName,
      carModel: carModel,
      carNumber: carNumber,
      driverCode: driverCode
    });

    form.style.display = "none";
    successPanel.style.display = "block";
    renderRecentEntries();
  });

  fields.driverCode.addEventListener("input", function () {
    this.value = this.value.toUpperCase();
  });

  renderRaceOptions();
  renderTeamOptions();
  renderRecentEntries();
  window.addEventListener("winner:schedule-updated", renderRaceOptions);
  window.addEventListener("winner:registrations-updated", renderRecentEntries);
  window.addEventListener("winner:teams-updated", renderTeamOptions);
})();
