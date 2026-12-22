// Compare page: pick a category, then up to 3 of its drugs, side by side.
// Vaccines are left out. Pain relievers are one group (see CompareStore.GROUPS),
// and a group with a single drug has no tab.
(function () {
  "use strict";

  var drugs = [];      // comparable drugs only (no vaccines)
  var cats = [];       // comparison groups with at least 2 drugs
  var activeCat = null;
  var hint = "";
  var catsEl = document.getElementById("compare-cats");
  var pickerEl = document.getElementById("compare-picker");
  var hintEl = document.getElementById("compare-hint");
  var tableEl = document.getElementById("compare-table");

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function pick(obj, lang) {
    return obj ? obj[lang] || obj.th || obj.en || "" : "";
  }

  // ?ids=a,b,c in the URL wins over the saved choice, so a comparison can be shared.
  function readURL() {
    var ids = new URLSearchParams(window.location.search).get("ids");
    if (!ids) return;
    var known = drugs.map(function (d) { return d.id; });
    // ids from another category than the first are dropped by clean() below
    window.CompareStore.set(ids.split(",").filter(function (id) { return known.indexOf(id) !== -1; }));
  }

  function syncURL(ids) {
    history.replaceState(null, "", ids.length ? "?ids=" + ids.map(encodeURIComponent).join(",") : window.location.pathname);
  }

  function score(d, key) {
    return d[key] && typeof d[key].score === "number" ? Math.max(0, Math.min(5, Math.round(d[key].score))) : null;
  }

  // The "who is it for" row of the summary table, found by label, else the last row.
  function fitText(d, lang) {
    var rows = d.summaryTable || [];
    var row = rows.find(function (r) { return r.label && /เหมาะ|who|for whom|best for/i.test((r.label.th || "") + " " + (r.label.en || "")); });
    row = row || rows[rows.length - 1];
    return row ? pick(row.text, lang) : "";
  }

  function scoreCell(s, best, kind) {
    var td = el("td");
    if (s === null) { td.textContent = "–"; return td; }
    var row = el("div", "card-score card-score-" + kind);
    var track = el("span", "card-score-track");
    var fill = el("span", "card-score-fill");
    fill.style.width = s * 20 + "%";
    track.appendChild(fill);
    row.appendChild(track);
    row.appendChild(el("b", "card-score-num", s + "/5"));
    td.appendChild(row);
    if (best) td.appendChild(el("span", "compare-best", I18N.t("cmpBest")));
    return td;
  }

  function renderCats() {
    var lang = I18N.getLang();
    catsEl.innerHTML = "";
    cats.forEach(function (c) {
      var on = c.id === activeCat;
      var b = el("button", "compare-cat" + (on ? " on" : ""), pick(c.name, lang));
      b.appendChild(el("span", "compare-cat-n", "(" + c.count + ")"));
      b.type = "button";
      if (c.color) b.style.setProperty("--cat", c.color);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () {
        if (c.id === activeCat) return;
        activeCat = c.id;
        window.CompareStore.clear();
        hint = "";
        render();
      });
      catsEl.appendChild(b);
    });
  }

  function renderPicker(ids) {
    var lang = I18N.getLang();
    pickerEl.innerHTML = "";
    drugs.filter(function (d) { return window.CompareStore.groupOf(d) === activeCat; }).forEach(function (d) {
      var on = ids.indexOf(d.id) !== -1;
      var b = el("button", "compare-chip" + (on ? " on" : ""), (on ? "✓ " : "+ ") + pick(d.name, lang));
      b.type = "button";
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.addEventListener("click", function () {
        hint = window.CompareStore.toggle(d.id) ? "" : I18N.t("cmpMax");
        render();
      });
      pickerEl.appendChild(b);
    });
  }

  function renderTable(ids) {
    var lang = I18N.getLang();
    tableEl.innerHTML = "";
    var rows = ids.map(function (id) { return drugs.find(function (d) { return d.id === id; }); }).filter(Boolean);
    if (!rows.length) {
      tableEl.appendChild(el("p", "compare-empty", I18N.t("cmpEmpty")));
      return;
    }
    var effs = rows.map(function (d) { return score(d, "efficacy"); });
    var safs = rows.map(function (d) { return score(d, "safety"); });
    var maxEff = Math.max.apply(null, effs.map(function (x) { return x || 0; }));
    var maxSaf = Math.max.apply(null, safs.map(function (x) { return x || 0; }));
    var several = rows.length > 1;

    var table = el("table", "compare-table");
    var thead = el("thead");
    var htr = el("tr");
    [["cmpDrug", "17%"], ["scoreEff", "15%"], ["scoreSafe", "15%"], ["cmpPrice", "13%"], ["cmpFit", "40%"]].forEach(function (c) {
      var th = el("th", null, I18N.t(c[0]));
      th.scope = "col";
      th.style.width = c[1];
      htr.appendChild(th);
    });
    thead.appendChild(htr);
    table.appendChild(thead);

    var tbody = el("tbody");
    rows.forEach(function (d, i) {
      var tr = el("tr");
      var th = el("th");
      th.scope = "row";
      var a = el("a", "compare-name", pick(d.name, lang));
      a.href = "drug.html?id=" + encodeURIComponent(d.id);
      th.appendChild(a);
      if (d.brandNames && d.brandNames.length) th.appendChild(el("span", "compare-brands", d.brandNames.slice(0, 2).join(" · ")));
      tr.appendChild(th);
      tr.appendChild(scoreCell(effs[i], several && effs[i] === maxEff, "eff"));
      tr.appendChild(scoreCell(safs[i], several && safs[i] === maxSaf, "saf"));
      tr.appendChild(el("td", null, pick(d.price && d.price.range, lang) || "–"));
      tr.appendChild(el("td", "compare-fit", fitText(d, lang)));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    tableEl.appendChild(table);
  }

  function render() {
    var ids = window.CompareStore.clean(drugs).filter(function (id) {
      return drugs.some(function (d) { return d.id === id && window.CompareStore.groupOf(d) === activeCat; });
    });
    renderCats();
    renderPicker(ids);
    hintEl.textContent = hint;
    renderTable(ids);
    syncURL(ids);
  }

  I18N.onChange(render);

  function load(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Failed to load " + url);
      return res.json();
    });
  }

  Promise.all([load("data/drugs.json"), load("data/categories.json")])
    .then(function (r) {
      drugs = r[0].filter(window.CompareStore.canCompare);
      var G = window.CompareStore.GROUPS, seen = {};
      cats = [];
      r[1].forEach(function (c) {
        var gid = window.CompareStore.groupOf({ category: c.id });
        if (seen[gid]) return;
        seen[gid] = true;
        var n = drugs.filter(function (d) { return window.CompareStore.groupOf(d) === gid; }).length;
        cats.push({ id: gid, name: G[gid] ? G[gid].name : c.name, color: c.color, count: n });
      });
      cats = cats.filter(function (c) { return c.count >= 2; });
      readURL();
      var ids = window.CompareStore.clean(drugs);
      var first = ids.length && drugs.find(function (d) { return d.id === ids[0]; });
      var fg = first && window.CompareStore.groupOf(first);
      activeCat = fg && cats.some(function (c) { return c.id === fg; }) ? fg : (cats[0] && cats[0].id);
      if (!first || fg !== activeCat) window.CompareStore.clear();
      render();
    })
    .catch(function (err) {
      tableEl.textContent = "⚠ " + err.message;
      console.error(err);
    });
})();
