





(function () {
  "use strict";

  var DB_NAME = "winner-media";
  var DB_VERSION = 1;
  var STORE = "files";
  var REPLAY_KEY = "winner.replays.v1";
  var API_URL = "/api/replays";

  var memoryStore = {};

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error("indexeddb-unavailable"));
        return;
      }
      var req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error || new Error("indexeddb-open-failed")); };
    });
  }

  function runTx(db, mode, fn) {
    return new Promise(function (resolve, reject) {
      var t = db.transaction(STORE, mode);
      var request = fn(t.objectStore(STORE));
      t.oncomplete = function () { resolve(request ? request.result : undefined); };
      t.onerror = function () { reject(t.error); };
      t.onabort = function () { reject(t.error); };
    });
  }

  function authHeaders() {
    return window.WINNERAuth ? window.WINNERAuth.authHeaders() : {};
  }

  
  function putFile(record) {
    if (window.fetch && window.location.protocol !== "file:") {
      return window
        .fetch(new URL("/api/files/" + encodeURIComponent(record.id), window.location.href).href, {
          method: "PUT",
          headers: Object.assign(
            {
              "Content-Type": record.mime || "application/octet-stream",
              "X-File-Name": record.fileName || record.id,
            },
            authHeaders()
          ),
          body: record.blob,
        })
        .then(function (res) {
          return res.json().catch(function () { return null; });
        })
        .then(function (data) {
          if (data && data.ok && data.url) {
            var serverRecord = Object.assign({}, record, {
              url: data.url,
              size: record.blob ? record.blob.size : record.size,
            });
            return serverRecord;
          }
          return putLocal(record);
        })
        .catch(function () {
          return putLocal(record);
        });
    }
    return putLocal(record);
  }

  function putLocal(record) {
    if (!window.indexedDB) {
      memoryStore[record.id] = record;
      return Promise.resolve(record);
    }
    return openDb()
      .then(function (db) {
        return runTx(db, "readwrite", function (store) {
          store.put(record);
        }).then(function () {
          db.close();
          return record;
        });
      })
      .catch(function () {
        memoryStore[record.id] = record;
        return record;
      });
  }

  function getFile(id) {
    if (!window.indexedDB) return Promise.resolve(memoryStore[id] || null);
    return openDb().then(function (db) {
      return runTx(db, "readonly", function (store) {
        return store.get(id);
      }).then(function (record) {
        db.close();
        return record || null;
      });
    });
  }

  function removeFile(id) {
    
    if (!window.indexedDB) {
      delete memoryStore[id];
      return Promise.resolve();
    }
    return openDb().then(function (db) {
      return runTx(db, "readwrite", function (store) {
        store.delete(id);
      }).then(function () {
        db.close();
      });
    }).catch(function () {
      delete memoryStore[id];
    });
  }

  

  function loadReplays() {
    try {
      var raw = window.localStorage.getItem(REPLAY_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (error) {
      return [];
    }
  }

  function saveReplays(list) {
    var normalized = Array.isArray(list) ? list : [];
    window.localStorage.setItem(REPLAY_KEY, JSON.stringify(normalized));
    if (window.fetch && window.location.protocol !== "file:") {
      window
        .fetch(new URL(API_URL, window.location.href).href, {
          method: "PUT",
          headers: Object.assign({ "Content-Type": "application/json" }, authHeaders()),
          body: JSON.stringify(normalized),
        })
        .catch(function () {
          
        });
    }
    window.dispatchEvent(new CustomEvent("winner:replays-updated", { detail: normalized }));
    return normalized;
  }

  function pullReplaysFromServer() {
    if (!window.fetch || window.location.protocol === "file:") return Promise.resolve();
    return window
      .fetch(new URL(API_URL, window.location.href).href, { cache: "no-store" })
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (list) {
        if (!Array.isArray(list) || list.length === 0) return;
        window.localStorage.setItem(REPLAY_KEY, JSON.stringify(list));
        window.dispatchEvent(new CustomEvent("winner:replays-updated", { detail: list }));
      })
      .catch(function () {});
  }

  

  function formatBytes(bytes) {
    var value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return "--";
    if (value < 1024) return value + " B";
    if (value < 1024 * 1024) return (value / 1024).toFixed(1) + " KB";
    return (value / 1024 / 1024).toFixed(1) + " MB";
  }

  function formatDate(isoString) {
    if (!isoString) return "--";
    var d = new Date(isoString);
    if (isNaN(d.getTime())) return "--";
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    var h = String(d.getHours()).padStart(2, "0");
    var min = String(d.getMinutes()).padStart(2, "0");
    return y + "." + m + "." + day + " " + h + ":" + min;
  }

  window.WINNERMediaStore = {
    REPLAY_KEY: REPLAY_KEY,
    supported: !!window.indexedDB,
    putFile: putFile,
    getFile: getFile,
    removeFile: removeFile,
    loadReplays: loadReplays,
    saveReplays: saveReplays,
    pullReplaysFromServer: pullReplaysFromServer,
    formatBytes: formatBytes,
    formatDate: formatDate,
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      pullReplaysFromServer();
    });
  } else {
    pullReplaysFromServer();
  }
})();
