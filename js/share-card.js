







(function () {
  "use strict";

  var W = 1200;
  var H = 630;
  var FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC","Source Han Sans SC",system-ui,sans-serif';
  var MONO = '"SFMono-Regular",Consolas,"Liberation Mono","Courier New",monospace';
  var C = {
    bg: "#0a0d13",
    panel: "#111722",
    gold: "#e8c987",
    goldSoft: "#b99a60",
    text: "#f3f0e8",
    muted: "#98a2b3",
    line: "rgba(232,201,135,.18)",
    row: "rgba(255,255,255,.035)"
  };

  var lastCard = null;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function text(value) {
    return String(value == null ? "" : value).replace(/\s+/g, " ").trim();
  }

  function num(value, fallback) {
    var n = Number(value);
    return isFinite(n) ? n : fallback;
  }

  function fit(ctx, value, maxWidth) {
    var s = text(value);
    if (!s) return "";
    if (ctx.measureText(s).width <= maxWidth) return s;
    var ell = "…";
    while (s.length > 1 && ctx.measureText(s + ell).width > maxWidth) s = s.slice(0, -1);
    return s + ell;
  }

  function fill(ctx, value, x, y, font, color, maxWidth, align) {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "alphabetic";
    var s = fit(ctx, value, maxWidth || W);
    ctx.fillText(s, x, y);
    return ctx.measureText(s).width;
  }

  function formatMs(ms) {
    var n = num(ms, NaN);
    if (!isFinite(n) || n <= 0) return "—";
    var m = Math.floor(n / 60000);
    var s = (n % 60000) / 1000;
    var sec = s.toFixed(3);
    if (s < 10) sec = "0" + sec;
    return m + ":" + sec;
  }

  function formatGap(ms) {
    var n = num(ms, NaN);
    if (!isFinite(n)) return "—";
    if (n <= 0) return "LEADER";
    return "+" + (n / 1000).toFixed(3);
  }

  function nowText(value) {
    var d = value ? new Date(value) : new Date();
    if (isNaN(d.getTime())) return text(value) || "—";
    function p(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) +
      " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function drawBase(ctx) {
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, "#0c1017");
    g.addColorStop(0.55, "#0a0d13");
    g.addColorStop(1, "#11161f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = "rgba(255,255,255,.025)";
    ctx.lineWidth = 1;
    for (var x = 0; x <= W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, H);
      ctx.stroke();
    }
    for (var y = 0; y <= H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(W, y + 0.5);
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(232,201,135,.06)";
    ctx.beginPath();
    ctx.arc(1040, 110, 230, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(232,201,135,.035)";
    ctx.beginPath();
    ctx.arc(1120, 540, 280, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = C.gold;
    ctx.fillRect(0, 0, W, 6);
  }

  function logo(ctx) {
    var img = document.querySelector(".brand img");
    if (img && img.complete && img.naturalWidth) {
      try {
        ctx.drawImage(img, 72, 44, 150, 80);
        return;
      } catch (e) { /* fall through */ }
    }
    ctx.font = '800 34px ' + FONT;
    ctx.fillStyle = C.gold;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillText("WINNER", 72, 92);
  }

  function header(ctx, eyebrow, title, meta) {
    logo(ctx);

    ctx.textAlign = "right";
    ctx.font = '600 15px ' + MONO;
    ctx.fillStyle = C.muted;
    ctx.fillText("WINNER SIM RACING", 1128, 66);
    ctx.font = '500 14px ' + MONO;
    ctx.fillStyle = C.goldSoft;
    ctx.fillText("OFFICIAL SHARE CARD", 1128, 92);

    ctx.fillStyle = C.line;
    ctx.fillRect(72, 148, 1056, 1);

    fill(ctx, eyebrow, 72, 192, '700 15px ' + MONO, C.gold, 700);
    fill(ctx, title, 72, 250, '700 50px ' + FONT, C.text, 1050);
    fill(ctx, meta, 72, 286, '400 21px ' + FONT, C.muted, 1050);

    ctx.fillStyle = C.line;
    ctx.fillRect(72, 312, 1056, 1);
  }

  function footer(ctx, extra) {
    ctx.fillStyle = C.line;
    ctx.fillRect(72, 590, 1056, 1);
    fill(ctx, extra || "WINNER 模拟赛车 · tzccgt.cn", 72, 618, '500 15px ' + MONO, C.muted, 760);
    ctx.textAlign = "right";
    ctx.font = '500 15px ' + MONO;
    ctx.fillStyle = C.goldSoft;
    ctx.fillText("生成时间 " + nowText(), 1128, 618);
    ctx.textAlign = "left";
  }

  function rowBg(ctx, x, y, w, h, hot) {
    ctx.fillStyle = hot ? "rgba(232,201,135,.10)" : C.row;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 10);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    if (hot) {
      ctx.fillStyle = C.gold;
      ctx.fillRect(x, y + 8, 3, h - 16);
    }
  }

  function raceRows(race) {
    var rows = race && race.results && race.results.finalRanking;
    if (!Array.isArray(rows)) return [];
    return rows.slice().sort(function (a, b) {
      return num(a && a.position, 9999) - num(b && b.position, 9999);
    }).slice(0, 3);
  }

  function renderRace(race) {
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    drawBase(ctx);

    race = race || {};
    var title = text(race.title) || "WINNER 比赛成绩";
    var when = [text(race.date), text(race.time)].filter(Boolean).join(" ");
    var meta = [when, text(race.track), text(race.group), text(race.format)].filter(Boolean).join("  /  ") || "WINNER 官方赛事";
    header(ctx, "RACE RESULT · 单场成绩单", title, meta);

    ctx.font = '600 13px ' + MONO;
    ctx.fillStyle = C.goldSoft;
    ctx.fillText("P", 82, 350);
    ctx.fillText("DRIVER", 132, 350);
    ctx.fillText("CLASS", 672, 350);
    ctx.fillText("TIME", 888, 350);
    ctx.fillText("GAP", 1044, 350);

    var rows = raceRows(race);
    if (!rows.length) {
      fill(ctx, "本场暂无可分享的最终成绩", 72, 420, '500 24px ' + FONT, C.muted, 900);
    } else {
      rows.forEach(function (r, i) {
        var y = 372 + i * 43;
        rowBg(ctx, 72, y, 1056, 36, i === 0);
        fill(ctx, num(r.position, i + 1), 82, y + 25, '700 18px ' + MONO, i === 0 ? C.gold : C.muted, 40);
        fill(ctx, r.driverName || r.name || "—", 132, y + 25, '600 20px ' + FONT, C.text, 510);
        fill(ctx, r.carClass || r.class || "—", 672, y + 25, '500 16px ' + MONO, C.muted, 130);
        ctx.textAlign = "right";
        ctx.font = '500 18px ' + MONO;
        ctx.fillStyle = C.text;
        ctx.fillText(formatMs(r.officialTime), 1010, y + 25);
        ctx.fillStyle = i === 0 ? C.gold : C.muted;
        ctx.fillText(formatGap(r.gapToLeaderMs), 1118, y + 25);
        ctx.textAlign = "left";
      });
    }

    footer(ctx, "WINNER 单场成绩单 · " + (text(race.track) || "官方赛事"));
    return canvas;
  }

  function rankingRows(data) {
    var rows = data && Array.isArray(data.rows) ? data.rows : [];
    return rows.slice(0, 10);
  }

  function renderRanking(data) {
    var canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext("2d");
    drawBase(ctx);

    data = data || {};
    var year = new Date().getFullYear();
    var title = year + " 赛季 · 车手积分榜 TOP 10";
    var meta = "ELO 竞技分 · 数据生成 " + nowText(data.meta && data.meta.computedAt) +
      " · 共 " + num(data.total, 0) + " 名车手";
    header(ctx, "DRIVER RANKING · 积分榜", title, meta);

    ctx.font = '600 13px ' + MONO;
    ctx.fillStyle = C.goldSoft;
    ctx.fillText("#", 82, 346);
    ctx.fillText("DRIVER", 132, 346);
    ctx.fillText("CLASS", 702, 346);
    ctx.fillText("ELO", 1012, 346);

    var rows = rankingRows(data);
    if (!rows.length) {
      fill(ctx, "暂无已加载的积分榜数据", 72, 420, '500 24px ' + FONT, C.muted, 900);
    } else {
      rows.forEach(function (r, i) {
        var y = 365 + i * 22;
        rowBg(ctx, 72, y, 1056, 18, i === 0);
        fill(ctx, num(r.rank, i + 1), 82, y + 14, '700 14px ' + MONO, i === 0 ? C.gold : C.muted, 34);
        fill(ctx, r.name || r.driverName || "—", 132, y + 14, '600 16px ' + FONT, C.text, 530);
        fill(ctx, r.class || r.carClass || "—", 702, y + 14, '500 14px ' + MONO, C.muted, 80);
        ctx.textAlign = "right";
        ctx.font = '600 16px ' + MONO;
        ctx.fillStyle = i === 0 ? C.gold : C.text;
        ctx.fillText(String(num(r.elo, 0)), 1118, y + 14);
        ctx.textAlign = "left";
      });
    }

    footer(ctx, "WINNER 车手积分榜 · 仅取页面已加载数据");
    return canvas;
  }

  function ensureStyle() {
    if (document.getElementById("tz-share-style")) return;
    var st = document.createElement("style");
    st.id = "tz-share-style";
    st.textContent = [
      ".tz-share-overlay{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(3,6,10,.82);backdrop-filter:blur(6px)}",
      ".tz-share-dialog{width:min(1080px,96vw);max-height:94vh;overflow:auto;padding:18px;border:1px solid rgba(232,201,135,.28);border-radius:20px;background:#0d1219;box-shadow:0 24px 80px rgba(0,0,0,.55);color:#f3f0e8;font-family:" + FONT + "}",
      ".tz-share-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px}",
      ".tz-share-head strong{font-size:16px;letter-spacing:.04em}",
      ".tz-share-close{width:34px;height:34px;border:1px solid rgba(255,255,255,.14);border-radius:50%;background:transparent;color:#f3f0e8;font-size:22px;line-height:1;cursor:pointer}",
      ".tz-share-preview{background:#080b10;border:1px solid rgba(255,255,255,.08);border-radius:12px;overflow:hidden}",
      ".tz-share-preview canvas{display:block;width:100%;height:auto}",
      ".tz-share-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:14px}",
      ".tz-share-status{margin:10px 0 0;color:#98a2b3;font-size:13px}",
      "@media(max-width:560px){.tz-share-overlay{padding:10px}.tz-share-dialog{padding:12px;border-radius:14px}.tz-share-actions .button{flex:1 1 auto}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  function closeModal(overlay, restore) {
    if (!overlay || !overlay.parentNode) return;
    overlay.parentNode.removeChild(overlay);
    document.removeEventListener("keydown", overlay._onKey);
    if (restore && restore.focus) {
      try { restore.focus(); } catch (e) { /* ignore */ }
    }
  }

  function modal(canvas, info, filename) {
    ensureStyle();
    var old = document.querySelector(".tz-share-overlay");
    if (old) closeModal(old, old._restore);
    var restore = document.activeElement;
    var overlay = document.createElement("div");
    overlay.className = "tz-share-overlay";
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "分享图预览");
    overlay.innerHTML =
      '<div class="tz-share-dialog">' +
        '<div class="tz-share-head"><strong>分享图预览 · 1200×630</strong>' +
          '<button class="tz-share-close" type="button" aria-label="关闭分享图预览">×</button></div>' +
        '<div class="tz-share-preview"></div>' +
        '<div class="tz-share-actions">' +
          '<button class="button primary compact-button" type="button" data-share-download>下载 PNG</button>' +
          '<button class="button ghost compact-button" type="button" data-share-close>关闭</button>' +
          '<p class="tz-share-status" role="status" aria-live="polite">已生成 1200×630 PNG</p>' +
        '</div>' +
      '</div>';
    overlay._restore = restore;
    overlay.querySelector(".tz-share-preview").appendChild(canvas);
    canvas.setAttribute("aria-label", info.aria);
    canvas.setAttribute("data-share-template", info.template);

    function close() { closeModal(overlay, restore); }
    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });
    overlay.querySelector(".tz-share-close").addEventListener("click", close);
    overlay.querySelector("[data-share-close]").addEventListener("click", close);
    overlay._onKey = function (e) {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", overlay._onKey);

    function saveFallback(status) {
      try {
        var url = canvas.toDataURL("image/png");
        var a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.style.display = "none";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        status.textContent = "已通过 toDataURL 导出 PNG（iOS 回退）";
      } catch (e) {
        status.textContent = "导出失败，请重试";
      }
    }

    overlay.querySelector("[data-share-download]").addEventListener("click", function () {
      var status = overlay.querySelector(".tz-share-status");
      if (typeof canvas.toBlob !== "function") {
        saveFallback(status);
        return;
      }
      try {
        canvas.toBlob(function (blob) {
          if (!blob) {
            saveFallback(status);
            return;
          }
          var url = URL.createObjectURL(blob);
          var a = document.createElement("a");
          a.href = url;
          a.download = filename;
          a.style.display = "none";
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 30000);
          status.textContent = "已通过 toBlob 导出 PNG";
        }, "image/png");
      } catch (e) {
        saveFallback(status);
      }
    });

    document.body.appendChild(overlay);
    var closeBtn = overlay.querySelector(".tz-share-close");
    if (closeBtn) closeBtn.focus();
  }

  function openRace(race) {
    var canvas = renderRace(race);
    var rows = raceRows(race);
    var info = {
      template: "race",
      aria: "单场成绩单：" + text(race && race.title) + "；前五名：" +
        rows.map(function (r, i) { return (num(r.position, i + 1)) + " " + text(r.driverName || r.name); }).join("，")
    };
    lastCard = { template: "race", data: race, canvas: canvas, info: info };
    modal(canvas, info, "winner-race-" + text(race && race.id || "share").replace(/[^\w-]+/g, "-") + ".png");
    return canvas;
  }

  function openRanking(data) {
    var canvas = renderRanking(data);
    var rows = rankingRows(data);
    var info = {
      template: "ranking",
      aria: "车手积分榜 Top10：" + rows.map(function (r, i) {
        return (num(r.rank, i + 1)) + " " + text(r.name || r.driverName) + " " + num(r.elo, 0);
      }).join("，")
    };
    lastCard = { template: "ranking", data: data, canvas: canvas, info: info };
    modal(canvas, info, "winner-ranking.png");
    return canvas;
  }

  window.TZCCShareCard = {
    openRace: openRace,
    openRanking: openRanking,
    renderRace: renderRace,
    renderRanking: renderRanking,
    last: function () { return lastCard; }
  };
})();
