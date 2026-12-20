





(function () {
  "use strict";

  var slot = document.getElementById("fd-post-slot");
  if (!slot) return;

  var F = window.TZCFeed;
  if (!F) {
    slot.innerHTML = '<div class="fd-error"><p>脚本未加载完成，请刷新页面重试。</p></div>';
    return;
  }

  var state = {
    id: "",
    post: null,
    comments: [],
    commentPage: 1,
    commentPageSize: 20,
    commentTotal: 0,
    hasMore: false,
    commentBusy: false,
  };

  var els = {
    slot: slot,
    comments: document.getElementById("fd-comments"),
    commentList: document.getElementById("fd-comment-list"),
    commentCount: document.getElementById("fd-comment-count"),
    commentForm: document.getElementById("fd-comment-form"),
    commentInput: document.getElementById("fd-comment-input"),
    commentCounter: document.getElementById("fd-comment-counter"),
    commentSubmit: document.getElementById("fd-comment-submit"),
    commentHint: document.getElementById("fd-comment-hint"),
    commentLocked: document.getElementById("fd-comment-locked"),
    commentMore: document.getElementById("fd-comment-more"),
    detailMeta: document.getElementById("fd-detail-meta"),
  };

  var params = F.query();
  state.id = String(params.id || "");

  

  function commentHtml(comment) {
    return '<div class="fd-comment">' +
      '<span class="fd-avatar fd-avatar--sm" aria-hidden="true">' + F.escapeHtml(F.initial(comment.userName)) + "</span>" +
      '<div class="fd-comment-body">' +
      '<div class="fd-comment-meta">' +
      '<span class="fd-comment-name">' + F.escapeHtml(comment.userName) + "</span>" +
      '<span class="fd-lv" title="等级由累计经验反推">LV ' + F.escapeHtml(comment.userLevel || 1) + "</span>" +
      '<span class="fd-comment-time" title="' + F.escapeHtml(comment.createdAt) + '">' + F.escapeHtml(F.timeText(comment.createdAt)) + "</span>" +
      "</div>" +
      '<p class="fd-comment-text">' + F.escapeHtml(comment.text) + "</p>" +
      "</div></div>";
  }

  function renderCommentList(append) {
    if (!els.commentList) return;
    if (!state.comments.length) {
      els.commentList.innerHTML = '<p class="fd-comment-empty">还没有评论，来说两句。</p>';
    } else {
      els.commentList.innerHTML = state.comments.map(commentHtml).join("");
    }
    if (els.commentCount) {
      els.commentCount.textContent = state.commentTotal + " 条";
    }
    if (els.commentMore) {
      els.commentMore.hidden = !state.hasMore;
      els.commentMore.disabled = state.commentBusy;
    }
    void append;
  }

  function renderError(message) {
    if (els.comments) els.comments.hidden = true;
    els.slot.innerHTML = '<div class="fd-error"><p>' + F.escapeHtml(message || "动态加载失败") +
      '</p><a class="fd-btn" href="community-feed.html">返回动态流</a></div>';
  }

  function renderPost() {
    var post = state.post;
    if (!post) return;
    els.slot.innerHTML = F.postHtml(post, { detail: true });
    var article = els.slot.querySelector("[data-fd-post]");
    if (article) {
      F.bindArticle(article, function () {
        window.location.href = "community-feed.html";
      });
      article.addEventListener("click", function (event) {
        if (!event.target.closest("[data-fd-focus-comment]")) return;
        if (els.commentInput) {
          els.commentInput.focus();
          if (els.commentInput.scrollIntoView) els.commentInput.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      });
    }
    document.title = post.userName + " 的动态 | WINNER";
    if (els.detailMeta) {
      els.detailMeta.textContent = "LV " + post.userLevel + " · " + F.timeText(post.createdAt) + " · " +
        post.reposts + " 赞 · " + post.comments + " 评论 · " + post.likes + " 转发";
    }
  }

  function syncAuthUi() {
    var logged = F.isLoggedIn();
    if (els.commentForm) els.commentForm.hidden = !logged;
    if (els.commentLocked) els.commentLocked.hidden = logged;
    var avatar = els.commentForm ? els.commentForm.querySelector(".fd-avatar") : null;
    if (avatar) {
      var user = F.currentUser();
      avatar.textContent = F.initial(user ? (user.nickname || user.username) : "车");
    }
    Array.prototype.forEach.call(document.querySelectorAll("[data-fd-login]"), function (btn) {
      btn.onclick = function (event) {
        event.preventDefault();
        F.openLogin();
      };
    });
  }

  

  function loadPost() {
    if (!state.id) {
      renderError("缺少动态 id，请从动态流里点进来看。");
      return;
    }
    els.slot.innerHTML = F.skeletonHtml(1);
    F.api("/api/posts/" + encodeURIComponent(state.id) + "?commentPage=1&commentPageSize=" + state.commentPageSize)
      .then(function (res) {
        if (!res.ok || !res.data || !res.data.ok) {
          var message = (res.data && res.data.error) || "动态加载失败，请稍后重试";
          renderError(message);
          return;
        }
        state.post = res.data.post;
        state.comments = res.data.comments || [];
        state.commentTotal = Number(res.data.commentTotal) || 0;
        state.hasMore = Boolean(res.data.hasMore);
        state.commentPage = Number(res.data.commentPage) || 0;
        renderPost();
        renderCommentList(false);
      });
  }

  function loadMoreComments() {
    if (!state.hasMore || state.commentBusy) return;
    state.commentBusy = true;
    if (els.commentMore) els.commentMore.disabled = true;
    state.commentPage += 1;
    F.api("/api/posts/" + encodeURIComponent(state.id) + "?commentPage=" + state.commentPage + "&commentPageSize=" + (state.commentPageSize + 1))
      .then(function (res) {
        state.commentBusy = false;
        if (!res.ok || !res.data || !res.data.ok) {
          F.toast("评论加载失败");
          if (els.commentMore) els.commentMore.disabled = false;
          return;
        }
        state.comments = state.comments.concat(res.data.comments || []);
        state.hasMore = true;
        state.commentTotal = Number(res.data.commentTotal) || state.commentTotal;
        renderCommentList(true);
      });
  }

  function updateCommentCounter() {
    if (!els.commentInput || !els.commentCounter) return;
    var len = els.commentInput.value.length;
    els.commentCounter.textContent = len + "/" + F.COMMENT_MAX;
    els.commentCounter.classList.toggle("is-over", len > F.COMMENT_MAX);
    if (els.commentSubmit) els.commentSubmit.disabled = !len || len >= F.COMMENT_MAX;
  }

  function setHint(message, isError) {
    if (!els.commentHint) return;
    els.commentHint.textContent = message || "";
    els.commentHint.style.color = isError ? "#e98d98" : "";
  }

  function submitComment(event) {
    event.preventDefault();
    if (!F.requireLogin()) return;
    var text = els.commentInput ? els.commentInput.value : "";
    if (!text) return;
    if (text.length > F.COMMENT_MAX) {
      setHint("评论最多 " + F.COMMENT_MAX + " 字", true);
      return;
    }
    if (els.commentSubmit) els.commentSubmit.disabled = true;
    setHint("发送中…", false);
    F.api("/api/posts/" + encodeURIComponent(state.id) + "/comment", { method: "POST", body: { text: text } })
      .then(function (res) {
        if (els.commentSubmit) els.commentSubmit.disabled = false;
        if (!res.ok || !res.data || !res.data.ok) {
          setHint((res.data && res.data.error) || "评论失败，请稍后重试", true);
          return;
        }
        state.comments.unshift(res.data.comment);
        state.commentTotal += 1;
        updateCommentCounter();
        setHint("", false);
        renderCommentList(false);
        if (state.post) {
          void 0;
          var counter = els.slot.querySelector("[data-fd-focus-comment] span:last-child");
          if (counter) counter.textContent = String(state.commentTotal);
          if (els.detailMeta) {
            els.detailMeta.textContent = "LV " + state.post.userLevel + " · " + F.timeText(state.post.createdAt) + " · " +
              state.post.likes + " 赞 · " + state.post.comments + " 评论 · " + state.post.reposts + " 转发";
          }
        }
        F.toast(res.data.expAwarded ? "评论成功，+" + res.data.expAwarded + " 经验" : "评论成功");
      });
  }

  

  if (els.commentForm) els.commentForm.addEventListener("submit", submitComment);
  if (els.commentInput) els.commentInput.addEventListener("input", updateCommentCounter);
  if (els.commentMore) els.commentMore.addEventListener("click", loadMoreComments);
  window.addEventListener("tzcc:auth-changed", syncAuthUi);

  syncAuthUi();
  updateCommentCounter();
  loadPost();
})();
