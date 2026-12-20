(function () {
  const STORAGE_KEY = "winner.schedule.v2";
  const LEGACY_STORAGE_KEY = "winner.schedule.v1";
  const API_URL = "/api/schedule";

  const statusTextMap = {
    open: "\u62a5\u540d\u5f00\u653e",
    pending: "\u5e2d\u4f4d\u786e\u8ba4",
    soon: "\u5373\u5c06\u5f00\u8d5b",
    finished: "\u5df2\u5b8c\u8d5b",
    appeal: "\u8d5b\u540e\u7533\u8bc9",
    final: "\u5f85\u516c\u5e03"
  };

  const defaultSchedule = [
    {
      id: "gt-r1-20260712",
      date: "2026-07-12",
      title: "GT \u9526\u6807\u8d5b R1",
      track: "Monza",
      group: "Pro / AM",
      format: "Q20 + R60",
      status: "open",
      statusText: statusTextMap.open
    },
    {
      id: "rookie-r1-20260719",
      date: "2026-07-19",
      title: "\u65b0\u79c0\u8bad\u7ec3\u8425 R1",
      track: "Nurburgring GP",
      group: "Rookie",
      format: "Practice + R30",
      status: "open",
      statusText: "\u9884\u62a5\u540d"
    },
    {
      id: "endurance-20260726",
      date: "2026-07-26",
      title: "\u8010\u529b\u6311\u6218\u8d5b",
      track: "Spa-Francorchamps",
      group: "Team",
      format: "Q30 + R120",
      status: "pending",
      statusText: statusTextMap.pending
    },
    {
      id: "gt-r2-20260809",
      date: "2026-08-09",
      title: "GT \u9526\u6807\u8d5b R2",
      track: "Silverstone",
      group: "Pro / AM",
      format: "Q20 + R60",
      status: "soon",
      statusText: "\u5373\u5c06\u5f00\u653e"
    },
    {
      id: "rookie-r2-20260816",
      date: "2026-08-16",
      title: "\u65b0\u79c0\u8bad\u7ec3\u8425 R2",
      track: "Misano",
      group: "Rookie",
      format: "Q10 + R30",
      status: "soon",
      statusText: "\u5373\u5c06\u5f00\u653e"
    },
    {
      id: "gt-r3-20260830",
      date: "2026-08-30",
      title: "GT \u9526\u6807\u8d5b R3",
      track: "Suzuka",
      group: "Pro / AM",
      format: "Q20 + R60",
      status: "soon",
      statusText: "\u5373\u5c06\u5f00\u653e"
    },
    {
      id: "gt-r4-20260913",
      date: "2026-09-13",
      title: "GT \u9526\u6807\u8d5b R4",
      track: "Mount Panorama",
      group: "Pro / AM",
      format: "Q25 + R75",
      status: "soon",
      statusText: "\u5373\u5c06\u5f00\u653e"
    },
    {
      id: "final-20260927",
      date: "2026-09-27",
      title: "\u8d5b\u5b63\u603b\u51b3\u8d5b",
      track: "Brands Hatch",
      group: "Pro / AM",
      format: "Q30 + R90",
      status: "final",
      statusText: statusTextMap.final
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
      lapsByDriver: Array.isArray(results.lapsByDriver) ? results.lapsByDriver : []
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
    return {
      id: race.id || createId(),
      date: race.date || "",
      title: race.title || "",
      track: race.track || "",
      group: race.group || "",
      format: race.format || "",
      status,
      statusText: race.statusText || statusTextMap[status] || statusTextMap.soon,
      results: normalizeResults(race.results),
      penalties: normalizePenalties(race.penalties)
    };
  }

  function sortSchedule(schedule) {
    return cloneSchedule(schedule).sort((a, b) => {
      const dateDiff = String(a.date).localeCompare(String(b.date));
      if (dateDiff !== 0) return dateDiff;
      return String(a.title).localeCompare(String(b.title));
    });
  }

  function load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return cloneSchedule(defaultSchedule);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return cloneSchedule(defaultSchedule);
      return parsed.map(normalizeRace);
    } catch (error) {
      return cloneSchedule(defaultSchedule);
    }
  }

  function save(schedule) {
    const normalized = sortSchedule(schedule.map(normalizeRace));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    persistToServer(normalized);
    window.dispatchEvent(new CustomEvent("winner:schedule-updated", { detail: normalized }));
    return normalized;
  }

  function reset() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const schedule = cloneSchedule(defaultSchedule);
    persistToServer(schedule);
    window.dispatchEvent(new CustomEvent("winner:schedule-updated", { detail: schedule }));
    return schedule;
  }

  async function pullFromServer() {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const response = await window.fetch(API_URL, { cache: "no-store" });
      if (!response.ok) return;
      const serverSchedule = await response.json();
      if (!Array.isArray(serverSchedule)) return;
      if (serverSchedule.length === 0) return;
      const normalized = sortSchedule(serverSchedule.map(normalizeRace));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent("winner:schedule-updated", { detail: normalized }));
    } catch (error) {
      // Static hosting remains fully functional without the optional SQLite API.
    }
  }

  async function persistToServer(schedule) {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const auth = window.WINNERAuth ? window.WINNERAuth.authHeaders() : {};
      await window.fetch(API_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify(schedule)
      });
    } catch (error) {
      // Keep localStorage as the offline fallback when the SQLite server is not running.
    }
  }

  window.WINNERScheduleStore = {
    STORAGE_KEY,
    defaultSchedule: cloneSchedule(defaultSchedule),
    statusTextMap,
    createId,
    load,
    save,
    reset,
    sortSchedule
  };

  pullFromServer();
})();
