


(function () {
  "use strict";
  function __tzOnReady(fn) { if (document.readyState === "loading") __tzOnReady(fn); else fn(); }

  
  function loaderHtml(size) {
    return window.TZCCCurveLoader ? window.TZCCCurveLoader.html({ size: size }) : "";
  }

  function $(id) { return document.getElementById(id); }

  function escapeHtml(v) {
    return String(v ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  var statusMap = { draft: "草稿", upcoming: "未开始", open: "报名中", running: "进行中", finished: "已结束" };

  


  function fetchSeasons() {
    var init = { cache: "no-store", credentials: "same-origin" };
    var headers = window.TZCCAuth && typeof window.TZCCAuth.authHeaders === "function"
      ? window.TZCCAuth.authHeaders()
      : null;
    if (headers && headers.Authorization) init.headers = headers;
    return window.fetch(new URL("/api/seasons", window.location.href).href, init);
  }

  function renderSeasons(list) {
    var holder = $("season-list");
    if (!holder) return;
    if (!list.length) {
      holder.innerHTML = '<p class="admin-help">暂无赛季。</p>';
      return;
    }
    holder.innerHTML = list
      .slice()
      .reverse()
      .map(function (s) {
        var prog = raceProgress(s);
        var pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
        return (
          '<article class="season-card" data-season="' + escapeHtml(s.id) + '">' +
          '<div class="season-card-head">' +
          "<h3>" + escapeHtml(s.name || "") + "</h3>" +
          '<span class="status ' + escapeHtml(s.status || "draft") + '">' + escapeHtml(statusMap[s.status] || s.status) + "</span>" +
          "</div>" +
          '<p class="season-meta">' + escapeHtml((s.year || "") + " · " + (s.races || []).length + " 个分站" + (s.startDate ? " · " + s.startDate + " ~ " + s.endDate : "")) + "</p>" +
          '<div class="season-progress" role="progressbar" aria-label="赛季进度" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100">' +
          '<span style="width:' + pct + '%"></span>' +
          "</div>" +
          '<div class="season-battle" data-battle="' + escapeHtml(s.id) + '">' +
          '<p class="season-battle-loading">' + loaderHtml(22) + '战报加载中…</p>' +
          "</div>" +
          '<div class="season-top3" data-top3="' + escapeHtml(s.id) + '"><p class="season-top3-empty">' + loaderHtml(22) + '积分榜加载中…</p></div>' +
          '<div class="season-races" data-races="' + escapeHtml(s.id) + '"><p class="season-races-empty">' + loaderHtml(22) + '分站加载中…</p></div>' +
          (s.note ? '<p class="season-note">' + escapeHtml(s.note) + "</p>" : "") +
          '<div class="admin-actions">' +
          '<button class="button ghost compact-button" type="button" data-standings="' + escapeHtml(s.id) + '">查看积分榜</button>' +
          (s.status !== "finished" ? '<button class="button primary compact-button" type="button" data-season-join="' + escapeHtml(s.id) + '">报名赛季</button>' : "") +
          "</div>" +
          (s.approved && s.approved.length ? '<div class="season-meta">已报名：' + escapeHtml(s.approved.map(function(a){return a.username;}).join(" · ")) + "</div>" : "") +
          "</article>"
        );
      })
      .join("");
    loadTop3(list);
    loadAllSeasonRaces();
    loadAllSeasonBattles();
  }

  
  function raceProgress(season) {
    var ids = (season.races || []).slice();
    var schedule = (window.__seasonSchedule && window.__seasonSchedule.length) ? window.__seasonSchedule : [];
    var done = 0;
    var next = "";
    for (var i = 0; i < ids.length; i++) {
      var r = schedule.find(function (x) { return String(x.id) === String(ids[i]); });
      if (!r) continue;
      var finished = r.status === "finished" || r.status === "final" ||
        (r.results && Array.isArray(r.results.finalRanking) && r.results.finalRanking.length > 0);
      if (finished) done++;
      else if (!next) next = r.title || "";
    }
    return { done: done, total: ids.length, next: next };
  }

  
  function loadTop3(list) {
    (list || []).forEach(function (s) {
      var box = document.querySelector('.season-top3[data-top3="' + s.id + '"]');
      if (!box) return;
      fetch(new URL("/api/seasons/standings?id=" + encodeURIComponent(s.id), window.location.href).href, { cache: "no-store" })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          var drivers = (data && data.standings && data.standings.drivers) || [];
          if (!drivers.length) {
            box.innerHTML = '<p class="season-top3-empty">暂无积分数据（待导入成绩）</p>';
            return;
          }
          var top = drivers.slice(0, 1);
          box.innerHTML =
            '<ol class="season-top3-list">' +
            top.map(function (d, i) {
              return "<li><span class=\"top3-rank\">" + (i + 1) + "</span><strong>" + escapeHtml(d.name) + "</strong><em>" + d.points + " 分</em></li>";
            }).join("") +
            "</ol>";
        })
        .catch(function () {
          box.innerHTML = '<p class="season-top3-empty">积分榜暂时不可用</p>';
        });
    });
  }

  function renderStandings(data) {
    var section = $("standings-section");
    var drivers = data && data.standings && data.standings.drivers ? data.standings.drivers : [];
    var teams = data && data.standings && data.standings.teams ? data.standings.teams : [];
    $("standings-title").textContent = (data && data.season ? data.season.name : "") + " 积分榜";
    $("standings-updated").textContent = "更新于 " + new Date().toLocaleString("zh-CN", { hour12: false });
    $("standings-drivers").innerHTML = drivers.length
      ? drivers.map(function (r, i) {
          return "<tr><td>" + (i + 1) + "</td><td><strong>" + escapeHtml(r.name) + "</strong></td><td>" + r.points + "</td><td>" + r.entries + "</td><td>" + r.wins + "</td><td>" + r.podiums + "</td><td>" + (r.poles || 0) + "</td><td>" + (r.fastestLaps || 0) + "</td></tr>";
        }).join("")
      : '<tr><td colspan="8">暂无积分数据（分站结果推送后自动生成）。</td></tr>';
    $("standings-teams").innerHTML = teams.length
      ? teams.map(function (r, i) {
          return "<tr><td>" + (i + 1) + "</td><td><strong>" + escapeHtml(r.name) + "</strong></td><td>" + r.points + "</td><td>" + r.entries + "</td><td>" + r.wins + "</td><td>" + r.podiums + "</td><td>" + (r.poles || 0) + "</td><td>" + (r.fastestLaps || 0) + "</td></tr>";
        }).join("")
      : '<tr><td colspan="8">暂无车队积分：ACC 服务器结果未填写团队名，车队维度暂无法统计。</td></tr>';
    section.hidden = false;
    section.scrollIntoView({ behavior: "smooth" });
  }

  function joinSeason(seasonId) {
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) {
      if (window.TZCCAuth && window.TZCCAuth.openDialog) window.TZCCAuth.openDialog();
      return;
    }
    var entryType = window.prompt("参赛方式：personal（个人） / team（组队）", "personal");
    if (!entryType) return;
    entryType = entryType.trim() === "team" ? "team" : "personal";
    var teamName = "";
    if (entryType === "team") {
      teamName = window.prompt("车队名称：") || "";
      if (!teamName) return;
    }
    window.TZCCAuth.api("/api/seasons/join", {
      method: "POST",
      body: { seasonId: seasonId, entryType: entryType, teamName: teamName },
    }).then(function (res) {
      if (res.ok) {
        window.TZCCAuth.showToast("赛季报名已提交，等待赛会审批");
        loadData();
      } else {
        window.TZCCAuth.showToast((res.data && res.data.error) || "报名失败");
      }
    });
  }

  function loadData() {
    return fetchSeasons()
      .then(function (res) { return res.json(); })
      .then(function (list) {
        renderSeasons(Array.isArray(list) ? list : []);
        return list;
      });
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var joinBtn = target.closest("[data-season-join]");
    if (joinBtn) {
      joinSeason(joinBtn.dataset.seasonJoin);
      return;
    }
    var raceBtn = target.closest("[data-race-join]");
    if (raceBtn) {
      joinRace(raceBtn.dataset.seasonId, raceBtn.dataset.raceJoin, raceBtn);
      return;
    }
    var loginBtn = target.closest("[data-race-login]");
    if (loginBtn) {
      if (window.TZCCAuth && window.TZCCAuth.openDialog) window.TZCCAuth.openDialog();
      return;
    }
    var btn = target.closest("[data-standings]");
    if (!btn) return;
    window.fetch(new URL("/api/seasons/standings?id=" + encodeURIComponent(btn.dataset.standings), window.location.href).href, { cache: "no-store" })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        renderStandings(data);
      });
  });

  __tzOnReady(loadData);

  

  var ENTRY_STATUS = { pending: "待审批", approved: "已报名", rejected: "已拒绝" };

  function fmtDate(d) {
    return d ? String(d).slice(0, 10) : "";
  }

  
  function getScheduleData() {
    if (window.__seasonSchedule) return Promise.resolve(window.__seasonSchedule);
    if (window.TZCCScheduleStore && typeof window.TZCCScheduleStore.load === "function") {
      var local = window.TZCCScheduleStore.load();
      if (Array.isArray(local) && local.length) {
        window.__seasonSchedule = local;
        return Promise.resolve(local);
      }
    }
    return window.fetch(new URL("/api/schedule", window.location.href).href, { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .then(function (list) {
        window.__seasonSchedule = Array.isArray(list) ? list : [];
        return window.__seasonSchedule;
      })
      .catch(function () {
        window.__seasonSchedule = [];
        return [];
      });
  }

  function loadSeasonRaces(seasonId) {
    var box = document.querySelector('.season-races[data-races="' + seasonId + '"]');
    if (!box) return;

    getScheduleData().then(function (schedule) {
      fetchSeasons()
        .then(function (r) { return r.json(); })
        .then(function (list) {
          var season = (Array.isArray(list) ? list : []).find(function (s) { return String(s.id) === String(seasonId); });
          if (!season) { box.innerHTML = ""; return; }
          var races = (season.races || []).slice();

          var token = null;
          try { token = window.localStorage.getItem("tzcc.auth.token"); } catch (e) {}
          if (!token) {
            renderRaces(box, season, races, schedule, {}, {}, false);
            return;
          }
          fetch(new URL("/api/seasons/race-entries?seasonId=" + encodeURIComponent(seasonId), window.location.href).href, {
            headers: { Authorization: "Bearer " + token },
            cache: "no-store",
          })
            .then(function (r) { return r.json(); })
            .then(function (data) {
              var mine = {};
              var counts = {};
              if (data && data.ok) {
                (data.entries || []).forEach(function (e) { mine[e.raceId] = e; });
                counts = data.approvedCounts || {};
              }
              renderRaces(box, season, races, schedule, mine, counts, true);
            })
            .catch(function () {
              renderRaces(box, season, races, schedule, {}, {}, true);
            });
        })
        .catch(function () {
          box.innerHTML = '<p class="season-races-empty">分站加载失败</p>';
        });
    });
  }

  function renderRaces(box, season, raceIds, schedule, mine, counts, loggedIn) {
    if (!raceIds.length) {
      box.innerHTML = '<p class="season-races-empty">该赛季尚未编排分站。</p>';
      return;
    }
    box.innerHTML =
      '<p class="season-races-title">分站报名</p>' +
      '<div class="season-race-list">' +
      raceIds.map(function (rid) {
        var race = schedule.find(function (x) { return String(x.id) === String(rid); });
        var title = race ? (race.title || rid) : rid;
        var date = race ? fmtDate(race.date) : "";
        var status = race ? (race.status || "") : "";
        var statusText = { draft: "草稿", soon: "即将开放", open: "报名中", closed: "已截止", running: "进行中", finished: "已完赛" }[status] || "";
        var winner = "";
        if (race && race.results && Array.isArray(race.results.finalRanking) && race.results.finalRanking.length) {
          var top = race.results.finalRanking.find(function (x) { return x && x.position === 1; }) || race.results.finalRanking[0];
          if (top && top.driverName) winner = top.driverName;
        }
        var myEntry = mine[rid];
        var count = Number(counts[rid] || 0);
        var badge = "";
        if (myEntry) {
          var cls = myEntry.status === "approved" ? "approved" : (myEntry.status === "rejected" ? "rejected" : "pending");
          badge = '<span class="status ' + cls + '">' + escapeHtml(ENTRY_STATUS[myEntry.status] || myEntry.status) + "</span>";
        }
        var canJoin = loggedIn && !myEntry && season.status !== "finished" && season.status !== "draft";
        return (
          '<div class="season-race-row">' +
          '<div class="season-race-main">' +
          '<strong>' + escapeHtml(title) + "</strong>" +
          '<span class="season-race-meta">' +
          (date ? escapeHtml(date) : "") +
          (statusText ? " · " + escapeHtml(statusText) : "") +
          (count ? " · 已报名 " + count + " 人" : "") +
          (winner ? " · 🏆 " + escapeHtml(winner) : "") +
          "</span>" +
          "</div>" +
          badge +
          (canJoin
            ? '<button class="button ghost compact-button" type="button" data-race-join="' + escapeHtml(rid) + '" data-season-id="' + escapeHtml(season.id) + '">报名</button>'
            : (loggedIn || myEntry ? "" : '<button class="button ghost compact-button" type="button" data-race-login>登录报名</button>')) +
          "</div>"
        );
      }).join("") +
      "</div>";
  }

  function joinRace(seasonId, raceId, btn) {
    if (!window.TZCCAuth || !window.TZCCAuth.getUser()) {
      if (window.TZCCAuth && window.TZCCAuth.openDialog) window.TZCCAuth.openDialog();
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = "提交中…"; }
    window.TZCCAuth.api("/api/seasons/" + encodeURIComponent(seasonId) + "/races/" + encodeURIComponent(raceId) + "/join", { method: "POST", body: {} })
      .then(function (res) {
        if (res.ok) {
          window.TZCCAuth.showToast("分站报名已提交，等待赛会审批");
          loadSeasonRaces(seasonId);
        } else {
          if (btn) { btn.disabled = false; btn.textContent = "报名"; }
          window.TZCCAuth.showToast((res.data && res.data.error) || "报名失败");
        }
      });
  }

  
  function loadAllSeasonRaces() {
    var boxes = document.querySelectorAll(".season-races[data-races]");
    Array.prototype.forEach.call(boxes, function (box) {
      loadSeasonRaces(box.getAttribute("data-races"));
    });
  }


  

  
  function buildSeasonBattle(season, schedule) {
    var raceIds = (season.races || []).slice();
    var races = raceIds.map(function (rid) {
      return schedule.find(function (x) { return String(x.id) === String(rid); }) || { id: rid, title: rid };
    });
    var finished = races.filter(function (r) {
      return r.status === "finished" || r.status === "appeal" ||
        (r.results && Array.isArray(r.results.finalRanking) && r.results.finalRanking.length > 0);
    });
    var upcoming = races.filter(function (r) { return finished.indexOf(r) < 0; });

    
    var winners = [];
    finished.forEach(function (r) {
      var ranking = (r.results && Array.isArray(r.results.finalRanking)) ? r.results.finalRanking : [];
      var top = ranking.find(function (x) { return x && x.position === 1; }) || ranking[0];
      if (top && top.driverName) {
        winners.push({
          raceId: r.id,
          title: r.title || r.id,
          date: r.date || "",
          driver: top.driverName,
          team: top.team || ""
        });
      }
    });

    
    var winCount = {};
    winners.forEach(function (w) {
      winCount[w.driver] = (winCount[w.driver] || 0) + 1;
    });
    var topWinner = Object.keys(winCount).sort(function (a, b) { return winCount[b] - winCount[a]; })[0] || "";

    return {
      total: races.length,
      finished: finished.length,
      remaining: upcoming.length,
      nextRace: upcoming[0] ? (upcoming[0].title || upcoming[0].id) : "",
      nextDate: upcoming[0] ? (upcoming[0].date || "") : "",
      winners: winners,
      topWinner: topWinner,
      topWinnerWins: topWinner ? winCount[topWinner] : 0
    };
  }

  function renderSeasonBattle(seasonId) {
    var box = document.querySelector('.season-battle[data-battle="' + seasonId + '"]');
    if (!box) return;

    Promise.all([
      fetchSeasons().then(function (r) { return r.json(); }),
      getScheduleData(),
      window.fetch(new URL("/api/seasons/standings?id=" + encodeURIComponent(seasonId), window.location.href).href, { cache: "no-store" })
        .then(function (r) { return r.json(); }).catch(function () { return null; })
    ]).then(function (results) {
      var seasons = results[0];
      var schedule = results[1];
      var standings = results[2];
      var season = (Array.isArray(seasons) ? seasons : []).find(function (s) { return String(s.id) === String(seasonId); });
      if (!season) { box.innerHTML = ""; return; }

      var battle = buildSeasonBattle(season, schedule);
      var drivers = (standings && standings.standings && standings.standings.drivers) || [];
      var teams = (standings && standings.standings && standings.standings.teams) || [];
      var leader = drivers[0];
      var teamLeader = teams[0];

      var pct = battle.total ? Math.round((battle.finished / battle.total) * 100) : 0;

      var chips = [];
      chips.push(
        '<div class="battle-chip">' +
        '<em>进度</em>' +
        '<strong>' + battle.finished + " / " + battle.total + " 站</strong>" +
        '<span class="battle-bar"><i style="width:' + pct + '%"></i></span>' +
        "</div>"
      );
      if (leader) {
        chips.push(
          '<div class="battle-chip battle-leader">' +
          '<em>车手领先</em>' +
          '<strong>' + escapeHtml(leader.name) + "</strong>" +
          '<span class="battle-sub">' + leader.points + " 分 · " + (leader.wins || 0) + " 胜</span>" +
          "</div>"
        );
      }
      if (teamLeader) {
        chips.push(
          '<div class="battle-chip">' +
          '<em>车队领先</em>' +
          '<strong>' + escapeHtml(teamLeader.name) + "</strong>" +
          '<span class="battle-sub">' + teamLeader.points + " 分</span>" +
          "</div>"
        );
      }
      if (battle.topWinner) {
        chips.push(
          '<div class="battle-chip">' +
          '<em>最多胜场</em>' +
          '<strong>' + escapeHtml(battle.topWinner) + "</strong>" +
          '<span class="battle-sub">' + battle.topWinnerWins + " 胜</span>" +
          "</div>"
        );
      }
      if (battle.nextRace) {
        chips.push(
          '<div class="battle-chip battle-next">' +
          '<em>下一站</em>' +
          '<strong>' + escapeHtml(battle.nextRace) + "</strong>" +
          '<span class="battle-sub">' + escapeHtml(battle.nextDate) + "</span>" +
          "</div>"
        );
      } else if (battle.finished >= battle.total && battle.total > 0) {
        chips.push(
          '<div class="battle-chip battle-done">' +
          '<em>赛季状态</em>' +
          "<strong>全部完赛</strong>" +
          '<span class="battle-sub">等待最终结果公布</span>' +
          "</div>"
        );
      }

      
      var winnersHtml = "";
      if (battle.winners.length) {
        winnersHtml =
          '<div class="battle-winners">' +
          '<p class="battle-winners-title">分站冠军</p>' +
          '<div class="battle-winner-list">' +
          battle.winners.map(function (w, i) {
            return (
              '<div class="battle-winner">' +
              '<span class="battle-winner-round">R' + (i + 1) + "</span>" +
              '<span class="battle-winner-driver">' + escapeHtml(w.driver) + "</span>" +
              '<span class="battle-winner-team">' + escapeHtml(w.team || "") + "</span>" +
              "</div>"
            );
          }).join("") +
          "</div>" +
          "</div>";
      }

      box.innerHTML = '<div class="battle-chips">' + chips.join("") + "</div>" + winnersHtml;
    }).catch(function () {
      box.innerHTML = '<p class="season-battle-loading">战报加载失败</p>';
    });
  }

  function loadAllSeasonBattles() {
    var boxes = document.querySelectorAll(".season-battle[data-battle]");
    Array.prototype.forEach.call(boxes, function (box) {
      renderSeasonBattle(box.getAttribute("data-battle"));
    });
  }

})();
