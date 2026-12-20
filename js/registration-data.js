(function () {
  const STORAGE_KEY = "tzcc.registrations.v2";
  const LEGACY_STORAGE_KEY = "tzcc.registrations.v1";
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
      submittedBy: reg.submittedBy || "",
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
    window.dispatchEvent(new CustomEvent("tzcc:registrations-updated", { detail: normalized }));
    return normalized;
  }

  
  function pushToServer(entry) {
    if (!window.fetch || location.protocol === "file:") {
      
      return Promise.resolve({ ok: true, offline: true, entry: entry });
    }
    const auth = window.TZCCAuth ? window.TZCCAuth.authHeaders() : {};
    return window
      .fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify(entry)
      })
      .then(function (res) {
        return res.text().then(function (text) {
          let data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) {}
          return { ok: res.ok, status: res.status, data: data };
        });
      })
      .catch(function () {
        
        return { ok: true, offline: true, status: 0, data: null, entry: entry };
      });
  }

  function add(data) {
    const entry = normalizeRegistration(data);
    entry.id = createId();
    entry.createdAt = new Date().toISOString();
    entry.updatedAt = entry.createdAt;
    
    return pushToServer(entry).then(function (res) {
      if (res.ok) {
        
        const registrations = load();
        const savedEntry = normalizeRegistration((res.data && res.data.registration) || entry);
        registrations.push(savedEntry);
        save(registrations);
        return { ok: true, offline: Boolean(res.offline), entry: savedEntry };
      }
      
      return { ok: false, message: (res.data && res.data.error) || "报名提交失败，请稍后重试" };
    });
  }

  function update(id, patch) {
    const registrations = load().map((reg) => {
      if (reg.id !== id) return reg;
      return normalizeRegistration({ ...reg, ...patch, id, updatedAt: new Date().toISOString() });
    });
    const saved = save(registrations);
    
    persistToServer(registrations);
    return saved;
  }

  function remove(id) {
    const registrations = load().filter(function (r) { return r.id !== id; });
    const saved = save(registrations);
    
    persistToServer(registrations);
    return saved;
  }

  function reset() {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    persistToServer([]);
    window.dispatchEvent(new CustomEvent("tzcc:registrations-updated", { detail: [] }));
    return [];
  }

  function exportJson() {
    const data = load();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "tzcc-registrations.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function pullFromServer() {
    if (!window.fetch || location.protocol === "file:") return;
    

    const auth = window.TZCCAuth && typeof window.TZCCAuth.authHeaders === "function"
      ? window.TZCCAuth.authHeaders() || {}
      : {};
    const hasToken = !!(auth.Authorization || auth.authorization);
    const urls = [API_URL];
    for (const url of urls) {
      try {
        const response = await window.fetch(url, {
          cache: "no-store",
          headers: hasToken ? auth : {}
        });
        if (!response.ok) continue;
        const serverRegistrations = await response.json();
        if (!Array.isArray(serverRegistrations)) continue;
        
        const normalized = serverRegistrations.map(normalizeRegistration);
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        window.dispatchEvent(new CustomEvent("tzcc:registrations-updated", { detail: normalized }));
        return;
      } catch (error) {
        // localStorage remains the offline source when the optional API is unavailable.
      }
    }
  }

  async function persistToServer(registrations) {
    if (!window.fetch || location.protocol === "file:") return;
    try {
      const auth = window.TZCCAuth ? window.TZCCAuth.authHeaders() : {};
      const res = await window.fetch(API_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json", ...auth },
        body: JSON.stringify(registrations)
      });
      if (res.ok) {
        
        window.dispatchEvent(new CustomEvent("tzcc:registrations-updated", { detail: { source: "server" } }));
      }
    } catch (error) {
      // Keep localStorage as the durable fallback.
    }
  }

  window.TZCCRegistrationStore = {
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
