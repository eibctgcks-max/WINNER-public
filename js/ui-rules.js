















(function () {
  "use strict";

  var IME_WINDOW_MS = 500;

  
  function bindEnter(input, handler, options) {
    if (!input || typeof handler !== "function") return function () {};
    var opts = options || {};
    var composing = false;
    var lastCompositionEnd = 0;

    input.addEventListener("compositionstart", function () { composing = true; }, true);
    input.addEventListener("compositionend", function () {
      composing = false;
      lastCompositionEnd = Date.now();
    }, true);

    function onKeyDown(event) {
      if (event.key !== "Enter") return;
      if (event.isComposing || composing || event.keyCode === 229 || event.which === 229) return;
      if (Date.now() - lastCompositionEnd < IME_WINDOW_MS) return;
      var value = String(input.value || "");
      if (opts.trim !== false) value = value;
      if (!opts.allowEmpty && !value) {
        event.preventDefault();
        return;
      }
      event.preventDefault();
      handler(value, event);
    }

    input.addEventListener("keydown", onKeyDown);
    return function unbind() {
      input.removeEventListener("keydown", onKeyDown);
    };
  }

  
  function followScroll(box, options) {
    if (!box) return null;
    var opts = options || {};
    var threshold = typeof opts.threshold === "number" ? opts.threshold : 40;
    var showJumpAt = typeof opts.showJumpAt === "number" ? opts.showJumpAt : 120;
    var following = true;

    function distance() {
      return box.scrollHeight - box.scrollTop - box.clientHeight;
    }

    var jump = null;
    if (opts.jumpLabel) {
      jump = document.createElement("button");
      jump.type = "button";
      jump.className = "tz-jump-latest";
      jump.textContent = opts.jumpLabel;
      jump.hidden = true;
      jump.addEventListener("click", function () {
        following = true;
        box.scrollTop = box.scrollHeight;
        sync();
      });
      var host = opts.jumpHost || box.parentElement || box;
      if (getComputedStyle(host).position === "static") host.style.position = "relative";
      host.appendChild(jump);
    }

    function sync() {
      var d = distance();
      if (jump) jump.hidden = !(d > showJumpAt);
      if (box.dataset) box.dataset.following = following ? "1" : "0";
    }

    box.addEventListener("scroll", function () {
      
      following = distance() <= threshold;
      sync();
    }, { passive: true });

    sync();

    return {
      
      appended: function () {
        if (following) box.scrollTop = box.scrollHeight;
        sync();
      },
      sync: sync,
      isFollowing: function () { return following; },
      jumpToLatest: function () {
        following = true;
        box.scrollTop = box.scrollHeight;
        sync();
      }
    };
  }

  
  function middleEllipsis(text, max) {
    var str = String(text == null ? "" : text);
    var limit = Math.min(8, Number(max) || 28);
    if (str.length <= limit) return str;
    var dot = str.lastIndexOf(".");
    var ext = "";
    if (dot > 0 && str.length - dot <= 12) {
      ext = str.slice(dot);            
      var extDot = str.slice(0, dot).lastIndexOf(".");
      if (extDot > 0 && /^\.(?:gz|zip|tar|bz2|xz)$/i.test(ext)) {
        ext = str.slice(extDot);       
      }
    }
    var body = str.slice(0, str.length - ext.length);
    var keep = limit - ext.length - 1;   
    if (keep <= 2) return "…" + ext;
    var head = Math.ceil(keep * 0.6);
    var tail = Math.max(1, keep - head);
    return body.slice(0, head) + "…" + body.slice(body.length - tail) + ext;
  }

  window.TZCCUI = {
    version: 1,
    IME_WINDOW_MS: IME_WINDOW_MS,
    bindEnter: bindEnter,
    followScroll: followScroll,
    middleEllipsis: middleEllipsis
  };
})();
