






(function () {
  "use strict";

  var DEFAULT_URL = "https://www.fullpush.cn/events";
  var config = { mode: "local", url: DEFAULT_URL };  

  function escapeHtml(v) {
    return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  
  function readConfig() {
    return window
      .fetch(new URL("/api/registration-config", window.location.href).href, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (data && data.ok) {
          config.mode = data.mode === "external" || data.mode === "both" ? data.mode : "local";
          config.url = data.url || DEFAULT_URL;
        }
        return config;
      })
      .catch(function () {
        try {
          var store = window.TZCCPageContentStore;
          if (store && typeof store.load === "function") {
            var c = store.load();
            if (c && c.site) {
              config.mode = c.site.registrationMode === "external" ? "external" : "local";
              config.url = c.site.externalUrl || DEFAULT_URL;
            }
          }
        } catch (e) {  }
        return config;
      });
  }

  

  function localUrl(raceId) {
    if (raceId && raceId !== "general") {
      return "register.html?race=" + encodeURIComponent(raceId);
    }
    return "register.html";
  }

  function goExternal() {
    var url = config.url || DEFAULT_URL;
    
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    window.location.href = url;
  }

  
  function raceRegUrl(raceId) {
    if (!raceId || raceId === "general") return "";
    

    try {
      var store = window.TZCCScheduleStore;
      if (store && typeof store.load === "function") {
        var races = store.load();
        var race = races.find(function (r) { return String(r.id) === String(raceId); });
        if (race && race.regUrl) return String(race.regUrl);
      }
    } catch (e) {}
    return "";
  }

  function openChoice(raceId) {
    if (document.querySelector(".auth-overlay")) return;
    var overlay = document.createElement("div");
    overlay.className = "auth-overlay";
    overlay.innerHTML =
      '<div class="auth-dialog team-dialog" role="dialog" aria-modal="true">' +
      '<button class="auth-close" type="button" data-reg-choice-close aria-label="关闭">&times;</button>' +
      '<p class="eyebrow accent">REGISTRATION</p>' +
      "<h3>选择报名方式</h3>" +
      '<div class="team-dialog-actions" style="flex-direction:column;align-items:stretch;">' +
      '<a class="button primary" href="' + escapeHtml(config.url || DEFAULT_URL) + '">前往报名平台</a>' +
      '<a class="button ghost" href="' + escapeHtml(localUrl(raceId)) + '">在本地官网报名</a>' +
      "</div>" +
      "</div>";
    document.body.appendChild(overlay);
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-reg-choice-close]")) {
      var ov = document.querySelector(".auth-overlay");
      if (ov) ov.remove();
      return;
    }
    var btn = target.closest("[data-reg-action]");
    if (!btn) return;
    event.preventDefault();
    var raceId = btn.dataset.regAction || "";

    
    if (window.TZCCBanGuard) {
      window.TZCCBanGuard.check().then(function (s) {
        if (s && s.banned) {
          window.TZCCBanGuard.showBanDialog();
          return;
        }
        proceedRegistration(raceId);
      });
      return;
    }
    proceedRegistration(raceId);
  });

  function proceedRegistration(raceId) {
    
    if (!raceId || raceId === "general") {
      window.location.href = config.mode === "local" ? "register.html" : "schedule.html";
      return;
    }
    
    if (config.mode === "local") {
      window.location.href = localUrl(raceId);
      return;
    }
    if (config.mode === "both") {
      var perRaceBoth = raceRegUrl(raceId);
      if (perRaceBoth) { window.location.href = perRaceBoth; return; }
      readConfig().then(function () {
        if (config.mode === "local") window.location.href = localUrl(raceId);
        else openChoice(raceId);
      });
      return;
    }
    
    var perRace = raceRegUrl(raceId);
    if (perRace) {
      window.location.href = perRace;
      return;
    }
    goExternal();
  }

  
  readConfig();
  window.addEventListener("tzcc:pages-updated", function () { readConfig(); });
})();
