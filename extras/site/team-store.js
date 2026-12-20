



(function () {
  "use strict";

  var STORAGE_KEY = "winner.teams.v1";
  var API_URL = "/api/teams";

  var defaultTeams = [
    {
      id: "team-tbr",
      name: "TBR Racing",
      code: "TBR",
      platform: "ACC",
      captain: "张叁",
      captainSteamId: "76561198012345678",
      intro: "成立于 2024 年的车队，主攻 GT3 耐力赛，强调稳定发挥与团队协作。",
      themeColor: "#9e1d2e",
      livery: null,
      members: [{ name: "张叁", steamId: "76561198012345678" }],
      createdAt: "2026-01-06T00:00:00.000Z"
    },
    {
      id: "team-tyzq",
      name: "天涯之旗车队",
      code: "TZQ",
      platform: "iRacing",
      captain: "李思远",
      captainSteamId: "76561198087654321",
      intro: "本季成立的青训车队，面向新秀车手提供系统训练与赛事席位。",
      themeColor: "#a8863d",
      livery: null,
      members: [{ name: "李思远", steamId: "76561198087654321" }],
      createdAt: "2026-02-14T00:00:00.000Z"
    }
  ];

  function cloneTeams(teams) {
    return JSON.parse(JSON.stringify(teams));
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "team-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function normalizeTeam(team) {
    var members = Array.isArray(team.members) ? team.members : [];
    return {
      id: team.id || createId(),
      ownerId: String(team.ownerId || ""),
      name: String(team.name || "").trim(),
      code: String(team.code || "").trim().toUpperCase(),
      platform: String(team.platform || "ACC").trim(),
      captain: String(team.captain || "").trim(),
      captainSteamId: String(team.captainSteamId || "").trim(),
      intro: String(team.intro || "").trim(),
      themeColor: /^#[0-9a-fA-F]{6}$/.test(team.themeColor || "") ? team.themeColor : "#9e1d2e",
      livery: team.livery && typeof team.livery === "object" ? team.livery : null,
      members: members.map(function (m) {
        return {
          name: String(m.name || "").trim(),
          steamId: String(m.steamId || "").trim()
        };
      }),
      createdAt: team.createdAt || new Date().toISOString()
    };
  }

  function sortTeams(teams) {
    return cloneTeams(teams).sort(function (a, b) {
      return String(a.name).localeCompare(String(b.name), "zh-CN");
    });
  }

  function load() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneTeams(defaultTeams);
      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return cloneTeams(defaultTeams);
      return parsed.map(normalizeTeam);
    } catch (error) {
      return cloneTeams(defaultTeams);
    }
  }

  function persistToServer(teams) {
    if (!window.fetch || window.location.protocol === "file:") return;
    const auth = window.WINNERAuth ? window.WINNERAuth.authHeaders() : {};
    window
      .fetch(API_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify(teams)
      })
      .catch(function () {
        
      });
  }

  function pullFromServer() {
    if (!window.fetch || window.location.protocol === "file:") return;
    window
      .fetch(API_URL, { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) return null;
        return response.json();
      })
      .then(function (serverTeams) {
        if (!Array.isArray(serverTeams) || serverTeams.length === 0) return;
        var normalized = sortTeams(serverTeams.map(normalizeTeam));
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        window.dispatchEvent(new CustomEvent("winner:teams-updated", { detail: normalized }));
      })
      .catch(function () {});
  }

  function save(teams) {
    var normalized = sortTeams(teams.map(normalizeTeam));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    persistToServer(normalized);
    window.dispatchEvent(new CustomEvent("winner:teams-updated", { detail: normalized }));
    return normalized;
  }

  
  function saveLocal(teams) {
    var normalized = sortTeams(teams.map(normalizeTeam));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    window.dispatchEvent(new CustomEvent("winner:teams-updated", { detail: normalized }));
    return normalized;
  }

  function reset() {
    window.localStorage.removeItem(STORAGE_KEY);
    var teams = cloneTeams(defaultTeams);
    persistToServer(teams);
    window.dispatchEvent(new CustomEvent("winner:teams-updated", { detail: teams }));
    return teams;
  }

  window.WINNERTeamStore = {
    STORAGE_KEY: STORAGE_KEY,
    defaultTeams: cloneTeams(defaultTeams),
    createId: createId,
    load: load,
    save: save,
    saveLocal: saveLocal,
    reset: reset,
    sortTeams: sortTeams
  };

  pullFromServer();
})();
