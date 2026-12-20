
(function () {
  "use strict";

  var dropdowns = Array.prototype.slice.call(document.querySelectorAll(".nav-dropdown"));
  if (!dropdowns.length) return;

  var CLOSE_DELAY = 220; 

  function closeAll(except) {
    dropdowns.forEach(function (dd) {
      if (dd === except) return;
      clearTimeout(dd._closeTimer);
      dd.classList.remove("open");
      var toggle = dd.querySelector(".nav-dropdown-toggle");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  }

  function open(dd) {
    

    closeAll(dd);
    clearTimeout(dd._closeTimer);
    dd.classList.add("open");
    var toggle = dd.querySelector(".nav-dropdown-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", "true");
  }

  function scheduleClose(dd) {
    clearTimeout(dd._closeTimer);
    dd._closeTimer = setTimeout(function () {
      dd.classList.remove("open");
      var toggle = dd.querySelector(".nav-dropdown-toggle");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    }, CLOSE_DELAY);
  }

  dropdowns.forEach(function (dd) {
    var toggle = dd.querySelector(".nav-dropdown-toggle");
    if (!toggle) return;

    
    toggle.addEventListener("click", function (event) {
      event.stopPropagation();
      var isOpen = dd.classList.contains("open");
      closeAll(dd);
      if (isOpen) {
        clearTimeout(dd._closeTimer);
        dd.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      } else {
        open(dd);
      }
    });

    
    dd.addEventListener("mouseenter", function () {
      if (window.matchMedia && !window.matchMedia("(hover: hover)").matches) return;
      open(dd);
    });

    dd.addEventListener("mouseleave", function () {
      if (window.matchMedia && !window.matchMedia("(hover: hover)").matches) return;
      scheduleClose(dd);
    });

    
    dd.addEventListener("focusin", function () {
      open(dd);
    });

    dd.addEventListener("focusout", function (event) {
      if (event.relatedTarget && dd.contains(event.relatedTarget)) return;
      scheduleClose(dd);
    });
  });

  
  document.addEventListener("click", function (event) {
    if (!event.target.closest || !event.target.closest(".nav-dropdown")) {
      closeAll(null);
    }
  });

  
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeAll(null);
  });

  
  dropdowns.forEach(function (dd) {
    dd.querySelectorAll(".nav-dropdown-menu a").forEach(function (link) {
      link.addEventListener("click", function () {
        clearTimeout(dd._closeTimer);
        dd.classList.remove("open");
      });
    });
  });
})();
