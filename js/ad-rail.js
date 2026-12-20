

















(function () {
  "use strict";

  var root = document.querySelector("[data-ad-rail]");
  if (!root) return;

  var RAIL_SLOT = "home-rail";
  var RATIO_MAP = { wide: 6, banner: 3, card: 1, tall: 2 / 3 };
  var RATIO_LABEL = { wide: "宽幅", banner: "横幅", card: "方卡", tall: "竖版" };
  var MOBILE_QUERY = "(max-width: 640px)";
  var ROTATE_MS = 6000;

  var mqMobile = window.matchMedia ? window.matchMedia(MOBILE_QUERY) : null;
  var mqReduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function safeUrl(value) {
    var url = String(value || "").trim();
    if (!url) return "";
    if (/^https?:\/\//i.test(url)) return url;
    if (/^\/\//.test(url)) return "https://" + url;
    if (/^(mailto:|tel:)/i.test(url)) return url;
    if (/^[A-Za-z0-9._\-\/#?=&%+:~]+$/.test(url)) return url;
    return "";
  }

  
  

  function aspectOf(item) {
    var raw = String((item && item.aspect) || "").trim();
    var m = /^([0-9.]+)\s*[\/:xX]\s*([0-9.]+)$/.exec(raw);
    if (m) {
      var w = Number(m[1]);
      var h = Number(m[2]);
      if (w > 0 && h > 0) return clampRatio(w / h);
    }
    var width = Number(item && item.width);
    var height = Number(item && item.height);
    if (width > 0 && height > 0) return clampRatio(width / height);
    var key = String((item && item.ratio) || "").trim().toLowerCase();
    if (RATIO_MAP[key]) return RATIO_MAP[key];
    return 0;
  }

  function clampRatio(value) {
    if (!isFinite(value) || value <= 0) return 0;
    return Math.max(0.2, Math.min(12, Math.round(value * 1000) / 1000));
  }

  function isMobile() {
    return !!(mqMobile && mqMobile.matches);
  }

  
  function displayRatio(aspect) {
    if (!aspect) return 0;
    return isMobile() ? Math.min(aspect, 2) : aspect;
  }

  

  function sponsorItemHtml(sponsor) {
    var name = String(sponsor.name || "").trim();
    var sub = String(sponsor.sub || "").trim();
    var logo = String(sponsor.logo || "").trim();
    var href = safeUrl(sponsor.url) || "about.html#partners";
    var label = "赞助商：" + name + (sub ? "，" + sub : "") + "（新标签打开）";
    var logoHtml = logo
      ? '<span class="ad-rail-logo"><img src="' + escapeHtml(logo) + '" alt="" loading="eager" decoding="async"></span>'
      : '<span class="ad-rail-logo is-text" aria-hidden="true">' + escapeHtml(name.slice(0, -1)) + "</span>";
    return (
      '<a class="ad-rail-item" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(label) + '">' +
      logoHtml +
      '<span class="ad-rail-text"><span class="ad-rail-name">' + escapeHtml(name) + "</span>" +
      (sub ? '<span class="ad-rail-sub">' + escapeHtml(sub) + "</span>" : "") +
      "</span></a>"
    );
  }

  
  function adItemHtml(ad) {
    var title = String(ad.title || ad.brand || "").trim();
    var sub = String(ad.sub || "").trim();
    var image = String(ad.image || ad.logo || "").trim();
    var href = safeUrl(ad.url) || "about.html#partners";
    var aspect = aspectOf(ad);
    var label = (title || "广告") + (sub ? "，" + sub : "") + "（新标签打开）";
    var ratioKey = String(ad.ratio || "").trim().toLowerCase();

    if (!aspect) {
      
      var text = ad.logo
        ? '<span class="ad-rail-logo"><img src="' + escapeHtml(ad.logo) + '" alt="" loading="eager" decoding="async"></span>'
        : '<span class="ad-rail-logo is-text" aria-hidden="true">' + escapeHtml((title || "广告").slice(0, 2)) + "</span>";
      return (
        '<a class="ad-rail-item" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer" aria-label="' + escapeHtml(label) + '">' +
        text +
        '<span class="ad-rail-text"><span class="ad-rail-name">' + escapeHtml(title || "广告") + "</span>" +
        (sub ? '<span class="ad-rail-sub">' + escapeHtml(sub) + "</span>" : "") +
        "</span></a>"
      );
    }

    var shown = displayRatio(aspect);
    var style = "--ad-ratio:" + shown + ";--ad-ratio-raw:" + aspect + ";" +
      (RATIO_LABEL[ratioKey] ? "" : "");
    var img = image
      ? '<img class="ad-rail-creative-img" src="' + escapeHtml(image) + '" alt="' + escapeHtml(label) + '" ' +
        'loading="eager" decoding="async" data-aspect="' + aspect + '">'
      : '<span class="ad-rail-creative-text"><span>' + escapeHtml(title || "广告") + "</span>" +
        (sub ? "<em>" + escapeHtml(sub) + "</em>" : "") + "</span>";
    return (
      '<a class="ad-rail-item is-creative" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer" ' +
      'aria-label="' + escapeHtml(label) + '" style="' + style + '" data-ad-id="' + escapeHtml(ad.id || "") + '">' +
      '<span class="ad-rail-creative">' + img + "</span></a>"
    );
  }

  

  function buildSingleMode(itemsHtml) {
    root.innerHTML =
      '<section class="ad-rail is-single" aria-label="赞助商与品牌合作">' +
      '<div class="ad-rail-inner">' +
      '<div class="ad-rail-head"><div><p class="ad-rail-kicker">SPONSORS / 品牌合作</p>' +
      '<p class="ad-rail-title">赛事合作伙伴与赞助品牌</p></div>' +
      '<a class="ad-rail-link" href="about.html#partners">商务合作 →</a></div>' +
      '<div class="ad-rail-single" role="region" aria-label="广告（自动轮播）" data-single>' +
      itemsHtml +
      "</div></div></section>";
    var stage = root.querySelector("[data-single]");
    var slides = stage ? stage.children : [];
    if (!slides.length) return;

    
    if (slides.length < 2 || (mqReduce && mqReduce.matches)) {
      Array.prototype.forEach.call(slides, function (slide, index) {
        slide.classList.toggle("is-current", index === 0);
        slide.setAttribute("aria-hidden", index === 0 ? "false" : "true");
      });
      return;
    }

    var current = 0;
    function show(index) {
      Array.prototype.forEach.call(slides, function (slide, i) {
        var on = i === index;
        slide.classList.toggle("is-current", on);
        slide.setAttribute("aria-hidden", on ? "false" : "true");
        if (slide.querySelector) {
          Array.prototype.forEach.call(slide.querySelectorAll("a"), function (link) {
            link.setAttribute("tabindex", on ? "0" : "-1");
          });
        }
      });
    }
    show(0);
    window.setInterval(function () {
      if (document.hidden) return;
      current = (current + 1) % slides.length;
      show(current);
    }, ROTATE_MS);
  }

  

  function renderSponsors(sponsors) {
    var items = sponsors
      .filter(function (sponsor) { return sponsor && String(sponsor.name || "").trim(); })
      .slice(0, 12);
    if (!items.length) {
      root.hidden = true;
      return;
    }
    renderCards(items.map(sponsorItemHtml));
    decorateLogos();
  }

  function renderAds(ads) {
    var items = ads
      .filter(function (ad) { return ad && (String(ad.title || "").trim() || String(ad.image || "").trim()); })
      .slice(0, 12);
    if (!items.length) {
      root.hidden = true;
      return;
    }
    var htmls = items.map(adItemHtml);
    if (isMobile()) {
      buildSingleMode(htmls.join(""));
    } else {
      renderCards(htmls);
      decorateLogos();
    }
    root.hidden = false;
  }

  function renderCards(itemStrings) {
    var cards = itemStrings.join("");
    var aspectHeaviest = 1;
    
    itemStrings.forEach(function (html) {
      var m = /--ad-ratio:([0-9.]+)/.exec(html);
      if (m) aspectHeaviest = Math.max(aspectHeaviest, Number(m[1]));
    });
    var avgWidth = Math.max(170, Math.round(88 * Math.min(aspectHeaviest, 10)));
    var repeat = Math.max(2, Math.ceil((window.innerWidth || 1440) / Math.max(1, itemStrings.length * avgWidth)));
    var groupCards = "";
    for (var r = 0; r < repeat; r += 1) groupCards += cards;
    var duration = Math.max(30, Math.min(150, itemStrings.length * repeat * 7));
    root.innerHTML =
      '<section class="ad-rail" aria-label="赞助商与品牌合作">' +
      '<div class="ad-rail-inner">' +
      '<div class="ad-rail-head"><div><p class="ad-rail-kicker">SPONSORS / 品牌合作</p>' +
      '<p class="ad-rail-title">赛事合作伙伴与赞助品牌</p></div>' +
      '<a class="ad-rail-link" href="about.html#partners">商务合作 →</a></div>' +
      '<div class="ad-rail-viewport" role="region" aria-label="赞助商广告滚动区（悬停或聚焦时暂停）" tabindex="0">' +
      '<div class="ad-rail-track" style="--ad-duration:' + duration + 's">' +
      '<div class="ad-rail-group">' + groupCards + "</div>" +
      '<div class="ad-rail-group" aria-hidden="true">' + groupCards + "</div>" +
      "</div></div></div></section>";

    
    var firstGroup = root.querySelector(".ad-rail-group:not([aria-hidden])");
    if (firstGroup) {
      Array.prototype.forEach.call(firstGroup.querySelectorAll(".ad-rail-item"), function (item, index) {
        if (index >= itemStrings.length) {
          item.setAttribute("aria-hidden", "true");
          item.setAttribute("tabindex", "-1");
        }
      });
    }

    
    var cloneGroup = root.querySelector('.ad-rail-group[aria-hidden="true"]');
    if (cloneGroup) {
      cloneGroup.setAttribute("inert", "");
      Array.prototype.forEach.call(cloneGroup.querySelectorAll("a"), function (link) {
        link.setAttribute("tabindex", "-1");
      });
    }

    var viewport = root.querySelector(".ad-rail-viewport");
    if (viewport && mqReduce) {
      var applyMotion = function () {
        root.classList.toggle("is-reduced", mqReduce.matches);
      };
      applyMotion();
      if (typeof mqReduce.addEventListener === "function") mqReduce.addEventListener("change", applyMotion);
      else if (typeof mqReduce.addListener === "function") mqReduce.addListener(applyMotion);
    }
  }

  
  function decorateLogos() {
    var toneCache = {};
    function applyTone(img) {
      var src = img.getAttribute("src") || "";
      if (!src) return;
      var box = img.closest(".ad-rail-logo");
      if (!box) return;
      if (typeof toneCache[src] === "boolean") {
        box.classList.toggle("is-light", toneCache[src]);
        return;
      }
      try {
        if (!img.complete || !img.naturalWidth) {
          img.addEventListener("load", function () { applyTone(img); }, { once: true });
          return;
        }
        var canvas = document.createElement("canvas");
        canvas.width = 24;
        canvas.height = 24;
        var ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, 24, 24);
        var data = ctx.getImageData(0, 0, 24, 24).data;
        var sum = 0;
        var count = 0;
        for (var i = 0; i < data.length; i += 4) {
          if (data[i + 3] < 40) continue;
          sum += (data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722) / 255;
          count += 1;
        }
        var light = count > 0 && sum / count > 0.62;
        toneCache[src] = light;
        box.classList.toggle("is-light", light);
      } catch (err) {
        
      }
    }
    Array.prototype.forEach.call(root.querySelectorAll(".ad-rail-logo img"), applyTone);

    
    Array.prototype.forEach.call(root.querySelectorAll(".ad-rail-logo img"), function (img) {
      img.addEventListener("error", function () {
        var box = img.closest(".ad-rail-logo");
        if (!box) return;
        var nameEl = box.parentNode.querySelector(".ad-rail-name");
        var text = nameEl ? nameEl.textContent.slice(0, 2) : "合作";
        box.classList.add("is-text");
        box.textContent = text;
      });
    });
    
    Array.prototype.forEach.call(root.querySelectorAll(".ad-rail-creative-img"), function (img) {
      img.addEventListener("error", function () {
        var item = img.closest(".ad-rail-item");
        if (item) item.hidden = true;
      });
    });
  }

  function fail() {
    root.hidden = true;
  }

  function loadSponsors() {
    return window
      .fetch("/api/pages", { cache: "no-store", credentials: "same-origin" })
      .then(function (res) {
        if (!res.ok) throw new Error("pages http " + res.status);
        return res.json();
      })
      .then(function (pages) {
        var sponsors = pages && Array.isArray(pages.sponsors) ? pages.sponsors : [];
        renderSponsors(sponsors);
        window.addEventListener("tzcc:pages-updated", function () {
          try {
            var store = window.TZCCPageContentStore;
            var content = store && typeof store.load === "function" ? store.load() : null;
            if (content && Array.isArray(content.sponsors)) renderSponsors(content.sponsors);
          } catch (err) {
            
          }
        });
      });
  }

  function loadAds() {
    return window
      .fetch("/api/ads?slots=" + encodeURIComponent(RAIL_SLOT), {
        cache: "no-store",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
      })
      .then(function (res) {
        if (!res.ok) throw new Error("ads http " + res.status);
        return res.json();
      })
      .then(function (payload) {
        var ads = payload && payload.slots && Array.isArray(payload.slots[RAIL_SLOT]) ? payload.slots[RAIL_SLOT] : [];
        if (!ads.length) return false;
        renderAds(ads);
        return true;
      });
  }

  if (typeof window.fetch !== "function") {
    fail();
    return;
  }

  loadAds()
    .then(function (hasAds) {
      if (!hasAds) return loadSponsors();
      return null;
    })
    .catch(function () {
      return loadSponsors();
    })
    .catch(fail);

  
  function onBreakpointChange() {
    if (window.__tzAdRailLastMobile !== isMobile()) {
      window.__tzAdRailLastMobile = isMobile();
      loadAds()
        .then(function (hasAds) {
          if (!hasAds) return loadSponsors();
          return null;
        })
        .catch(fail);
    }
  }
  window.__tzAdRailLastMobile = isMobile();
  if (mqMobile) {
    if (typeof mqMobile.addEventListener === "function") mqMobile.addEventListener("change", onBreakpointChange);
    else if (typeof mqMobile.addListener === "function") mqMobile.addListener(onBreakpointChange);
  }
})();
