(function () {
  let selectedDriverKey = "";
  
  const lapsAttempted = new Set();

  
  let currentRace = null;
  const enrollState = { raceId: "", status: "idle", items: [] };
  const appealState = { raceId: "", userId: "", status: "idle", items: [] };

  
  let shareLoading = false;
  const shareQueue = [];
  function loadShareCard(cb) {
    if (window.TZCCShareCard) return cb();
    shareQueue.push(cb);
    if (shareLoading) return;
    shareLoading = true;
    const script = document.createElement("script");
    script.src = "share-card.js?v=t38";
    script.async = true;
    script.onload = function () {
      shareLoading = false;
      const queue = shareQueue.splice(0, shareQueue.length);
      queue.forEach(function (fn) { try { fn(); } catch (e) { /* ignore */ } });
    };
    script.onerror = function () {
      shareLoading = false;
      shareQueue.length = 0;
      if (window.TZCCAuth && window.TZCCAuth.showToast) {
        window.TZCCAuth.showToast("分享图脚本加载失败，请刷新后重试。");
      }
    };
    document.head.appendChild(script);
  }

  function ensureShareButton(race) {
    const actions = document.querySelector(".race-hero-actions");
    if (!actions) return;
    const old = document.getElementById("race-share-btn");
    const ranking = race && race.results && race.results.finalRanking;
    const hasResults = Array.isArray(ranking) && ranking.length > 0;
    if (!hasResults) {
      if (old) old.remove();
      return;
    }
    if (old) {
      old.dataset.raceId = race.id || "";
      return;
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "race-share-btn";
    btn.className = "button ghost compact-button";
    btn.dataset.shareOpen = "race";
    btn.textContent = "生成分享图";
    btn.addEventListener("click", function () {
      loadShareCard(function () {
        if (window.TZCCShareCard && currentRace) window.TZCCShareCard.openRace(currentRace);
      });
    });
    actions.appendChild(btn);
  }

  const APPEAL_STATUS_TEXT = {
    pending: "待处理",
    processing: "处理中",
    resolved: "已处理",
    rejected: "已驳回"
  };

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

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (!iso || Number.isNaN(date.getTime())) return "--";
    function pad(value) {
      return (value < 10 ? "0" : "") + value;
    }
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes());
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

  
  function needsLaps(race) {
    return !!(race && race.results && race.results.hasLaps === true &&
      (!Array.isArray(race.results.lapsByDriver) || race.results.lapsByDriver.length === 0));
  }

  
  async function ensureLaps(race) {
    if (!needsLaps(race) || lapsAttempted.has(race.id)) return;
    if (!window.TZCCScheduleStore || typeof window.TZCCScheduleStore.loadLaps !== "function") return;
    lapsAttempted.add(race.id);
    const laps = await window.TZCCScheduleStore.loadLaps(race.id);
    if (Array.isArray(laps) && laps.length && race.results) race.results.lapsByDriver = laps;
    render();
  }

  

  function validBestLap(value) {
    const ms = Number(value);
    return Number.isFinite(ms) && ms > 0 && ms < 86400000 ? ms : 0;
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

  function shouldShowResults(race) {
    return race.status === "finished" || race.status === "appeal";
  }

  function shouldShowSeatConfirmation(race) {
    return race.status === "pending" || race.status === "soon";
  }

  function registrationStatusText(status) {
    const map = window.TZCCRegistrationStore ? window.TZCCRegistrationStore.statusTextMap : null;
    return (map && map[status]) || status || "--";
  }

  function appealStatusText(status) {
    return APPEAL_STATUS_TEXT[status] || status || "--";
  }

  function statusBadge(status, text) {
    return '<span class="status ' + escapeHtml(status || "pending") + '">' + escapeHtml(text) + "</span>";
  }

  function panelHead(eyebrowText, title, meta, extra) {
    return '<div class="section-heading rt-panel-head">' +
      '<p class="eyebrow accent">' + escapeHtml(eyebrowText) + "</p>" +
      "<h2>" + escapeHtml(title) + "</h2>" +
      (meta ? '<p class="results-meta">' + escapeHtml(meta) + "</p>" : "") +
      (extra || "") +
      "</div>";
  }

  function emptyState(title, note) {
    return '<div class="rt-empty">' +
      '<p class="rt-empty-title">' + escapeHtml(title) + "</p>" +
      (note ? '<p class="rt-empty-note">' + escapeHtml(note) + "</p>" : "") +
      "</div>";
  }

  function provenanceText(race) {
    const results = race && race.results;
    if (!results || !Array.isArray(results.finalRanking) || !results.finalRanking.length) return "";
    const session = results.session || {};
    const parts = [];
    if (results.sourceName) parts.push("原始文件 " + results.sourceName);
    if (session.serverName) parts.push("服务器 " + session.serverName);
    const importedAt = formatDateTime(results.importedAt);
    if (importedAt !== "--") parts.push("导入于 " + importedAt);
    return parts.length ? "成绩溯源：" + parts.join(" · ") : "";
  }

  function renderRaceMeta(root, race) {
    const metaParts = [race.date, race.time, race.track, race.group, race.format].filter(Boolean);
    const trace = provenanceText(race);
    root.insertAdjacentHTML("beforeend", `
      <div class="section-heading rt-detail-head">
        <p class="eyebrow accent">RACE INFO</p>
        <h2>比赛信息</h2>
        <p class="results-meta">${escapeHtml(metaParts.join(" / "))}</p>
        ${trace ? `<p class="result-provenance" data-provenance="1">${escapeHtml(trace)}</p>` : ""}
      </div>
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

  /* 本场回放区块 */
  function renderReplays(root, race) {
    var replays = window.TZCCMediaStore
      ? window.TZCCMediaStore.loadReplays().filter((item) => item.raceId === race.id)
      : [];
    root.insertAdjacentHTML("beforeend", `
      <div class="penalty-board replay-board">
        <p class="eyebrow accent">REPLAYS</p>
        <h3>本场回放</h3>
        ${replays.length
          ? replays.map((replay) => `
            <article class="replay-row">
              <strong>${escapeHtml(replay.fileName)}</strong>
              <span>${escapeHtml(window.TZCCMediaStore.formatBytes(replay.size))}</span>
              <span>${escapeHtml(window.TZCCMediaStore.formatDate(replay.uploadedAt))}</span>
              <button class="replay-download" type="button" data-replay-download="${escapeHtml(replay.id)}">下载回放</button>
            </article>
          `).join("")
          : `<p class="results-empty">本场回放尚未上传。回放文件由组委会在赛后上传，请留意官方社群公告。</p>`}
      </div>
    `);
  }

  function downloadReplay(id) {
    if (!window.TZCCMediaStore) return;
    window.TZCCMediaStore.getFile(id).then((record) => {
      var url = record && record.url ? record.url : null;
      if (!url && record && record.blob) {
        url = URL.createObjectURL(record.blob);
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      if (!url) {
        if (window.TZCCAuth && window.TZCCAuth.showToast) {
          window.TZCCAuth.showToast("回放文件不存在，可能已在服务器端删除。");
        }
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

  function renderEmptyResults(root, race) {
    root.insertAdjacentHTML("beforeend", `
      <div class="penalty-board">
        <p class="eyebrow accent">RESULTS</p>
        <h3>比赛成绩</h3>
        <p class="results-empty">该场比赛尚未导入成绩。成绩上传后，会在本页面显示总成绩、车手圈速和处罚判决。</p>
        ${race.status === "open" ? `<a class="button primary compact-button" href="register.html?race=${encodeURIComponent(race.id)}" data-reg-action="${encodeURIComponent(race.id)}">报名这场比赛</a>` : `<span class="muted-action">${escapeHtml(race.statusText)}</span>`}
      </div>
    `);
  }

  function renderRaceInfo(root, race) {
    root.insertAdjacentHTML("beforeend", `
      <div class="penalty-board">
        <p class="eyebrow accent">STATUS</p>
        <h3>赛况说明</h3>
        <p class="results-empty">该场比赛当前状态为「${escapeHtml(race.statusText)}」。成绩和判罚会在完赛或申诉阶段公布。</p>
      </div>
    `);
  }

  /* 成绩行最快圈：无效圈排除 + 全场最快高亮 */
  function resultBestLap(race, result) {
    const driverLaps = findDriverLaps(race, result);
    let best = null;
    let validCount = 0;
    let totalCount = 0;
    if (driverLaps && Array.isArray(driverLaps.laps) && driverLaps.laps.length) {
      totalCount = driverLaps.laps.length;
      driverLaps.laps.forEach(function (lap) {
        if (!lap) return;
        if (!isValidLap(lap)) return;
        const t = lapTime(lap);
        if (!Number.isFinite(t) || t <= 0) return;
        validCount++;
        if (best === null || t < best) best = t;
      });
    }
    if (best === null && validBestLap(result.bestLap)) best = validBestLap(result.bestLap);
    return { best: best, validCount: validCount, totalCount: totalCount };
  }

  function resultsFastestLap(race) {
    const ranking = (race.results && Array.isArray(race.results.finalRanking)) ? race.results.finalRanking : [];
    let fastest = null;
    ranking.forEach(function (result) {
      const info = resultBestLap(race, result);
      if (info.best && (fastest === null || info.best < fastest)) fastest = info.best;
    });
    return fastest;
  }

  function renderResultLap(result, race) {
    const info = resultBestLap(race, result);
    if (!info.best) return "--";
    const fieldFastest = resultsFastestLap(race);
    const isFastest = fieldFastest && Math.abs(info.best - fieldFastest) < 0.5;
    var html = '<span class="lap-value' + (isFastest ? " is-fastest" : "") + '">' + escapeHtml(formatMs(info.best, "--")) + "</span>";
    if (info.validCount) {
      html += '<small class="lap-count">' + info.validCount + "/" + info.totalCount + " 圈</small>";
    }
    return html;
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
                <th class="lap-col">最快圈</th>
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
                    <td class="lap-col">${renderResultLap(result, race)}</td>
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
            ${laps.slice(0, 10).map((lap, index) => `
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

  /* ---------------- 页签 2：报名情况 ---------------- */

  function renderEnrollTable(items) {
    return `<div class="rt-table-wrap">
      <table class="rt-table">
        <thead>
          <tr>
            <th scope="col">车手</th>
            <th scope="col">车队</th>
            <th scope="col">车号</th>
            <th scope="col">状态</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((reg) => {
            const name = String((reg.lastName || "") + (reg.firstName || "")).trim() || "--";
            return `
              <tr>
                <td class="rt-table-strong">${escapeHtml(name)}</td>
                <td>${escapeHtml(reg.teamName || "--")}</td>
                <td>${escapeHtml(reg.carNumber || "--")}</td>
                <td>${statusBadge(reg.status, registrationStatusText(reg.status))}</td>
              </tr>
            `;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  }

  function renderEnrollPanel(race) {
    const root = document.getElementById("race-enroll-root");
    if (!root) return;
    if (!race) {
      root.innerHTML = "";
      return;
    }
    if (enrollState.raceId !== race.id) {
      enrollState.raceId = race.id;
      enrollState.status = "idle";
      enrollState.items = [];
    }

    let body;
    if (enrollState.status === "ok") {
      body = enrollState.items.length
        ? renderEnrollTable(enrollState.items)
        : emptyState("暂无报名", "本场还没有车手提交报名，报名开放后提交的信息会显示在这里。");
    } else if (enrollState.status === "error") {
      body = emptyState("报名信息暂时不可用", "报名接口暂时没有响应，请稍后刷新页面重试。");
    } else {
      body = emptyState("正在读取报名…");
    }

    const count = enrollState.status === "ok" ? enrollState.items.length : 0;
    const meta = count > 0
      ? "共 " + count + " 人报名 · 席位状态以后方审核结果为准。"
      : "报名信息由报名系统同步，席位状态以后方审核结果为准。";
    root.innerHTML = panelHead("ENTRY LIST", "报名情况", meta) + body;
  }

  function ensureEnrollments(race, force) {
    if (!race || !document.getElementById("race-enroll-root")) return;
    if (!force && enrollState.raceId === race.id &&
      (enrollState.status === "loading" || enrollState.status === "ok")) return;
    if (enrollState.raceId !== race.id) enrollState.items = [];
    enrollState.raceId = race.id;
    enrollState.status = "loading";
    renderEnrollPanel(race);

    if (typeof window.fetch !== "function") {
      enrollState.status = "error";
      renderEnrollPanel(race);
      return;
    }

    window.fetch(new URL("/api/registrations", window.location.href).href, { cache: "no-store" })
      .then(function (response) { return response.json(); })
      .then(function (data) {
        if (enrollState.raceId !== race.id) return;
        if (!Array.isArray(data)) throw new Error("invalid registrations payload");
        enrollState.items = data.filter(function (reg) {
          return String(reg.raceId) === String(race.id);
        });
        enrollState.status = "ok";
        renderEnrollPanel(race);
      })
      .catch(function () {
        if (enrollState.raceId !== race.id) return;
        enrollState.status = "error";
        renderEnrollPanel(race);
      });
  }

  

  function renderAppealList(items) {
    return '<div class="rt-appeal-list">' + items.map(function (appeal) {
      return '<article class="rt-appeal">' +
        '<div class="rt-appeal-head">' +
        "<strong>" + escapeHtml(appeal.type || "申诉") + "</strong>" +
        statusBadge(appeal.status, appealStatusText(appeal.status)) +
        "</div>" +
        '<p class="rt-appeal-reason">' + escapeHtml(appeal.reason || "") + "</p>" +
        '<p class="rt-appeal-meta">提交于 ' + escapeHtml(formatDateTime(appeal.createdAt)) +
        (appeal.result ? " · 处理结果：" + escapeHtml(appeal.result) : "") +
        "</p>" +
        "</article>";
    }).join("") + "</div>";
  }

  function currentUser() {
    return window.TZCCAuth && typeof window.TZCCAuth.getUser === "function"
      ? window.TZCCAuth.getUser()
      : null;
  }

  function renderAppealPanel(race) {
    const root = document.getElementById("race-appeal-root");
    if (!root) return;
    if (!race) {
      root.innerHTML = "";
      return;
    }
    const user = currentUser();
    const userId = user && user.id ? String(user.id) : "";
    if (appealState.raceId !== race.id || appealState.userId !== userId) {
      appealState.raceId = race.id;
      appealState.userId = userId;
      appealState.status = "idle";
      appealState.items = [];
    }

    let body;
    if (!user || appealState.status === "login") {
      body = '<div class="rt-empty">' +
        '<p class="rt-empty-title">登录后查看</p>' +
        '<p class="rt-empty-note">登录账号后可查看你在本场提交的申诉记录与处理结果。</p>' +
        '<button class="button ghost compact-button" type="button" data-appeal-login>登录</button>' +
        "</div>";
    } else if (appealState.status === "ok") {
      body = appealState.items.length
        ? renderAppealList(appealState.items)
        : emptyState("暂无申诉记录", "本场还没有与你账号关联的申诉。对判罚有异议时可通过下方按钮提交。");
    } else if (appealState.status === "error") {
      body = '<div class="rt-empty">' +
        '<p class="rt-empty-title">申诉记录暂时不可用</p>' +
        '<button class="button ghost compact-button" type="button" data-appeal-retry>重新加载</button>' +
        "</div>";
    } else {
      body = emptyState("正在读取申诉记录…");
    }

    const canAppeal = shouldShowResults(race) || race.status === "final";
    const extra = canAppeal
      ? '<button class="button ghost compact-button" type="button" data-appeal-open="' +
        escapeHtml(race.id) + '">提交申诉</button>'
      : "";
    root.innerHTML = panelHead(
      "APPEALS",
      "申诉",
      "仅显示当前账号在本场提交的申诉；处理结果由赛会仲裁公布。",
      extra
    ) + body;
  }

  function ensureAppeals(race, force) {
    if (!race || !document.getElementById("race-appeal-root")) return;
    const user = currentUser();
    if (!user) {
      renderAppealPanel(race);
      return;
    }
    const userId = String(user.id || "");
    if (!force && appealState.raceId === race.id && appealState.userId === userId &&
      (appealState.status === "loading" || appealState.status === "ok" || appealState.status === "login")) return;
    const requestUserId = userId;
    appealState.raceId = race.id;
    appealState.userId = userId;
    appealState.status = "loading";
    appealState.items = [];
    renderAppealPanel(race);

    if (!window.TZCCAuth || typeof window.TZCCAuth.api !== "function") {
      appealState.status = "error";
      renderAppealPanel(race);
      return;
    }

    window.TZCCAuth.api("/api/appeals", { method: "GET" }).then(function (res) {
      if (appealState.raceId !== race.id || appealState.userId !== requestUserId) return;
      if (res.status === 401) {
        appealState.status = "login";
        appealState.items = [];
        renderAppealPanel(race);
        return;
      }
      if (!res.ok || !Array.isArray(res.data)) {
        appealState.status = "error";
        renderAppealPanel(race);
        return;
      }
      appealState.items = res.data.filter(function (appeal) {
        return String(appeal.raceId) === String(race.id);
      });
      appealState.status = "ok";
      renderAppealPanel(race);
    }).catch(function () {
      if (appealState.raceId !== race.id || appealState.userId !== requestUserId) return;
      appealState.status = "error";
      renderAppealPanel(race);
    });
  }

  

  function renderPenalties(race) {
    const root = document.getElementById("race-penalty-root");
    if (!root) return;
    if (!race) {
      root.innerHTML = "";
      return;
    }
    const penalties = Array.isArray(race.penalties) ? race.penalties : [];
    root.innerHTML = `
      <div class="penalty-board">
        <p class="eyebrow accent">STEWARDS</p>
        <h3>惩罚记录</h3>
        ${penalties.length
          ? penalties.map((penalty) => `
            <article>
              <strong>${escapeHtml(penalty.driverName)}</strong>
              <span>${penalty.type === "dsq" ? "DSQ" : "+" + escapeHtml(penalty.seconds) + "s"}</span>
              <p>${escapeHtml(penalty.reason)}</p>
            </article>
          `).join("")
          : `<p class="results-empty">暂无判罚</p>`}
      </div>
    `;
  }

  /* ---------------- 页签调度 ---------------- */

  function activeTabKey() {
    if (window.TZCCRaceTabs && typeof window.TZCCRaceTabs.getActive === "function") {
      return window.TZCCRaceTabs.getActive();
    }
    const selected = document.querySelector('.rt-tab[aria-selected="true"]');
    return selected && selected.dataset.rtTab ? selected.dataset.rtTab : "detail";
  }

  function syncActiveTab(race) {
    const tab = activeTabKey();
    if (tab === "enroll") ensureEnrollments(race);
    else if (tab === "appeal") ensureAppeals(race);
  }

  function render() {
    const root = document.getElementById("race-detail-root");
    const title = document.getElementById("race-detail-title");
    const subtitle = document.getElementById("race-detail-subtitle");
    const eyebrow = document.querySelector(".race-detail-hero .eyebrow");
    const tabsSection = document.getElementById("race-tabs-section");
    if (!root || !window.TZCCScheduleStore) return;

    const raceId = getRaceId();
    const race = window.TZCCScheduleStore.load().find((item) => item.id === raceId);

    root.innerHTML = "";
    if (!race) {
      currentRace = null;
      ensureShareButton(null);
      renderEnrollPanel(null);
      renderAppealPanel(null);
      renderPenalties(null);
      const wantsRegister = new URLSearchParams(window.location.search).get("register") === "1";
      /* 未带 id 的报名入口（页脚「车手报名」等）：这是通用报名页，不是找不到比赛 */
      if (!raceId && wantsRegister) {
        if (tabsSection) tabsSection.hidden = true;
        document.title = "车手报名 | WINNER";
        if (eyebrow) eyebrow.textContent = "ENTRY";
        title.textContent = "车手报名";
        subtitle.textContent = "请选择报名场次并填写车手信息，提交后由组委会审核席位。";
        root.innerHTML = "";
        root.style.display = "none";
        return;
      }
      if (tabsSection) tabsSection.hidden = false;
      title.textContent = "未找到比赛";
      subtitle.textContent = "请从赛程进入正确的比赛详情页。";
      root.innerHTML = '<div class="section-heading"><p class="results-empty">未找到对应比赛。</p><a class="button primary compact-button" href="schedule.html">返回赛程</a></div>';
      return;
    }

    currentRace = race;
    root.style.display = "";
    if (tabsSection) tabsSection.hidden = false;
    if (eyebrow) eyebrow.textContent = "RACE DETAIL";
    document.title = race.title + " | WINNER 比赛详情";
    title.textContent = race.title;
    subtitle.textContent = race.date + (race.time ? " " + race.time : "") + " / " + race.track + " / " + race.group;

    renderRaceMeta(root, race);

    const hasResults = !!(race.results && Array.isArray(race.results.finalRanking) && race.results.finalRanking.length);
    if (hasResults) {
      /* 单圈明细按需加载：仅成绩页需要，加载完成后会再次 render()，本次先渲染占位 */
      ensureLaps(race);
      renderResults(root, race);
      renderReplays(root, race);
    } else if (shouldShowResults(race) || shouldShowSeatConfirmation(race) || race.status === "open") {
      renderEmptyResults(root, race);
      renderReplays(root, race);
    } else {
      renderRaceInfo(root, race);
      renderReplays(root, race);
    }

    renderEnrollPanel(race);
    renderAppealPanel(race);
    renderPenalties(race);
    syncActiveTab(race);
    ensureShareButton(race);
  }

  function openAppealDialog(raceId) {
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) {
      if (window.TZCCAuth && window.TZCCAuth.openDialog) window.TZCCAuth.openDialog();
      return;
    }
    if (document.querySelector(".auth-overlay")) return;
    var overlay = document.createElement("div");
    overlay.className = "auth-overlay";
    overlay.innerHTML =
      '<div class="auth-dialog team-dialog" role="dialog" aria-modal="true">' +
      '<button class="auth-close" type="button" data-ap-close aria-label="关闭">&times;</button>' +
      '<p class="eyebrow accent">APPEAL</p>' +
      "<h3>申诉判罚</h3>" +
      '<form class="auth-form" id="appeal-form" novalidate>' +
      '<label class="auth-field">申诉类型<select id="ap-type"><option value="判罚申诉">判罚申诉</option><option value="成绩复核">成绩复核</option><option value="其他">其他</option></select></label>' +
      '<label class="auth-field">申诉理由<textarea id="ap-reason" rows="3" required></textarea></label>' +
      '<label class="auth-field">证据链接（选填，每行一条）<textarea id="ap-evidence" rows="2"></textarea></label>' +
      '<p class="auth-error" id="ap-error" hidden></p>' +
      '<div class="team-dialog-actions">' +
      '<button class="button primary" type="submit">提交申诉</button>' +
      "</div>" +
      "</form>" +
      "</div>";
    overlay.dataset.raceId = raceId;
    document.body.appendChild(overlay);
  }

  function submitAppeal(event) {
    event.preventDefault();
    var overlay = document.querySelector(".auth-overlay");
    if (!overlay) return;
    var reason = document.getElementById("ap-reason").value.trim();
    if (!reason) {
      document.getElementById("ap-error").textContent = "请填写申诉理由";
      document.getElementById("ap-error").hidden = false;
      return;
    }
    var evidence = document.getElementById("ap-evidence").value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    window.TZCCAuth.api("/api/appeals", {
      method: "POST",
      body: {
        raceId: overlay.dataset.raceId,
        type: document.getElementById("ap-type").value,
        reason: reason,
        evidence: evidence
      }
    }).then(function (res) {
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (res.ok) {
        window.TZCCAuth.showToast("申诉已提交，处理结果将展示在我的申诉");
        if (currentRace) {
          appealState.status = "idle";
          appealState.items = [];
          renderAppealPanel(currentRace);
          if (activeTabKey() === "appeal") ensureAppeals(currentRace, true);
        }
      } else {
        window.TZCCAuth.showToast((res.data && res.data.error) || "提交失败");
      }
    });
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

  window.addEventListener("tzcc:schedule-updated", render);
  window.addEventListener("tzcc:registrations-updated", function () {
    if (!currentRace) return;
    enrollState.status = "idle";
    enrollState.items = [];
    renderEnrollPanel(currentRace);
    if (activeTabKey() === "enroll") ensureEnrollments(currentRace, true);
  });
  window.addEventListener("tzcc:replays-updated", render);
  window.addEventListener("tzcc:auth-changed", function () {
    if (!currentRace) return;
    appealState.status = "idle";
    appealState.items = [];
    appealState.userId = "";
    renderAppealPanel(currentRace);
    if (activeTabKey() === "appeal") ensureAppeals(currentRace, true);
  });

  /* 页签切换：按需加载报名 / 申诉，惩罚记录为同步数据 */
  document.addEventListener("tzcc:race-tab-change", function (event) {
    if (!currentRace) return;
    const tab = event.detail && event.detail.tab;
    if (tab === "enroll") {
      renderEnrollPanel(currentRace);
      ensureEnrollments(currentRace);
    } else if (tab === "appeal") {
      renderAppealPanel(currentRace);
      ensureAppeals(currentRace);
    } else if (tab === "penalty") {
      renderPenalties(currentRace);
    }
  });

  /* 申诉入口、登录入口与弹窗关闭 */
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-appeal-open]")) {
      openAppealDialog(target.closest("[data-appeal-open]").dataset.appealOpen);
      return;
    }
    if (target.closest("[data-ap-close]")) {
      var ov = document.querySelector(".auth-overlay");
      if (ov) ov.remove();
      return;
    }
    if (target.closest("[data-appeal-login]")) {
      if (window.TZCCAuth && window.TZCCAuth.openDialog) window.TZCCAuth.openDialog();
      return;
    }
    if (target.closest("[data-appeal-retry]")) {
      if (currentRace) ensureAppeals(currentRace, true);
    }
  });

  document.addEventListener("submit", function (event) {
    if (event.target && event.target.id === "appeal-form") { submitAppeal(event); return; }
  });

})();
