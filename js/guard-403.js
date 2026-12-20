




(function () {
  "use strict";

  var body = document.body;
  if (!body) return;

  var needAdmin = body.classList.contains("admin-page") || /admin\.html$/i.test(window.location.pathname);
  var needLogin = needAdmin || body.classList.contains("profile-page") || /profile\.html$/i.test(window.location.pathname);
  if (!needLogin) return;

  var LOGIN_PAGES = ["login.html", "register.html"];
  var currentFile = String(window.location.pathname).split("/").pop() || "index.html";
  if (LOGIN_PAGES.indexOf(currentFile) >= 0) return;
  if (body.classList.contains("status-page-body")) return;

  function token() {
    try { return window.localStorage.getItem("tzcc.auth.token") || ""; } catch (e) { return ""; }
  }

  function user() {
    try {
      var raw = window.localStorage.getItem("tzcc.auth.user");
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function goDenied(reason) {
    var next = window.location.pathname + window.location.search;
    var url = "403.html?reason=" + encodeURIComponent(reason) + "&next=" + encodeURIComponent(next);
    window.location.replace(url);
  }

  
  if (!needAdmin) return;

  if (!token()) {
    goDenied("login");
    return;
  }

  
  var u = user();
  if (u && u.role && u.role !== "admin") {
    goDenied("role");
    return;
  }

  
  try {
    window
      .fetch(new URL("/api/auth/me", window.location.href).href, {
        headers: { Authorization: "Bearer " + token() },
        cache: "no-store",
      })
      .then(function (res) {
        if (res.status === 401) goDenied("login");
        else if (res.status === 403) goDenied("role");
      })
      .catch(function () {
        
      });
  } catch (e) {}
})();
