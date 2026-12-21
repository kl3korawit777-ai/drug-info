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
    syncURL();
  }

  function createCard(d, lang) {
    var card = document.createElement("a");
    card.className = "drug-card";
    card.href = "drug.html?id=" + encodeURIComponent(d.id);

    var catColor = getCategoryColor(d.category);

    // Left accent bar keyed to the category colour
    var stripe = document.createElement("span");
    stripe.className = "card-stripe";
    stripe.style.background = catColor;
    card.appendChild(stripe);

    var h3 = document.createElement("h3");
    var primary = d.name[lang] || d.name.th || d.name.en;
    h3.textContent = primary;
    if (lang === "th" && d.name.en && d.name.en !== primary) {
      var en = document.createElement("span");
      en.className = "card-en";
      en.textContent = " (" + d.name.en + ")";
      h3.appendChild(en);
    }
    card.appendChild(h3);

    if (d.brandNames && d.brandNames.length) {
      var brands = document.createElement("p");
      brands.className = "card-brands";
      brands.textContent = d.brandNames.slice(0, 3).join(" · ");
      card.appendChild(brands);
    }

    if (window.Account) card.appendChild(favButton(d.id));

    return card;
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
