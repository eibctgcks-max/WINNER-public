
















(function () {
  "use strict";

  var DATA = window.TZCCShowcaseData || {};
  var STORE_KEY = DATA.storageKey || "winner.showcase.v1";
  var CATEGORY_LABELS = { demo: "实机演示", highlight: "精彩集锦", track: "赛道预览" };
  var CATEGORY_ORDER = ["demo", "highlight", "track"];

  var el = {};
  var video = null;
  var stageObserver = null;

  var state = {
    videos: [],
    byId: {},
    plays: {},
    currentId: "",
    filter: "all",
    inView: false,
    pageHidden: false,
    userPaused: false,
    resumeOnShow: false,
    countedFor: "",
    loaded: false,
    reduced: false,
    narrow: false,
    constrained: false,
    connectionKnown: false,
    autoplayBlocked: false,
    duration: 0,
    ready: false
  };

  

  function byId(id) {
    return document.getElementById(id);
  }

  function on(target, type, handler, options) {
    if (target && target.addEventListener) target.addEventListener(type, handler, options || false);
  }

  function setText(node, value) {
    if (node) node.textContent = String(value == null ? "" : value);
  }

  function attr(node, name, value) {
    if (node && node.setAttribute) node.setAttribute(name, String(value));
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function fmtClock(seconds) {
    var total = Number(seconds);
    if (!isFinite(total) || total < 0) total = 0;
    total = Math.floor(total);
    var h = Math.floor(total / 3600);
    var m = Math.floor((total % 3600) / 60);
    var s = total % 60;
    if (h > 0) return h + ":" + pad2(m) + ":" + pad2(s);
    return pad2(m) + ":" + pad2(s);
  }

  function categoryLabel(key) {
    return CATEGORY_LABELS[key] || CATEGORY_LABELS.demo;
  }

  function playsCount(id) {
    var n = Number(state.plays[id]);
    return isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }

  function playsLabel(id) {
    return playsCount(id) + " 次播放";
  }

  function totalPlays() {
    var sum = 0;
    Object.keys(state.plays).forEach(function (key) {
      var n = Number(state.plays[key]);
      if (isFinite(n) && n > 0) sum += Math.floor(n);
    });
    return sum;
  }

  function currentVideo() {
    return state.byId[state.currentId] || null;
  }

  function hasSource(item) {
    return !!(item && item.src);
  }

  function closestMatch(node, selector) {
    var cursor = node;
    while (cursor && cursor.nodeType === 1) {
      if (cursor.matches && cursor.matches(selector)) return cursor;
      cursor = cursor.parentNode;
    }
    return null;
  }

  

  function storeRead() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  function storeWrite(payload) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(payload));
    } catch (err) {
      
    }
  }

  function sanitizePlays(raw) {
    var out = {};
    if (!raw || typeof raw !== "object") return out;
    Object.keys(raw).forEach(function (key) {
      var n = Number(raw[key]);
      if (isFinite(n) && n > 0) out[key] = Math.floor(n);
    });
    return out;
  }

  function normalizeVideo(item, index) {
    if (!item || typeof item !== "object") return null;
    var id = String(item.id == null ? "" : item.id);
    if (!id) id = "video-" + (index + 1);
    var title = String(item.title == null ? "" : item.title) || "未命名视频";
    var category = CATEGORY_LABELS[item.category] ? item.category : "demo";
    var duration = Number(item.duration);
    if (!isFinite(duration) || duration < 0) duration = 0;
    return {
      id: id,
      title: title,
      category: category,
      src: String(item.src == null ? "" : item.src).trim(),
      poster: String(item.poster == null ? "" : item.poster).trim(),
      posterPosition: String(item.posterPosition == null ? "" : item.posterPosition).trim(),
      duration: Math.round(duration),
      track: String(item.track == null ? "" : item.track).trim(),
      season: String(item.season == null ? "" : item.season).trim(),
      featured: item.featured === true,
      captions: String(item.captions == null ? "" : item.captions).trim()
    };
  }

  function shallowCopy(obj) {
    var out = {};
    if (!obj || typeof obj !== "object") return out;
    Object.keys(obj).forEach(function (key) {
      out[key] = obj[key];
    });
    return out;
  }

  function mergeVideo(base, patch) {
    var merged = shallowCopy(base);
    Object.keys(patch || {}).forEach(function (key) {
      var value = patch[key];
      if (value === undefined || value === null) return;
      merged[key] = value;
    });
    return merged;
  }

  function loadData() {
    var store = storeRead();
    var base = Array.isArray(DATA.videos) ? DATA.videos : [];
    var list;

    if (Array.isArray(store.videos) && store.replace === true) {
      list = store.videos.slice();
    } else if (Array.isArray(store.videos) && store.videos.length) {
      list = base.map(shallowCopy);
      store.videos.forEach(function (patch) {
        if (!patch || typeof patch !== "object") return;
        var patchId = String(patch.id == null ? "" : patch.id).trim();
        if (!patchId) {
          list.push(patch);
          return;
        }
        var hit = -1;
        for (var i = 0; i < list.length; i += 1) {
          var currentId = list[i] && list[i].id != null ? String(list[i].id).trim() : "";
          if (currentId === patchId) {
            hit = i;
            break;
          }
        }
        if (hit >= 0) list[hit] = mergeVideo(list[hit], patch);
        else list.push(patch);
      });
    } else {
      list = base.slice();
    }

    var normalized = [];
    var seen = {};
    list.forEach(function (item, index) {
      var model = normalizeVideo(item, index);
      if (!model || seen[model.id]) return;
      seen[model.id] = true;
      normalized.push(model);
    });

    state.videos = normalized;
    state.byId = {};
    normalized.forEach(function (item) {
      state.byId[item.id] = item;
    });
    state.plays = sanitizePlays(store.plays);
  }

  function persistPlays() {
    var store = storeRead();
    store.plays = state.plays;
    store.savedAt = new Date().toISOString();
    storeWrite(store);
  }

  function pickInitialId() {
    for (var i = 0; i < state.videos.length; i += 1) {
      if (state.videos[i].featured) return state.videos[i].id;
    }
    return state.videos.length ? state.videos[0].id : "";
  }

  

  function cacheDom() {
    el.frame = byId("showcase-frame");
    el.player = byId("showcase-player");
    el.theater = byId("showcase-theater");
    el.theaterSection = byId("showcase-theater-section");
    el.gridSection = byId("showcase-grid-section");
    el.emptySection = byId("showcase-empty-section");
    el.guideSection = byId("showcase-guide-section");
    el.video = byId("showcase-video");
    el.poster = byId("showcase-poster");
    el.fallback = byId("showcase-fallback");
    el.fallbackTitle = byId("showcase-fallback-title");
    el.fallbackDesc = byId("showcase-fallback-desc");
    el.retry = byId("showcase-retry");
    el.bigplay = byId("showcase-bigplay");
    el.bigplayText = el.bigplay ? el.bigplay.querySelector(".showcase-bigplay-text") : null;
    el.play = byId("showcase-play");
    el.mute = byId("showcase-mute");
    el.seek = byId("showcase-seek");
    el.timeCurrent = byId("showcase-time-current");
    el.timeTotal = byId("showcase-time-total");
    el.frameDuration = byId("showcase-frame-duration");
    el.note = byId("showcase-stage-note");
    el.hint = byId("showcase-hint");
    el.hintText = byId("showcase-hint-text");
    el.hintAction = byId("showcase-hint-action");
    el.nowTitle = byId("showcase-now-title");
    el.nowKicker = byId("showcase-now-kicker");
    el.nowTags = byId("showcase-now-tags");
    el.nowDuration = byId("now-duration");
    el.nowPlays = byId("now-plays");
    el.nowStatus = byId("now-status");
    el.grid = byId("showcase-grid");
    el.gridEmpty = byId("showcase-grid-empty");
    el.filters = byId("showcase-filters");
    el.countNote = byId("showcase-count-note");
    el.factVideos = byId("fact-videos");
    el.factReady = byId("fact-ready");
    el.factCategories = byId("fact-categories");
    el.live = byId("showcase-live");

    video = el.video;
  }

  

  function computePolicy() {
    var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    state.reduced = !!(mqReduce && mqReduce.matches);

    var mqNarrow = window.matchMedia ? window.matchMedia("(max-width: 720px)") : null;
    state.narrow = !!(mqNarrow && mqNarrow.matches);

    var conn = navigator.connection || navigator.webkitConnection || navigator.mozConnection || null;
    var saveData = false;
    var type = "";
    var effective = "";
    if (conn) {
      saveData = !!conn.saveData;
      type = String(conn.type || "");
      effective = String(conn.effectiveType || "");
    }
    state.connectionKnown = !!conn;

    var cellular = type === "cellular" || type === "2g" || type === "3g" || type === "4g" || type === "slow-2g";
    var slow = effective === "slow-2g" || effective === "2g" || effective === "3g";
    
    state.constrained = !!(state.narrow && (saveData || cellular || slow));
  }

  function canAutoPlay() {
    if (!hasSource(currentVideo())) return false;
    if (state.reduced || state.constrained || state.autoplayBlocked) return false;
    if (state.userPaused || state.pageHidden || !state.inView) return false;
    return true;
  }

  

  function updateHeroFacts() {
    var uploaded = 0;
    var cats = {};
    state.videos.forEach(function (item) {
      if (hasSource(item)) uploaded += 1;
      cats[item.category] = true;
    });
    var catCount = CATEGORY_ORDER.filter(function (key) {
      return cats[key];
    }).length;
    setText(el.factVideos, state.videos.length);
    setText(el.factReady, uploaded);
    setText(el.factCategories, catCount);
  }

  function categoryCounts() {
    var out = {};
    state.videos.forEach(function (item) {
      out[item.category] = (out[item.category] || 0) + 1;
    });
    return out;
  }

  function renderFilters() {
    if (!el.filters) return;
    var counts = categoryCounts();
    var buttons = el.filters.querySelectorAll("[data-filter]");
    Array.prototype.forEach.call(buttons, function (button) {
      var key = button.getAttribute("data-filter");
      var count = key === "all" ? state.videos.length : counts[key] || 0;
      var badge = button.querySelector(".cp-chip-count");
      if (badge) badge.textContent = String(count);
      button.setAttribute("aria-pressed", key === state.filter ? "true" : "false");
      if (key !== "all" && count === 0) button.hidden = true;
      else button.hidden = false;
    });
  }

  function updateCountNote() {
    if (!el.countNote) return;
    var uploaded = state.videos.filter(hasSource).length;
    var text = "共 " + state.videos.length + " 条视频 · 已上传 " + uploaded + " 条";
    var plays = totalPlays();
    if (plays > 0) text += " · 本地播放 " + plays + " 次";
    setText(el.countNote, text);
  }

  function buildMetaItem(text, withDot) {
    var span = document.createElement("span");
    span.textContent = text;
    if (withDot) {
      var dot = document.createElement("span");
      dot.className = "showcase-meta-dot";
      dot.setAttribute("aria-hidden", "true");
      dot.textContent = "·";
      var wrap = document.createElement("span");
      wrap.style.display = "inline-flex";
      wrap.style.alignItems = "center";
      wrap.style.gap = "4px";
      wrap.appendChild(dot);
      wrap.appendChild(span);
      return wrap;
    }
    return span;
  }

  function buildCard(item) {
    var card = document.createElement("article");
    card.className = "showcase-card";
    card.setAttribute("data-id", item.id);
    card.setAttribute("data-category", item.category);
    if (item.id === state.currentId) card.classList.add("is-active");
    if (item.posterPosition) card.style.setProperty("--showcase-poster-pos", item.posterPosition);

    var thumb = document.createElement("div");
    thumb.className = "showcase-thumb";

    var skeleton = document.createElement("span");
    skeleton.className = "showcase-thumb-skel tz-skeleton";
    skeleton.setAttribute("aria-hidden", "true");
    thumb.appendChild(skeleton);

    if (item.poster) {
      var img = document.createElement("img");
      img.className = "showcase-thumb-img";
      img.alt = "";
      img.width = 640;
      img.height = 360;
      img.loading = "lazy";
      img.decoding = "async";
      img.setAttribute("src", item.poster);
      on(img, "load", function () {
        thumb.classList.add("is-loaded");
      });
      on(img, "error", function () {
        thumb.classList.add("is-error");
      });
      thumb.appendChild(img);
    } else {
      thumb.classList.add("is-error");
    }

    var cat = document.createElement("span");
    cat.className = "showcase-cat";
    cat.textContent = categoryLabel(item.category);
    thumb.appendChild(cat);

    if (!hasSource(item)) {
      var flag = document.createElement("span");
      flag.className = "showcase-flag";
      flag.textContent = "待上传";
      thumb.appendChild(flag);
    }

    var dur = document.createElement("span");
    dur.className = "showcase-dur";
    dur.textContent = fmtClock(item.duration);
    thumb.appendChild(dur);

    var playing = document.createElement("span");
    playing.className = "showcase-playing";
    var dot = document.createElement("span");
    dot.className = "showcase-dot";
    dot.setAttribute("aria-hidden", "true");
    playing.appendChild(dot);
    playing.appendChild(document.createTextNode("正在播放"));
    thumb.appendChild(playing);

    var body = document.createElement("div");
    body.className = "showcase-card-body";

    var title = document.createElement("h3");
    title.className = "showcase-card-title";
    title.textContent = item.title;

    var meta = document.createElement("p");
    meta.className = "showcase-card-meta";
    meta.appendChild(buildMetaItem(item.track || "赛道待补充"));
    meta.appendChild(buildMetaItem(item.season || "赛季待补充", true));

    var foot = document.createElement("p");
    foot.className = "showcase-card-foot";

    var plays = document.createElement("span");
    plays.className = "showcase-plays";
    plays.setAttribute("data-plays-for", item.id);
    plays.textContent = playsLabel(item.id);

    var cta = document.createElement("span");
    cta.className = "showcase-card-cta";
    var ctaText = document.createElement("span");
    ctaText.className = "showcase-card-cta-text";
    ctaText.textContent = item.id === state.currentId ? "正在主屏播放" : "在主屏播放";
    var ctaArrow = document.createElement("span");
    ctaArrow.setAttribute("aria-hidden", "true");
    ctaArrow.textContent = "›";
    cta.appendChild(ctaText);
    cta.appendChild(ctaArrow);

    foot.appendChild(plays);
    foot.appendChild(cta);

    body.appendChild(title);
    body.appendChild(meta);
    body.appendChild(foot);

    var hit = document.createElement("button");
    hit.type = "button";
    hit.className = "showcase-card-hit";
    hit.setAttribute(
      "aria-label",
      (item.id === state.currentId ? "正在主屏播放：" : "在主屏播放：") + item.title
    );
    if (item.id === state.currentId) hit.setAttribute("aria-current", "true");
    on(hit, "click", function (event) {
      selectVideo(item.id, {
        autoplay: true,
        gesture: true,
        scroll: true,
        focus: event && event.detail === 0
      });
    });

    card.appendChild(thumb);
    card.appendChild(body);
    card.appendChild(hit);
    return card;
  }

  function renderGrid() {
    if (!el.grid) return;
    el.grid.innerHTML = "";
    state.videos.forEach(function (item) {
      el.grid.appendChild(buildCard(item));
    });
    applyFilterVisibility();
  }

  function updatePlaysLabels() {
    var nodes = document.querySelectorAll("[data-plays-for]");
    Array.prototype.forEach.call(nodes, function (node) {
      var id = node.getAttribute("data-plays-for");
      node.textContent = playsLabel(id);
    });
    if (el.nowPlays) el.nowPlays.textContent = playsCount(state.currentId) + " 次";
  }

  function updateCardStates() {
    if (!el.grid) return;
    var cards = el.grid.querySelectorAll(".showcase-card");
    Array.prototype.forEach.call(cards, function (card) {
      var id = card.getAttribute("data-id");
      var active = id === state.currentId;
      var item = state.byId[id];
      card.classList.toggle("is-active", active);

      var hit = card.querySelector(".showcase-card-hit");
      if (hit) {
        hit.setAttribute("aria-label", (active ? "正在主屏播放：" : "在主屏播放：") + (item ? item.title : ""));
        if (active) hit.setAttribute("aria-current", "true");
        else hit.removeAttribute("aria-current");
      }

      var ctaText = card.querySelector(".showcase-card-cta-text");
      if (ctaText) ctaText.textContent = active ? "正在主屏播放" : "在主屏播放";
    });
  }

  function applyFilterVisibility() {
    if (!el.grid) return;
    var cards = el.grid.querySelectorAll(".showcase-card");
    var visible = 0;
    Array.prototype.forEach.call(cards, function (card) {
      var key = card.getAttribute("data-category");
      var show = state.filter === "all" || key === state.filter;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (el.gridEmpty) el.gridEmpty.hidden = visible !== 0;
    updateCountNote();
  }

  function renderTag(container, text, modifier) {
    if (!container) return;
    var tag = document.createElement("span");
    tag.className = "cp-badge" + (modifier ? " " + modifier : "");
    tag.textContent = text;
    container.appendChild(tag);
  }

  function updateNowPanel(item) {
    setText(el.nowTitle, item.title);
    setText(el.nowKicker, hasSource(item) ? "NOW SHOWING · 正在播放" : "PLACEHOLDER · 占位封面");
    setText(el.nowDuration, fmtClock(item.duration));
    setText(el.nowPlays, playsCount(item.id) + " 次");
    setText(el.nowStatus, hasSource(item) ? "已上传" : "待上传");
    setText(el.frameDuration, fmtClock(item.duration));

    if (el.nowTags) {
      el.nowTags.innerHTML = "";
      renderTag(el.nowTags, categoryLabel(item.category), "");
      if (item.track) renderTag(el.nowTags, item.track, "cp-badge--neutral");
      if (item.season) renderTag(el.nowTags, item.season, "cp-badge--neutral");
    }

    attr(video, "aria-label", item.title + "（" + categoryLabel(item.category) + "）");
  }

  function updatePoster(item) {
    if (!el.poster) return;
    if (el.frame) el.frame.classList.remove("is-poster-missing");
    if (item.poster) {
      el.poster.hidden = false;
      if (el.poster.getAttribute("src") !== item.poster) el.poster.setAttribute("src", item.poster);
    } else {
      el.poster.hidden = true;
    }
    el.poster.style.objectPosition = item.posterPosition || "50% 50%";
  }

  function setFrameState(name) {
    if (el.frame) el.frame.setAttribute("data-state", name);
  }

  function setFallback(kind) {
    if (!el.fallback) return;
    if (kind === "error") {
      setText(el.fallbackTitle, "视频暂不可用");
      setText(el.fallbackDesc, "视频源加载失败或格式不支持，请稍后重试；若持续出现，请联系组委会更换素材。");
      if (el.retry) el.retry.hidden = false;
    } else if (kind === "placeholder") {
      setText(el.fallbackTitle, "视频待上传");
      setText(el.fallbackDesc, "当前为占位封面。组委会上传视频后，将在此自动循环播放。");
      if (el.retry) el.retry.hidden = true;
    } else {
      if (el.retry) el.retry.hidden = true;
    }
  }

  function updateControlsAvailability(item) {
    var enabled = hasSource(item);
    if (el.play) el.play.disabled = !enabled;
    if (el.mute) el.mute.disabled = !enabled;
    if (el.seek) {
      el.seek.disabled = !enabled;
      if (!enabled) {
        el.seek.value = "0";
        el.seek.style.setProperty("--showcase-progress", "0%");
      }
    }
    if (!enabled) {
      setText(el.timeCurrent, "00:00");
      setText(el.timeTotal, fmtClock(item.duration));
      updatePlayUI(false);
    }
  }

  function updatePlayUI(playing) {
    if (!el.play) return;
    el.play.setAttribute("data-playing", playing ? "true" : "false");
    el.play.setAttribute("aria-label", playing ? "暂停视频" : "播放视频");
  }

  function updateMuteUI() {
    if (!el.mute || !video) return;
    var muted = !!video.muted;
    el.mute.setAttribute("data-muted", muted ? "true" : "false");
    el.mute.setAttribute("aria-pressed", muted ? "true" : "false");
    el.mute.setAttribute("aria-label", muted ? "取消静音（当前静音）" : "静音");
  }

  function updateNote() {
    if (!el.note) return;
    var item = currentVideo();
    var frameState = el.frame ? el.frame.getAttribute("data-state") : "";
    var message;
    if (!item) {
      message = "";
    } else if (frameState === "error") {
      message = "视频暂不可用：源文件加载失败或格式不支持。";
    } else if (!hasSource(item)) {
      message = "当前为占位封面，视频上传后将在此自动循环播放。";
    } else if (state.autoplayBlocked) {
      message = "浏览器阻止了自动播放，点击「播放」继续（默认静音）。";
    } else if (state.constrained) {
      message = "当前为移动网络，已关闭自动播放；点击播放开始（静音循环）。";
    } else if (state.reduced) {
      message = "已按系统「减少动态效果」关闭自动播放；点击播放开始。";
    } else {
      message = "静音自动循环 · 进入视口才加载 · 离开视口自动暂停";
    }
    setText(el.note, message);
  }

  function updateBigplayLabel() {
    if (!el.bigplay) return;
    var suppressed = state.reduced || state.constrained || state.autoplayBlocked;
    if (el.bigplayText) el.bigplayText.textContent = suppressed ? "点击播放" : "播放";
    el.bigplay.setAttribute("aria-label", suppressed ? "点击播放当前视频" : "播放当前视频");
  }

  function announce(message) {
    if (el.live) el.live.textContent = message;
  }

  

  function removeTracks() {
    if (!video) return;
    var tracks = video.querySelectorAll("track");
    Array.prototype.forEach.call(tracks, function (track) {
      track.parentNode.removeChild(track);
    });
  }

  function addTracks(item) {
    if (!video || !item.captions) return;
    var track = document.createElement("track");
    track.kind = "captions";
    track.label = "中文";
    track.srclang = "zh";
    track.src = item.captions;
    track.default = true;
    video.appendChild(track);
  }

  function applySource(item) {
    state.loaded = false;
    state.duration = item.duration || 0;
    setFallback("");
    setFrameState("loading");
    if (el.frame) el.frame.classList.remove("is-started");
    removeTracks();
    addTracks(item);
    if (el.seek) {
      el.seek.disabled = false;
      el.seek.max = String(item.duration || 0);
      el.seek.value = "0";
      el.seek.style.setProperty("--showcase-progress", "0%");
    }
    setText(el.timeCurrent, "00:00");
    setText(el.timeTotal, fmtClock(item.duration));
    if (video.getAttribute("src") !== item.src) {
      video.setAttribute("src", item.src);
      video.load();
    }
    if (el.play) el.play.disabled = false;
    if (el.mute) el.mute.disabled = false;
  }

  function clearSource() {
    if (!video) return;
    try {
      video.pause();
    } catch (err) {
      /* noop */
    }
    if (el.frame) el.frame.classList.remove("is-started");
    removeTracks();
    video.removeAttribute("src");
    try {
      video.load();
    } catch (err2) {
      /* noop */
    }
    state.loaded = false;
    state.duration = 0;
    updatePlayUI(false);
    if (el.seek) {
      el.seek.disabled = true;
      el.seek.value = "0";
      el.seek.style.setProperty("--showcase-progress", "0%");
    }
    setText(el.timeCurrent, "00:00");
  }

  function selectVideo(id, options) {
    var opts = options || {};
    var item = state.byId[id];
    if (!item) return false;

    var changed = state.currentId !== id;
    state.currentId = id;
    if (changed) state.countedFor = "";
    state.autoplayBlocked = false;

    updateNowPanel(item);
    updatePoster(item);
    updateCardStates();
    updatePlaysLabels();
    updateControlsAvailability(item);
    updateNote();
    updateBigplayLabel();

    if (hasSource(item)) {
      if (changed) applySource(item);
      if (opts.autoplay) {
        if (opts.gesture) startPlayback(true);
        else if (canAutoPlay()) startPlayback(false);
      }
    } else {
      clearSource();
      setFrameState("placeholder");
      setFallback("placeholder");
    }

    if (opts.scroll) scrollTheater();
    if (opts.focus && el.frame && el.frame.focus) {
      try {
        el.frame.focus({ preventScroll: true });
      } catch (err) {
        el.frame.focus();
      }
    }

    if (changed) {
      announce((hasSource(item) ? "已切换视频：" : "当前为占位封面：") + item.title);
    }
    return true;
  }

  function scrollTheater() {
    if (!el.theater) return;
    var rect = el.theater.getBoundingClientRect();
    var safeTop = 120;
    if (rect.top >= safeTop && rect.bottom <= window.innerHeight) return;
    try {
      el.theater.scrollIntoView({ behavior: state.reduced ? "auto" : "smooth", block: "start" });
    } catch (err) {
      el.theater.scrollIntoView();
    }
  }

  

  function startPlayback(fromGesture) {
    var item = currentVideo();
    if (!video || !hasSource(item)) return;
    state.userPaused = false;
    state.autoplayBlocked = false;
    hideHint();
    var promise;
    try {
      promise = video.play();
    } catch (err) {
      handlePlayError(err);
      return;
    }
    if (promise && typeof promise.then === "function") {
      promise.catch(function (err2) {
        handlePlayError(err2);
      });
    }
  }

  function handlePlayError(err) {
    if (!err || err.name === "AbortError") return;
    
    if (video && video.error) return;
    state.autoplayBlocked = true;
    updatePlayUI(false);
    updateBigplayLabel();
    updateNote();
    showHint("浏览器阻止了自动播放，点击「播放」继续（默认静音）。", true);
  }

  function pausePlayback(manual) {
    if (manual) state.userPaused = true;
    if (!video) return;
    try {
      video.pause();
    } catch (err) {
      /* noop */
    }
  }

  function togglePlayback() {
    var item = currentVideo();
    if (!video || !hasSource(item)) return;
    if (video.paused || video.ended) startPlayback(true);
    else pausePlayback(true);
  }

  function toggleMute() {
    if (!video || !hasSource(currentVideo())) return;
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 0.8;
    updateMuteUI();
    announce(video.muted ? "已静音" : "已开启声音");
  }

  function seekBy(seconds) {
    if (!video || !hasSource(currentVideo())) return;
    var duration = state.duration || video.duration || 0;
    if (!isFinite(duration) || duration <= 0) return;
    video.currentTime = clamp((video.currentTime || 0) + seconds, 0, duration);
  }

  function syncTime() {
    if (!video) return;
    var current = video.currentTime || 0;
    var duration = state.duration || video.duration || 0;
    setText(el.timeCurrent, fmtClock(current));
    if (isFinite(duration) && duration > 0) {
      if (el.seek) {
        el.seek.value = String(current);
        el.seek.style.setProperty("--showcase-progress", clamp((current / duration) * 100, 0, 100) + "%");
      }
    }
  }

  function markLoaded() {
    if (!hasSource(currentVideo())) return;
    state.loaded = true;
    setFrameState(video.paused ? "paused" : "playing");
  }

  function handleVideoError() {
    if (!video || !video.getAttribute("src")) return;
    state.loaded = false;
    state.autoplayBlocked = false;
    hideHint();
    if (el.frame) el.frame.classList.remove("is-started");
    setFrameState("error");
    setFallback("error");
    updatePlayUI(false);
    updateNote();
    if (el.play) el.play.disabled = true;
    if (el.seek) el.seek.disabled = true;
    announce("视频暂不可用：" + (currentVideo() ? currentVideo().title : ""));
  }

  function countPlay() {
    var item = currentVideo();
    if (!item) return;
    if (state.countedFor === item.id) return;
    state.countedFor = item.id;
    state.plays[item.id] = playsCount(item.id) + 1;
    persistPlays();
    updatePlaysLabels();
  }

  function showHint(message, withAction) {
    if (!el.hint) return;
    setText(el.hintText, message);
    if (el.hintAction) el.hintAction.hidden = !withAction;
    el.hint.hidden = false;
  }

  function hideHint() {
    if (el.hint) el.hint.hidden = true;
  }

  

  function observeStage() {
    if (!el.frame) return;
    if (!("IntersectionObserver" in window)) {
      state.inView = true;
      maybeAutoPlay();
      return;
    }
    stageObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.target !== el.frame) return;
          var visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
          state.inView = visible;
          if (visible) {
            maybeAutoPlay();
          } else if (video && !video.paused) {
            
            try {
              video.pause();
            } catch (err) {
              /* noop */
            }
          }
        });
      },
      { threshold: [0, 0.2, 0.5] }
    );
    stageObserver.observe(el.frame);
  }

  function maybeAutoPlay() {
    if (canAutoPlay()) startPlayback(false);
    updateNote();
    updateBigplayLabel();
  }

  function handleVisibility() {
    var hidden = document.visibilityState === "hidden" || document.hidden === true;
    if (hidden) {
      state.pageHidden = true;
      if (video && !video.paused) {
        state.resumeOnShow = true;
        try {
          video.pause();
        } catch (err) {
          /* noop */
        }
      }
    } else {
      state.pageHidden = false;
      if (state.resumeOnShow && !state.userPaused && state.inView && !state.autoplayBlocked) {
        if (canAutoPlay()) startPlayback(false);
      }
      state.resumeOnShow = false;
    }
    updateNote();
  }

  

  function bindVideoEvents() {
    if (!video) return;

    on(video, "loadedmetadata", function () {
      var duration = video.duration;
      if (isFinite(duration) && duration > 0) {
        state.duration = duration;
        if (el.seek) el.seek.max = String(duration);
        setText(el.timeTotal, fmtClock(duration));
        setText(el.nowDuration, fmtClock(duration));
        setText(el.frameDuration, fmtClock(duration));
      }
    });

    on(video, "loadeddata", markLoaded);
    on(video, "canplay", markLoaded);

    on(video, "playing", function () {
      markLoaded();
      if (el.frame) el.frame.classList.add("is-started");
      setFrameState("playing");
      updatePlayUI(true);
      updateMuteUI();
      hideHint();
      countPlay();
    });

    on(video, "pause", function () {
      updatePlayUI(false);
      if (state.loaded && hasSource(currentVideo())) setFrameState("paused");
    });

    on(video, "waiting", function () {
      if (hasSource(currentVideo())) setFrameState("loading");
    });

    on(video, "timeupdate", syncTime);
    on(video, "seeked", syncTime);
    on(video, "volumechange", updateMuteUI);
    on(video, "error", handleVideoError);
  }

  function bindStaticEvents() {
    on(el.play, "click", togglePlayback);
    on(el.bigplay, "click", togglePlayback);
    on(el.mute, "click", toggleMute);
    on(el.retry, "click", retrySource);
    on(el.hintAction, "click", togglePlayback);

    on(el.seek, "input", function () {
      if (!video || !hasSource(currentVideo())) return;
      var duration = state.duration || video.duration || 0;
      if (!isFinite(duration) || duration <= 0) return;
      var value = Number(el.seek.value);
      if (!isFinite(value)) return;
      video.currentTime = clamp(value, 0, duration);
      el.seek.style.setProperty("--showcase-progress", clamp((value / duration) * 100, 0, 100) + "%");
      setText(el.timeCurrent, fmtClock(value));
    });

    on(el.frame, "click", function (event) {
      if (!video || !hasSource(currentVideo())) return;
      if (closestMatch(event.target, "button, a, input, label")) return;
      togglePlayback();
    });

    on(el.player, "keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (closestMatch(event.target, "button, input, textarea, select, a")) return;
      var key = event.key;
      if (key === " " || key === "Spacebar" || event.code === "Space" || key === "k" || key === "K") {
        event.preventDefault();
        togglePlayback();
        return;
      }
      if (key === "m" || key === "M") {
        event.preventDefault();
        toggleMute();
        return;
      }
      if (key === "ArrowLeft") {
        event.preventDefault();
        seekBy(-5);
        return;
      }
      if (key === "ArrowRight") {
        event.preventDefault();
        seekBy(5);
      }
    });

    on(el.filters, "click", function (event) {
      var button = closestMatch(event.target, "[data-filter]");
      if (!button) return;
      var key = button.getAttribute("data-filter");
      if (!key || key === state.filter) return;
      state.filter = key;
      renderFilters();
      applyFilterVisibility();
    });

    on(el.poster, "load", function () {
      if (el.frame) el.frame.classList.remove("is-poster-missing");
      el.poster.hidden = false;
    });

    on(el.poster, "error", function () {
      if (el.frame) el.frame.classList.add("is-poster-missing");
      el.poster.hidden = true;
    });

    on(document, "visibilitychange", handleVisibility);

    var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    var onReduceChange = function () {
      computePolicy();
      updateNote();
      updateBigplayLabel();
      if (state.reduced && video && !video.paused) {
        try {
          video.pause();
        } catch (err) {
          /* noop */
        }
      }
    };
    if (mqReduce) {
      if (mqReduce.addEventListener) mqReduce.addEventListener("change", onReduceChange);
      else if (mqReduce.addListener) mqReduce.addListener(onReduceChange);
    }

    var mqNarrow = window.matchMedia ? window.matchMedia("(max-width: 720px)") : null;
    if (mqNarrow) {
      var onNarrowChange = function () {
        computePolicy();
        updateNote();
        updateBigplayLabel();
      };
      if (mqNarrow.addEventListener) mqNarrow.addEventListener("change", onNarrowChange);
      else if (mqNarrow.addListener) mqNarrow.addListener(onNarrowChange);
    }

    var conn = navigator.connection || navigator.webkitConnection || navigator.mozConnection || null;
    if (conn && conn.addEventListener) {
      conn.addEventListener("change", function () {
        computePolicy();
        updateNote();
        updateBigplayLabel();
      });
    }
  }

  function retrySource() {
    var item = currentVideo();
    if (!item || !hasSource(item)) return;
    setFallback("");
    setFrameState("loading");
    if (el.retry) el.retry.hidden = true;
    if (el.play) el.play.disabled = false;
    if (el.seek) el.seek.disabled = false;
    try {
      video.load();
    } catch (err) {
      /* noop */
    }
    updateNote();
    announce("正在重新加载视频：" + item.title);
  }

  

  function showEmptyState() {
    if (el.theaterSection) el.theaterSection.hidden = true;
    if (el.gridSection) el.gridSection.hidden = true;
    if (el.guideSection) el.guideSection.hidden = true;
    if (el.emptySection) el.emptySection.hidden = false;
    state.currentId = "";
    clearSource();
    updateCountNote();
    announce("暂无可播放的视频");
  }

  function hideEmptyState() {
    if (el.theaterSection) el.theaterSection.hidden = false;
    if (el.gridSection) el.gridSection.hidden = false;
    if (el.guideSection) el.guideSection.hidden = false;
    if (el.emptySection) el.emptySection.hidden = true;
  }

  function renderAll() {
    updateHeroFacts();
    renderFilters();
    if (!state.videos.length) {
      showEmptyState();
      return;
    }
    hideEmptyState();
    renderGrid();
    updatePlaysLabels();
    var id = state.currentId && state.byId[state.currentId] ? state.currentId : pickInitialId();
    selectVideo(id, { autoplay: false });
  }

  function applyVideos(list) {
    var normalized = [];
    var seen = {};
    (Array.isArray(list) ? list : []).forEach(function (item, index) {
      var model = normalizeVideo(item, index);
      if (!model || seen[model.id]) return;
      seen[model.id] = true;
      normalized.push(model);
    });
    state.videos = normalized;
    state.byId = {};
    normalized.forEach(function (item) {
      state.byId[item.id] = item;
    });
    state.currentId = "";
    renderAll();
  }

  function init() {
    cacheDom();
    if (!el.frame || !video) return;

    video.muted = true;
    bindVideoEvents();
    bindStaticEvents();
    computePolicy();
    loadData();
    renderAll();
    observeStage();
    handleVisibility();
    updateMuteUI();
    updateBigplayLabel();
    state.ready = true;

    try {
      document.documentElement.setAttribute("data-showcase-ready", "1");
    } catch (err) {
      /* noop */
    }

    window.TZCCShowcase.ready = true;
  }

  

  function snapshot() {
    return {
      ready: state.ready,
      currentId: state.currentId,
      currentTitle: currentVideo() ? currentVideo().title : "",
      hasSource: hasSource(currentVideo()),
      frameState: el.frame ? el.frame.getAttribute("data-state") : "",
      paused: video ? video.paused : null,
      muted: video ? video.muted : null,
      readyState: video ? video.readyState : null,
      preload: video ? video.getAttribute("preload") : "",
      videoCount: document.querySelectorAll("video").length,
      inView: state.inView,
      pageHidden: state.pageHidden,
      userPaused: state.userPaused,
      reducedMotion: state.reduced,
      narrow: state.narrow,
      dataConstrained: state.constrained,
      connectionKnown: state.connectionKnown,
      autoplayBlocked: state.autoplayBlocked,
      filter: state.filter,
      duration: state.duration,
      videos: state.videos.length,
      uploaded: state.videos.filter(hasSource).length,
      plays: state.plays
    };
  }

  window.TZCCShowcase = {
    version: "1.0.0",
    ready: false,
    storageKey: STORE_KEY,
    labels: CATEGORY_LABELS,
    getVideos: function () {
      return state.videos.slice();
    },
    getState: function () {
      return snapshot();
    },
    debug: function () {
      return snapshot();
    },
    select: function (id) {
      return selectVideo(String(id), { autoplay: true, scroll: true });
    },
    play: function () {
      startPlayback(true);
    },
    pause: function () {
      pausePlayback(true);
    },
    setFilter: function (key) {
      if (key !== "all" && !CATEGORY_LABELS[key]) return false;
      state.filter = key;
      renderFilters();
      applyFilterVisibility();
      return true;
    },
    setVideos: function (list, options) {
      var opts = options || {};
      if (opts.persist === false) {
        applyVideos(list);
        return true;
      }
      var store = storeRead();
      store.videos = Array.isArray(list) ? list : [];
      if (opts.replace === false) delete store.replace;
      else store.replace = true;
      store.savedAt = new Date().toISOString();
      storeWrite(store);
      try {
        window.location.reload();
      } catch (err) {
        /* noop */
      }
      return true;
    },
    clearOverride: function () {
      try {
        window.localStorage.removeItem(STORE_KEY);
      } catch (err) {
        /* noop */
      }
      try {
        window.location.reload();
      } catch (err2) {
        /* noop */
      }
      return true;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
