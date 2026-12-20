







(function () {
  "use strict";

  var reduce = false;
  try {
    reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch (e) { /* ignore */ }

  var API = (window.TZCCUI_HAUTE = window.TZCCUI_HAUTE || {});

  
  function inkIn(root, opts) {
    if (!root || reduce) return 0;
    opts = opts || {};
    var maxChars = opts.maxChars || 60;
    if (root.nodeType !== 1) return 0;
    if (root.dataset.inkDone === "1") return 0;

    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var texts = [];
    var n;
    while ((n = walker.nextNode())) {
      var p = n.parentElement;
      if (!p) continue;
      if (/^(SCRIPT|STYLE|CODE|PRE|INPUT|TEXTAREA|SELECT)$/.test(p.tagName)) continue;
      if (!n.nodeValue || !n.nodeValue) continue;
      texts.push(n);
    }
    var budget = maxChars;
    var counter = 0;
    texts.forEach(function (t) {
      if (budget <= 0) return;
      var s = t.nodeValue;
      var frag = document.createDocumentFragment();
      var i = 0;
      for (; i < s.length; i++) {
        if (budget <= 0) break;
        var ch = s.charAt(i);
        if (ch === " " || ch === "\n" || ch === "\t") {
          frag.appendChild(document.createTextNode(ch));
          continue;
        }
        var sp = document.createElement("span");
        sp.className = "tz-ink-char";
        sp.style.setProperty("--ink-i", String(counter));
        sp.textContent = ch;
        frag.appendChild(sp);
        counter++;
        budget--;
      }
      if (i < s.length) frag.appendChild(document.createTextNode(s.slice(i)));
      t.parentNode.replaceChild(frag, t);
    });
    root.dataset.inkDone = "1";

    

    var wait = counter * 30 + 90 + 140;
    window.setTimeout(function () {
      try { unwrapInk(root); } catch (e) {  }
    }, wait);

    return counter;
  }

  
  function unwrapInk(root) {
    var chars = root.querySelectorAll(".tz-ink-char");
    if (!chars.length) return;
    Array.prototype.forEach.call(chars, function (sp) {
      var t = document.createTextNode(sp.textContent);
      if (sp.parentNode) sp.parentNode.replaceChild(t, sp);
    });
    if (root.normalize) root.normalize();
  }

  API.inkIn = inkIn;

  
  var COPY_HOLD = 2500;

  function markCopied(btn) {
    if (!btn || btn.dataset.copyState === "done") return;
    var original = btn.textContent;
    btn.dataset.copyOriginal = original;
    btn.dataset.copyState = "done";
    btn.textContent = "\u2713 \u5df2\u590d\u5236";
    window.setTimeout(function () {
      var back = btn.dataset.copyOriginal || original;
      btn.textContent = back;
      delete btn.dataset.copyState;
      delete btn.dataset.copyOriginal;
    }, COPY_HOLD);
  }
  API.markCopied = markCopied;

  document.addEventListener(
    "click",
    function (e) {
      var t = e.target;
      while (t && t.nodeType === 1 && t !== document.body) {
        if (t.hasAttribute && t.hasAttribute("data-shop-copy")) {
          markCopied(t);
          return;
        }
        t = t.parentElement;
      }
    },
    true
  );

  
  function prepFold(el) {
    if (!el || el.dataset.foldReady === "1") return;
    if (el.children.length === 1 && el.firstElementChild.classList.contains("tz-fold-inner")) {
      el.dataset.foldReady = "1";
      return;
    }
    var wrap = document.createElement("div");
    wrap.className = "tz-fold-inner";
    while (el.firstChild) wrap.appendChild(el.firstChild);
    el.appendChild(wrap);
    el.dataset.foldReady = "1";
  }
  API.fold = function (el, open) {
    if (!el) return;
    prepFold(el);
    el.dataset.open = open ? "1" : "0";
  };

  function initFolds(scope) {
    var list = (scope || document).querySelectorAll("[data-tz-fold]");
    Array.prototype.forEach.call(list, function (el) {
      prepFold(el);
      var open = el.dataset.open === "1";
      el.dataset.open = open ? "1" : "0";
      el.setAttribute("aria-expanded", open ? "true" : "false");
      var btn = el.querySelector("[data-tz-fold-toggle]");
      if (btn && btn.dataset.foldBound !== "1") {
        btn.dataset.foldBound = "1";
        btn.addEventListener("click", function () {
          var next = el.dataset.open === "1" ? "0" : "1";
          el.dataset.open = next;
          btn.setAttribute("aria-expanded", next === "1" ? "true" : "false");
        });
      }
    });
  }
  API.initFolds = initFolds;

  
  function autoInk(nodes) {
    var used = 0;
    Array.prototype.forEach.call(nodes, function (node) {
      if (!node || node.nodeType !== 1) return;
      if (used >= 3) return;
      var target = null;
      if (node.matches && node.matches("[data-fd-post]")) target = node.querySelector(".fd-title, .fd-post-title, h3");
      else if (node.querySelector && node.querySelector("[data-fd-post]")) {
        var inner = node.querySelector("[data-fd-post]");
        target = inner && inner.querySelector(".fd-title, .fd-post-title, h3");
      }
      if (target && target.dataset.inkDone !== "1") {
        inkIn(target, { maxChars: 48 });
        used++;
      }
    });
  }

  function boot() {
    initFolds(document);
    if (reduce || !("MutationObserver" in window)) return;
    var pending = [];
    var timer = 0;
    var obs = new MutationObserver(function (records) {
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) pending.push(added[j]);
      }
      if (timer) return;
      timer = window.setTimeout(function () {
        var batch = pending.splice(0, pending.length);
        timer = 0;
        try { autoInk(batch); } catch (e) {  }
      }, 60);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
