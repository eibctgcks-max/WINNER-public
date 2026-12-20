


(function () {
  "use strict";
  function __tzOnReady(fn) { if (document.readyState === "loading") __tzOnReady(fn); else fn(); }

  var currentIndex = 0;
  var items = [];

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function render() {
    if (!window.TZCCGalleryStore) return;
    var grid = document.getElementById("gallery-grid");
    var empty = document.getElementById("gallery-empty");
    if (!grid) return;

    items = window.TZCCGalleryStore.load();
    if (!items.length) {
      grid.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    grid.innerHTML = items
      .map(function (item) {
        var src = item.url || "";
        return (
          '<figure class="gallery-card" data-gallery-idx data-lightbox-open="' + escapeHtml(item.id) + '">' +
          (src
            ? '<img loading="lazy" src="' + escapeHtml(src) + '" alt="' + escapeHtml(item.title || "相册图片") + '">'
            : '<span class="livery-empty">图片待上传</span>') +
          '<figcaption><strong>' + escapeHtml(item.title || "未命名") + "</strong>" +
          (item.caption ? "<span>" + escapeHtml(item.caption) + "</span>" : "") +
          "</figcaption></figure>"
        );
      })
      .join("");
  }

  /* ---------- Lightbox ---------- */

  var lightbox = null;

  function openLightbox(id) {
    var index = items.findIndex(function (item) { return item.id === id; });
    if (index === -1) return;
    currentIndex = index;
    lightbox = document.getElementById("lightbox");
    if (!lightbox) return;
    updateLightbox();
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.hidden = true;
    document.body.style.overflow = "";
  }

  function updateLightbox() {
    var item = items[currentIndex];
    if (!item) return;
    var img = document.getElementById("lightbox-img");
    var caption = document.getElementById("lightbox-caption");
    if (img) {
      img.src = item.url || "";
      img.alt = item.title || "";
    }
    if (caption) {
      caption.textContent = (item.title || "") + (item.caption ? " · " + item.caption : "");
    }
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var opener = target.closest("[data-lightbox-open]");
    if (opener) {
      openLightbox(opener.dataset.lightboxOpen);
      return;
    }
    if (target.closest('[data-lightbox="close"]')) {
      closeLightbox();
      return;
    }
    if (target.closest('[data-lightbox="prev"]')) {
      currentIndex = (currentIndex - 1 + items.length) % items.length;
      updateLightbox();
      return;
    }
    if (target.closest('[data-lightbox="next"]')) {
      currentIndex = (currentIndex + 1) % items.length;
      updateLightbox();
      return;
    }
    
    if (target === lightbox) closeLightbox();
  });

  document.addEventListener("keydown", function (event) {
    if (!lightbox || lightbox.hidden) return;
    if (event.key === "Escape") closeLightbox();
    if (event.key === "ArrowLeft") {
      currentIndex = (currentIndex - 1 + items.length) % items.length;
      updateLightbox();
    }
    if (event.key === "ArrowRight") {
      currentIndex = (currentIndex + 1) % items.length;
      updateLightbox();
    }
  });

  __tzOnReady(render);
  window.addEventListener("tzcc:gallery-updated", render);
})();
