// Shared account helpers for the public pages: header sign-in/out nav,
// favorites, and per-drug private notes. Exposes window.Account.
(function () {
  "use strict";

  var mePromise = null;
  var favCache = null;

  function jsonFetch(path, opts) {
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) {
          var e = new Error(d.error || "HTTP " + r.status);
          e.status = r.status;
          throw e;
        }
        return d;
      });
    });
  }

  function isEN() {
    return (window.I18N ? I18N.getLang() : document.documentElement.lang) === "en";
  }

  function me() {
    if (!mePromise) {
      mePromise = fetch("/api/auth/me")
        .then(function (r) { return r.ok ? r.json().then(function (d) { return d.user; }) : null; })
        .catch(function () { return null; });
    }
    return mePromise;
  }

  function favorites() {
    if (favCache) return Promise.resolve(favCache);
    return jsonFetch("/api/account/favorites")
      .then(function (d) { favCache = new Set(d.favorites || []); return favCache; })
      .catch(function () { favCache = new Set(); return favCache; });
  }

  function toggleFavorite(id) {
    return favorites().then(function (set) {
      var had = set.has(id);
      return jsonFetch("/api/account/favorites/" + encodeURIComponent(id), {
        method: had ? "DELETE" : "PUT"
      }).then(function () {
        if (had) set.delete(id); else set.add(id);
        return !had;
      });
    });
  }

  function getNote(id) {
    return jsonFetch("/api/account/notes/" + encodeURIComponent(id))
      .then(function (d) { return d.body || ""; })
      .catch(function () { return ""; });
  }

  function saveNote(id, body) {
    return jsonFetch("/api/account/notes/" + encodeURIComponent(id), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ body: body })
    });
  }

  function logout() {
    return fetch("/api/auth/logout", { method: "POST" }).then(function () {
      mePromise = null;
      favCache = null;
    });
  }

  // ─── Header nav ────────────────────────────────────────────────
  function mountNav() {
    var host = document.querySelector(".header-inner");
    if (!host || host.querySelector(".account-nav")) return;

    var nav = document.createElement("div");
    nav.className = "account-nav";
    host.appendChild(nav);

    function paint(u) {
      nav.innerHTML = "";
      if (!u) {
        var a = document.createElement("a");
        a.className = "account-link";
        var here = location.pathname.replace(/^\//, "") || "home.html";
        a.href = "login.html?next=" + encodeURIComponent(here);
        a.textContent = isEN() ? "Sign in" : "เข้าสู่ระบบ";
        nav.appendChild(a);
        return;
      }
      if (u.role === "admin" || u.role === "editor") {
        var adm = document.createElement("a");
        adm.className = "account-link";
        adm.href = "admin.html";
        adm.textContent = "Admin";
        nav.appendChild(adm);
      }
      var email = document.createElement("span");
      email.className = "account-email";
      email.textContent = u.email;
      nav.appendChild(email);

      var out = document.createElement("button");
      out.type = "button";
      out.className = "account-logout";
      out.textContent = isEN() ? "Sign out" : "ออกจากระบบ";
      out.addEventListener("click", function () {
        logout().then(function () { location.reload(); });
      });
      nav.appendChild(out);
    }

    me().then(paint);
    if (window.I18N && I18N.onChange) {
      I18N.onChange(function () { me().then(paint); });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountNav);
  } else {
    mountNav();
  }

  window.Account = {
    me: me,
    favorites: favorites,
    toggleFavorite: toggleFavorite,
    getNote: getNote,
    saveNote: saveNote,
    logout: logout
  };
})();
