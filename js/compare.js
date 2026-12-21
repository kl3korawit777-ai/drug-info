// Compare page: pick up to 3 drugs and show them side by side.
(function () {
  "use strict";

  var drugs = [];
  var hint = "";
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

  function renderPicker(ids) {
    var lang = I18N.getLang();
    pickerEl.innerHTML = "";
    drugs.forEach(function (d) {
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
    var ids = window.CompareStore.get();
    renderPicker(ids);
    hintEl.textContent = hint;
    renderTable(ids);
    syncURL(ids);
  }

  I18N.onChange(render);

  fetch("data/drugs.json")
    .then(function (res) {
      if (!res.ok) throw new Error("Failed to load data/drugs.json");
      return res.json();
    })
    .then(function (list) {
      drugs = list;
      readURL();
      render();
    })
    .catch(function (err) {
      tableEl.textContent = "⚠ " + err.message;
      console.error(err);
    });
})();
