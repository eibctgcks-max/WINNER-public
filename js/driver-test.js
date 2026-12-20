


(function () {
  "use strict";


  function fmtTime(value) {
    if (!value) return "--";
    var d = new Date(value);
    if (isNaN(d.getTime())) return String(value).replace("T", " ").slice(0, 17);
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  var questions = [];

  function loadQuestions() {
    return window
      .fetch(new URL("/api/driver-test?t=" + Date.now(), window.location.href).href, { cache: "no-store" })
      .then(function (res) { return res.json(); })
      .then(function (list) {
        questions = Array.isArray(list) ? list : [];
        return questions;
      })
      .catch(function () {
        questions = [];
        return questions;
      });
  }

  function renderIntro() {
    $("test-count").textContent = String(questions.length);
  }

  function questionPoints(q) {
    var points = Number(q && q.points);
    return isFinite(points) && points > 0 ? points : 1;
  }

  function startTest() {
    
    loadQuestions().then(function () {
      renderIntro();
      if (!questions.length) {
        window.TZCCAuth && window.TZCCAuth.showToast
          ? window.TZCCAuth.showToast("题库暂未配置（请组委会在后台添加题目）")
          : alert("题库暂未配置");
        return;
      }
      $("test-intro").hidden = true;
      $("test-result").hidden = true;
      $("test-form").hidden = false;
      $("test-title").textContent = "测试答题（共 " + questions.length + " 题）";
      $("test-progress").textContent = "进行中";
      renderQuestions();
    });
  }

  function renderQuestions() {
    var holder = $("test-questions");
    holder.innerHTML = questions
      .map(function (q, qi) {
        var options = (q.options || [])
          .map(function (opt, oi) {
            return (
              '<label class="test-option tz-radio-card">' +
              '<input type="radio" name="q' + qi + '" value="' + oi + '">' +
              "<span>" + escapeHtml(opt) + "</span>" +
              "</label>"
            );
          })
          .join("");
        return (
          '<div class="test-question" data-q="' + qi + '">' +
          "<h4>" + (qi + 1) + ". " + escapeHtml(q.text || "") + "</h4>" +
          '<div class="test-options">' + options + "</div>" +
          "</div>"
        );
      })
      .join("");
  }

  function submitTest(event) {
    event.preventDefault();
    if (!questions.length) return;
    var score = 0;
    var total = 0;
    questions.forEach(function (q, qi) {
      var weight = questionPoints(q);
      total += weight;
      var checked = document.querySelector('[name="q' + qi + '"]:checked');
      if (checked && Number(checked.value) === Number(q.answer)) score += weight;
    });
    var passed = total > 0 && score === total;
    $("test-form").hidden = true;
    $("test-result").hidden = false;
    $("result-title").textContent = passed ? "🎉 满分通过！" : "成绩 0 / " + total;
    
    if (!passed && typeof score === "number") {
      var from = 0;
      var steps = 14;
      var step = 0;
      var t0 = performance.now();
      var dur = 700;
      (function tick(ts) {
        var p = Math.min(1, (ts - t0) / dur);
        var eased = 1 - Math.pow(2, -10 * p);
        var cur = Math.round(from + (score - from) * eased);
        $("result-title").textContent = "成绩 " + cur + " / " + total;
        if (p < 1) window.requestAnimationFrame(tick);
      })(t0);
    }
    $("result-text").textContent = passed
      ? "恭喜！你的车手测试达到满分，成绩已记录并可作为赛事准入依据。"
      : "未达满分，可「再次挑战」提升成绩。建议回顾错误题目后重试。";
    $("test-progress").textContent = passed ? "通过" : "待重考";

    
    if (window.TZCCAuth && window.TZCCAuth.isBackend() && window.TZCCAuth.getUser()) {
      window.TZCCAuth.api("/api/driver-test/score", {
        method: "POST",
        body: { score: score, total: total, passed: passed },
      }).then(function () {
        loadMyScores();
      });
    } else {
      
      try {
        var local = JSON.parse(window.localStorage.getItem("tzcc.test.local") || "[]");
        local.push({ score: score, total: total, passed: passed, at: new Date().toISOString() });
        window.localStorage.setItem("tzcc.test.local", JSON.stringify(local.slice(-50)));
      } catch (e) {}
    }
  }

  function loadMyScores() {
    var holder = $("my-scores");
    if (!holder) return;
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) {
      holder.innerHTML = '<p class="admin-help">登录后显示历史测试成绩。</p>';
      return;
    }
    window.TZCCAuth.api("/api/driver-test/score", { method: "GET" }).then(function (res) {
      var scores = res.ok && Array.isArray(res.data) ? res.data : [];
      if (!scores.length) {
        holder.innerHTML = '<p class="admin-help">暂无成绩，完成一次测试后记录最高分。</p>';
        return;
      }
      var best = Math.max.apply(null, scores.map(function (s) { return Number(s.score || 0); }));
      var list = scores.slice().reverse().slice(0, 10);
      holder.innerHTML =
        "<p class='admin-help'>最高分：<strong>" + best + " / " + (scores[0] && scores[0].total || "?") + "</strong></p>" +
        '<div class="media-list">' +
        list
          .map(function (s) {
            return (
              '<div class="media-row">' +
              "<strong>" + s.score + " / " + s.total + (s.passed ? " ✅" : "") + "</strong>" +
              "<span>" + escapeHtml(fmtTime(s.takenAt)) + "</span>" +
              "</div>"
            );
          })
          .join("") +
        "</div>";
    });
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("#test-start") || target.closest("#test-retry")) {
      startTest();
      return;
    }
    if (target.closest("#test-reset")) {
      renderQuestions();
    }
  });

  document.addEventListener("submit", function (event) {
    if (event.target && event.target.id === "test-form") submitTest(event);
  });

  document.addEventListener("DOMContentLoaded", function () {
    loadQuestions().then(function () {
      renderIntro();
      loadMyScores();
    });
  });

  

  var videoGate = { loaded: false, video: null, watched: false, percent: 0, minPercent: 90, required: true };

  function videoApi(path, options) {
    var opts = options || {};
    var headers = { "Content-Type": "application/json" };
    try {
      var tk = window.localStorage.getItem("tzcc.auth.token");
      if (tk) headers.Authorization = "Bearer " + tk;
    } catch (e) {}
    return window.fetch(new URL(path, window.location.href).href, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: "no-store"
    }).then(function (res) {
      return res.json().then(function (data) { return { ok: res.ok, status: res.status, data: data }; }).catch(function () {
        return { ok: res.ok, status: res.status, data: null };
      });
    }).catch(function () {
      return { ok: false, status: 0, data: null };
    });
  }

  function setVideoGateVisible(on) {
    var gate = document.getElementById("video-gate");
    var intro = document.getElementById("test-intro");
    if (gate) gate.hidden = !on;
    if (intro) intro.hidden = on ? true : intro.hidden;
    if (on && intro) {
      
      var startBtn = document.getElementById("test-start");
      if (startBtn) startBtn.disabled = true;
    }
  }

  function setVideoProgress(percent) {
    videoGate.percent = Math.max(0, Math.min(100, Math.round(percent)));
    var fill = document.getElementById("video-progress-fill");
    var text = document.getElementById("video-progress-text");
    if (fill) fill.style.width = videoGate.percent + "%";
    if (text) text.textContent = "已观看 " + videoGate.percent + "%";
    var confirmBtn = document.getElementById("video-confirm");
    if (confirmBtn) confirmBtn.disabled = videoGate.percent < videoGate.minPercent;
    var badge = document.getElementById("video-gate-badge");
    if (badge) {
      if (videoGate.percent >= videoGate.minPercent) {
        badge.className = "status approved";
        badge.textContent = "已看完";
      } else {
        badge.className = "status pending";
        badge.textContent = "需观看";
      }
    }
  }

  function unlockQuiz() {
    var gate = document.getElementById("video-gate");
    if (gate) gate.hidden = true;
    var intro = document.getElementById("test-intro");
    if (intro) {
      intro.hidden = false;
      var startBtn = document.getElementById("test-start");
      if (startBtn) startBtn.disabled = false;
    }
    var note = document.getElementById("video-gate-note");
    if (note) note.textContent = "已完成观看，可以开始答题。";
  }

  function initVideoGate() {
    return videoApi("/api/test-video").then(function (res) {
      videoGate.loaded = true;
      if (!res.ok || !res.data || !res.data.ok) {
        
        videoGate.required = false;
        unlockQuiz();
        return;
      }
      var v = res.data.video || {};
      videoGate.video = v;
      videoGate.required = v.required !== false;
      videoGate.minPercent = Number(v.minPercent || 90);
      videoGate.watched = !!res.data.watched;

      var title = document.getElementById("video-gate-title");
      if (title) title.textContent = v.title || "旗语与发车";
      var desc = document.getElementById("video-gate-desc");
      if (desc) desc.textContent = v.description || "首次参加车手测试前，请完整观看本视频。";
      var note = document.getElementById("video-gate-note");
      if (note) note.textContent = "需观看达到 " + videoGate.minPercent + "% 后才能开始答题。";

      
      if (!videoGate.required || videoGate.watched) {
        unlockQuiz();
        return;
      }

      
      var videoEl = document.getElementById("test-video");
      var placeholder = document.getElementById("video-placeholder");
      var url = String(v.url || "").trim();

      if (!url) {
        
        if (placeholder) placeholder.hidden = false;
        if (videoEl) videoEl.hidden = true;
        var confirmBtn = document.getElementById("video-confirm");
        if (confirmBtn) {
          confirmBtn.disabled = false;
          confirmBtn.textContent = "视频未配置，先开始答题";
        }
        var n = document.getElementById("video-gate-note");
        if (n) n.textContent = "视频尚未配置：可先开始答题，组委会将尽快补充。";
        return;
      }

      if (placeholder) placeholder.hidden = true;
      if (videoEl) {
        videoEl.hidden = false;
        videoEl.src = url;
        videoEl.load();

        var maxSeen = 0;
        var markProgress = function () {
          var d = videoEl.duration || 0;
          var c = videoEl.currentTime || 0;
          if (!d || !isFinite(d)) return;
          var pct = (c / d) * 100;
          if (pct > maxSeen) maxSeen = pct;
          setVideoProgress(maxSeen);
        };
        videoEl.addEventListener("timeupdate", markProgress);
        videoEl.addEventListener("ended", function () { setVideoProgress(100); });
        videoEl.addEventListener("loadedmetadata", markProgress);
        
        videoEl.addEventListener("seeking", function () { markProgress(); });
      }

      setVideoProgress(0);
      setVideoGateVisible(true);
    });
  }

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    if (t.closest("#video-confirm")) {
      var btn = document.getElementById("video-confirm");
      var text = btn ? btn.textContent : "";
      if (btn) { btn.disabled = true; btn.textContent = "保存中…"; }
      videoApi("/api/me/test-video", { method: "POST", body: { percent: videoGate.percent } }).then(function (res) {
        if (res.ok && res.data && res.data.ok) {
          videoGate.watched = true;
          unlockQuiz();
          if (window.TZCCAuth && window.TZCCAuth.showToast) window.TZCCAuth.showToast("观看记录已保存，可以开始答题");
        } else if (res.status === 401) {
          
          unlockQuiz();
          if (window.TZCCAuth && window.TZCCAuth.showToast) window.TZCCAuth.showToast("未登录，观看记录暂未保存");
        } else {
          if (btn) { btn.disabled = false; btn.textContent = text || "看完了，开始答题"; }
          var n = document.getElementById("video-gate-note");
          if (n) n.textContent = (res.data && res.data.error) || "保存失败，请稍后重试";
        }
      });
    }
  });

  
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { initVideoGate(); });
  } else {
    initVideoGate();
  }

})();
