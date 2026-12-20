(function () {
  const STORAGE_KEY = "winner.registrations.v2";
  const LEGACY_STORAGE_KEY = "winner.registrations.v1";
  const API_URL = "/api/registrations";

  const statusTextMap = {
    pending: "\u5f85\u5ba1\u6838",
    approved: "\u5df2\u6279\u51c6",
    rejected: "\u5df2\u9a73\u56de"
  };

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "reg-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function normalizeRegistration(reg) {
    return {
      id: reg.id || createId(),
      createdAt: reg.createdAt || new Date().toISOString(),
      updatedAt: reg.updatedAt || reg.createdAt || new Date().toISOString(),
      raceId: reg.raceId || "",
      status: reg.status || "pending",
      firstName: reg.firstName || "",
      lastName: reg.lastName || "",
      steamId: reg.steamId || "",
      teamName: reg.teamName || "",
      carModel: reg.carModel || "",
      carNumber: reg.carNumber || "",
      driverCode: String(reg.driverCode || "").toUpperCase(),
      adminNote: reg.adminNote || ""
    };
  }

  function load() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) || window.localStorage.getItem(LEGACY_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeRegistration);
    } catch (error) {
      return [];
    }
  }

  function save(registrations) {
    const normalized = registrations.map(normalizeRegistration);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    persistToServer(normalized);
    window.dispatchEvent(new CustomEvent("winner:registrations-updated", { detail: normalized }));
    return normalized;
  }

  function add(data) {
    const registrations = load();
    const entry = normalizeRegistration(data);
    entry.id = createId();
    entry.createdAt = new Date().toISOString();
    entry.updatedAt = entry.createdAt;
    registrations.push(entry);
    return save(registrations);
  }

  function update(id, patch) {
    const registrations = load().map((reg) => {
      if (reg.id !== id) return reg;
      return normalizeRegistration({ ...reg, ...patch, id, updatedAt: new Date().toISOString() });
    });
    return save(registrations);
  }

  function remove(id) {
    const registrations = load().filter(function (r) { return r.id !== id; });
    return save(registrations);
  }

  function reset() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    persistToServer([]);
    window.dispatchEvent(new CustomEvent("winner:registrations-updated", { detail: [] }));
    return [];
  }

  function exportJson() {
    const data = load();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "winner-registrations.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function pullFromServer() {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const response = await window.fetch(API_URL, { cache: "no-store" });
      if (!response.ok) return;
      const serverRegistrations = await response.json();
      if (!Array.isArray(serverRegistrations)) return;
      if (serverRegistrations.length === 0) return;
      const normalized = serverRegistrations.map(normalizeRegistration);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
      window.dispatchEvent(new CustomEvent("winner:registrations-updated", { detail: normalized }));
    } catch (error) {
      // localStorage remains the offline source when the optional API is unavailable.
    }
  }

  async function persistToServer(registrations) {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const auth = window.WINNERAuth ? window.WINNERAuth.authHeaders() : {};
      await window.fetch(API_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify(registrations)
      });
    } catch (error) {
      // Keep localStorage as the durable fallback.
    }
  }

  window.WINNERRegistrationStore = {
    STORAGE_KEY,
    statusTextMap,
    createId,
    load,
    save,
    add,
    update,
    remove,
    reset,
    exportJson
  };

  pullFromServer();
})();
