(function () {
  let selectedDriverKey = "";

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatMs(value, emptyValue) {
    const ms = Number(value);
    if (!Number.isFinite(ms) || ms <= 0) return emptyValue || "--";
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const millis = Math.floor(ms % 1000);
    return minutes + ":" + String(seconds).padStart(2, "0") + "." + String(millis).padStart(3, "0");
  }

  function formatGap(value) {
    const ms = Number(value);
    if (!Number.isFinite(ms)) return "--";
    if (ms <= 0) return "Leader";
    return "+" + (ms / 1000).toFixed(3);
  }

  function getRaceId() {
    return new URLSearchParams(window.location.search).get("id") || "";
  }

  function getDriverKey(result) {
    return String(result.carId || result.raceNumber || result.driverName);
  }

  function penaltyTime(race, driverName) {
    return (race.penalties || [])
      .filter((penalty) => penalty.type === "time" && penalty.driverName === driverName)
      .reduce((sum, penalty) => sum + Number(penalty.seconds || 0), 0);
  }

  function findDriverLaps(race, result) {
    const lapsByDriver = race.results && Array.isArray(race.results.lapsByDriver) ? race.results.lapsByDriver : [];
    return lapsByDriver.find((item) => {
      return item.driverName === result.driverName || String(item.carId) === String(result.carId);
    });
  }

  function isValidLap(lap) {
    return lap.isValidForBest !== false && lap.isValid !== false;
  }

  function lapNumber(lap, fallback) {
    return lap.driverLapNumber || lap.carLapNumber || lap.lapNumber || fallback;
  }

  function lapTime(lap) {
    return lap.lapTime || lap.time || 0;
  }

  function theoreticalBestLap(laps) {
    const bestSplits = [];
    laps.filter(isValidLap).forEach((lap) => {
      if (!Array.isArray(lap.splits)) return;
      lap.splits.forEach((split, index) => {
        const value = Number(split);
        if (!Number.isFinite(value) || value <= 0) return;
        if (!bestSplits[index] || value < bestSplits[index]) bestSplits[index] = value;
      });
    });
    if (!bestSplits.length) return 0;
    return bestSplits.reduce((sum, split) => sum + split, 0);
  }

  function renderRaceMeta(root, race) {
    root.insertAdjacentHTML("beforeend", `
      <div class="race-detail-empty">
        <article>
          <span>状态</span>
          <strong>${escapeHtml(race.statusText)}</strong>
        </article>
        <article>
          <span>组别</span>
          <strong>${escapeHtml(race.group)}</strong>
        </article>
        <article>
          <span>赛制</span>
          <strong>${escapeHtml(race.format)}</strong>
        </article>
      </div>
    `);
  }

  function registrationsForRace(race) {
    if (!window.WINNERRegistrationStore) return [];
    return window.WINNERRegistrationStore.load().filter((reg) => reg.raceId === race.id);
  }

  function registrationStatusText(status) {
    const map = window.WINNERRegistrationStore ? window.WINNERRegistrationStore.statusTextMap : null;
    return (map && map[status]) || status || "--";
  }

  function renderDriverList(root, title, registrations, emptyText) {
    root.insertAdjacentHTML("beforeend", `
      <div class="table-wrap race-entry-table-wrap">
        <table class="schedule-table race-entry-table">
          <thead>
            <tr>
              <th colspan="7">${escapeHtml(title)}</th>
            </tr>
            <tr>
              <th>车手</th>
              <th>车队</th>
              <th>车号</th>
              <th>驾驶车型</th>
              <th>席位状态</th>
              <th>备注</th>
              <th>涂装</th>
            </tr>
          </thead>
          <tbody>
            ${registrations.length ? registrations.map((reg) => `
              <tr>
                <td>${escapeHtml(reg.lastName + reg.firstName)}</td>
                <td>${escapeHtml(reg.teamName)}</td>
                <td>${escapeHtml(reg.carNumber)}</td>
                <td>${escapeHtml(reg.carModel)}</td>
                <td><span class="status ${escapeHtml(reg.status)}">${escapeHtml(registrationStatusText(reg.status))}</span></td>
                <td>${escapeHtml(reg.adminNote || "--")}</td>
                <td class="livery-cell" data-team="${escapeHtml(reg.teamName)}"><span class="livery-placeholder">--</span></td>
              </tr>
            `).join("") : `<tr><td colspan="7" style="text-align:center;color:var(--muted);">${escapeHtml(emptyText)}</td></tr>`}
          </tbody>
        </table>
      </div>
    `);
    fillLiveryCells(root);
  }

  
  function fillLiveryCells(root) {
    if (!window.WINNERMediaStore || !window.WINNERTeamStore) return;
    var cells = root.querySelectorAll("[data-team]");
    if (!cells.length) return;
    var teams = window.WINNERTeamStore.load();
    cells.forEach((cell) => {
      var team = teams.find((item) => item.name === cell.dataset.team);
      if (!team || !team.livery) return;
      if (team.livery.url) {
        cell.innerHTML = '<img alt="' + escapeHtml(team.name) + '" src="' + escapeHtml(team.livery.url) + '">';
        return;
      }
      window.WINNERMediaStore.getFile(team.livery.id).then((record) => {
        if (!record || !record.blob || !cell.isConnected) return;
        var url = URL.createObjectURL(record.blob);
        cell.innerHTML = '<img alt="' + escapeHtml(team.name) + '" src="' + url + '">';
      });
    });
  }

  
  function renderReplays(root, race) {
    var replays = window.WINNERMediaStore
      ? window.WINNERMediaStore.loadReplays().filter((item) => item.raceId === race.id)
      : [];
    root.insertAdjacentHTML("beforeend", `
      <div class="penalty-board replay-board">
        <p class="eyebrow accent">REPLAYS</p>
        <h3>本场回放</h3>
        ${replays.length
          ? replays.map((replay) => `
            <article class="replay-row">
              <strong>${escapeHtml(replay.fileName)}</strong>
              <span>${escapeHtml(window.WINNERMediaStore.formatBytes(replay.size))}</span>
              <span>${escapeHtml(window.WINNERMediaStore.formatDate(replay.uploadedAt))}</span>
              <button class="replay-download" type="button" data-replay-download="${escapeHtml(replay.id)}">下载回放</button>
            </article>
          `).join("")
          : `<p class="results-empty">本场回放尚未上传。回放文件由组委会在赛后上传，请留意官方社群公告。</p>`}
      </div>
    `);
  }

  function downloadReplay(id) {
    if (!window.WINNERMediaStore) return;
    window.WINNERMediaStore.getFile(id).then((record) => {
      var url = record && record.url ? record.url : null;
      if (!url && record && record.blob) {
        url = URL.createObjectURL(record.blob);
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      if (!url) {
        window.alert("回放文件不存在，可能已在服务器端删除。");
        return;
      }
      var link = document.createElement("a");
      link.href = url;
      link.download = (record && record.fileName) || "replay";
      document.body.appendChild(link);
      link.click();
      link.remove();
    });
  }

  function renderOpenEntries(root, race) {
    const registrations = registrationsForRace(race);
    root.insertAdjacentHTML("beforeend", `
      <div class="section-heading race-state-heading">
        <p class="eyebrow accent">ENTRY LIST</p>
        <h2>报名车手</h2>
        <p class="results-meta">当前处于报名开放状态。已提交报名的车手会显示在这里，席位状态以后方审核结果为准。</p>
        <a class="button primary compact-button" href="register.html?race=${encodeURIComponent(race.id)}">报名这场比赛</a>
      </div>
    `);
    renderDriverList(root, "已报名车手", registrations, "暂无报名记录。");
  }

  function renderSeatConfirmation(root, race) {
    const registrations = registrationsForRace(race);
    const approved = registrations.filter((reg) => reg.status === "approved");
    const pending = registrations.filter((reg) => reg.status === "pending");
    const rejected = registrations.filter((reg) => reg.status === "rejected");
    root.insertAdjacentHTML("beforeend", `
      <div class="section-heading race-state-heading">
        <p class="eyebrow accent">SEAT CONFIRMATION</p>
        <h2>席位确认</h2>
        <p class="results-meta">报名已进入席位确认阶段。已批准的车手获得参赛席位，未通过审核的报名会单独列出。</p>
      </div>
    `);
    renderDriverList(root, "确认席位车手", approved, "暂无确认席位。");
    renderDriverList(root, "待确认车手", pending, "暂无待确认车手。");
    renderDriverList(root, "未获得比赛资格", rejected, "暂无驳回记录。");
  }

  function shouldShowResults(race) {
    return race.status === "finished" || race.status === "appeal";
  }

  function shouldShowSeatConfirmation(race) {
    return race.status === "pending" || race.status === "soon";
  }

  function renderEmptyResults(root, race) {
    root.insertAdjacentHTML("beforeend", `
      <div class="penalty-board">
        <p class="eyebrow accent">RESULTS</p>
        <h3>比赛成绩</h3>
        <p class="results-empty">该场比赛尚未导入成绩。成绩上传后，会在本页面显示总成绩、车手圈速和处罚判决。</p>
        ${race.status === "open" ? `<a class="button primary compact-button" href="register.html?race=${encodeURIComponent(race.id)}">报名这场比赛</a>` : ""}
      </div>
    `);
  }

  function renderResults(root, race) {
    const ranking = race.results.finalRanking;
    const selectedResult = ranking.find((item) => getDriverKey(item) === selectedDriverKey) || ranking[0];
    selectedDriverKey = getDriverKey(selectedResult);
    const driverLaps = findDriverLaps(race, selectedResult);
    const laps = driverLaps && Array.isArray(driverLaps.laps) ? driverLaps.laps : [];

    root.insertAdjacentHTML("beforeend", `
      <div class="results-layout">
        <div class="table-wrap results-table-wrap">
          <table class="schedule-table results-table">
            <thead>
              <tr>
                <th>Pos</th>
                <th>车手</th>
                <th>组别</th>
                <th>车型</th>
                <th>完赛时间</th>
                <th>差距</th>
                <th>处罚</th>
                <th>最终成绩</th>
                <th>圈数</th>
              </tr>
            </thead>
            <tbody>
              ${ranking.map((result) => {
                const extraSeconds = penaltyTime(race, result.driverName);
                const isDsq = (race.penalties || []).some((penalty) => penalty.type === "dsq" && penalty.driverName === result.driverName);
                const officialTime = Number(result.officialTime || 0);
                const finalTime = isDsq ? "DSQ" : formatMs(officialTime + extraSeconds * 1000, "--");
                return `
                  <tr class="${getDriverKey(result) === selectedDriverKey ? "selected-row" : ""}">
                    <td>${escapeHtml(result.position || "")}</td>
                    <td><button class="driver-link" type="button" data-driver-key="${escapeHtml(getDriverKey(result))}">${escapeHtml(result.driverName)}</button></td>
                    <td>${escapeHtml(result.carClass || "")}</td>
                    <td>${escapeHtml(result.carName || "")}</td>
                    <td>${escapeHtml(formatMs(result.officialTime, "--"))}</td>
                    <td>${escapeHtml(formatGap(result.gapToLeaderMs))}</td>
                    <td>${isDsq ? "DSQ" : extraSeconds ? "+" + extraSeconds + "s" : "--"}</td>
                    <td>${escapeHtml(finalTime)}</td>
                    <td>${escapeHtml(result.lapCount || "")}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        </div>
        <aside class="driver-detail-panel">
          <p class="eyebrow accent">DRIVER DETAIL</p>
          <h3>${escapeHtml(selectedResult.driverName)}</h3>
          <dl class="driver-stats">
            <div><dt>有效圈</dt><dd>${escapeHtml(laps.filter(isValidLap).length || selectedResult.lapCount || 0)}</dd></div>
            <div><dt>实际最快圈</dt><dd>${escapeHtml(formatMs(selectedResult.bestLap, "--"))}</dd></div>
            <div><dt>理论最快圈</dt><dd>${escapeHtml(formatMs(theoreticalBestLap(laps), "--"))}</dd></div>
          </dl>
          <div class="lap-list">
            ${laps.slice(0, 12).map((lap, index) => `
              <div>
                <span>L${escapeHtml(lapNumber(lap, index + 1))}</span>
                <strong>${escapeHtml(formatMs(lapTime(lap), "--"))}</strong>
                <em>${isValidLap(lap) ? "有效圈" : "无效圈"}</em>
              </div>
            `).join("") || `<p class="results-empty">暂无圈速明细</p>`}
          </div>
        </aside>
      </div>
    `);
  }

  function renderPenalties(root, race) {
    root.insertAdjacentHTML("beforeend", `
      <div class="penalty-board">
        <p class="eyebrow accent">STEWARDS</p>
        <h3>处罚判决</h3>
        ${(race.penalties || []).length
          ? race.penalties.map((penalty) => `
            <article>
              <strong>${escapeHtml(penalty.driverName)}</strong>
              <span>${penalty.type === "dsq" ? "DSQ" : "+" + escapeHtml(penalty.seconds) + "s"}</span>
              <p>${escapeHtml(penalty.reason)}</p>
            </article>
          `).join("")
          : `<p class="results-empty">暂无处罚判决。</p>`}
      </div>
    `);
  }

  function render() {
    const root = document.getElementById("race-detail-root");
    const title = document.getElementById("race-detail-title");
    const subtitle = document.getElementById("race-detail-subtitle");
    if (!root || !window.WINNERScheduleStore) return;

    const raceId = getRaceId();
    const race = window.WINNERScheduleStore.load().find((item) => item.id === raceId);

    root.innerHTML = "";
    if (!race) {
      title.textContent = "未找到比赛";
      subtitle.textContent = "请从赛程表进入正确的比赛详情页。";
      root.innerHTML = '<div class="section-heading"><p class="results-empty">未找到对应比赛。</p><a class="button primary compact-button" href="schedule.html">返回赛程表</a></div>';
      return;
    }

    document.title = race.title + " | WINNER 比赛详情";
    title.textContent = race.title;
    subtitle.textContent = race.date + " / " + race.track + " / " + race.group;

    renderRaceMeta(root, race);

    if (race.status === "open") {
      renderOpenEntries(root, race);
      renderReplays(root, race);
      return;
    }

    if (shouldShowSeatConfirmation(race)) {
      renderSeatConfirmation(root, race);
      renderReplays(root, race);
      return;
    }

    if (shouldShowResults(race)) {
      if (race.results && race.results.finalRanking.length) {
        renderResults(root, race);
      } else {
        renderEmptyResults(root, race);
      }
      renderPenalties(root, race);
      renderReplays(root, race);
      return;
    }

    root.insertAdjacentHTML("beforeend", `
      <div class="section-heading race-state-heading">
        <p class="eyebrow accent">RACE INFO</p>
        <h2>比赛信息</h2>
        <p class="results-meta">该场比赛当前状态为「${escapeHtml(race.statusText)}」。成绩和判罚会在完赛或申诉阶段公布。</p>
      </div>
    `);
    renderReplays(root, race);
  }

  document.addEventListener("DOMContentLoaded", () => {
    render();
    document.addEventListener("click", (event) => {
      const replayButton = event.target.closest("[data-replay-download]");
      if (replayButton) {
        downloadReplay(replayButton.dataset.replayDownload);
        return;
      }
      const driverButton = event.target.closest("[data-driver-key]");
      if (!driverButton) return;
      selectedDriverKey = driverButton.dataset.driverKey;
      render();
    });
  });

  window.addEventListener("winner:schedule-updated", render);
  window.addEventListener("winner:registrations-updated", render);
  window.addEventListener("winner:replays-updated", render);
})();
