// Drugs picked for comparison, kept in localStorage so the choice
// survives moving between the home page and compare.html.
(function () {
  "use strict";

  var KEY = "pharrex:compare";
  var MAX = 3;

  function get() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }).slice(0, MAX) : [];
    } catch (e) {
      return [];
    }
  }

  function set(ids) {
    try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, MAX))); } catch (e) {}
  }

  // Returns false when the list is already full and id is not in it.
  function toggle(id) {
    var ids = get();
    var i = ids.indexOf(id);
    if (i !== -1) ids.splice(i, 1);
    else if (ids.length >= MAX) return false;
    else ids.push(id);
    set(ids);
    return true;
  }

  window.CompareStore = {
    MAX: MAX,
    get: get,
    set: set,
    has: function (id) { return get().indexOf(id) !== -1; },
    toggle: toggle,
    clear: function () { set([]); }
  };
})();
