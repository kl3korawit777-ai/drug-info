// Detail page: one drug by ?id=. Left sidebar = section nav (TOC) for this
// drug, centre = content, right = the drug's images.
(function () {
  "use strict";

  var detailEl = document.getElementById("detail");
  var navEl = document.getElementById("detail-nav");
  var figuresEl = document.getElementById("detail-figures");
  var navToggle = document.getElementById("detail-nav-toggle");

  var layoutEl = document.querySelector(".detail-layout");
  var drug = null;
  var categories = [];
  var me = null;
  var isFav = false;
  var observer = null;

  var params = new URLSearchParams(window.location.search);
  var id = params.get("id");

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

  function getCategoryInfo(catId) {
    return categories.find(function (c) { return c.id === catId; }) || null;
  }
  function categoryName(catId) {
    var cat = getCategoryInfo(catId);
    return cat ? (cat.name[I18N.getLang()] || cat.name.th || cat.name.en) : catId;
  }

  // ─── Section builders (each returns an element with an id) ──────
  function section(id, labelKey, buildBody) {
    var wrap = document.createElement("section");
    wrap.className = "detail-field";
    wrap.id = "sec-" + id;

    var h2 = document.createElement("h2");
    h2.textContent = I18N.t(labelKey);
    wrap.appendChild(h2);

    buildBody(wrap);
    return wrap;
  }

  // Split free text into blocks: blank lines separate blocks; consecutive
  // lines starting with "- " or "• " become a bullet list.
  function parseBlocks(text) {
    var blocks = [];
    String(text).split(/\n\s*\n/).forEach(function (chunk) {
      var lines = chunk.split(/\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      if (!lines.length) return;
      var bullets = lines.every(function (l) { return /^[-•]\s+/.test(l); });
      if (bullets) {
        blocks.push({ type: "ul", items: lines.map(function (l) { return l.replace(/^[-•]\s+/, ""); }) });
      } else {
        blocks.push({ type: "p", text: lines.join(" ") });
      }
    });
    return blocks;
  }

  // Append a text string to `el`, turning bare URLs into a "source" link.
  function appendText(el, text) {
    var re = /(https?:\/\/[^\s]+)/g;
    var last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) el.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = document.createElement("a");
      a.className = "detail-source";
      a.href = m[0];
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = I18N.t("evidenceSource");
      el.appendChild(a);
      last = m.index + m[0].length;
    }
    if (last < text.length) el.appendChild(document.createTextNode(text.slice(last)));
  }

  function mountBlocks(container, blocks) {
    blocks.forEach(function (b) {
      if (b.type === "ul") {
        var ul = document.createElement("ul");
        ul.className = "detail-list";
        b.items.forEach(function (it) {
          var li = document.createElement("li");
          appendText(li, it);
          ul.appendChild(li);
        });
        container.appendChild(ul);
      } else {
        var p = document.createElement("p");
        appendText(p, b.text);
        container.appendChild(p);
      }
    });
  }

  // A collapsible "show details & evidence" block. Returns null if empty.
  function makeMore(blocks) {
    if (!blocks.length) return null;
    var frag = document.createDocumentFragment();

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "more-toggle";
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = I18N.t("showDetail");

    var body = document.createElement("div");
    body.className = "detail-more";
    body.hidden = true;
    mountBlocks(body, blocks);
    if (window.Glossary) Glossary.annotate(body);

    btn.addEventListener("click", function () {
      var open = body.hidden;
      body.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = I18N.t(open ? "hideDetail" : "showDetail");
    });

    frag.appendChild(btn);
    frag.appendChild(body);
    return frag;
  }

  // Plain-language section: first block = always-visible summary,
  // the rest folds behind a "show details" toggle.
  function easySection(id, labelKey, value) {
    if (!value) return null;
    return section(id, labelKey, function (wrap) {
      var blocks = parseBlocks(value);
      if (!blocks.length) return;

      var lead = document.createElement("div");
      lead.className = "detail-summary";
      mountBlocks(lead, [blocks[0]]);
      wrap.appendChild(lead);

      var more = makeMore(blocks.slice(1));
      if (more) wrap.appendChild(more);
    });
  }

  // Compact table summarising the drug across its main dimensions.
  function summaryTableSection(id, labelKey, rows, lang) {
    if (!Array.isArray(rows) || !rows.length) return null;
    return section(id, labelKey, function (wrap) {
      var scroll = document.createElement("div");
      scroll.className = "summary-wrap";
      var table = document.createElement("table");
      table.className = "summary-table";

      var thead = document.createElement("thead");
      var htr = document.createElement("tr");
      ["summaryAspect", "summaryVerdict"].forEach(function (k) {
        var th = document.createElement("th");
        th.textContent = I18N.t(k);
        htr.appendChild(th);
      });
      thead.appendChild(htr);
      table.appendChild(thead);

      var tbody = document.createElement("tbody");
      rows.forEach(function (row) {
        var tr = document.createElement("tr");

        var aspect = document.createElement("th");
        aspect.scope = "row";
        aspect.className = "summary-aspect";
        aspect.textContent = (row.label && (row.label[lang] || row.label.th || row.label.en)) || "";
        if (typeof row.score === "number") {
          var mini = document.createElement("span");
          mini.className = "summary-score";
          var s = Math.max(0, Math.min(5, Math.round(row.score)));
          mini.textContent = I18N.t("efficacyScore").replace("{n}", String(s));
          aspect.appendChild(mini);
        }
        tr.appendChild(aspect);

        var verdict = document.createElement("td");
        verdict.textContent = (row.text && (row.text[lang] || row.text.th || row.text.en)) || "";
        tr.appendChild(verdict);

        tbody.appendChild(tr);
      });
      table.appendChild(tbody);
      scroll.appendChild(table);
      wrap.appendChild(scroll);
    });
  }

  // Vaccine dose schedule: one row per dose.
  function scheduleSection(id, labelKey, list, lang) {
    if (!Array.isArray(list) || !list.length) return null;
    return section(id, labelKey, function (wrap) {
      var ol = document.createElement("ol");
      ol.className = "ref-list vaccine-schedule";
      list.forEach(function (row) {
        var li = document.createElement("li");
        var when = document.createElement("span");
        when.className = "ref-cite";
        when.textContent = (row.when && row.when[lang]) || "";
        li.appendChild(when);
        var note = row.note && row.note[lang];
        if (note) {
          var small = document.createElement("span");
          small.className = "detail-note";
          small.textContent = " — " + note;
          li.appendChild(small);
        }
        ol.appendChild(li);
      });
      wrap.appendChild(ol);
    });
  }

  function referencesSection(id, labelKey, list) {
    if (!Array.isArray(list) || !list.length) return null;
    return section(id, labelKey, function (wrap) {
      var ol = document.createElement("ol");
      ol.className = "ref-list";
      list.forEach(function (ref) {
        var li = document.createElement("li");
        var cite = document.createElement("span");
        cite.className = "ref-cite";
        cite.textContent = ref.cite || ref.url || "";
        li.appendChild(cite);
        if (ref.url) {
          li.appendChild(document.createTextNode(" "));
          var a = document.createElement("a");
          a.className = "detail-source ref-link";
          a.href = ref.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = I18N.t("openDoc");
          li.appendChild(a);
        }
        ol.appendChild(li);
      });
      wrap.appendChild(ol);
    });
  }

  var IX_ICONS = {
    warn: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v5" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="17.5" r="1.1" fill="currentColor" stroke="none"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    good: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8" stroke-width="2" stroke-linecap="round"/>'
  };
  function ixIcon(level) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("class", "ix-icon");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = IX_ICONS[level] || IX_ICONS.warn;
    return svg;
  }
  var IX_LABEL = { warn: "ixWarn", ok: "ixOk", good: "ixGood" };

  function interactionsSection(id, labelKey, data, lang) {
    if (!data) return null;
    var list = Array.isArray(data.list) ? data.list : [];
    if (!list.length) return easySection(id, labelKey, data[lang]);

    return section(id, labelKey, function (wrap) {
      // legend doubles as a filter: tap a level to show only those cards
      var legend = document.createElement("div");
      legend.className = "ix-legend";
      legend.setAttribute("role", "group");
      var levels = ["good", "ok", "warn"].filter(function (lv) {
        return list.some(function (x) { return (x.level || "warn") === lv; });
      });
      var chips = [];
      function applyFilter(level) {
        chips.forEach(function (c) {
          var on = c.getAttribute("data-level") === level;
          c.classList.toggle("active", on);
          c.setAttribute("aria-pressed", on ? "true" : "false");
        });
        wrap.querySelectorAll(".ix-card").forEach(function (card) {
          card.hidden = level !== "all" && card.getAttribute("data-level") !== level;
        });
      }
      function chipFor(level, label) {
        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "ix-chip ix-" + level;
        chip.setAttribute("data-level", level);
        if (level !== "all") chip.appendChild(ixIcon(level));
        chip.appendChild(document.createTextNode(label));
        chip.addEventListener("click", function () { applyFilter(level); });
        chips.push(chip);
        legend.appendChild(chip);
      }
      if (levels.length > 1) chipFor("all", I18N.t("ixAll"));
      levels.forEach(function (lv) { chipFor(lv, I18N.t(IX_LABEL[lv])); });
      wrap.appendChild(legend);
      if (levels.length > 1) setTimeout(function () { applyFilter("all"); }, 0);

      list.forEach(function (item) {
        var lv = item.level || "warn";
        var card = document.createElement("article");
        card.className = "ix-card ix-" + lv;
        card.setAttribute("data-level", lv);

        var head = document.createElement("div");
        head.className = "ix-head";
        head.appendChild(ixIcon(lv));
        var name = document.createElement("span");
        name.className = "ix-with";
        name.textContent = (item.with && (item.with[lang] || item.with.th || item.with.en)) || "";
        head.appendChild(name);
        if (item.evidence && item.evidence[lang]) {
          var badge = document.createElement("span");
          badge.className = "ix-badge";
          badge.textContent = I18N.t("ixEvidence") + ": " + item.evidence[lang];
          head.appendChild(badge);
        }
        card.appendChild(head);

        var plain = document.createElement("p");
        plain.className = "ix-plain";
        plain.textContent = (item.plain && (item.plain[lang] || item.plain.th || item.plain.en)) || "";
        card.appendChild(plain);

        if (item.detail && item.detail[lang]) {
          var more = makeMore(parseBlocks(item.detail[lang]));
          if (more) card.appendChild(more);
        }
        wrap.appendChild(card);
      });

      if (data.note && data.note[lang]) {
        var note = document.createElement("p");
        note.className = "ix-note";
        note.textContent = data.note[lang];
        wrap.appendChild(note);
      }
      if (data.source) {
        var link = document.createElement("a");
        link.className = "detail-source ix-source";
        link.href = data.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = I18N.t("evidenceSource");
        wrap.appendChild(link);
      }
    });
  }

  function buildMeter(score) {
    score = Math.max(0, Math.min(5, Math.round(score || 0)));
    var meter = document.createElement("div");
    meter.className = "rating-meter";
    meter.setAttribute("role", "img");
    meter.setAttribute("aria-label", I18N.t("efficacyScore").replace("{n}", String(score)));
    for (var i = 1; i <= 5; i++) {
      var seg = document.createElement("span");
      seg.className = "rating-seg" + (i <= score ? " on" : "");
      meter.appendChild(seg);
    }
    var num = document.createElement("span");
    num.className = "rating-num";
    num.textContent = I18N.t("efficacyScore").replace("{n}", String(score));
    meter.appendChild(num);
    return meter;
  }

  function ratingSection(id, labelKey, data, lang) {
    return section(id, labelKey, function (wrap) {
      wrap.appendChild(buildMeter(data.score));
      if (data[lang]) {
        var p = document.createElement("p");
        p.textContent = data[lang];
        wrap.appendChild(p);
      }
      if (data.source) {
        var link = document.createElement("a");
        link.className = "detail-source";
        link.href = data.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = I18N.t("evidenceSource");
        wrap.appendChild(link);
      }
    });
  }

  // Score meter + plain-language summary + collapsible detail.
  function ratingEasySection(id, labelKey, data, lang) {
    if (!data || (!data[lang] && typeof data.score !== "number")) return null;
    return section(id, labelKey, function (wrap) {
      if (typeof data.score === "number") wrap.appendChild(buildMeter(data.score));

      var blocks = parseBlocks(data[lang] || "");
      if (blocks.length) {
        var lead = document.createElement("div");
        lead.className = "detail-summary";
        mountBlocks(lead, [blocks[0]]);
        wrap.appendChild(lead);
        var more = makeMore(blocks.slice(1));
        if (more) wrap.appendChild(more);
      }
      if (data.source) {
        var link = document.createElement("a");
        link.className = "detail-source";
        link.href = data.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = I18N.t("evidenceSource");
        wrap.appendChild(link);
      }
    });
  }

  function notesSection(id, lang) {
    return section(id, "privateNote", function (wrap) {
      wrap.classList.add("notes-box");
      var ta = document.createElement("textarea");
      ta.className = "notes-input";
      ta.rows = 3;
      ta.placeholder = lang === "en"
        ? "Only you can see this…"
        : "บันทึกไว้ให้ตัวเอง เห็นเฉพาะคุณ…";
      wrap.appendChild(ta);

      var status = document.createElement("span");
      status.className = "notes-status";
      wrap.appendChild(status);

      window.Account.getNote(drug.id).then(function (body) { ta.value = body; });

      var timer = 0;
      ta.addEventListener("input", function () {
        status.textContent = lang === "en" ? "saving…" : "กำลังบันทึก…";
        clearTimeout(timer);
        timer = setTimeout(function () {
          window.Account.saveNote(drug.id, ta.value)
            .then(function () { status.textContent = lang === "en" ? "saved" : "บันทึกแล้ว"; })
            .catch(function () { status.textContent = lang === "en" ? "save failed" : "บันทึกไม่สำเร็จ"; });
        }, 700);
      });
    });
  }

  function favButton() {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fav-btn fav-btn-lg" + (isFav ? " on" : "");
    btn.textContent = isFav ? "★" : "☆";
    btn.setAttribute("aria-pressed", isFav ? "true" : "false");
    btn.setAttribute("aria-label", I18N.getLang() === "en" ? "Save drug" : "บันทึกยา");
    btn.addEventListener("click", function () {
      btn.disabled = true;
      window.Account.toggleFavorite(drug.id)
        .then(function (on) {
          isFav = on;
          btn.classList.toggle("on", on);
          btn.textContent = on ? "★" : "☆";
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        })
        .catch(function () {})
        .finally(function () { btn.disabled = false; });
    });
    return btn;
  }

  // ─── Sidebar (table of contents) ──────────────────────────────
  function renderNav(items) {
    if (!navEl) return;
    navEl.innerHTML = "";

    var title = document.createElement("p");
    title.className = "nav-title";
    title.textContent = I18N.t("onThisPage");
    navEl.appendChild(title);

    items.forEach(function (it, idx) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-item" + (idx === 0 ? " active" : "");
      btn.dataset.target = it.id;

      var label = document.createElement("span");
      label.className = "nav-label";
      label.textContent = it.label;
      btn.appendChild(label);

      btn.addEventListener("click", function () {
        var el = document.getElementById(it.id);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        setActive(it.id);
        closeNavOnMobile();
      });
      navEl.appendChild(btn);
    });

    // Chemical structure lives in the sidebar — click to view it enlarged
    if (drug.structure) {
      var name = drug.name[I18N.getLang()] || drug.name.en;
      var caption = name + " — " + I18N.t("structureAlt");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "nav-structure";
      btn.setAttribute("aria-label", caption);

      var img = document.createElement("img");
      img.src = drug.structure;
      img.loading = "lazy";
      img.alt = "";
      img.onerror = function () { btn.remove(); };

      var cap = document.createElement("span");
      cap.className = "nav-structure-cap";
      cap.textContent = I18N.t("structureAlt");

      btn.appendChild(img);
      btn.appendChild(cap);
      btn.addEventListener("click", function () { openLightbox(drug.structure, caption); });
      navEl.appendChild(btn);
    }
  }

  // ─── Lightbox for the structure image ─────────────────────────
  function openLightbox(src, caption) {
    var ov = document.createElement("div");
    ov.className = "lightbox";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", caption);

    var inner = document.createElement("div");
    inner.className = "lightbox-inner";

    var close = document.createElement("button");
    close.type = "button";
    close.className = "lightbox-close";
    close.setAttribute("aria-label", I18N.getLang() === "en" ? "Close" : "ปิด");
    close.innerHTML = "&times;";

    var img = document.createElement("img");
    img.src = src;
    img.alt = caption;

    var cap = document.createElement("p");
    cap.className = "lightbox-cap";
    cap.textContent = caption;

    inner.appendChild(close);
    inner.appendChild(img);
    inner.appendChild(cap);
    ov.appendChild(inner);

    function done() {
      ov.remove();
      document.removeEventListener("keydown", onKey);
    }
    function onKey(e) { if (e.key === "Escape") done(); }
    ov.addEventListener("click", function (e) { if (e.target === ov) done(); });
    close.addEventListener("click", done);
    document.addEventListener("keydown", onKey);

    document.body.appendChild(ov);
    close.focus();
  }

  function setActive(targetId) {
    if (!navEl) return;
    navEl.querySelectorAll(".nav-item").forEach(function (b) {
      b.classList.toggle("active", b.dataset.target === targetId);
    });
  }

  function spyOn(items) {
    if (observer) observer.disconnect();
    if (!("IntersectionObserver" in window)) return;
    observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-84px 0px -65% 0px", threshold: 0 }
    );
    items.forEach(function (it) {
      var el = document.getElementById(it.id);
      if (el) observer.observe(el);
    });
  }

  // ─── Figures (right column) — the drug's photo only ──────────
  function renderFigures(lang, primary) {
    if (!figuresEl) return;
    figuresEl.innerHTML = "";

    var shots = [];
    if (drug.photo) shots.push({ src: drug.photo, key: drug.kind === "vaccine" ? "photoAltVaccine" : "photoAlt", credit: drug.photoCredit });

    if (!shots.length) {
      figuresEl.hidden = true;
      if (layoutEl) layoutEl.classList.add("no-figures");
      return;
    }
    figuresEl.hidden = false;
    if (layoutEl) layoutEl.classList.remove("no-figures");

    shots.forEach(function (shot) {
      var fig = document.createElement("figure");
      fig.className = "detail-figure";
      var img = document.createElement("img");
      img.src = shot.src;
      img.loading = "lazy";
      img.alt = primary + " — " + I18N.t(shot.key);
      img.onerror = function () {
        fig.remove();
        if (!figuresEl.children.length) {
          figuresEl.hidden = true;
          if (layoutEl) layoutEl.classList.add("no-figures");
        }
      };
      var cap = document.createElement("figcaption");
      cap.textContent = I18N.t(shot.key);
      fig.appendChild(img);
      fig.appendChild(cap);
      // Licence credit: "Photo: author · CC BY-SA 4.0 · Wikimedia Commons"
      var cr = shot.credit;
      if (cr && /^https:\/\//.test(cr.source)) {
        var credit = document.createElement("p");
        credit.className = "detail-credit";
        credit.appendChild(document.createTextNode(I18N.t("photoBy") + " " + cr.author + " · "));
        var lic = document.createElement(cr.licenseUrl && /^https:\/\//.test(cr.licenseUrl) ? "a" : "span");
        lic.textContent = cr.license;
        if (lic.tagName === "A") { lic.href = cr.licenseUrl; lic.target = "_blank"; lic.rel = "noopener license"; }
        credit.appendChild(lic);
        credit.appendChild(document.createTextNode(" · "));
        var src = document.createElement("a");
        src.href = cr.source; src.target = "_blank"; src.rel = "noopener";
        src.textContent = /wikimedia\.org/.test(cr.source) ? "Wikimedia Commons" : I18N.t("photoSource");
        credit.appendChild(src);
        fig.appendChild(credit);
      }
      figuresEl.appendChild(fig);
    });
  }

  // ─── Main render ─────────────────────────────────────────────
  function render() {
    var lang = I18N.getLang();
    detailEl.innerHTML = "";
    if (navEl) navEl.innerHTML = "";
    if (figuresEl) { figuresEl.innerHTML = ""; figuresEl.hidden = true; }

    if (!drug) {
      var msg = document.createElement("p");
      msg.className = "empty-state";
      msg.textContent = I18N.t("notFound");
      detailEl.appendChild(msg);
      document.title = I18N.t("notFound");
      return;
    }

    var primary = drug.name[lang] || drug.name.th || drug.name.en;
    var secondary = lang === "th" ? drug.name.en : drug.name.th;
    document.title = primary + " — " + I18N.t("siteTitle");

    // Header block
    var head = document.createElement("header");
    head.className = "detail-head";

    var h1 = document.createElement("h1");
    h1.textContent = primary;
    if (window.Account && drug) h1.appendChild(favButton());
    head.appendChild(h1);

    if (secondary) {
      var sub = document.createElement("p");
      sub.className = "sub-name";
      sub.lang = lang === "th" ? "en" : "th";
      sub.textContent = secondary;
      head.appendChild(sub);
    }

    var catInfo = getCategoryInfo(drug.category);
    var cat = document.createElement("span");
    cat.className = "card-cat";
    cat.textContent = categoryName(drug.category);
    if (catInfo && catInfo.color) {
      cat.style.background = catInfo.color + "18";
      cat.style.color = catInfo.color;
    }
    head.appendChild(cat);

    // Review status: drafts are shown with a visible note until a pharmacist
    // or teacher has checked them (board step 12).
    var badge = document.createElement("span");
    if (drug.status === "reviewed" && drug.reviewedAt) {
      badge.className = "review-badge review-ok";
      badge.textContent = (lang === "en" ? "Reviewed " : "ตรวจทานล่าสุด ") + drug.reviewedAt;
    } else {
      badge.className = "review-badge review-draft";
      badge.textContent = lang === "en" ? "Draft: not yet reviewed" : "ร่าง: ยังไม่ได้ตรวจทาน";
    }
    head.appendChild(badge);

    if (drug.brandNames && drug.brandNames.length) {
      var brands = document.createElement("p");
      brands.className = "detail-brands";
      brands.textContent = (lang === "en" ? "Brand names: " : "ชื่อการค้า: ") + drug.brandNames.join(", ");
      head.appendChild(brands);
    }

    if (drug.summary && drug.summary[lang]) {
      var lead = document.createElement("p");
      lead.className = "detail-lead";
      lead.textContent = drug.summary[lang];
      head.appendChild(lead);
    }
    detailEl.appendChild(head);

    // Sections
    var items = [];
    function add(el, id, label) {
      if (!el) return;
      detailEl.appendChild(el);
      items.push({ id: "sec-" + id, label: label });
    }

    add(summaryTableSection("summary", "summary", drug.summaryTable, lang), "summary", I18N.t("summary"));

    if (drug.kind === "vaccine") {
      add(easySection("ageRange", "ageRange", drug.ageRange && drug.ageRange[lang]), "ageRange", I18N.t("ageRange"));
      add(scheduleSection("schedule", "schedule", drug.schedule, lang), "schedule", I18N.t("schedule"));
      add(easySection("contraindications", "contraindications", drug.contraindications && drug.contraindications[lang]), "contraindications", I18N.t("contraindications"));
      add(easySection("adverseEvents", "adverseEvents", drug.adverseEvents && drug.adverseEvents[lang]), "adverseEvents", I18N.t("adverseEvents"));
    }

    add(easySection("indications", "indications", drug.indications && drug.indications[lang]), "indications", I18N.t("indications"));
    add(easySection("properties", "howItWorks", drug.properties && drug.properties[lang]), "properties", I18N.t("howItWorks"));
    add(easySection("dosage", "dosage", drug.dosage && drug.dosage[lang]), "dosage", I18N.t("dosage"));
    add(easySection("sideEffects", "sideEffects", drug.sideEffects && drug.sideEffects[lang]), "sideEffects", I18N.t("sideEffects"));
    add(easySection("warnings", "warnings", drug.warnings && drug.warnings[lang]), "warnings", I18N.t("warnings"));

    if (drug.safety && (drug.safety[lang] || typeof drug.safety.score === "number")) {
      var safetyEl = drug.safety[lang] && /\n\s*\n/.test(drug.safety[lang])
        ? ratingEasySection("safety", "safety", drug.safety, lang)
        : ratingSection("safety", "safety", drug.safety, lang);
      add(safetyEl, "safety", I18N.t("safety"));
    }

    add(interactionsSection("interactions", "interactions", drug.interactions, lang), "interactions", I18N.t("interactions"));

    if (drug.efficacy && (drug.efficacy[lang] || typeof drug.efficacy.score === "number")) {
      var effEl = drug.efficacy[lang] && /\n\s*\n/.test(drug.efficacy[lang])
        ? ratingEasySection("efficacy", "efficacy", drug.efficacy, lang)
        : ratingSection("efficacy", "efficacy", drug.efficacy, lang);
      add(effEl, "efficacy", I18N.t("efficacy"));
    }

    if (drug.price && drug.price.range && drug.price.range[lang]) {
      add(easySection("price", "price", drug.price.range[lang]), "price", I18N.t("price"));
    }

    if (me) {
      add(notesSection("notes", lang), "notes", I18N.t("privateNote"));
    }

    add(referencesSection("references", "references", drug.references), "references", I18N.t("references"));

    var toggles = detailEl.querySelectorAll(".more-toggle");
    if (toggles.length) {
      var allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "detail-expand-all";
      allBtn.dataset.state = "collapsed";
      allBtn.textContent = I18N.t("expandAll");
      allBtn.addEventListener("click", function () {
        var expand = allBtn.dataset.state === "collapsed";
        detailEl.querySelectorAll(".more-toggle").forEach(function (b) {
          var body = b.nextElementSibling;
          if (body && body.hidden === expand) b.click();
        });
        allBtn.dataset.state = expand ? "expanded" : "collapsed";
        allBtn.textContent = I18N.t(expand ? "collapseAll" : "expandAll");
      });
      head.appendChild(allBtn);
    }

    renderNav(items);
    spyOn(items);
    renderFigures(lang, primary);
  }

  I18N.onChange(render);

  detailEl.innerHTML = "<p class='empty-state'>" + I18N.t("loading") + "</p>";

  Promise.all([loadJSON("data/drugs.json"), loadJSON("data/categories.json")])
    .then(function (results) {
      categories = results[1];
      drug = results[0].find(function (d) { return d.id === id; }) || null;
      return window.Account ? window.Account.me() : null;
    })
    .then(function (user) {
      me = user;
      return drug && window.Account ? window.Account.favorites() : null;
    })
    .then(function (set) {
      if (set) isFav = set.has(drug.id);
      render();
      // Links from the chat point at a section: drug.html?id=x#sec-dosage
      var target = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) setTimeout(function () { target.scrollIntoView({ block: "start" }); }, 60);
    })
    .catch(function (err) {
      detailEl.innerHTML = "";
      var msg = document.createElement("p");
      msg.className = "empty-state";
      msg.textContent = "⚠ " + err.message;
      detailEl.appendChild(msg);
      console.error(err);
    });
})();
