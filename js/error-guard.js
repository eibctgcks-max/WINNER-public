
(function () {
  "use strict";
  var reported = false;
  function report(kind, detail) {
    if (reported) return;
    reported = true;
    try {
      var code = "ERR-" + Date.now().toString(36).toUpperCase();
      window.localStorage.setItem("tzcc.lastError", JSON.stringify({
        code: code,
        kind: kind,
        detail: String(detail || "").slice(0, 298),
        at: new Date().toISOString(),
        page: window.location.pathname
      }));
      
      console.error("[WINNER]", kind, detail);
    } catch (e) {}
  }
  window.addEventListener("error", function (e) {
    if (!e || !e.message) return;
    
    if (e.target && e.target !== window && e.target.tagName) return;
    report("error", e.message + " @ " + (e.filename || "") + ":" + (e.lineno || 0));
  });
  window.addEventListener("unhandledrejection", function (e) {
    var reason = e && e.reason;
    report("promise", reason && (reason.message || reason));
  });
})();
