// Home page: load data, render cards grouped by category
(function () {
  "use strict";

  var drugs = [];
  var categories = [];
  var activeCategory = "";
  var query = "";
  var favOnly = false;
  var favs = new Set();

  var gridEl = document.getElementById("drug-grid");
  var emptyEl = document.getElementById("empty-state");
  var navEl = document.getElementById("catalog-nav");
  var navToggle = document.getElementById("nav-toggle");
  var searchEl = document.getElementById("search-input");

  if (navToggle && navEl) {
    navToggle.addEventListener("click", function () {
      var open = navEl.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }
  function closeNavOnMobile() {
    if (navEl && window.matchMedia("(max-width: 900px)").matches) {
      navEl.classList.remove("open");
      if (navToggle) navToggle.setAttribute("aria-expanded", "false");
    }
  }

  function loadJSON(url) {
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Failed to load " + url);
      return res.json();
    });
  }

  function readStateFromURL() {
    var p = new URLSearchParams(window.location.search);
    activeCategory = p.get("cat") || "";
    query = p.get("q") || "";
    if (searchEl) searchEl.value = query;
  }

  // Lowercase and drop spaces, dots and dashes so "ibu", "Mefenamic-acid"
  // and "ponstan 500" all match.
  function norm(s) {
    return String(s || "").toLowerCase().replace(/[\s.\-_/()]+/g, "");
  }

  function searchTerms(d) {
    if (!d._terms) {
      d._terms = [d.id, d.name.th, d.name.en]
        .concat(d.brandNames || [], d.synonyms || [])
        .concat((d.products || []).map(function (x) { return x.brand; }))
        .map(norm)
        .filter(Boolean);
    }
    return d._terms;
  }

  function matchesQuery(d) {
    var q = norm(query);
    if (!q) return true;
    return searchTerms(d).some(function (t) { return t.indexOf(q) !== -1; });
  }

  function syncURL() {
    var p = new URLSearchParams();
    if (activeCategory) p.set("cat", activeCategory);
    if (query.trim()) p.set("q", query.trim());
    var qs = p.toString();
    history.replaceState(null, "", qs ? "?" + qs : window.location.pathname);
  }

  function getFiltered() {
    return drugs.filter(function (d) {
      if (favOnly && !favs.has(d.id)) return false;
      if (activeCategory && d.category !== activeCategory) return false;
      return matchesQuery(d);
    });
  }

  function getCategoryColor(catId) {
    var cat = categories.find(function (c) { return c.id === catId; });
    return cat && cat.color ? cat.color : "#1f8a70";
  }

  function getCategoryName(catId) {
    var lang = I18N.getLang();
    var cat = categories.find(function (c) { return c.id === catId; });
    return cat ? (cat.name[lang] || cat.name.th || cat.name.en) : catId;
  }

  function navItem(label, count, isActive, color, onClick) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-item" + (isActive ? " active" : "");

    if (color) {
      var dot = document.createElement("span");
      dot.className = "nav-dot";
      dot.style.background = color;
      btn.appendChild(dot);
    }

    var text = document.createElement("span");
    text.className = "nav-label";
    text.textContent = label;
    btn.appendChild(text);

    var badge = document.createElement("span");
    badge.className = "nav-count";
    badge.textContent = count;
    btn.appendChild(badge);

    btn.addEventListener("click", function () {
      onClick();
      renderSidebar();
      render();
      closeNavOnMobile();
    });
    return btn;
  }

  function renderSidebar() {
    if (!navEl) return;
    var lang = I18N.getLang();
    navEl.innerHTML = "";

    var title = document.createElement("p");
    title.className = "nav-title";
    title.textContent = I18N.getLang() === "en" ? "Browse" : "หมวดหมู่";
    navEl.appendChild(title);

    navEl.appendChild(
      navItem(I18N.t("allCategories"), drugs.length, !activeCategory && !favOnly, null, function () {
        activeCategory = "";
        favOnly = false;
      })
    );

    if (window.Account) {
      navEl.appendChild(
        navItem(
          lang === "en" ? "★ Saved" : "★ ที่บันทึกไว้",
          favs.size,
          favOnly,
          null,
          function () {
            favOnly = true;
            activeCategory = "";
          }
        )
      );
    }

    var sep = document.createElement("hr");
    sep.className = "nav-sep";
    navEl.appendChild(sep);

    categories.forEach(function (cat) {
      var n = drugs.filter(function (d) { return d.category === cat.id; }).length;
      navEl.appendChild(
        navItem(
          cat.name[lang] || cat.name.th || cat.name.en,
          n,
          activeCategory === cat.id,
          cat.color || null,
          function () {
            activeCategory = activeCategory === cat.id ? "" : cat.id;
            favOnly = false;
          }
        )
      );
    });
  }

  function render() {
    var lang = I18N.getLang();
    var list = getFiltered();

    gridEl.innerHTML = "";

    if (activeCategory) {
      // Flat list when filtered
      list.forEach(function (d) {
        gridEl.appendChild(createCard(d, lang));
      });
    } else {
      // Grouped by category
      categories.forEach(function (cat) {
        var catDrugs = list.filter(function (d) { return d.category === cat.id; });
        if (catDrugs.length === 0) return;

        var section = document.createElement("div");
        section.className = "category-section";

        var header = document.createElement("div");
        header.className = "category-header";

        var accent = document.createElement("span");
        accent.className = "category-accent";
        if (cat.color) accent.style.background = cat.color;

        var title = document.createElement("h2");
        title.className = "category-title";
        title.textContent = cat.name[lang] || cat.name.th || cat.name.en;

        var badge = document.createElement("span");
        badge.className = "category-count";
        badge.textContent = catDrugs.length;
        if (cat.color) {
          badge.style.background = cat.color + "18";
          badge.style.color = cat.color;
        }

        header.appendChild(accent);
        header.appendChild(title);
        header.appendChild(badge);
        section.appendChild(header);

        var innerGrid = document.createElement("div");
        innerGrid.className = "drug-grid-inner";

        catDrugs.forEach(function (d) {
          innerGrid.appendChild(createCard(d, lang));
        });

        section.appendChild(innerGrid);
        gridEl.appendChild(section);
      });
    }

    emptyEl.hidden = list.length !== 0;
    renderTray();
    syncURL();
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function scoreBar(label, score, kind) {
    var row = el("div", "card-score card-score-" + kind);
    row.appendChild(el("span", "card-score-label", label));
    var track = el("span", "card-score-track");
    var fill = el("span", "card-score-fill");
    var s = Math.max(0, Math.min(5, Math.round(score)));
    fill.style.width = s * 20 + "%";
    track.appendChild(fill);
    row.appendChild(track);
    row.appendChild(el("b", "card-score-num", s + "/5"));
    return row;
  }

  function createCard(d, lang) {
    var card = el("article", "drug-card");
    var catColor = getCategoryColor(d.category);

    var top = el("div", "card-top");
    var titles = el("div", "card-titles");
    var chip = el("span", "card-cat", getCategoryName(d.category));
    chip.style.color = catColor;
    chip.style.background = catColor + "1a";
    titles.appendChild(chip);

    var h3 = el("h3", "card-name");
    var link = el("a", "card-link", d.name[lang] || d.name.th || d.name.en);
    link.href = "drug.html?id=" + encodeURIComponent(d.id);
    h3.appendChild(link);
    titles.appendChild(h3);
    var other = lang === "th" ? d.name.en : d.name.th;
    if (other) titles.appendChild(el("p", "card-en", other));
    top.appendChild(titles);
    if (window.Account) top.appendChild(favButton(d.id));
    card.appendChild(top);

    if (d.brandNames && d.brandNames.length) {
      card.appendChild(el("p", "card-brands", d.brandNames.slice(0, 3).join(" · ")));
    }

    var eff = d.efficacy && typeof d.efficacy.score === "number" ? d.efficacy.score : null;
    var saf = d.safety && typeof d.safety.score === "number" ? d.safety.score : null;
    if (eff !== null || saf !== null) {
      var scores = el("div", "card-scores");
      if (eff !== null) scores.appendChild(scoreBar(I18N.t("scoreEff"), eff, "eff"));
      if (saf !== null) scores.appendChild(scoreBar(I18N.t("scoreSafe"), saf, "saf"));
      card.appendChild(scores);
    }

    var foot = el("div", "card-foot");
    var reviewed = d.status === "reviewed";
    foot.appendChild(el("span", "card-status " + (reviewed ? "is-reviewed" : "is-draft"),
      I18N.t(reviewed ? "statusReviewed" : "statusDraft")));
    if (window.CompareStore.canCompare(d)) foot.appendChild(compareButton(d));
    card.appendChild(foot);

    return card;
  }

  function compareButton(d) {
    var id = d.id;
    var on = window.CompareStore.has(id);
    var btn = el("button", "card-compare" + (on ? " on" : ""), I18N.t(on ? "inCompare" : "addCompare"));
    btn.type = "button";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.addEventListener("click", function () {
      // A drug from another category starts a new comparison.
      var picked = window.CompareStore.clean(drugs);
      var first = picked.length && drugs.find(function (x) { return x.id === picked[0]; });
      if (first && window.CompareStore.groupOf(first) !== window.CompareStore.groupOf(d)) {
        window.CompareStore.set([id]);
        render();
        return;
      }
      if (!window.CompareStore.toggle(id)) {
        btn.classList.add("shake");
        setTimeout(function () { btn.classList.remove("shake"); }, 400);
        btn.title = I18N.t("cmpMax");
        return;
      }
      var now = window.CompareStore.has(id);
      btn.classList.toggle("on", now);
      btn.textContent = I18N.t(now ? "inCompare" : "addCompare");
      btn.setAttribute("aria-pressed", now ? "true" : "false");
      renderTray();
    });
    return btn;
  }

  var trayEl = document.getElementById("compare-tray");
  var trayNames = document.getElementById("compare-tray-names");
  var trayClear = document.getElementById("compare-tray-clear");

  function renderTray() {
    if (!trayEl) return;
    var lang = I18N.getLang();
    var ids = window.CompareStore.clean(drugs);
    var first = ids.length && drugs.find(function (x) { return x.id === ids[0]; });
    var names = ids.map(function (id) {
      var d = drugs.find(function (x) { return x.id === id; });
      return d ? d.name[lang] || d.name.th : null;
    }).filter(Boolean);
    trayEl.hidden = names.length === 0;
    var grp = first && window.CompareStore.GROUPS[window.CompareStore.groupOf(first)];
    var label = grp ? grp.name[lang] || grp.name.th : first ? getCategoryName(first.category) : "";
    trayNames.textContent = (label ? "(" + label + ") " : "") + names.join(", ");
  }

  if (trayClear) {
    trayClear.addEventListener("click", function () {
      window.CompareStore.clear();
      render();
    });
  }

  // A few brand names people actually type, as one-tap examples.
  function renderSuggest() {
    var box = document.getElementById("search-suggest");
    if (!box) return;
    box.innerHTML = "";
    box.appendChild(el("span", "search-suggest-label", I18N.t("tryLabel")));
    ["Sara", "Ponstan", "Voltaren", "Celebrex"].forEach(function (word) {
      var b = el("button", "search-chip", word);
      b.type = "button";
      b.addEventListener("click", function () {
        query = word;
        searchEl.value = word;
        activeCategory = "";
        favOnly = false;
        renderSidebar();
        render();
      });
      box.appendChild(b);
    });
  }

  function favButton(id) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fav-btn" + (favs.has(id) ? " on" : "");
    btn.setAttribute("aria-label", I18N.getLang() === "en" ? "Save drug" : "บันทึกยา");
    btn.setAttribute("aria-pressed", favs.has(id) ? "true" : "false");
    btn.textContent = favs.has(id) ? "★" : "☆";
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      btn.disabled = true;
      window.Account.toggleFavorite(id)
        .then(function (on) {
          btn.classList.toggle("on", on);
          btn.textContent = on ? "★" : "☆";
          btn.setAttribute("aria-pressed", on ? "true" : "false");
          renderSidebar();
          if (favOnly) render();
        })
        .catch(function () {})
        .finally(function () { btn.disabled = false; });
    });
    return btn;
  }

  if (searchEl) {
    searchEl.addEventListener("input", function () {
      query = searchEl.value;
      render();
    });
  }

  I18N.onChange(function () {
    renderSuggest();
    renderSidebar();
    render();
  });

  Promise.all([loadJSON("data/drugs.json"), loadJSON("data/categories.json")])
    .then(function (results) {
      drugs = results[0];
      categories = results[1];
      readStateFromURL();
      return window.Account ? window.Account.favorites() : null;
    })
    .then(function (set) {
      if (set) favs = set;
      renderSuggest();
      renderSidebar();
      render();
    })
    .catch(function (err) {
      gridEl.innerHTML = "";
      emptyEl.hidden = false;
      emptyEl.removeAttribute("data-i18n");
      emptyEl.textContent = "⚠ " + err.message;
      console.error(err);
    });
})();
