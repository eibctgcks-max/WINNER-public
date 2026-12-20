



(function () {
  "use strict";

  function $(id) {
    return document.getElementById(id);
  }

  var lights = [];
  var mode = "single"; // single | 3 | 5 | 10
  var runCount = 0;
  var runs = [];
  var phase = "idle"; // idle | countdown | waiting | done
  var timers = [];
  var lightOffAt = 0;

  function clearTimers() {
    timers.forEach(function (t) { window.clearTimeout(t); });
    timers = [];
  }

  function setLightsOn(count) {
    document.querySelectorAll(".reaction-light").forEach(function (el, i) {
      el.classList.toggle("on", i < count);
    });
  }

  function setState(text) {
    $("reaction-state").textContent = text;
  }

  function rating(ms) {
    if (ms < 150) return "🏆 超人级！";
    if (ms < 200) return "🏁 职业车手";
    if (ms < 250) return "🌟 优秀";
    if (ms < 300) return "✅ 良好";
    return "💪 需要练习";
  }

  function history() {
    try {
      return JSON.parse(window.localStorage.getItem("tzcc.reaction.v1") || "[]");
    } catch (e) { return []; }
  }

  function saveHistory(ms) {
    var h = history();
    h.push({ ms: ms, mode: mode, at: new Date().toISOString() });
    window.localStorage.setItem("tzcc.reaction.v1", JSON.stringify(h.slice(-50)));
    if (window.TZCCAuth && window.TZCCAuth.isBackend() && window.TZCCAuth.getUser()) {
      window.TZCCAuth.api("/api/reaction", {
        method: "POST",
        body: { ms: ms, mode: mode },
      });
    }
    renderHistory();
  }

  function renderHistory() {
    var holder = $("reaction-history");
    if (!holder) return;
    var h = history();
    if (!h.length) {
      holder.innerHTML = '<p class="admin-help">暂无记录。</p>';
      return;
    }
    holder.innerHTML = h
      .slice()
      .reverse()
      .map(function (r) {
        return (
          '<div class="media-row">' +
          "<strong>" + r.ms + " ms</strong>" +
          "<span>" + rating(r.ms) + " · " + escapeHtml((r.at || "").replace("T", " ").slice(5, 14)) + "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  function escapeHtml(v) {
    return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  }

  function renderModes() {
    var holder = $("reaction-modes");
    if (!holder) return;
    var modes = [
      { key: "single", label: "单次" },
      { key: "3", label: "3 次平均" },
      { key: "5", label: "5 次平均" },
      { key: "10", label: "10 次平均" },
    ];
    holder.innerHTML = modes
      .map(function (m) {
        return '<button class="button ghost compact-button' + (mode === m.key ? " primary" : "") + '" type="button" data-rt-mode="' + m.key + '">' + m.label + "</button>";
      })
      .join("");
  }

  function startRound() {
    if (phase !== "idle" && phase !== "done") return;
    phase = "countdown";
    setState("红灯亮起……");
    setLightsOn(0);
    
    var delay = 0;
    var total = 5;
    while (total > 0) {
      (function (count) {
        delay += 120 + Math.random() * 200;
        timers.push(window.setTimeout(function () {
          setLightsOn(count);
          if (count === 5) {
            phase = "waiting";
            var offAfter = 1500 + Math.random() * 2500;
            timers.push(window.setTimeout(function () {
              setLightsOn(0);
              document.querySelectorAll(".reaction-light").forEach(function (el) {
                el.classList.remove("flash");
                void el.offsetWidth;
                el.classList.add("flash");
              });
              lightOffAt = performance.now();
              setState("出发！按 空格/回车/点击");
              phase = "go";
            }, offAfter));
          }
        }, delay));
      })(5 - total + 1);
      total -= 1;
    }
  }

  function handleGo() {
    if (phase === "go") {
      var ms = Math.round(performance.now() - lightOffAt);
      phase = "done";
      setLightsOn(0);
      $("reaction-ms").textContent = ms + " ms";
      $("reaction-rating").textContent = rating(ms);
      setState("完成！");
      saveHistory(ms);
      runs.push(ms);
      runCount += 1;
      var need = mode === "single" ? 1 : Number(mode);
      if (runCount >= need) {
        var avg = Math.round(runs.reduce(function (a, b) { return a + b; }, 0) / runs.length);
        $("reaction-ms").textContent = avg + " ms（均值）";
        $("reaction-rating").textContent = rating(avg);
        setState(need + " 次全部完成，平均 " + avg + " ms");
        runCount = 0;
        runs = [];
      } else {
        setState("第 " + runCount + " / " + need + " 次完成，继续…");
        timers.push(window.setTimeout(startRound, 900));
      }
    } else if (phase === "countdown" || phase === "waiting") {
      
      setState("⚠️ 抢跑！红灯未灭，重新开始");
      $("reaction-ms").textContent = "--";
      clearTimers();
      phase = "done";
      timers.push(window.setTimeout(startRound, 1200));
    }
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target) return;
    if (target.closest("#reaction-start")) {
      runCount = 0;
      runs = [];
      clearTimers();
      phase = "idle";
      $("reaction-ms").textContent = "--";
      $("reaction-rating").textContent = "";
      renderModes();
      startRound();
      return;
    }
    if (target.closest("[data-rt-mode]")) {
      mode = target.closest("[data-rt-mode]").dataset.rtMode;
      runCount = 0;
      runs = [];
      renderModes();
      return;
    }
    if (target.closest("#reaction-clear")) {
      window.localStorage.removeItem("tzcc.reaction.v1");
      renderHistory();
      return;
    }
    handleGo();
  });

  document.addEventListener("keydown", function (event) {
    if (event.code === "Space" || event.code === "Enter") {
      event.preventDefault();
      handleGo();
    }
  });

  document.addEventListener("DOMContentLoaded", function () {
    renderModes();
    renderHistory();
  });
})();
