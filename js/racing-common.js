



(function () {
  "use strict";

  var RacingUI = {};

  RacingUI.esc = function (value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  };

  RacingUI.get = function (path) {
    if (typeof window.fetch !== "function") return Promise.reject(new Error("no fetch"));
    return window
      .fetch(path, { credentials: "same-origin", cache: "no-store" })
      .then(function (res) {
        return res
          .json()
          .catch(function () {
            return null;
          })
          .then(function (data) {
            return { ok: res.ok, status: res.status, data: data };
          });
      });
  };

  
  RacingUI.lap = function (ms) {
    var value = Number(ms);
    if (!isFinite(value) || value <= 0) return "";
    var total = Math.round(value);
    var minutes = Math.floor(total / 60000);
    var seconds = Math.floor((total % 60000) / 1000);
    var millis = total % 100;
    var pad = function (n, len) {
      var s = String(n);
      while (s.length < len) s = "0" + s;
      return s;
    };
    return minutes + ":" + pad(seconds, 2) + "." + pad(millis, 3);
  };

  RacingUI.km = function (value) {
    var num = Number(value);
    if (!isFinite(num) || num <= 0) return "—";
    return num.toFixed(1).replace(/0+$/, "").replace(/\.$/, "") + " km";
  };

  RacingUI.int = function (value) {
    var num = Number(value);
    return isFinite(num) && num > 0 ? String(Math.round(num)) : "—";
  };

  RacingUI.text = function (value, fallback) {
    var str = String(value == null ? "" : value);
    return str || fallback || "—";
  };

  
  RacingUI.day = function (value) {
    var str = String(value == null ? "" : value);
    var m = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? m[1] + "." + m[3] + "." + m[2] : str || "—";
  };

  RacingUI.empty = function (el, show) {
    if (!el) return;
    el.hidden = show === false;
  };

  window.RacingUI = RacingUI;
})();
