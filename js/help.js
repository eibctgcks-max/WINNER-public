
(function () {
  "use strict";

  var links = Array.prototype.slice.call(document.querySelectorAll("[data-help-link]"));
  var articles = Array.prototype.slice.call(document.querySelectorAll(".help-article"));
  if (!links.length || !articles.length) return;

  function setActive(id) {
    links.forEach(function (link) {
      link.classList.toggle("active", link.getAttribute("data-help-link") === id);
    });
  }

  
  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      var fromTop = window.scrollY + 140;
      var current = articles[0] ? articles[0].id : "";
      articles.forEach(function (article) {
        if (article.offsetTop <= fromTop) current = article.id;
      });
      if (current) setActive(current);
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  
  links.forEach(function (link) {
    link.addEventListener("click", function (event) {
      var id = link.getAttribute("data-help-link");
      var target = document.getElementById(id);
      if (!target) return;
      event.preventDefault();
      var top = target.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top: top, behavior: "smooth" });
      
      window.setTimeout(function () {
        if (Math.abs(window.scrollY - top) > 120) {
          window.scrollTo(0, top);
        }
      }, 450);
      setActive(id);
      try { window.history.replaceState(null, "", "#" + id); } catch (e) {}
    });
  });

  
  function jumpFromHash() {
    var hash = String(window.location.hash || "").replace("#", "");
    if (!hash) return;
    var target = document.getElementById(hash);
    if (!target) return;
    window.setTimeout(function () {
      var top = target.getBoundingClientRect().top + window.scrollY - 110;
      window.scrollTo({ top: top, behavior: "auto" });
      setActive(hash);
    }, 200);
  }
  jumpFromHash();
  window.addEventListener("hashchange", jumpFromHash);

  
  var sidebar = document.querySelector(".help-sidebar");
  if (sidebar) {
    var title = sidebar.querySelector(".help-sidebar-title");
    if (title) {
      title.addEventListener("click", function () {
        sidebar.classList.toggle("is-open");
      });
    }
  }
})();
