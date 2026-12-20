










































(function () {
  "use strict";

  

  var VERSION = "1.2.0";

  var OVERRIDE_KEY = "winner.ads.v1";
  var CLOSED_KEY = "winner.ads.closed.v1";
  var STATS_KEY = "winner.ads.stats.v1";

  var PAGES_API = "/api/pages";
  var ADS_API = "/api/ads";
  var IMPRESSION_API = "/api/ads/impression";
  var CLICK_API = "/api/ads/click";

  var DEFAULT_ROTATE_MS = 8000;
  var DEFAULT_CLOSE_DAYS = 7;
  var DAY_MS = 86400000;

  
  var SLOTS = {
    "home-hero": { max: 3, carousel: true },
    "home-mid": { max: 1 },
    "sidebar": { max: 1 },
    "article-bottom": { max: 1 },
    "race-header": { max: 12, marquee: true }
  };

  var ARROW_PATH = "M3 8h9M8.5 4.5 12 8l-3.5 3.5";
  var CLOSE_PATH = "M4 4l8 8M12 4l-8 8";

  









  var LOGO_SIZES = { sm: 56, md: 88, lg: 120 };
  var LOGO_WIDE_MAX = 260;
  var LOGO_WIDE_MIN_H = 56;
  var LOGO_DIM_MIN = 24;
  var LOGO_DIM_MAX = 320;
  var LOGO_MOBILE_MAX = 72;
  
  var LOGO_SLOT_CAP = {
    "home-hero": 144,
    "home-mid": 56,
    "sidebar": 96,
    "article-bottom": 104,
    "race-header": 48
  };
  
  var LOGO_SLOT_GROW = { "home-hero": 160, "article-bottom": 120 };
  var LOGO_SIZE_LABEL = { sm: "小", md: "中", lg: "大", wide: "宽版" };

  function logoPreset(value) {
    var key = trim(value).toLowerCase();
    if (Object.prototype.hasOwnProperty.call(LOGO_SIZES, key) || key === "wide") return key;
    return "md";
  }

  function logoDim(value) {
    var n = Math.round(Number(value));
    if (!isFinite(n) || n <= 0) return 0;
    return Math.max(LOGO_DIM_MIN, Math.min(LOGO_DIM_MAX, n));
  }

  

  function logoMetrics(item, slotKey) {
    var mobile = !!(mqMobile && mqMobile.matches);
    var preset = logoPreset(item && item.logoSize);
    var customW = logoDim(item && item.logoWidth);
    var customH = logoDim(item && item.logoHeight);
    var cap = LOGO_SLOT_CAP[slotKey] || 56;
    if (mobile) cap = Math.min(cap, LOGO_MOBILE_MAX);

    


    var mode = preset;
    if (mode === "wide") {
      if (mobile || slotKey === "sidebar") mode = "md";
      else if (slotKey === "home-mid" || slotKey === "race-header") mode = "sm";
    } else if (!LOGO_SLOT_GROW[slotKey] && LOGO_SIZES[mode] > cap) {
      mode = "sm";
      ["md", "lg"].forEach(function (key) {
        if (LOGO_SIZES[key] <= cap && LOGO_SIZES[key] > LOGO_SIZES[mode]) mode = key;
      });
    }

    var wide = mode === "wide";
    var height = customH || (wide ? 0 : LOGO_SIZES[mode]);
    if (!wide && !customH) height = Math.min(LOGO_SIZES[mode], cap);
    if (customH) height = Math.min(customH, cap);
    if (mobile && height) height = Math.min(height, LOGO_MOBILE_MAX);

    var width = customW || (wide ? LOGO_WIDE_MAX : height);
    if (!wide && !customW) width = height;
    if (wide && !customW) width = Math.min(LOGO_WIDE_MAX, LOGO_DIM_MAX);

    return {
      preset: preset,
      mode: mode,
      wide: wide,
      width: width,
      height: height,
      minHeight: wide ? Math.max(LOGO_WIDE_MIN_H, height || 0) : height,
      cap: cap,
      growMax: LOGO_SLOT_GROW[slotKey] || 0,
      mobile: mobile,
      label: LOGO_SIZE_LABEL[mode],
      custom: !!(customW || customH)
    };
  }

  
  function applyLogoPlan(tile, plan) {
    if (!tile || !plan) return;
    tile.classList.toggle("is-wide", !!plan.wide);
    tile.setAttribute("data-logo-size", plan.mode);
    tile.setAttribute("data-logo-preset", plan.preset);
    tile.style.setProperty("--tz-ad-logo-w", plan.width + "px");
    if (plan.height) tile.style.setProperty("--tz-ad-logo-h", plan.height + "px");
    else tile.style.removeProperty("--tz-ad-logo-h");
    tile.style.setProperty("--tz-ad-logo-min-h", (plan.minHeight || 0) + "px");
    tile.style.setProperty("--tz-ad-logo-max-h", plan.cap + "px");
  }

  
  function refit(tile) {
    var section = tile && tile.closest ? tile.closest(".tz-ad") : null;
    if (!section) return;
    var slotKey = section.getAttribute("data-ad-slot");
    if (!slotKey) return;
    window.requestAnimationFrame(function () {
      fitSection(section, slotKey);
    });
  }

  

  function fitSection(section, slotKey) {
    var max = LOGO_SLOT_GROW[slotKey];
    if (!max || !section) return;
    if (!section.__tzAdBaseH) {
      section.__tzAdBaseH = Math.round(section.getBoundingClientRect().height) || 0;
    }
    var base = section.__tzAdBaseH;
    if (!base) return;
    var need = base;
    each(section.querySelectorAll(".tz-ad-tile"), function (tile) {
      var h = Math.round(tile.getBoundingClientRect().height);
      if (h && h + 12 > need) need = h + 12;
    });
    need = Math.min(need, max);
    if (need > base) {
      section.style.height = need + "px";
      section.setAttribute("data-ad-height", String(need));
      section.setAttribute("data-ad-base-height", String(base));
    } else {
      section.style.removeProperty("height");
      section.removeAttribute("data-ad-height");
    }
  }

  
  var config = {
    source: "auto",       /* auto | override | sponsors | none */
    logoOnDark: "auto",   
    telemetry: true,
    closable: true,
    closeTtlDays: DEFAULT_CLOSE_DAYS,
    rotateMs: DEFAULT_ROTATE_MS
  };

  (function mergeConfig() {
    var ext = window.TZCC_ADS_CONFIG;
    if (!ext || typeof ext !== "object") return;
    Object.keys(config).forEach(function (key) {
      if (ext[key] !== undefined && ext[key] !== null) config[key] = ext[key];
    });
  })();

  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var mqMobile = window.matchMedia ? window.matchMedia("(max-width: 640px)") : null;

  

  function each(list, fn) {
    Array.prototype.forEach.call(list || [], fn);
  }

  function trim(value) {
    return value == null ? "" : String(value).trim();
  }

  function el(tag, props, children) {
    var node = document.createElement(tag);
    if (props) {
      Object.keys(props).forEach(function (name) {
        var value = props[name];
        if (value === undefined || value === null) return;
        if (name === "class") {
          node.className = value;
        } else if (name === "text") {
          node.textContent = value;
        } else if (name === "attrs") {
          Object.keys(value).forEach(function (attr) {
            if (value[attr] !== undefined && value[attr] !== null) {
              node.setAttribute(attr, value[attr]);
            }
          });
        } else {
          node.setAttribute(name, value);
        }
      });
    }
    each(children, function (child) {
      if (child) node.appendChild(child);
    });
    return node;
  }

  function dispatch(name, detail) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail: detail }));
    } catch (err) {
      
    }
  }

  function readJSON(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function readMap(key) {
    var data = readJSON(key);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  }

  function slug(text) {
    var out = trim(text)
      .toLowerCase()
      .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 21);
    return out || "ad";
  }

  
  function safeHref(value) {
    var url = trim(value);
    if (!url) return "";
    if (/^(javascript|data|vbscript):/i.test(url)) return "";
    if (/^https?:\/\//i.test(url)) return url;
    if (/^\/\//.test(url)) return "https:" + url;
    if (/^(mailto:|tel:)/i.test(url)) return url;
    if (/^\//.test(url)) return url;
    if (/^[^:\s]+$/.test(url)) return url;
    return "";
  }

  function safeSrc(value) {
    var url = trim(value);
    if (!url) return "";
    if (/^(javascript|vbscript):/i.test(url)) return "";
    if (/^data:image\//i.test(url)) return url;
    if (/^https?:\/\//i.test(url)) return url;
    if (/^\//.test(url)) return url;
    if (/^[^:\s]+$/.test(url)) return url;
    return "";
  }

  function safeColor(value) {
    var color = trim(value);
    if (!color) return "";
    if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(color)) return color;
    if (/^rgba?\([\d\s.,%]{5,40}\)$/i.test(color)) return color;
    return "";
  }

  
  function luminance(color) {
    var hex = trim(color).replace("#", "");
    if (hex.length === 3 || hex.length === 4) {
      hex = hex.slice(0, 3).split("").map(function (ch) {
        return ch + ch;
      }).join("");
    }
    if (hex.length !== 6) return 0;
    var rgb = [0, 2, 4].map(function (i) {
      return parseInt(hex.slice(i, i + 2), 16) / 255;
    });
    if (rgb.some(function (c) { return isNaN(c); })) return 0;
    var lin = rgb.map(function (c) {
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }

  function inkOn(color) {
    return luminance(color) > 0.42 ? "#0b0d11" : "#f4efe3";
  }

  function monogram(brand) {
    var text = trim(brand);
    if (!text) return "AD";
    var parts = text.split(/[\s_·|/\\-]+/).filter(Boolean);
    if (parts.length > 1) {
      var initials = parts.map(function (part) {
        return part.charAt(0);
      }).join("");
      if (/^[A-Za-z0-9]+$/.test(initials)) return initials.toUpperCase().slice(0, 3);
    }
    if (/^[A-Za-z0-9]/.test(text)) {
      var hit = text.match(/^[A-Za-z0-9]{2,3}/);
      return (hit ? hit[0] : text.slice(0, 2)).toUpperCase();
    }
    return text.slice(0, 2);
  }

  function iconSvg(path, size) {
    var holder = el("span", { class: "tz-ad-icon" });
    holder.innerHTML =
      '<svg viewBox="0 0 16 16" width="' + size + '" height="' + size +
      '" aria-hidden="true" focusable="false"><path d="' + path +
      '" fill="none" stroke="currentColor" stroke-width="1.6" ' +
      'stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return holder.firstChild;
  }

  

  function isActive(item) {
    var now = Date.now();
    if (item.startAt) {
      var start = Date.parse(item.startAt);
      if (!isNaN(start) && now < start) return false;
    }
    if (item.endAt) {
      var end = Date.parse(item.endAt);
      if (!isNaN(end) && now > end) return false;
    }
    return true;
  }

  function normalizeCreative(raw, slotKey, index) {
    if (!raw || typeof raw !== "object") return null;
    
    var brand = trim(raw.brand || raw.name || raw.title);
    var url = safeHref(raw.url || raw.href || raw.link) || "about.html#partners";
    if (!brand) return null;
    var logo = safeSrc(raw.logo);
    var image = safeSrc(raw.image || raw.creative || raw.banner);
    return {
      id: trim(raw.id) || (slotKey + "-" + index + "-" + slug(brand)),
      brand: brand,
      title: trim(raw.title) || brand,
      sub: trim(raw.sub || raw.desc || raw.description),
      cta: trim(raw.cta) || "了解详情",
      url: url,
      logo: logo,
      
      logoSize: logoPreset(raw.logoSize),
      logoWidth: logoDim(raw.logoWidth),
      logoHeight: logoDim(raw.logoHeight),
      image: image,
      imageAlt: trim(raw.imageAlt) || (brand + " 广告"),
      

      bgColor: safeColor(raw.bgColor),
      size: trim(raw.size),
      tone: trim(raw.tone),
      weight: Number(raw.weight) || 0,
      startAt: trim(raw.startAt),
      endAt: trim(raw.endAt)
    };
  }

  function sponsorsToItems(slotKey, sponsors, limit) {
    var items = [];
    each(Array.isArray(sponsors) ? sponsors : [], function (sponsor) {
      if (!sponsor || typeof sponsor !== "object" || !trim(sponsor.name)) return;
      items.push(normalizeCreative({
        id: "sp-" + slug(sponsor.name),
        brand: sponsor.name,
        title: sponsor.name,
        sub: sponsor.sub,
        url: sponsor.url || "about.html#partners",
        logo: sponsor.logo,
        logoSize: sponsor.logoSize,
        logoWidth: sponsor.logoWidth,
        logoHeight: sponsor.logoHeight,
        bgColor: sponsor.bgColor
      }, slotKey, items.length));
    });
    return items.filter(function (item) {
      return item && isActive(item);
    }).slice(0, limit);
  }

  function sortItems(items) {
    return items.map(function (item, index) {
      item.__order = index;
      return item;
    }).sort(function (a, b) {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return a.__order - b.__order;
    });
  }

  

  var overrideCache = null;
  var overrideDirty = true;
  var sponsorsCache = null;
  var sponsorsPromise = null;
  var adsPromise = null;

  function readOverride() {
    if (!overrideDirty && overrideCache) return overrideCache;
    var data = readJSON(OVERRIDE_KEY);
    var slots = {};
    if (data && typeof data === "object" && !Array.isArray(data)) {
      var source = data.slots && typeof data.slots === "object" ? data.slots : data;
      Object.keys(SLOTS).forEach(function (key) {
        if (Array.isArray(source[key])) slots[key] = source[key];
      });
    }
    overrideCache = {
      slots: slots,
      sponsors: data && Array.isArray(data.sponsors) ? data.sponsors : null
    };
    overrideDirty = false;
    return overrideCache;
  }

  function getSponsorsSync() {
    if (sponsorsCache) return sponsorsCache;
    var store = window.TZCCPageContentStore;
    if (store && typeof store.load === "function") {
      try {
        var content = store.load();
        if (content && Array.isArray(content.sponsors)) {
          sponsorsCache = content.sponsors;
          return sponsorsCache;
        }
      } catch (err) {
        
      }
    }
    return null;
  }

  function fetchSponsors() {
    if (sponsorsPromise) return sponsorsPromise;
    if (typeof window.fetch !== "function") return Promise.reject(new Error("no-fetch"));
    sponsorsPromise = window.fetch(PAGES_API, {
      cache: "no-store",
      credentials: "same-origin"
    }).then(function (response) {
      if (!response.ok) throw new Error("pages-http-" + response.status);
      return response.json();
    }).then(function (pages) {
      sponsorsCache = pages && Array.isArray(pages.sponsors) ? pages.sponsors : [];
      return sponsorsCache;
    });
    return sponsorsPromise;
  }

  

  function fetchAds() {
    if (adsPromise) return adsPromise;
    if (typeof window.fetch !== "function") return Promise.reject(new Error("no-fetch"));
    adsPromise = window.fetch(
      ADS_API + "?slots=" + encodeURIComponent(Object.keys(SLOTS).join(",")),
      { cache: "no-store", credentials: "same-origin" }
    ).then(function (response) {
      if (!response.ok) throw new Error("ads-http-" + response.status);
      return response.json();
    }).then(function (data) {
      var map = {};
      Object.keys(SLOTS).forEach(function (key) {
        var list = data && data.slots && Array.isArray(data.slots[key]) ? data.slots[key] : [];
        map[key] = sortItems(list
          .map(function (raw, index) { return normalizeCreative(raw, key, index); })
          .filter(function (item) { return item && isActive(item); }))
          .slice(0, SLOTS[key].max);
      });
      return map;
    });
    return adsPromise;
  }

  
  function loadItems(slotKey) {
    var limit = SLOTS[slotKey].max;
    var fromSponsors = function () {
      return fetchSponsors().then(function (sponsors) {
        var list = readOverride().sponsors || sponsors;
        return sponsorsToItems(slotKey, list, limit);
      }).catch(function () {
        return [];
      });
    };
    if (config.source === "sponsors") return fromSponsors();
    return fetchAds().then(function (map) {
      var items = map[slotKey] || [];
      
      if (items.length) return items;
      return fromSponsors();
    }).catch(fromSponsors);
  }

  
  function resolve(slotKey) {
    var slot = SLOTS[slotKey];
    var override = readOverride();
    var source = config.source;

    if (source === "none") return { items: [], ready: true };

    
    if (source !== "sponsors" && Object.prototype.hasOwnProperty.call(override.slots, slotKey)) {
      var items = override.slots[slotKey]
        .map(function (raw, index) { return normalizeCreative(raw, slotKey, index); })
        .filter(function (item) { return item && isActive(item); });
      return { items: sortItems(items).slice(0, slot.max), ready: true };
    }

    if (source === "override") return { items: [], ready: true };

    
    if (source === "auto" || source === "api") return { items: [], ready: false };

    var sponsors = override.sponsors || getSponsorsSync();
    if (sponsors) {
      return { items: sponsorsToItems(slotKey, sponsors, slot.max), ready: true };
    }
    return { items: [], ready: false };
  }

  

  function readClosed() {
    return readMap(CLOSED_KEY);
  }

  function closedUntil(slotKey) {
    var map = readMap(CLOSED_KEY);
    var until = Number(map[slotKey]) || 0;
    if (!until) return 0;
    if (until <= Date.now()) {
      delete map[slotKey];
      writeJSON(CLOSED_KEY, map);
      return 0;
    }
    return until;
  }

  function isClosed(slotKey) {
    return closedUntil(slotKey) > 0;
  }

  function setClosed(slotKey) {
    var map = readMap(CLOSED_KEY);
    var days = Math.max(1, Number(config.closeTtlDays) || DEFAULT_CLOSE_DAYS);
    var until = Date.now() + days * DAY_MS;
    map[slotKey] = until;
    writeJSON(CLOSED_KEY, map);
    return until;
  }

  function clearClosed(slotKey) {
    var map = readMap(CLOSED_KEY);
    if (slotKey) delete map[slotKey];
    else map = {};
    writeJSON(CLOSED_KEY, map);
  }

  function readStats() {
    return readMap(STATS_KEY);
  }

  function bumpStat(type, slotKey) {
    var stats = readStats();
    var row = stats[slotKey] && typeof stats[slotKey] === "object"
      ? stats[slotKey]
      : { impressions: 0, clicks: 0 };
    var field = type === "click" ? "clicks" : "impressions";
    row[field] = (Number(row[field]) || 0) + 1;
    row.updatedAt = Date.now();
    stats[slotKey] = row;
    writeJSON(STATS_KEY, stats);
    return row;
  }

  

  var apiState = "unknown"; /* unknown | ok | missing */
  var impressed = {};

  function markApiMissing() {
    if (apiState === "missing") return;
    apiState = "missing";
    document.documentElement.setAttribute("data-ads-api", "missing");
    dispatch("tzcc:ads-api", { state: "missing" });
  }

  function postTelemetry(type, payload) {
    if (!config.telemetry || typeof window.fetch !== "function") return Promise.resolve(false);
    if (apiState === "missing") return Promise.resolve(false);
    var url = type === "click" ? CLICK_API : IMPRESSION_API;
    return window.fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      credentials: "same-origin",
      keepalive: true
    }).then(function (response) {
      if (response.ok) {
        if (apiState !== "ok") {
          apiState = "ok";
          document.documentElement.setAttribute("data-ads-api", "ok");
        }
        return true;
      }
      if (response.status === 404 || response.status === 405 || response.status === 501) {
        markApiMissing();
      }
      return false;
    }).catch(function () {
      return false;
    });
  }

  function track(type, slotKey, adId) {
    if (!adId) return;
    var payload = {
      type: type,
      slot: slotKey,
      adId: adId,
      ts: Date.now(),
      path: window.location.pathname + window.location.search,
      viewport: window.innerWidth
    };
    if (!config.telemetry || apiState === "missing") {
      bumpStat(type, slotKey);
      dispatch("tzcc:ads-telemetry", { type: type, slot: slotKey, adId: adId, storage: "local" });
      return;
    }
    postTelemetry(type, payload).then(function (ok) {
      if (!ok) {
        bumpStat(type, slotKey);
        dispatch("tzcc:ads-telemetry", { type: type, slot: slotKey, adId: adId, storage: "local" });
      } else {
        dispatch("tzcc:ads-telemetry", { type: type, slot: slotKey, adId: adId, storage: "api" });
      }
    });
  }

  function fireImpression(slotKey, item) {
    if (!item) return;
    var key = slotKey + "|" + item.id;
    if (impressed[key]) return;
    impressed[key] = true;
    track("impression", slotKey, item.id);
  }

  

  function cardBase(item, className) {
    return el("a", {
      class: className,
      href: item.url,
      target: "_blank",
      rel: "noopener noreferrer sponsored nofollow",
      "data-ad-id": item.id,
      "aria-label": item.brand + "：" + item.title + "（广告，新标签打开）"
    });
  }

  




  function logoPlateMode(item) {
    var mode = config.logoOnDark;
    if (mode === "raw" || mode === "light") return mode;
    if (!item.bgColor) return "light";
    return luminance(item.bgColor) > 0.8 ? "light" : "raw";
  }

  

  var whiteBackdropCache = {};

  function probeWhiteBackdrop(img, done) {
    var src = img.currentSrc || img.src || "";
    if (!src) {
      done(false);
      return;
    }
    if (Object.prototype.hasOwnProperty.call(whiteBackdropCache, src)) {
      done(whiteBackdropCache[src]);
      return;
    }
    var finish = function (result) {
      whiteBackdropCache[src] = result;
      done(result);
    };
    try {
      if (!img.naturalWidth || !img.naturalHeight) {
        finish(false);
        return;
      }
      var size = 48;
      var canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      var ctx = canvas.getContext("2d");
      if (!ctx) {
        finish(false);
        return;
      }
      ctx.drawImage(img, 0, 0, size, size);
      var data;
      try {
        data = ctx.getImageData(0, 0, size, size).data;
      } catch (err) {
        finish(false);
        return;
      }
      var corners = [0, size - 1, size * (size - 1), size * size - 1];
      var whites = 0;
      corners.forEach(function (cell) {
        var at = cell * 4;
        if (data[at + 3] > 230 && data[at] > 235 && data[at + 1] > 235 && data[at + 2] > 235) whites += 1;
      });
      finish(whites >= 3);
    } catch (err) {
      finish(false);
    }
  }

  function buildTile(item, slotKey) {
    var plate = logoPlateMode(item);
    var baseClass = "tz-ad-tile" + (plate === "light" ? " is-tray" : "");
    var plan = logoMetrics(item, slotKey);

    

    if (!item.logo) {
      var monoPlan = plan.wide
        ? Object.assign({}, plan, {
          wide: false,
          width: Math.min(LOGO_SIZES.md, plan.cap),
          height: Math.min(LOGO_SIZES.md, plan.cap),
          minHeight: Math.min(LOGO_SIZES.md, plan.cap)
        })
        : plan;
      var mono = el("span", { class: baseClass + " is-text" });
      applyLogoPlan(mono, monoPlan);
      if (plate !== "light" && item.bgColor) {
        mono.style.backgroundColor = item.bgColor;
        mono.style.color = inkOn(item.bgColor);
      }
      mono.textContent = monogram(item.brand);
      return mono;
    }

    var box = el("span", { class: baseClass });
    applyLogoPlan(box, plan);
    if (plate !== "light" && item.bgColor) box.style.backgroundColor = item.bgColor;
    var img = el("img", {
      src: item.logo,
      alt: "",
      loading: "lazy",
      decoding: "async"
    });
    var toMonogram = function () {
      if (box.__tzAdMonogram) return;
      box.__tzAdMonogram = true;
      box.classList.remove("is-wide");
      box.classList.add("is-text");
      box.removeAttribute("data-logo-plate");
      if (plate !== "light" && item.bgColor) box.style.color = inkOn(item.bgColor);
      box.textContent = monogram(item.brand);
      
      applyLogoPlan(box, Object.assign({}, plan, {
        wide: false,
        width: Math.min(LOGO_SIZES.md, plan.cap),
        height: Math.min(LOGO_SIZES.md, plan.cap),
        minHeight: Math.min(LOGO_SIZES.md, plan.cap)
      }));
      refit(box);
    };
    var applyRatio = function () {
      var width = img.naturalWidth || 0;
      var height = img.naturalHeight || 0;
      if (!width || !height) return;
      var ratio = width / height;
      

      if (ratio < 0.2 || ratio > (plan.wide ? 12 : 4)) {
        toMonogram();
        return;
      }
      


      if (plan.wide && !plan.height) {
        var wideW = plan.width;
        var wideH = Math.round(wideW / ratio);
        if (wideH > plan.cap) {
          wideH = plan.cap;
          wideW = Math.round(wideH * ratio);
        }
        if (wideH < LOGO_WIDE_MIN_H) wideH = LOGO_WIDE_MIN_H;
        box.style.setProperty("--tz-ad-logo-w", wideW + "px");
        box.style.setProperty("--tz-ad-logo-h", wideH + "px");
        box.style.setProperty("--tz-ad-logo-min-h", wideH + "px");
        box.setAttribute("data-logo-ratio", String(Math.round(ratio * 100) / 100));
      }
      

      probeWhiteBackdrop(img, function (isWhite) {
        if (isWhite && plate !== "raw") box.setAttribute("data-logo-plate", "white");
      });
      refit(box);
    };
    img.addEventListener("error", toMonogram);
    img.addEventListener("load", applyRatio);
    
    if (img.complete && img.naturalWidth) applyRatio();
    box.appendChild(img);
    return box;
  }

  function buildCta(item) {
    var cta = el("span", { class: "tz-ad-cta" });
    cta.appendChild(document.createTextNode(item.cta));
    cta.appendChild(iconSvg(ARROW_PATH, 12));
    return cta;
  }

  function buildBarCard(item, slotKey) {
    var card = cardBase(item, "tz-ad-card");
    card.appendChild(buildTile(item, slotKey));
    card.appendChild(el("span", { class: "tz-ad-copy" }, [
      el("strong", { class: "tz-ad-title", text: item.title }),
      item.sub ? el("span", { class: "tz-ad-sub", text: item.sub }) : null
    ]));
    card.appendChild(buildCta(item));
    return card;
  }

  function buildSidebarCard(item, slotKey) {
    var card = cardBase(item, "tz-ad-card" + (item.image ? " has-media" : ""));
    if (item.image) {
      card.appendChild(el("span", { class: "tz-ad-media" }, [
        el("img", {
          src: item.image,
          alt: item.imageAlt,
          loading: "lazy",
          decoding: "async"
        })
      ]));
    }

    var body = el("span", { class: "tz-ad-side-body" });
    if (item.image) {
      body.appendChild(el("span", { class: "tz-ad-brand is-kicker", text: item.brand }));
    } else {
      body.appendChild(el("span", { class: "tz-ad-side-head" }, [
        buildTile(item, slotKey),
        el("span", { class: "tz-ad-brand", text: item.brand })
      ]));
      body.appendChild(el("span", { class: "tz-ad-divider" }));
    }
    body.appendChild(el("span", { class: "tz-ad-copy" }, [
      el("strong", { class: "tz-ad-title", text: item.title }),
      item.sub && !item.image ? el("span", { class: "tz-ad-sub", text: item.sub }) : null
    ]));
    body.appendChild(buildCta(item));
    card.appendChild(body);
    return card;
  }

  function buildChip(item, slotKey) {
    var chip = cardBase(item, "tz-ad-chip");
    chip.appendChild(buildTile(item, slotKey));
    chip.appendChild(el("span", { class: "tz-ad-chip-name", text: item.brand }));
    return chip;
  }

  function buildTools(slotKey) {
    var tools = el("div", { class: "tz-ad-tools" });
    tools.appendChild(el("span", {
      class: "tz-ad-badge",
      text: "广告",
      attrs: { "aria-hidden": "true" }
    }));
    if (!config.closable) return tools;
    var close = el("button", {
      class: "tz-ad-close",
      type: "button",
      attrs: {
        "data-ad-close": slotKey,
        "aria-label": "关闭此广告位，7 天内不再显示"
      }
    });
    close.appendChild(iconSvg(CLOSE_PATH, 12));
    tools.appendChild(close);
    return tools;
  }

  function rootSection(slotKey) {
    return el("section", {
      class: "tz-ad tz-ad--" + slotKey + " tz-ad-slot--" + slotKey,
      attrs: {
        role: "complementary",
        "aria-label": "赞助商广告",
        "data-ad-slot": slotKey
      }
    });
  }

  function buildBannerZone(slotKey, items, state) {
    var section = rootSection(slotKey);
    var carousel = !!SLOTS[slotKey].carousel && items.length > 1 && !(mqMobile && mqMobile.matches);

    if (!carousel) {
      section.appendChild(buildBarCard(items[0], slotKey));
      return section;
    }

    var viewport = el("div", {
      class: "tz-ad-viewport",
      attrs: {
        role: "group",
        tabindex: "0",
        "aria-roledescription": "轮播",
        "aria-label": "赞助商广告轮播，共 " + items.length + " 张，左右方向键切换",
        "aria-live": "off"
      }
    });
    var slides = items.map(function (item, index) {
      var slide = el("div", {
        class: "tz-ad-slide" + (index === 0 ? " is-active" : ""),
        attrs: {
          "aria-roledescription": "幻灯片",
          "aria-label": "第 " + (index + 1) + " 张，共 " + items.length + " 张"
        }
      });
      slide.appendChild(buildBarCard(item, slotKey));
      viewport.appendChild(slide);
      return slide;
    });

    var dots = el("div", {
      class: "tz-ad-dots",
      attrs: { role: "group", "aria-label": "选择广告" }
    });
    var dotButtons = items.map(function (item, index) {
      var dot = el("button", {
        class: "tz-ad-dot",
        type: "button",
        attrs: {
          "aria-label": "第 " + (index + 1) + " 张：" + item.brand,
          "aria-current": index === 0 ? "true" : "false"
        }
      });
      dots.appendChild(dot);
      return dot;
    });

    var live = el("p", { class: "tz-ad-sr", attrs: { "aria-live": "polite" } });

    var current = 0;
    var paused = false;
    var reduce = !!(mqReduce && mqReduce.matches);

    function rotateMs() {
      return Math.max(3000, Number(config.rotateMs) || DEFAULT_ROTATE_MS);
    }

    function stop() {
      if (state.timer) {
        window.clearInterval(state.timer);
        state.timer = 0;
      }
    }

    function canAuto() {
      return items.length > 1 && !reduce && !paused && !document.hidden &&
        !(mqMobile && mqMobile.matches);
    }

    function start() {
      stop();
      if (!canAuto()) return;
      state.timer = window.setInterval(function () {
        goTo(current + 1, false);
      }, rotateMs());
    }

    function apply(announce) {
      slides.forEach(function (slide, index) {
        var active = index === current;
        if (active) {
          slide.classList.add("is-active");
          slide.removeAttribute("aria-hidden");
          slide.removeAttribute("inert");
        } else {
          slide.classList.remove("is-active");
          slide.setAttribute("aria-hidden", "true");
          slide.setAttribute("inert", "");
        }
        var link = slide.querySelector("a");
        if (link) link.setAttribute("tabindex", active ? "0" : "-1");
      });
      dotButtons.forEach(function (dot, index) {
        dot.setAttribute("aria-current", index === current ? "true" : "false");
      });
      state.index = current;
      if (announce) {
        live.textContent = "第 " + (current + 1) + " 张，共 " + items.length +
          " 张：" + items[current].brand;
      }
      if (state.visible) fireImpression(slotKey, items[current]);
    }

    function goTo(index, manual) {
      if (items.length < 2) return;
      current = (index + items.length) % items.length;
      apply(!!manual);
      if (manual) start();
    }

    viewport.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(current - 1, true);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(current + 1, true);
      }
    });
    dots.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(current - 1, true);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(current + 1, true);
      }
    });
    dotButtons.forEach(function (dot, index) {
      dot.addEventListener("click", function () {
        goTo(index, true);
      });
    });

    section.appendChild(viewport);
    section.appendChild(dots);
    section.appendChild(live);
    apply(false);

    section.addEventListener("mouseenter", function () {
      paused = true;
      stop();
    });
    section.addEventListener("mouseleave", function () {
      paused = false;
      start();
    });
    section.addEventListener("focusin", function () {
      paused = true;
      stop();
    });
    section.addEventListener("focusout", function () {
      window.setTimeout(function () {
        if (!section.contains(document.activeElement)) {
          paused = false;
          start();
        }
      }, 0);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop();
      else start();
    });

    start();
    return section;
  }

  function buildSidebarZone(slotKey, items, state) {
    var item = items[0];
    var section = rootSection(slotKey);
    if (item.size === "160x600") section.classList.add("is-tall");
    section.appendChild(buildSidebarCard(item, slotKey));
    return section;
  }

  function buildMarqueeZone(slotKey, items, state) {
    var section = rootSection(slotKey);
    var viewport = el("div", {
      class: "tz-ad-viewport",
      attrs: {
        role: "group",
        "aria-label": "赞助商广告滚动条，悬停或聚焦时暂停"
      }
    });
    var track = el("div", { class: "tz-ad-track" });
    var group = el("div", { class: "tz-ad-group" });
    items.forEach(function (item) {
      group.appendChild(buildChip(item, slotKey));
    });
    track.appendChild(group);
    viewport.appendChild(track);
    section.appendChild(viewport);

    if (items.length >= 3) {
      

      state.pad = function () {
        var first = track.firstElementChild;
        if (!first) return;
        var groupWidth = first.getBoundingClientRect().width;
        var viewportWidth = viewport.clientWidth;
        if (!groupWidth || !viewportWidth) return;
        var copies = Math.max(1, Math.ceil(viewportWidth / groupWidth));
        for (var i = 1; i < copies; i += 1) {
          track.appendChild(first.cloneNode(true));
        }
        var half = track.children.length;
        for (var j = 0; j < half; j += 1) {
          var clone = track.children[j].cloneNode(true);
          clone.setAttribute("aria-hidden", "true");
          clone.setAttribute("inert", "");
          each(clone.querySelectorAll("a"), function (link) {
            link.setAttribute("tabindex", "-1");
          });
          track.appendChild(clone);
        }
        var total = track.getBoundingClientRect().width;
        var duration = Math.max(24, Math.min(90, Math.round(total / 60)));
        track.style.setProperty("--tz-ad-duration", duration + "s");
      };
    } else {
      track.classList.add("is-static");
    }
    return section;
  }

  

  var observer = null;

  function ensureObserver() {
    if (observer) return observer;
    if (typeof window.IntersectionObserver !== "function") return null;
    observer = new window.IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        var section = entry.target;
        var state = section.__tzAdState;
        if (!state) return;
        state.visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
        if (!state.visible) return;
        if (state.mode === "all") {
          each(state.items, function (item) { fireImpression(state.slot, item); });
        } else {
          fireImpression(state.slot, state.items[state.index]);
        }
      });
    }, { threshold: [0, 0.5, 1] });
    return observer;
  }

  function teardown(host) {
    var section = host.querySelector(".tz-ad");
    if (section) {
      var state = section.__tzAdState;
      if (state && state.timer) window.clearInterval(state.timer);
      if (observer) observer.unobserve(section);
      section.__tzAdState = null;
    }
    host.innerHTML = "";
  }

  function setEmpty(host, reason) {
    teardown(host);
    host.hidden = true;
    host.setAttribute("data-ad-state", reason);
    host.removeAttribute("data-ad-items");
    dispatch("tzcc:ads-empty", {
      slot: host.getAttribute("data-ad-zone"),
      reason: reason
    });
  }

  function paintSkeleton(host, slotKey) {
    teardown(host);
    host.appendChild(el("div", {
      class: "tz-ad-skeleton tz-ad-slot--" + slotKey,
      attrs: { "aria-hidden": "true" }
    }));
    host.hidden = false;
    host.setAttribute("data-ad-state", "loading");
  }

  function paint(host, slotKey, items) {
    if (!items.length) {
      setEmpty(host, "empty");
      return;
    }
    teardown(host);

    var state = {
      slot: slotKey,
      items: items,
      index: 0,
      visible: false,
      timer: 0,
      mode: SLOTS[slotKey].marquee ? "all" : "active"
    };
    var section;
    if (SLOTS[slotKey].marquee) {
      section = buildMarqueeZone(slotKey, items, state);
    } else if (slotKey === "sidebar") {
      section = buildSidebarZone(slotKey, items, state);
    } else {
      section = buildBannerZone(slotKey, items, state);
    }

    var tools = buildTools(slotKey);
    section.appendChild(tools);
    var closeBtn = tools.querySelector("[data-ad-close]");
    if (closeBtn) {
      closeBtn.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        closeZone(host, slotKey);
      });
    }

    section.addEventListener("click", function (event) {
      var link = event.target && event.target.closest
        ? event.target.closest("a[data-ad-id]")
        : null;
      if (!link || !section.contains(link)) return;
      track("click", slotKey, link.getAttribute("data-ad-id"));
    });

    section.__tzAdState = state;
    host.innerHTML = "";
    host.appendChild(section);
    

    fitSection(section, slotKey);
    host.hidden = false;
    host.setAttribute("data-ad-state", "ready");
    host.setAttribute("data-ad-items", String(items.length));

    if (state.pad) state.pad();

    var io = ensureObserver();
    if (io) {
      io.observe(section);
    } else {
      window.setTimeout(function () {
        state.visible = true;
        if (state.mode === "all") {
          each(items, function (item) { fireImpression(slotKey, item); });
        } else {
          fireImpression(slotKey, items[0]);
        }
      }, 600);
    }

    dispatch("tzcc:ads-rendered", { slot: slotKey, items: items.length });
  }

  function mount(host) {
    if (!host || host.nodeType !== 1) return;
    var slotKey = host.getAttribute("data-ad-zone");
    host.classList.add("tz-ad-host");
    if (!slotKey || !SLOTS[slotKey]) {
      if (window.console && slotKey) {
        window.console.warn("[ad-zone] 未知槽位 key：" + slotKey);
      }
      setEmpty(host, "unknown");
      return;
    }

    teardown(host);
    if (host.hasAttribute("data-ad-empty")) {
      setEmpty(host, "empty");
      return;
    }
    if (isClosed(slotKey)) {
      setEmpty(host, "closed");
      return;
    }

    var resolved = resolve(slotKey);
    if (resolved.ready) {
      paint(host, slotKey, resolved.items);
      return;
    }

    paintSkeleton(host, slotKey);
    loadItems(slotKey).then(function (items) {
      if (!host.isConnected) return;
      if (host.getAttribute("data-ad-state") !== "loading") return;
      if (isClosed(slotKey)) {
        setEmpty(host, "closed");
        return;
      }
      paint(host, slotKey, items);
    }).catch(function () {
      if (host.getAttribute("data-ad-state") === "loading") setEmpty(host, "empty");
    });
  }

  function closeZone(host, slotKey) {
    var until = setClosed(slotKey);
    if (host.contains(document.activeElement)) {
      try {
        document.activeElement.blur();
      } catch (err) {
        /* ignore */
      }
    }
    teardown(host);
    host.hidden = true;
    host.setAttribute("data-ad-state", "closed");
    host.removeAttribute("data-ad-items");
    dispatch("tzcc:ads-closed", { slot: slotKey, until: until });
  }

  function refresh() {
    overrideDirty = true;
    adsPromise = null;
    each(document.querySelectorAll("[data-ad-zone]"), mount);
  }

  function watchDom() {
    if (typeof window.MutationObserver !== "function") return;
    var timer = 0;
    var mo = new window.MutationObserver(function (records) {
      var hosts = [];
      each(records, function (record) {
        each(record.addedNodes, function (node) {
          if (!node || node.nodeType !== 1) return;
          if (node.matches && node.matches("[data-ad-zone]")) hosts.push(node);
          if (node.querySelectorAll) {
            each(node.querySelectorAll("[data-ad-zone]"), function (found) {
              hosts.push(found);
            });
          }
        });
      });
      if (!hosts.length) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(function () {
        hosts.forEach(function (host) {
          if (!host.isConnected) return;
          if (host.hasAttribute("data-ad-state")) return;
          mount(host);
        });
      }, 16);
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  function init() {
    refresh();
    watchDom();

    window.addEventListener("storage", function (event) {
      if (!event) return;
      if (event.key === OVERRIDE_KEY || event.key === CLOSED_KEY) refresh();
    });
    window.addEventListener("tzcc:pages-updated", function () {
      sponsorsCache = null;
      sponsorsPromise = null;
      overrideDirty = true;
      refresh();
    });

    if (mqReduce && mqReduce.addEventListener) {
      mqReduce.addEventListener("change", refresh);
    }
    if (mqMobile && mqMobile.addEventListener) {
      mqMobile.addEventListener("change", refresh);
    }
    

    var fitTimer = 0;
    window.addEventListener("resize", function () {
      window.clearTimeout(fitTimer);
      fitTimer = window.setTimeout(function () {
        each(document.querySelectorAll(".tz-ad"), function (section) {
          var key = section.getAttribute("data-ad-slot");
          if (!key || !LOGO_SLOT_GROW[key]) return;
          section.__tzAdBaseH = 0;
          section.style.removeProperty("height");
          fitSection(section, key);
        });
      }, 160);
    });
  }

  

  window.TZAdZone = {
    version: VERSION,
    slots: Object.keys(SLOTS),
    logoPresets: { sm: LOGO_SIZES.sm, md: LOGO_SIZES.md, lg: LOGO_SIZES.lg, wide: LOGO_WIDE_MAX },
    logoLabels: { sm: "小", md: "中", lg: "大", wide: "宽版" },
    logoMetrics: logoMetrics,
    logoDim: logoDim,
    render: function (scope) {
      var root = scope || document;
      each(root.querySelectorAll ? root.querySelectorAll("[data-ad-zone]") : [], mount);
      return this;
    },
    refresh: function () {
      refresh();
      return this;
    },
    loading: function (scope) {
      var root = scope || document;
      each(root.querySelectorAll ? root.querySelectorAll("[data-ad-zone]") : [], function (host) {
        var key = host.getAttribute("data-ad-zone");
        if (!SLOTS[key]) return;
        paintSkeleton(host, key);
        dispatch("tzcc:ads-loading", { slot: key });
      });
      return this;
    },
    close: function (slotKey) {
      each(document.querySelectorAll('[data-ad-zone="' + slotKey + '"]'), function (host) {
        closeZone(host, slotKey);
      });
      return this;
    },
    open: function (slotKey) {
      clearClosed(slotKey);
      each(document.querySelectorAll('[data-ad-zone="' + slotKey + '"]'), mount);
      return this;
    },
    source: function (name) {
      config.source = name || "auto";
      overrideDirty = true;
      refresh();
      return this;
    },
    logoOnDark: function (mode) {
      if (mode === "auto" || mode === "light" || mode === "raw") {
        config.logoOnDark = mode;
        whiteBackdropCache = {};
        refresh();
      }
      return this;
    },
    stats: function () {
      return readStats();
    },
    resetStats: function () {
      writeJSON(STATS_KEY, {});
      dispatch("tzcc:ads-stats-reset", {});
      return this;
    },
    closed: function () {
      return readClosed();
    },
    resetClosed: function () {
      clearClosed();
      refresh();
      return this;
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
