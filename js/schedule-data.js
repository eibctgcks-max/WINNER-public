(function () {
  const STORAGE_KEY = "tzcc.schedule.v2";
  const LEGACY_STORAGE_KEY = "tzcc.schedule.v1";
  const SYNC_MARK = "tzcc.schedule.synced"; 
  



  const SUMMARY_MODE = /^\/(?:index\.html|schedule\.html|register\.html)?$/.test(location.pathname);
  const API_URL = SUMMARY_MODE ? "/api/schedule?view=summary" : "/api/schedule";
  
  const LAPS_API_URL = "/api/race-laps";

  const statusTextMap = {
    draft: "\u8349\u7a3f", 
    open: "\u62a5\u540d\u5f00\u653e",
    pending: "\u5e2d\u4f4d\u786e\u8ba4",
    soon: "\u5373\u5c06\u5f00\u8d5b",
    finished: "\u5df2\u5b8c\u8d5b",
    appeal: "\u8d5b\u540e\u7533\u8bc9",
    final: "\u5f85\u516c\u5e03"
  };

  
  
  const defaultSchedule = [
    {
      id: "sprint-watkins-glen-20261030",
      date: "2026-10-30",
      title: "\u534e\u91d1\u8c37\u4e00\u5c0f\u65f6\u51b2\u523a\u8d5b",
      track: "Watkins Glen",
      group: "GT3",
      format: "1H Sprint",
      status: "open",
      statusText: statusTextMap.open,
      regUrl: "https://docs.qq.com/sheet/DTFJzSm5Qc1pDekVC?tab=000001"
    }
  ];

  function cloneSchedule(schedule) {
    return JSON.parse(JSON.stringify(schedule));
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "race-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function normalizeResults(results) {
    if (!results || typeof results !== "object") return null;
    return {
      importedAt: results.importedAt || "",
      sourceName: results.sourceName || "",
      session: results.session && typeof results.session === "object" ? results.session : {},
      finalRanking: Array.isArray(results.finalRanking) ? results.finalRanking : [],
      lapsByCar: Array.isArray(results.lapsByCar) ? results.lapsByCar : [],
      lapsByDriver: Array.isArray(results.lapsByDriver) ? results.lapsByDriver : [],
      

      hasLaps: results.hasLaps === true,
      lapDrivers: Number(results.lapDrivers || 0),
      lapTotal: Number(results.lapTotal || 0)
    };
  }

  function normalizePenalties(penalties) {
    if (!Array.isArray(penalties)) return [];
    return penalties.map((penalty) => ({
      id: penalty.id || createId(),
      driverName: penalty.driverName || "",
      type: penalty.type || "time",
      seconds: Number(penalty.seconds || 0),
      reason: penalty.reason || "",
      createdAt: penalty.createdAt || new Date().toISOString()
    }));
  }

  function normalizeRace(race) {
    const status = race.status || "soon";
    const admission = race.admission && typeof race.admission === "object"
      ? {
          lapPercent: Number(race.admission.lapPercent || 0),
          minTestScore: Number(race.admission.minTestScore || 0),
          minLicensePoints: Number(race.admission.minLicensePoints || 0)
        }
      : null;
    return {
      id: race.id || createId(),
      date: race.date || "",
      
      time: String(race.time || ""),
      title: race.title || "",
      track: race.track || "",
      group: race.group || "",
      format: race.format || "",
      status,
      statusText: race.statusText || statusTextMap[status] || statusTextMap.soon,
      results: normalizeResults(race.results),
      penalties: normalizePenalties(race.penalties),
      admission,
      
      image: String(race.image || ""),
      
      regUrl: String(race.regUrl || "")
    };
  }

  function sortSchedule(schedule) {
    return cloneSchedule(schedule).sort((a, b) => {
      const dateDiff = String(a.date).localeCompare(String(b.date));
      if (dateDiff !== 0) return dateDiff;
      const timeDiff = String(a.time || "").localeCompare(String(b.time || ""));
      if (timeDiff !== 0) return timeDiff;
      return String(a.title).localeCompare(String(b.title));
    });
  }

  




  const lapsCache = new Map(); 
  const lapsPending = new Map(); 

  function cachedLaps(raceId) {
    const key = String(raceId || "");
    return key && lapsCache.has(key) ? lapsCache.get(key) : null;
  }

  

  function applyCachedLaps(race) {
    if (!race || !race.results) return race;
    const laps = cachedLaps(race.id);
    if (laps && laps.length) race.results.lapsByDriver = laps;
    return race;
  }

  async function loadLaps(raceId) {
    const key = String(raceId || "");
    if (!key) return [];
    if (lapsCache.has(key)) return lapsCache.get(key);
    if (lapsPending.has(key)) return lapsPending.get(key);
    const request = (async function () {
      try {
        if (!window.fetch || location.protocol === "file:") return [];
        const response = await window.fetch(LAPS_API_URL + "?id=" + encodeURIComponent(key), { cache: "no-store" });
        if (!response.ok) return [];
        const payload = await response.json();
        return payload && Array.isArray(payload.lapsByDriver) ? payload.lapsByDriver : [];
      } catch (error) {
        return [];
      }
    })().then(function (laps) {
      lapsCache.set(key, laps);
      lapsPending.delete(key);
      return laps;
    });
    lapsPending.set(key, request);
    return request;
  }

  
  function stripLaps(schedule) {
    return schedule.map(function (race) {
      if (!race || !race.results || !Array.isArray(race.results.lapsByDriver) || race.results.lapsByDriver.length === 0) {
        return race;
      }
      return Object.assign({}, race, {
        results: Object.assign({}, race.results, { lapsByDriver: [] })
      });
    });
  }

  
  var syncedAt = 0;

  function markSynced() {
    syncedAt = Date.now();
  }

  function isSynced() {
    return syncedAt > 0;
  }

  function load() {
    try {
      const synced = window.localStorage.getItem(SYNC_MARK) === "1";
      const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
      
      if (synced && !raw) return [];
      if (!raw) return cloneSchedule(defaultSchedule);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return synced ? [] : cloneSchedule(defaultSchedule);
      return parsed.map(normalizeRace).map(applyCachedLaps);
    } catch (error) {
      return cloneSchedule(defaultSchedule);
    }
  }

  function save(schedule) {
    const normalized = sortSchedule(schedule.map(normalizeRace).map(applyCachedLaps));
    
    const stored = stripLaps(normalized);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    window.localStorage.setItem(SYNC_MARK, "1");
    persistToServer(stored);
    window.dispatchEvent(new CustomEvent("tzcc:schedule-updated", { detail: normalized }));
    return normalized;
  }

  function reset() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    window.localStorage.setItem(SYNC_MARK, "1");
    const schedule = cloneSchedule(defaultSchedule);
    persistToServer(schedule);
    window.dispatchEvent(new CustomEvent("tzcc:schedule-updated", { detail: schedule }));
    return schedule;
  }

  

  function mergeSummaryIntoCached(summaryRaces) {
    if (!Array.isArray(summaryRaces)) return summaryRaces;
    let cached = [];
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) cached = parsed.map(normalizeRace); }
    } catch (error) { cached = []; }
    if (!cached.length) return summaryRaces;
    const byId = {};
    cached.forEach(function (race) { if (race && race.id != null) byId[String(race.id)] = race; });
    return summaryRaces.map(function (race) {
      const old = byId[String(race.id)];
      const oldRanking = old && old.results && Array.isArray(old.results.finalRanking) ? old.results.finalRanking : [];
      const newRanking = race.results && Array.isArray(race.results.finalRanking) ? race.results.finalRanking : [];
      if (!old || oldRanking.length <= newRanking.length) return race;
      return Object.assign({}, race, {
        results: Object.assign({}, old.results, {
          session: Object.assign({}, old.results.session, race.results ? race.results.session : {}),
          finalRanking: oldRanking,
        }),
      });
    });
  }

  async function pullFromServer() {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const response = await window.fetch(API_URL, { cache: "no-store" });
      if (!response.ok) return;
      const serverSchedule = await response.json();
      if (!Array.isArray(serverSchedule)) return;
      if (serverSchedule.length === 0) {
        
        markSynced();
        window.localStorage.removeItem(STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_STORAGE_KEY);
        window.localStorage.setItem(SYNC_MARK, "1");
        window.dispatchEvent(new CustomEvent("tzcc:schedule-updated", { detail: [] }));
        return;
      }
      let normalized = sortSchedule(serverSchedule.map(normalizeRace));
      if (SUMMARY_MODE) normalized = mergeSummaryIntoCached(normalized);
      markSynced();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      window.localStorage.setItem(SYNC_MARK, "1");
      window.dispatchEvent(new CustomEvent("tzcc:schedule-updated", { detail: normalized }));
    } catch (error) {
      // Static hosting remains fully functional without the optional SQLite API.
    }
  }

  async function persistToServer(schedule) {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const auth = window.TZCCAuth ? window.TZCCAuth.authHeaders() : {};
      await window.fetch(API_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify(schedule)
      });
    } catch (error) {
      // Keep localStorage as the offline fallback when the SQLite server is not running.
    }
  }

  window.TZCCScheduleStore = {
    STORAGE_KEY,
    defaultSchedule: cloneSchedule(defaultSchedule),
    statusTextMap,
    createId,
    load,
    loadLaps,
    applyCachedLaps,
    save,
    reset,
    sortSchedule,
    isSynced
  };

  pullFromServer();
})();
