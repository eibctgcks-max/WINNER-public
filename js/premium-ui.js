







(function () {
  "use strict";

  var doc = document;
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var noHover = window.matchMedia && window.matchMedia("(hover: none)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  


  
  doc.addEventListener("keydown", function (e) {
    if (e.key === "Tab") doc.documentElement.classList.add("px-keyboard");
  }, true);
})();
