















(function () {
  "use strict";

  
  if (window.__tzccCurveLoaderRuntime) return;
  window.__tzccCurveLoaderRuntime = true;

  var NS = "http://www.w3.org/2000/svg";
  var doc = document;

  
  var motionQuery =
    window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

  function prefersReducedMotion() {
    return !!(motionQuery && motionQuery.matches);
  }

  function pageHidden() {
    return doc.hidden === true || doc.visibilityState === "hidden";
  }

  
  function devicePixelRatio() {
    var dpr = Number(window.devicePixelRatio) || 1;
    if (!(dpr > 0)) dpr = 1;
    return Math.min(3, Math.min(1, dpr));
  }

  function toPositiveNumber(value, fallback) {
    var n = Number(value);
    return isFinite(n) && n > 0 ? Math.round(n) : fallback;
  }

  


  var TAU = Math.PI * 2;

  var EQUATIONS = {
    
    petal: function (theta, q, detail) {
      var amp = q.amp + q.ampGain * detail;
      var r = amp * Math.cos(q.petals * theta);
      return {
        x: 50 + Math.cos(theta) * r * q.project,
        y: 50 + Math.sin(theta) * r * q.project
      };
    },

    
    ring: function (theta, q, detail) {
      var depth = q.depth + q.depthGain * detail;
      var r = q.radius + depth * Math.cos(q.lobes * theta);
      return {
        x: 50 + Math.cos(theta) * r * q.project,
        y: 50 + Math.sin(theta) * r * q.project
      };
    },

    
    harmonic: function (theta, q, detail) {
      var sway = 1 + q.swayGain * detail;
      return {
        x: 50 + q.x1 * Math.cos(theta) +
          q.x2 * Math.cos(3 * theta + q.phaseX2 * sway) +
          q.x3 * Math.sin(5 * theta - q.phaseX3),
        y: 50 + q.y1 * Math.sin(theta) +
          q.y2 * Math.sin(2 * theta + q.phaseY2) -
          q.y3 * Math.cos(4 * theta - q.phaseY3 * sway)
      };
    },

    
    lemniscate: function (theta, q, detail) {
      var a = q.a + q.gain * detail;
      var den = 1 + Math.sin(theta) * Math.sin(theta);
      return {
        x: 50 + (a * Math.cos(theta)) / den,
        y: 50 + (a * Math.sin(theta) * Math.cos(theta)) / den
      };
    },

    
    hypotrochoid: function (theta, q, detail) {
      var d = q.d + q.dGain * detail;
      var ratio = (q.R - q.r) / q.r;
      return {
        x: 50 + ((q.R - q.r) * Math.cos(theta) + d * Math.cos(ratio * theta)) * q.project,
        y: 50 + ((q.R - q.r) * Math.sin(theta) - d * Math.sin(ratio * theta)) * q.project
      };
    },

    
    lissajous: function (theta, q, detail) {
      var amp = q.amp + q.ampGain * detail;
      return {
        x: 50 + Math.sin(q.fx * theta + q.phase) * amp,
        y: 50 + Math.sin(q.fy * theta) * amp * q.ratio
      };
    },

    
    archimedean: function (theta, q, detail) {
      var sweep = TAU * q.turns;
      var t = theta * q.turns;                    // theta ∈ [0, 2π] → t ∈ [0, 2π·turns]
      var a = q.a + q.aGain * detail;
      var b = (q.outer + q.outerGain * detail - a) / sweep;
      var r = a + b * t;
      return {
        x: 50 + Math.cos(t) * r * q.project,
        y: 50 + Math.sin(t) * r * q.project
      };
    }
  };

  


  var PRESET_SPECS = {
    
    "petal-3": {
      family: "petal",
      label: "三瓣旋花",
      equation: "r = A·cos(3θ)",
      note: "极坐标花瓣线，三瓣绕轴旋转；A 随呼吸微调，轮廓不抖。",
      params: { petals: 3, amp: 2.8, ampGain: 1.4, project: 3 },
      particles: 66, trail: 0.34, duration: 5200, pulse: 4400, stroke: 4.6
    },
    
    "petal-5": {
      family: "petal",
      label: "五瓣旋花",
      equation: "r = A·cos(5θ)",
      note: "五瓣极坐标花瓣线，比三瓣更密，适合中等尺寸。",
      params: { petals: 5, amp: 2.8, ampGain: 1.4, project: 3 },
      particles: 74, trail: 0.32, duration: 5400, pulse: 4600, stroke: 4.5
    },
    
    "petal-7": {
      family: "petal",
      label: "七瓣旋花",
      equation: "r = A·cos(7θ)",
      note: "七瓣极坐标花瓣线，细节密度中高，轮廓仍保持单线。",
      params: { petals: 7, amp: 2.8, ampGain: 1.4, project: 3 },
      particles: 78, trail: 0.32, duration: 5400, pulse: 4600, stroke: 4.5
    },
    
    "petal-9": {
      family: "petal",
      label: "九瓣旋花",
      equation: "r = A·cos(9θ)",
      note: "九瓣极坐标花瓣线，采样更密，适合大尺寸展示。",
      params: { petals: 9, amp: 2.8, ampGain: 1.4, project: 3 },
      particles: 86, trail: 0.30, duration: 5600, pulse: 4800, stroke: 4.3,
      pathSteps: 540, fitSteps: 480
    },
    
    "ring-7": {
      family: "ring",
      label: "七瓣环",
      equation: "r = R + M·cos(7θ)",
      note: "七瓣环状花冠：外环稳定、瓣的深浅随呼吸变化，像一圈旋转的齿轮。",
      params: { lobes: 7, radius: 6.4, depth: 1.6, depthGain: 1.05, project: 3 },
      particles: 72, trail: 0.42, duration: 5200, pulse: 4600, stroke: 5.2
    },
    
    "harmonic-ribbon": {
      family: "harmonic",
      label: "谐波飘带",
      equation: "x,y = Σ Aₙ·cos(nθ) + Bₙ·sin(nθ)",
      note: "六路谐波叠成一条闭合飘带，频率取 1/3/5 与 1/2/4，转角处不断线。",
      params: {
        x1: 13.5, x2: 6.2, x3: 2.6,
        y1: 12, y2: 6.8, y3: 3.4,
        phaseX2: 0.55, phaseX3: 0.42,
        phaseY2: 0.31, phaseY3: 0.42,
        swayGain: 0.12
      },
      particles: 92, trail: 0.31, duration: 8400, pulse: 6800, stroke: 4.35
    },
    
    "lemniscate": {
      family: "lemniscate",
      label: "无限双纽线",
      equation: "x = a·cosθ/(1+sin²θ), y = a·sinθcosθ/(1+sin²θ)",
      note: "伯努利双纽线的参数形式，两个环在中心交叉；a 只影响逻辑坐标，不影响最终尺寸。",
      params: { a: 15.5, gain: 4.5 },
      particles: 70, trail: 0.40, duration: 5600, pulse: 5000, stroke: 4.8
    },
    
    "penta-roll": {
      family: "hypotrochoid",
      label: "五瓣滚轮",
      equation: "R/r = 5，x=(R−r)cosθ+d·cos(((R−r)/r)θ)",
      note: "R/r=5 的内旋轮线：五个尖瓣沿圆周滚动，d 稍大于 R−r 时出现内环。",
      params: { R: 5.5, r: 1.1, d: 3.4, dGain: 0.35, project: 2 },
      particles: 85, trail: 0.34, duration: 4600, pulse: 4200, stroke: 4.4
    },
    
    "lissajous": {
      family: "lissajous",
      label: "李萨如结 3:4",
      equation: "x = sin(3θ+π/2), y = sin(4θ)",
      note: "3:4 李萨如曲线，相位 π/2；四段交叉形成稳定的编织结。",
      params: { fx: 3, fy: 4, phase: Math.PI / 2, amp: 21.5, ampGain: 4.5, ratio: 0.9 },
      particles: 68, trail: 0.34, duration: 6000, pulse: 5400, stroke: 4.7
    },
    
    "hypotrochoid": {
      family: "hypotrochoid",
      label: "内旋轮线",
      equation: "x=(R−r)cosθ+d·cos(((R−r)/r)θ)",
      note: "滚圆在内圆里滚动留下的开放花瓣轨迹；R/r 非整数，所以每圈错位。",
      params: { R: 7.4, r: 2.35, d: 4.4, dGain: 1.0, project: 2.85 },
      particles: 82, trail: 0.46, duration: 7600, pulse: 6200, stroke: 4.6
    },
    
    "archimedean": {
      family: "archimedean",
      label: "阿基米德螺线",
      equation: "r = a + bθ, θ ∈ [0, 2π·3.4]",
      note: "等螺距螺线：3.4 圈，内径 1.35–1.75，外径 10.1–11.3，b 由外径反算。",
      params: { turns: 3.4, a: 1.35, aGain: 0.4, outer: 10.1, outerGain: 1.2, project: 3.05 },
      particles: 84, trail: 0.30, duration: 6200, pulse: 5200, stroke: 4.3,
      pathSteps: 520, fitSteps: 480
    }
  };

  function buildPresets() {
    var out = {};
    Object.keys(PRESET_SPECS).forEach(function (key) {
      var spec = PRESET_SPECS[key];
      var evaluate = EQUATIONS[spec.family];
      if (typeof evaluate !== "function") return;
      out[key] = {
        label: spec.label,
        equation: spec.equation,
        note: spec.note,
        particles: spec.particles,
        trail: spec.trail,
        duration: spec.duration,
        pulse: spec.pulse,
        stroke: spec.stroke,
        pathSteps: spec.pathSteps,
        fitSteps: spec.fitSteps,
        point: (function (fn, params) {
          return function (p, detail) {
            return fn(p * TAU, params, detail);
          };
        })(evaluate, spec.params)
      };
    });
    return out;
  }

  var CURVES = buildPresets();

  var DEFAULT_CURVE = "petal-3";    
  var CURVE_ALIASES = {
    spiral: "archimedean",
    archimedes: "archimedean",
    "archimedean-spiral": "archimedean",
    "petal3": "petal-3",
    "petal5": "petal-5",
    "petal7": "petal-7",
    "petal9": "petal-9"
  };

  function hasCurve(key) {
    return Object.prototype.hasOwnProperty.call(CURVES, key);
  }

  
  function resolveCurveKey(value) {
    var key = String(value == null ? "" : value);
    if (!key) return DEFAULT_CURVE;
    if (Object.prototype.hasOwnProperty.call(CURVE_ALIASES, key)) key = CURVE_ALIASES[key];
    key = key.replace(/[\s_]+/g, "-");
    if (hasCurve(key)) return key;
    var compact = key.replace(/-/g, "");
    if (hasCurve(compact)) return compact;
    return DEFAULT_CURVE;
  }

  var PADDING = 8;          
  var DETAIL_MIN = 0.52;    
  var DETAIL_MAX = 1;

  
  function makeTransform(curve, steps) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i <= steps; i++) {
      var p = i / steps;
      var d0 = curve.point(p, DETAIL_MIN);
      var d1 = curve.point(p, DETAIL_MAX);
      [d0, d1].forEach(function (pt) {
        if (pt.x < minX) minX = pt.x;
        if (pt.x > maxX) maxX = pt.x;
        if (pt.y < minY) minY = pt.y;
        if (pt.y > maxY) maxY = pt.y;
      });
    }
    var spanX = maxX - minX || 1;
    var spanY = maxY - minY || 1;
    var box = 100 - PADDING * 2;
    var scale = Math.min(box / spanX, box / spanY);
    var cx = (minX + maxX) / 2;
    var cy = (minY + maxY) / 2;
    return function (pt) {
      return {
        x: 50 + (pt.x - cx) * scale,
        y: 50 + (pt.y - cy) * scale
      };
    };
  }

  
  var instances = [];
  var frameId = 0;

  function countRunning() {
    var n = 0;
    for (var i = 0; i < instances.length; i++) {
      if (instances[i] && instances[i].isRunning()) n++;
    }
    return n;
  }

  function scheduleLoop() {
    if (frameId) return;                          
    if (pageHidden() || prefersReducedMotion()) return;   
    if (!countRunning()) return;
    frameId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (frameId) {
      window.cancelAnimationFrame(frameId);       
      frameId = 0;
    }
  }

  function tick(ts) {
    frameId = 0;
    
    if (pageHidden() || prefersReducedMotion()) return;
    var list = instances.slice();
    for (var i = 0; i < list.length; i++) {
      if (list[i] && list[i].isRunning()) list[i].__frame(ts);
    }
    scheduleLoop();
  }

  function forEachInstance(fn) {
    var list = instances.slice();
    for (var i = 0; i < list.length; i++) {
      if (list[i]) fn(list[i]);
    }
  }

  
  function createInstance(host, options) {
    var opts = options || {};
    var curveKey = resolveCurveKey(opts.curve || host.getAttribute("data-curve"));
    var curve = CURVES[curveKey];
    var size = toPositiveNumber(opts.size || host.getAttribute("data-size"), 44);
    var duration = toPositiveNumber(opts.duration || host.getAttribute("data-duration"), curve.duration);

    var fit = makeTransform(curve, curve.fitSteps || 360);

    host.classList.add("curve-loader");
    host.setAttribute("role", "progressbar");
    host.setAttribute("aria-label", "加载中");
    host.style.width = size + "px";
    host.style.height = size + "px";

    var svg = doc.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    svg.setAttribute("data-curve", curveKey);
    svg.style.display = "block";
    svg.style.width = "100%";
    svg.style.height = "100%";

    
    var d = "";
    var steps = curve.pathSteps || 300;
    for (var s = 0; s <= steps; s++) {
      var pt = fit(curve.point(s / steps, DETAIL_MAX));
      d += (s ? " L " : "M ") + pt.x.toFixed(2) + " " + pt.y.toFixed(2);
    }
    var ghost = doc.createElementNS(NS, "path");
    ghost.setAttribute("d", d);
    ghost.setAttribute("stroke", "currentColor");
    ghost.setAttribute("stroke-linecap", "round");
    ghost.setAttribute("stroke-linejoin", "round");
    ghost.setAttribute("opacity", "0.14");
    svg.appendChild(ghost);

    
    var particles = [];
    for (var i = 0; i < curve.particles; i++) {
      var circle = doc.createElementNS(NS, "circle");
      circle.setAttribute("fill", "currentColor");
      svg.appendChild(circle);
      particles.push(circle);
    }

    host.innerHTML = "";
    host.appendChild(svg);

    

    var dpr = 1;
    function applyResolution() {
      dpr = devicePixelRatio();
      var raster = Math.max(1, Math.round(size * dpr));
      svg.setAttribute("width", String(raster));
      svg.setAttribute("height", String(raster));
      svg.setAttribute("data-dpr", dpr.toFixed(2));
      var onePixel = 100 / (size * dpr);           
      ghost.setAttribute("stroke-width", String(Math.max(curve.stroke, onePixel)));
    }
    applyResolution();

    function paint(progress, detail, trailSpan) {
      var span = trailSpan == null ? curve.trail : trailSpan;
      for (var j = 0; j < particles.length; j++) {
        var tail = j / (particles.length - 1);
        var p = progress - tail * span;
        p = ((p % 1) + 1) % 1;
        var point = fit(curve.point(p, detail));
        var fade = Math.pow(1 - tail, 0.56);
        particles[j].setAttribute("cx", point.x.toFixed(2));
        particles[j].setAttribute("cy", point.y.toFixed(2));
        particles[j].setAttribute("r", (0.9 + fade * (1.35 * 2)).toFixed(2));
        particles[j].setAttribute("opacity", (0.04 + fade * 0.96).toFixed(2));
      }
    }

    
    var reduced = prefersReducedMotion();
    paint(0.31 * 2, 0.9, reduced ? 1 : null);

    var running = false;
    var destroyed = false;
    var elapsed = 0;      
    var lastTs = 0;

    function frame(ts) {
      if (!running || destroyed) return;
      var step = lastTs ? ts - lastTs : 0;
      lastTs = ts;
      
      if (!(step >= 0) || step > 240) step = 0;
      elapsed += step;
      var pulsePhase = ((elapsed % curve.pulse) / curve.pulse) * Math.PI * 2;
      var detail = DETAIL_MIN + ((Math.sin(pulsePhase + 0.55) + 1) / 2) * (DETAIL_MAX - DETAIL_MIN);
      var progress = (elapsed % duration) / duration;
      paint(progress, detail);
    }

    
    function restingFrame() {
      elapsed = 0;
      lastTs = 0;
      if (!running || destroyed) return;
      paint(0.31 * 2, 0.9, 1);
    }

    function start() {
      if (destroyed) return instance;
      running = true;
      lastTs = 0;
      if (prefersReducedMotion()) restingFrame();
      scheduleLoop();
      return instance;
    }

    function stop() {
      running = false;
      lastTs = 0;
      if (!countRunning()) stopLoop();
      return instance;
    }

    
    function resume() {
      lastTs = 0;
      if (!running || destroyed) return;
      if (prefersReducedMotion()) {
        restingFrame();
        return;
      }
      scheduleLoop();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      running = false;
      var at = instances.indexOf(instance);
      if (at >= 0) instances.splice(at, 1);
      if (!countRunning()) stopLoop();
      host.innerHTML = "";
      host.classList.remove("curve-loader");
      host.style.width = "";
      host.style.height = "";
      delete host.__tzccCurveLoader;
    }

    var instance = {
      host: host,
      curve: curveKey,
      size: size,
      start: start,
      stop: stop,
      isRunning: function () {
        return running && !destroyed;
      },
      destroy: destroy,
      
      __frame: frame,
      __resume: resume,
      __rest: restingFrame,
      __refresh: applyResolution
    };

    host.__tzccCurveLoader = instance;
    instances.push(instance);
    start();
    return instance;
  }

  
  doc.addEventListener("visibilitychange", function () {
    if (pageHidden()) {
      stopLoop();                                  
      return;
    }
    forEachInstance(function (inst) {
      inst.__resume();
    });
    scheduleLoop();
  });

  function onMotionPreferenceChange() {
    if (prefersReducedMotion()) {
      stopLoop();                                  
      forEachInstance(function (inst) {
        inst.__rest();
      });
    } else {
      forEachInstance(function (inst) {
        inst.__resume();
      });
      scheduleLoop();
    }
  }

  if (motionQuery) {
    if (motionQuery.addEventListener) motionQuery.addEventListener("change", onMotionPreferenceChange);
    else if (motionQuery.addListener) motionQuery.addListener(onMotionPreferenceChange);
  }

  
  window.addEventListener("resize", function () {
    forEachInstance(function (inst) {
      inst.__refresh();
    });
  });

  
  function mount(el, options) {
    if (!el) return null;
    if (el.__tzccCurveLoader) return el.__tzccCurveLoader;
    return createInstance(el, options);
  }

  function html(options) {
    var opts = options || {};
    var size = toPositiveNumber(opts.size, 40);
    var curve =
      opts.curve && /^[a-z0-9-]+$/i.test(String(opts.curve))
        ? ' data-curve="' + opts.curve + '"'
        : "";
    var duration = opts.duration ? ' data-duration="' + opts.duration + '"' : "";
    return (
      '<span class="curve-loader-slot" data-curve-loader data-size="' + size + '"' +
      curve + duration + ' role="progressbar" aria-label="加载中"></span>'
    );
  }

  
  function curveInfo() {
    var out = {};
    for (var key in CURVES) {
      if (!Object.prototype.hasOwnProperty.call(CURVES, key)) continue;
      var c = CURVES[key];
      out[key] = {
        label: c.label,
        equation: c.equation || "",
        particles: c.particles,
        duration: c.duration,
        trail: c.trail
      };
    }
    return out;
  }

  function stats() {
    return {
      loops: frameId ? 1 : 0,          
      instances: instances.length,
      running: countRunning(),
      reducedMotion: prefersReducedMotion(),
      hidden: pageHidden(),
      dpr: devicePixelRatio()
    };
  }

  window.TZCCCurveLoader = {
    curves: Object.keys(CURVES),
    defaultCurve: DEFAULT_CURVE,
    mount: mount,
    html: html,
    info: curveInfo,
    stats: stats,
    instances: instances,
    destroy: function (el) {
      if (el && el.__tzccCurveLoader) el.__tzccCurveLoader.destroy();
    }
  };

  
  function autoMount() {
    Array.prototype.forEach.call(doc.querySelectorAll(".page-loader-ring"), function (ring) {
      ring.classList.add("is-curve");
      mount(ring, { size: 96 });
    });

    Array.prototype.forEach.call(doc.querySelectorAll("[data-curve-loader]"), function (el) {
      if (!el.__tzccCurveLoader) mount(el, { size: Number(el.getAttribute("data-size")) || 40 });
    });
  }

  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", autoMount, { once: true });
  } else {
    autoMount();
  }

  if (window.MutationObserver) {
    new MutationObserver(function (records) {
      var found = false;
      records.forEach(function (r) {
        Array.prototype.forEach.call(r.addedNodes || [], function (node) {
          if (node.nodeType !== 1) return;
          if (node.matches && node.matches("[data-curve-loader]")) found = true;
          else if (node.querySelector && node.querySelector("[data-curve-loader]")) found = true;
        });
      });
      if (found) {
        Array.prototype.forEach.call(doc.querySelectorAll("[data-curve-loader]"), function (el) {
          if (!el.__tzccCurveLoader) mount(el, { size: Number(el.getAttribute("data-size")) || 40 });
        });
      }
    }).observe(doc.documentElement, { childList: true, subtree: true });
  }
})();
