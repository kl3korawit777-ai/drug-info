// Mirrors the `csrf` cookie into an `x-csrf-token` header on every mutating
// same-origin request. Load this before any other script that calls fetch().
(function () {
  "use strict";

  function cookie(name) {
    var parts = document.cookie ? document.cookie.split("; ") : [];
    for (var i = 0; i < parts.length; i++) {
      var eq = parts[i].indexOf("=");
      if (parts[i].slice(0, eq) === name) return decodeURIComponent(parts[i].slice(eq + 1));
    }
    return "";
  }

  var MUTATING = { POST: 1, PUT: 1, DELETE: 1, PATCH: 1 };
  var orig = window.fetch;

  window.fetch = function (input, init) {
    init = init || {};
    var method = (
      init.method ||
      (input && typeof input !== "string" && input.method) ||
      "GET"
    ).toUpperCase();
    var url = typeof input === "string" ? input : input && input.url ? input.url : "";
    var sameOrigin = !/^https?:\/\//i.test(url) || url.indexOf(window.location.origin) === 0;

    if (sameOrigin && MUTATING[method]) {
      var token = cookie("csrf");
      if (token) {
        var headers = new Headers(
          init.headers ||
            (input && typeof input !== "string" ? input.headers : null) ||
            {}
        );
        if (!headers.has("x-csrf-token")) headers.set("x-csrf-token", token);
        init = Object.assign({}, init, { headers: headers });
      }
    }
    return orig.call(this, input, init);
  };
})();
