





(function () {
  "use strict";

  var API = "/api/pages";
  var KEY = "tzcc.pages.v1";
  var root = document.getElementById("sr-wrap");
  if (!root) return;

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function readQuery() {
    var q = new URLSearchParams(window.location.search);
    return { i: q.get("i"), t: q.get("t") };
  }

  function pickItem(series, q) {
    if (!series.length) return { item: null, index: -1 };
    var i = q.i != null && q.i !== "" ? parseInt(q.i, 10) : NaN;
    if (!isNaN(i) && i >= 0 && i < series.length) {
      var byIdx = series[i];
      if (!q.t || String(byIdx.title || "") === q.t) return { item: byIdx, index: i };
    }
    if (q.t) {
      for (var k = 0; k < series.length; k++) {
        if (String(series[k].title || "") === q.t) return { item: series[k], index: k };
      }
    }
    return { item: series[0], index: 0 };
  }

  function joinHref(item) {
    var url = String(item.joinUrl || "");
    if (/^(?:https?:\/\/|steam:\/\/|comod:\/\/)/i.test(url)) return { href: url, external: true };
    if (/^(?:\/|#|[\w./-]+\.html)/i.test(url)) return { href: url, external: false };
    return null;
  }

  function render(series, q) {
    var picked = pickItem(series, q);
    var item = picked.item;
    if (!item) {
      root.innerHTML =
        '<p class="series-join-note">没有找到对应的赛事体系。</p>' +
        '<p><a class="series-view" href="index.html#series-groups">返回赛事体系</a></p>';
      return;
    }
    var internal = item.internal === true || String(item.type) === "internal";
    var isCommunity = String(item.type) === "community";
    var badge = internal ? "官方赛事" : isCommunity ? "社区赛事" : "官方赛事";
    var badgeClass = internal ? "is-internal" : isCommunity ? "is-community" : "is-official";
    var viewHref = isCommunity ? "community-feed.html" : "schedule.html";
    var viewLabel = isCommunity ? "查看社区赛事列表" : "查看赛程";

    var cover = item.image
      ? '<img loading="lazy" decoding="async" width="960" height="540" alt="' + esc(item.title) + '" src="' + esc(item.image) + '">'
      : "";

    var join = joinHref(item);
    var cta = "";
    if (internal) {
      cta = '<span class="series-join-note">内部运营 · 不对外招新</span>';
    } else if (join && join.external) {
      cta =
        '<a class="series-join" href="' + esc(join.href) + '" target="_blank" rel="noopener noreferrer">前往主办方页面 ↗</a>' +
        '<span class="series-join-note">报名与服务器信息由主办方在外部发布</span>';
    } else if (join) {
      cta = '<a class="series-join" href="' + esc(join.href) + '">前往赛事页面 →</a>';
    } else {
      cta = '<button type="button" class="series-join is-disabled" disabled title="暂未开放">暂未开放</button>';
    }

    document.title = String(item.title || "赛事详情") + " · WINNER";
    root.innerHTML =
      '<p class="eyebrow">SERIES</p>' +
      '<h1 class="sr-title">' + esc(item.title) + "</h1>" +
      '<p class="series-meta"><span class="series-badge ' + badgeClass + '">' + badge + "</span>" +
      (item.platform ? "<span>" + esc(item.platform) + "</span>" : "") + "</p>" +
      '<article class="series-card sr-card">' +
      '<div class="series-cover series-cover--logo">' + cover + "</div>" +
      '<div class="series-body">' +
      "<p>" + esc(item.text) + "</p>" +
      '<div class="series-actions"><a class="series-view" href="' + viewHref + '" data-feature="' +
      (isCommunity ? "community" : "schedule") + '">' + viewLabel + "</a>" +
      '<a class="series-view" href="index.html#series-groups">返回赛事体系</a></div>' +
      '<div class="sr-cta" id="join">' + cta + "</div>" +
      "</div></article>";
  }

  function normalize(raw) {
    if (!raw || typeof raw !== "object") return [];
    return Array.isArray(raw.series) ? raw.series : [];
  }

  var q = readQuery();

  
  var cached = null;
  try {
    cached = JSON.parse(window.localStorage.getItem(KEY) || "null");
  } catch (e) { /* ignore */ }
  if (cached) render(normalize(cached), q);

  fetch(API, { cache: "no-store", credentials: "same-origin" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      var series = normalize(data);
      if (series.length) render(series, q);
    })
    .catch(function () {  });
})();
