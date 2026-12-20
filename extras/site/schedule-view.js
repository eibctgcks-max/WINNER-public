(function () {
  let selectedRaceId = "";
  let selectedDriverKey = "";

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatFullDate(date) {
    return String(date || "").replaceAll("-", ".");
  }

  function formatShortDate(date) {
    const parts = String(date || "").split("-");
    if (parts.length !== 3) return date || "--";
    return parts[1] + "." + parts[2];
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

  function getDriverKey(result) {
    return String(result.carId || result.raceNumber || result.driverName);
  }

  function renderTable() {
    const tableBody = document.querySelector("#schedule-table-body");
    if (!tableBody || !window.WINNERScheduleStore) return;

    const headRow = tableBody.closest("table")?.querySelector("thead tr");
    if (headRow) {
      headRow.innerHTML = `
        <th>\u65e5\u671f</th>
        <th>\u8d5b\u4e8b</th>
        <th>\u8d5b\u9053</th>
        <th>\u7ec4\u522b</th>
        <th>\u8d5b\u5236</th>
        <th>\u72b6\u6001</th>
        <th>\u64cd\u4f5c</th>
      `;
    }

    const schedule = window.WINNERScheduleStore.sortSchedule(window.WINNERScheduleStore.load());
    tableBody.innerHTML = schedule
      .map((race) => {
        const action = race.status === "open"
          ? `<a class="table-action" href="register.html?race=${encodeURIComponent(race.id)}">\u62a5\u540d</a>`
          : `<span class="muted-action">--</span>`;
        return `
          <tr class="clickable-race-row" data-race-href="race.html?id=${encodeURIComponent(race.id)}">
            <td><time datetime="${escapeHtml(race.date)}">${escapeHtml(formatFullDate(race.date))}</time></td>
            <td><a class="race-title-link" href="race.html?id=${encodeURIComponent(race.id)}">${escapeHtml(race.title)}</a></td>
            <td>${escapeHtml(race.track)}</td>
            <td>${escapeHtml(race.group)}</td>
            <td>${escapeHtml(race.format)}</td>
            <td><span class="status ${escapeHtml(race.status)}">${escapeHtml(race.statusText)}</span></td>
            <td>${action}</td>
          </tr>
        `;
      })
      .join("");
  }

  function renderPreview() {
    const list = document.querySelector("#schedule-preview-list");
    if (!list || !window.WINNERScheduleStore) return;

    const schedule = window.WINNERScheduleStore.sortSchedule(window.WINNERScheduleStore.load()).slice(0, 3);
    list.innerHTML = schedule
      .map((race) => {
        return `
          <article class="race-row">
            <time datetime="${escapeHtml(race.date)}">${escapeHtml(formatShortDate(race.date))}</time>
            <div>
              <h3>${escapeHtml(race.title)}</h3>
              <p>${escapeHtml(race.track)} / ${escapeHtml(race.format)}</p>
            </div>
            <span>${escapeHtml(race.statusText)}</span>
          </article>
        `;
      })
      .join("");
  }

  function renderResults() {
    let panel = document.querySelector("#race-results-panel");
    if (!panel) {
      const tableWrap = document.querySelector("#schedule-table-body")?.closest(".table-wrap");
      if (tableWrap) {
        panel = document.createElement("section");
        panel.className = "section light race-results-section";
        panel.id = "race-results-panel";
        tableWrap.insertAdjacentElement("afterend", panel);
      }
    }
    if (!panel || !window.WINNERScheduleStore) return;

    const schedule = window.WINNERScheduleStore.sortSchedule(window.WINNERScheduleStore.load());
    const race = selectedRaceId ? schedule.find((item) => item.id === selectedRaceId) : null;
    if (!race) {
      panel.hidden = true;
      panel.innerHTML = "";
      return;
    }

    panel.hidden = false;
    selectedRaceId = race.id;
    if (!race.results || race.results.finalRanking.length === 0) {
      panel.innerHTML = `
        <div class="section-heading">
          <p class="eyebrow accent">RACE DETAIL</p>
          <h2>${escapeHtml(race.title)}</h2>
          <p class="results-meta">${escapeHtml(race.date)} / ${escapeHtml(race.track)} / ${escapeHtml(race.group)} / ${escapeHtml(race.format)}</p>
        </div>
        <div class="race-detail-empty">
          <article>
            <span>\u72b6\u6001</span>
            <strong>${escapeHtml(race.statusText)}</strong>
          </article>
          <article>
            <span>\u8d5b\u9053</span>
            <strong>${escapeHtml(race.track)}</strong>
          </article>
          <article>
            <span>\u8d5b\u5236</span>
            <strong>${escapeHtml(race.format)}</strong>
          </article>
        </div>
        <div class="penalty-board">
          <p class="eyebrow accent">RESULTS</p>
          <h3>\u6bd4\u8d5b\u6210\u7ee9</h3>
          <p class="results-empty">\u8be5\u573a\u6bd4\u8d5b\u5c1a\u672a\u5bfc\u5165\u6210\u7ee9\u3002\u6210\u7ee9\u4e0a\u4f20\u540e\uff0c\u4f1a\u5728\u672c\u8be6\u60c5\u9875\u663e\u793a\u603b\u6210\u7ee9\u3001\u8f66\u624b\u5708\u901f\u548c\u5904\u7f5a\u5224\u51b3\u3002</p>
          ${race.status === "open" ? `<a class="button primary compact-button" href="register.html?race=${encodeURIComponent(race.id)}">\u62a5\u540d\u8fd9\u573a\u6bd4\u8d5b</a>` : ""}
        </div>
      `;
      return;
    }

    const ranking = race.results.finalRanking;
    const selectedResult = ranking.find((item) => getDriverKey(item) === selectedDriverKey) || ranking[0];
    selectedDriverKey = getDriverKey(selectedResult);
    const driverLaps = findDriverLaps(race, selectedResult);
    const laps = driverLaps && Array.isArray(driverLaps.laps) ? driverLaps.laps : [];

    panel.innerHTML = `
      <div class="section-heading">
        <p class="eyebrow accent">RACE DETAIL</p>
        <h2>${escapeHtml(race.title)}</h2>
        <p class="results-meta">${escapeHtml(race.date)} / ${escapeHtml(race.track)} / ${escapeHtml(race.results.session.serverName || race.results.sourceName || "")}</p>
      </div>
      <div class="race-detail-empty">
        <article>
          <span>\u72b6\u6001</span>
          <strong>${escapeHtml(race.statusText)}</strong>
        </article>
        <article>
          <span>\u7ec4\u522b</span>
          <strong>${escapeHtml(race.group)}</strong>
        </article>
        <article>
          <span>\u8d5b\u5236</span>
          <strong>${escapeHtml(race.format)}</strong>
        </article>
      </div>
      <div class="results-layout">
        <div class="table-wrap results-table-wrap">
          <table class="schedule-table results-table">
            <thead>
              <tr>
                <th>Pos</th>
                <th>\u8f66\u624b</th>
                <th>\u7ec4\u522b</th>
                <th>\u8f66\u578b</th>
                <th>\u5b8c\u8d5b\u65f6\u95f4</th>
                <th>\u5dee\u8ddd</th>
                <th>\u5904\u7f5a</th>
                <th>\u6700\u7ec8\u6210\u7ee9</th>
                <th>\u5708\u6570</th>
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
            <div><dt>\u6709\u6548\u5708</dt><dd>${escapeHtml(laps.filter(isValidLap).length || selectedResult.lapCount || 0)}</dd></div>
            <div><dt>\u5b9e\u9645\u6700\u5feb\u5708</dt><dd>${escapeHtml(formatMs(selectedResult.bestLap, "--"))}</dd></div>
            <div><dt>\u7406\u8bba\u6700\u5feb\u5708</dt><dd>${escapeHtml(formatMs(theoreticalBestLap(laps), "--"))}</dd></div>
          </dl>
          <div class="lap-list">
            ${laps.slice(0, 12).map((lap, index) => `
              <div>
                <span>L${escapeHtml(lapNumber(lap, index + 1))}</span>
                <strong>${escapeHtml(formatMs(lapTime(lap), "--"))}</strong>
                <em>${isValidLap(lap) ? "\u6709\u6548\u5708" : "\u65e0\u6548\u5708"}</em>
              </div>
            `).join("") || `<p class="results-empty">\u6682\u65e0\u5708\u901f\u660e\u7ec6</p>`}
          </div>
        </aside>
      </div>
      <div class="penalty-board">
        <p class="eyebrow accent">STEWARDS</p>
        <h3>\u5904\u7f5a\u5224\u51b3</h3>
        ${(race.penalties || []).length
          ? race.penalties.map((penalty) => `
            <article>
              <strong>${escapeHtml(penalty.driverName)}</strong>
              <span>${penalty.type === "dsq" ? "DSQ" : "+" + escapeHtml(penalty.seconds) + "s"}</span>
              <p>${escapeHtml(penalty.reason)}</p>
            </article>
          `).join("")
          : `<p class="results-empty">\u6682\u65e0\u5904\u7f5a\u5224\u51b3\u3002</p>`}
      </div>
    `;
  }

  function renderScheduleViews() {
    renderTable();
    renderPreview();
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderScheduleViews();

    document.addEventListener("click", (event) => {
      const raceRow = event.target.closest("[data-race-href]");
      if (raceRow) {
        if (event.target.closest("a")) return;
        window.location.href = raceRow.dataset.raceHref;
      }

      const driverButton = event.target.closest("[data-driver-key]");
      if (driverButton) {
        selectedDriverKey = driverButton.dataset.driverKey;
        renderResults();
      }
    });
  });

  window.addEventListener("winner:schedule-updated", renderScheduleViews);
})();
