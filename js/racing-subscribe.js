





(function () {
  "use strict";

  var root = document.getElementById("racing-subscribe");
  if (!root) return;

  function getJson(path) {
    if (typeof window.fetch !== "function") return Promise.reject(new Error("no fetch"));
    return window
      .fetch(path, { credentials: "same-origin", cache: "no-store" })
      .then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          return { ok: res.ok, status: res.status, data: data };
        });
      });
  }

  function setState(text) {
    var el = document.getElementById("racing-sub-state");
    if (!el) return;
    el.textContent = text || "";
    el.hidden = !text;
  }

  function wire(data) {
    var icsUrl = data.icsUrl || (window.location.origin + "/api/calendar.ics");
    var icsPath = data.icsPath || "/api/calendar.ics";
    var webcal = icsUrl.replace(/^https?:\/\//i, "webcal://");

    var desc = document.getElementById("racing-sub-desc");
    if (desc) {
      desc.textContent = (data.description || "把 WINNER 全部场次一键加进你的日历。") +
        "（共 " + (data.events || 0) + " 场）";
    }

    var download = document.getElementById("racing-sub-download");
    if (download) download.setAttribute("href", icsPath);

    var google = document.getElementById("racing-sub-google");
    if (google) {
      google.setAttribute("href", "https://calendar.google.com/calendar/render?cid=" + encodeURIComponent(webcal));
    }

    var urlBox = document.getElementById("racing-sub-url");
    if (urlBox) urlBox.textContent = icsUrl;

    var note = document.getElementById("racing-sub-note");
    if (note) {
      note.textContent = data.subscribeNote || "";
      note.hidden = !data.subscribeNote;
    }

    var tz = document.getElementById("racing-sub-tz");
    if (tz) tz.textContent = "赛历时间为北京时间（UTC+8），已在 .ics 中声明时区。";

    var copy = document.getElementById("racing-sub-copy");
    if (copy) {
      copy.addEventListener("click", function () {
        var done = function () { setState("订阅链接已复制：" + icsUrl); };
        var failed = function () { setState("复制失败，请手动复制：" + icsUrl); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(icsUrl).then(done).catch(failed);
          return;
        }
        try {
          var input = document.createElement("textarea");
          input.value = icsUrl;
          document.body.appendChild(input);
          input.select();
          document.execCommand("copy");
          document.body.removeChild(input);
          done();
        } catch (err) {
          failed();
        }
      });
    }

    root.hidden = false;
    if (String(window.location.hash || "") === "#racing-subscribe") {
      try { root.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (err) {}
    }
  }

  function start() {
    getJson("/api/features")
      .then(function (res) {
        if (res && res.ok && res.data && res.data.calendar === false) {
          if (root.parentNode) root.parentNode.removeChild(root);
          return null;
        }
        return getJson("/api/calendar-subscribe");
      })
      .then(function (res) {
        if (!res) return;
        if (!res.ok || !res.data) {
          setState(res.status === 403 ? "赛历订阅当前已关闭。" : "赛历订阅暂不可用，请稍后刷新。");
          return;
        }
        wire(res.data);
      })
      .catch(function () {
        setState("赛历订阅信息加载失败，请稍后刷新。");
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
