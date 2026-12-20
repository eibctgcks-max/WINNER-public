






















(function () {
  "use strict";

  var VERSION = "1.1.0";
  if (window.__tzccErrorCollector) return; 

  var ENDPOINT = "/api/telemetry/error";
  

  var CLIENT_MAX_PER_MIN = 30;
  var RESOURCE_DEDUPE_MS = 30000; 

  
  var IGNORE = [
    /resizeobserver loop/i,
    /^\s*script error\.?\s*$/i,
    /err_blocked_by_client|err_blocked_by_response|err_blocked_by_orb/i,
    /chrome-extension:\/\/|moz-extension:\/\/|safari-web-extension:\/\/|safari-extension:\/\//i,
    /extension context invalidated/i,
    /blocked by (an? )?(ad ?blocker|extension|client)/i,
    /^\s*(abort|aborterror)\b/i,
    /the user aborted a request/i,
    /^load (canceled|cancelled)$/i,
    /^cancelled$|^canceled$/i
  ];

  
  var RESOURCE_TAGS = { IMG: 1, SCRIPT: 1, LINK: 1, VIDEO: 1, AUDIO: 1, SOURCE: 1, IFRAME: 1 };

  var state = {
    sessionId: newSessionId(),
    hits: [],          
    resourceSeen: {},  
    sent: 0,
    dropped: 0
  };

  

  function newSessionId() {
    var id = "";
    try {
      id = window.sessionStorage.getItem("tzcc.err.sid") || "";
    } catch (err) {  }
    if (!id) {
      id = "s" + Date.now().toString(36);
      var rnd = Math.random().toString(36).slice(2, 8);
      id += rnd;
      try { window.sessionStorage.setItem("tzcc.err.sid", id); } catch (err) {}
    }
    return id;
  }

  function clip(value, max) {
    var s = value == null ? "" : String(value);
    return s.length > max ? s.slice(0, max) + "…" : s;
  }

  function isIgnored(message, source) {
    var msg = String(message || "");
    var src = String(source || "");
    for (var i = 0; i < IGNORE.length; i++) {
      if (IGNORE[i].test(msg) || IGNORE[i].test(src)) return true;
    }
    return false;
  }

  function currentPage() {
    try {
      return clip(window.location.pathname || "/", 180);
    } catch (err) {
      return "/";
    }
  }

  function viewport() {
    try {
      var w = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
      var h = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
      return w + "x" + h;
    } catch (err) {
      return "";
    }
  }

  function pickRate() {
    var now = Date.now();
    var hits = state.hits;
    while (hits.length && now - hits[0] > 60000) hits.shift();
    if (hits.length >= CLIENT_MAX_PER_MIN) {
      state.dropped += 1;
      return false;
    }
    hits.push(now);
    return true;
  }

  function send(payload) {
    var body;
    try {
      body = JSON.stringify(payload);
    } catch (err) {
      return;
    }
    
    try {
      if (typeof window.fetch === "function") {
        window.fetch(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body,
          keepalive: true,
          credentials: "omit",
          mode: "same-origin"
        }).then(function () { state.sent += 1; }, function () {  });
        return;
      }
    } catch (err) {  }
    try {
      if (navigator.sendBeacon) {
        var blob = new Blob([body], { type: "application/json" });
        if (navigator.sendBeacon(ENDPOINT, blob)) state.sent += 1;
      }
    } catch (err) {  }
  }

  
  function report(input) {
    input = input || {};
    var message = clip(input.message, 500);
    var source = clip(input.source, 300);
    if (!message && !input.resource) return null;
    if (isIgnored(message, source)) return null;
    if (!pickRate()) return null;

    var payload = {
      page: currentPage(),
      message: message || ("资源加载失败：" + (input.resource || "unknown")),
      stack: clip(input.stack, 800),
      source: source,
      lineno: Number(input.lineno) || 0,
      colno: Number(input.colno) || 0,
      ua: clip(navigator.userAgent, 260),
      viewport: viewport(),
      ts: new Date().toISOString(),
      sessionId: state.sessionId
    };
    send(payload);
    return payload;
  }

  

  window.onerror = function (message, source, lineno, colno, error) {
    var msg = (error && error.message) || message || "";
    report({
      message: msg,
      stack: (error && error.stack) || "",
      source: source || "",
      lineno: lineno,
      colno: colno
    });
    return false; 
  };

  

  window.addEventListener("error", function (event) {
    var target = event && event.target;
    if (!target || target === window || target === document) return; 
    var tag = String(target.tagName || "").toUpperCase();
    if (!RESOURCE_TAGS[tag]) return;

    var url = "";
    try {
      url = target.currentSrc || target.src || target.href || "";
    } catch (err) { url = ""; }
    if (!url) return;

    

    if (tag === "LINK") {
      try {
        var rel = String((target.getAttribute && target.getAttribute("rel")) || "").toLowerCase();
        if (/prefetch|preload|preconnect|dns-prefetch|modulepreload/.test(rel)) return;
        if ((target.sheet && target.sheet.cssRules) || target.getAttribute("rel") === "stylesheet" && target.sheet) return;
      } catch (err) {  }
    }

    

    if (tag === "IMG") {
      try {
        if (target.naturalWidth > 0) return;
        if (target.closest && target.closest(".brand, .footer-brand, .home-hero, .schedule-hero")) return;
      } catch (err) {  }
    }

    var key = tag + "|" + url;
    var now = Date.now();
    var last = state.resourceSeen[key] || 0;
    if (now - last < RESOURCE_DEDUPE_MS) return; 
    state.resourceSeen[key] = now;

    report({
      message: "资源加载失败：" + tag.toLowerCase() + " " + url,
      stack: "",
      source: url,
      resource: tag.toLowerCase()
    });
  }, true);

  

  window.addEventListener("unhandledrejection", function (event) {
    var reason = event && event.reason;
    var message = "";
    var stack = "";
    if (reason && typeof reason === "object") {
      message = reason.message || "";
      stack = reason.stack || "";
      if (!message) {
        try { message = String(reason); } catch (err) { message = "未处理的 Promise 拒绝（不可序列化）"; }
      }
    } else {
      message = String(reason == null ? "(空值)" : reason);
    }
    report({
      message: "UnhandledRejection: " + message,
      stack: stack,
      source: ""
    });
  });

  

  window.__tzccErrorCollector = {
    version: VERSION,
    report: report,
    isIgnored: isIgnored,
    stats: function () {
      return {
        sent: state.sent,
        dropped: state.dropped,
        sessionId: state.sessionId,
        hitsLastMinute: state.hits.length
      };
    }
  };
})();
