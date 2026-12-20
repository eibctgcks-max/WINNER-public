
(function () {
  "use strict";

  


  function focusable(wrap, scrollable) {
    if (scrollable) {
      if (wrap.dataset.scrollFocus === "1") return;
      wrap.dataset.scrollFocus = "1";
      wrap.setAttribute("tabindex", "0");
      wrap.setAttribute("role", "region");
      if (!wrap.getAttribute("aria-label")) {
        var label = "";
        var sec = wrap.closest("section, .card, .panel, main") || wrap.parentElement;
        var head = sec ? sec.querySelector("h1, h2, h3") : null;
        if (head && head.textContent) label = head.textContent.trim().slice(0, 22);
        wrap.setAttribute("aria-label", (label ? label + "（表格）" : "可滚动表格"));
      }
    } else if (wrap.dataset.scrollFocus === "1") {
      delete wrap.dataset.scrollFocus;
      wrap.removeAttribute("tabindex");
      wrap.removeAttribute("role");
    }
  }

  
  var checks = [];
  var busy = false;

  function runChecks() {
    busy = true;
    for (var i = 0; i < checks.length; i++) {
      try { checks[i](); } catch (err) {  }
    }
    busy = false;
  }

  function markScrollable() {
    var wraps = document.querySelectorAll(".table-wrap, .tbl-wrap");
    Array.prototype.forEach.call(wraps, function (wrap) {
      if (!wrap) return;
      if (wrap.dataset.scrollMarked) {
        if (wrap.__tzCheck) wrap.__tzCheck();
        return;
      }
      wrap.dataset.scrollMarked = "1";
      var check = function () {
        var scrollable = wrap.scrollWidth > wrap.clientWidth + 4;
        wrap.classList.toggle("is-scrollable", scrollable);
        focusable(wrap, scrollable);
        

        var next = wrap.nextElementSibling;
        var hasHint = !!(next && next.classList && next.classList.contains("table-scroll-hint"));
        if (scrollable && !hasHint) {
          var hint = document.createElement("span");
          hint.className = "table-scroll-hint";
          hint.setAttribute("aria-hidden", "true");
          hint.textContent = "← 左右滑动查看完整表格 →";
          wrap.parentNode.insertBefore(hint, wrap.nextSibling);
        } else if (!scrollable && hasHint) {
          next.remove();
        }
      };
      wrap.__tzCheck = check;
      checks.push(check);
      check();
      window.addEventListener("resize", check, { passive: true });
      
      window.setTimeout(check, 800);
      window.setTimeout(check, 2500);
    });
  }

  
  function watch() {
    if (!window.MutationObserver || !document.body) return;
    var timer = 0;
    var mo = new MutationObserver(function (records) {
      if (busy) return;
      for (var i = 0; i < records.length; i++) {
        var added = records[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var node = added[j];
          if (node.nodeType !== 1) continue;
          if (node.classList && (node.classList.contains("table-wrap") || node.classList.contains("tbl-wrap"))) {
            schedule();
            return;
          }
        }
      }
    });
    var schedule = function () {
      if (timer) return;
      timer = window.setTimeout(function () {
        timer = 0;
        markScrollable();
        runChecks();
      }, 400);
    };
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("load", function () {
      window.setTimeout(runChecks, 2000);
      window.setTimeout(runChecks, 5000);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", markScrollable);
  } else {
    markScrollable();
  }
  
  window.setTimeout(markScrollable, 1500);
  window.setTimeout(runChecks, 3000);
  watch();
})();
