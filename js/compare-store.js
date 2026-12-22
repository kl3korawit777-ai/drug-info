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

  // Only medicines can be compared (not vaccines), and only within one category.
  function canCompare(d) {
    return !!d && d.kind !== "vaccine" && d.category !== "vaccines";
  }

  // Comparison groups. Pain relievers from three small categories are compared together;
  // every other category is its own group.
  var GROUPS = {
    analgesics: { name: { th: "ยาแก้ปวดลดไข้", en: "Pain & fever relievers" }, categories: ["paracetamol", "nsaids", "other-analgesics"] }
  };

  function groupOf(d) {
    for (var g in GROUPS) if (GROUPS[g].categories.indexOf(d.category) !== -1) return g;
    return d.category;
  }

  // Drops vaccines, unknown ids and anything outside the first drug's group.
  function clean(drugs) {
    var byId = {};
    drugs.forEach(function (d) { byId[d.id] = d; });
    var ids = get().filter(function (id) { return canCompare(byId[id]); });
    var g = ids.length ? groupOf(byId[ids[0]]) : null;
    var kept = ids.filter(function (id) { return groupOf(byId[id]) === g; });
    if (kept.length !== get().length) set(kept);
    return kept;
  }

  window.CompareStore = {
    canCompare: canCompare,
    groupOf: groupOf,
    GROUPS: GROUPS,
    clean: clean,
    MAX: MAX,
    get: get,
    set: set,
    has: function (id) { return get().indexOf(id) !== -1; },
    toggle: toggle,
    clear: function () { set([]); }
  };
})();
