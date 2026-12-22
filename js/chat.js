// Panta AI: floating Q&A chat. Talks to the Cloudflare Worker in worker/.
// The Worker URL comes from <meta name="pharrex-chat-url">. With no URL, or
// when the Worker does not answer, the chat button is never shown.
(function () {
  "use strict";

  var meta = document.querySelector('meta[name="pharrex-chat-url"]');
  var base = (meta && meta.content.trim()) || "";
  if (!base && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) base = "http://localhost:8787";
  base = base.replace(/\/$/, "");
  if (!base || !window.fetch || !window.ReadableStream) return;

  var MAX_LEN = 500;
  var SLEEP_AFTER_MS = 60000;
  var SECTION_LABEL = {
    summary: "summary", ageRange: "ageRange", schedule: "schedule",
    contraindications: "contraindications", adverseEvents: "adverseEvents",
    indications: "indications", properties: "howItWorks", dosage: "dosage",
    sideEffects: "sideEffects", warnings: "warnings", safety: "safety",
    interactions: "interactions", efficacy: "efficacy", price: "price"
  };

  var t = function (k) { return window.I18N ? I18N.t(k) : k; };
  var lang = function () { return window.I18N ? I18N.getLang() : "th"; };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  // ---- Mascot: one SVG built from the same parts as the character sheet ----
  var uid = 0;
  function mascot(extraClass) {
    uid += 1;
    var g = "pantaBody" + uid, h = "pantaHand" + uid;
    var dots = "";
    for (var i = 0; i < 5; i++) {
      var a = (-90 + i * 72) * Math.PI / 180;
      dots += '<circle cx="' + (200 + 17 * Math.cos(a)).toFixed(1) + '" cy="' + (276 + 17 * Math.sin(a)).toFixed(1) + '" r="6"/>';
    }
    var wrap = document.createElement("span");
    wrap.className = "panta " + (extraClass || "");
    wrap.setAttribute("aria-hidden", "true");
    wrap.innerHTML =
      '<svg viewBox="40 40 330 330" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="' + g + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a3ff0"/><stop offset=".5" stop-color="#3f6ff5"/><stop offset="1" stop-color="#31e3ea"/></linearGradient>' +
      '<radialGradient id="' + h + '" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#8f8cff"/><stop offset=".6" stop-color="#4b5df2"/><stop offset="1" stop-color="#3a3fd6"/></radialGradient></defs>' +
      '<g class="p-alert"><circle cx="318" cy="92" r="30" fill="#ffb020"/><rect x="313" y="72" width="10" height="26" rx="5" fill="#fff"/><circle cx="318" cy="108" r="6" fill="#fff"/></g>' +
      '<g class="p-zzz"><text x="300" y="98">Z</text><text x="330" y="70" font-size="26">z</text></g>' +
      '<g class="p-bob">' +
      '<g class="p-feet"><ellipse cx="165" cy="340" rx="34" ry="14" fill="#4a5ff0"/><ellipse cx="235" cy="340" rx="34" ry="14" fill="#4a5ff0"/></g>' +
      '<polygon points="200,88 300,158 276,292 124,292 100,158" fill="url(#' + g + ')" stroke="url(#' + g + ')" stroke-width="44" stroke-linejoin="round"/>' +
      '<path d="M128 112 Q180 70 214 78" stroke="#fff" stroke-width="10" stroke-linecap="round" fill="none" opacity=".45"/>' +
      '<rect x="110" y="142" width="180" height="104" rx="48" fill="#121640" stroke="#3550c8" stroke-width="5"/>' +
      '<g class="p-eyes p-eyes-open"><g class="p-blink"><ellipse cx="166" cy="194" rx="19" ry="25"/><ellipse cx="234" cy="194" rx="19" ry="25"/></g></g>' +
      '<g class="p-eyes p-eyes-happy"><path d="M148 200 Q166 174 184 200"/><path d="M216 200 Q234 174 252 200"/></g>' +
      '<g class="p-eyes p-eyes-closed"><path d="M148 192 Q166 208 184 192"/><path d="M216 192 Q234 208 252 192"/></g>' +
      '<g class="p-eyes p-eyes-up"><ellipse cx="163" cy="186" rx="17" ry="22"/><ellipse cx="231" cy="186" rx="17" ry="22"/></g>' +
      '<path class="p-mouth p-mouth-smile" d="M186 220 Q200 232 214 220"/>' +
      '<path class="p-mouth p-mouth-hmm" d="M190 226 Q202 221 212 224"/>' +
      '<path class="p-mouth p-mouth-grin" d="M182 216 Q200 240 218 216 Z"/>' +
      '<g class="p-chest">' + dots + '</g>' +
      '<circle class="p-hand p-hand-l" cx="64" cy="246" r="31" fill="url(#' + h + ')"/>' +
      '<circle class="p-hand p-hand-r" cx="336" cy="246" r="31" fill="url(#' + h + ')"/>' +
      '</g></svg>';
    return wrap;
  }

  function setPose(pose) {
    [fabMascot, headMascot].forEach(function (m) {
      m.className = m.className.replace(/\bis-\w+/g, "").trim() + " is-" + pose;
    });
  }

  // ---- DOM ----
  var fab = el("button", "panta-fab");
  fab.type = "button";
  fab.hidden = true;
  var fabMascot = mascot("panta-fab-art");
  fab.appendChild(fabMascot);

  var panel = el("section", "chat-panel");
  panel.hidden = true;
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "false");
  panel.id = "chat-panel";
  fab.setAttribute("aria-controls", panel.id);
  fab.setAttribute("aria-expanded", "false");

  var head = el("header", "chat-head");
  var headMascot = mascot("panta-head-art");
  var titleBox = el("div", "chat-title-box");
  var title = el("h2", "chat-title", "Panta AI");
  title.id = "chat-title";
  panel.setAttribute("aria-labelledby", title.id);
  var subtitle = el("p", "chat-subtitle");
  titleBox.appendChild(title);
  titleBox.appendChild(subtitle);
  var resetBtn = el("button", "chat-reset", "↺");
  resetBtn.type = "button";
  var closeBtn = el("button", "chat-close", "×");
  closeBtn.type = "button";
  head.appendChild(headMascot);
  head.appendChild(titleBox);
  head.appendChild(resetBtn);
  head.appendChild(closeBtn);

  var log = el("div", "chat-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");

  var suggest = el("div", "chat-suggest");

  var form = el("form", "chat-form");
  var input = el("textarea", "chat-input");
  input.rows = 2;
  input.maxLength = MAX_LEN;
  input.id = "chat-input";
  var inputLabel = el("label", "visually-hidden");
  inputLabel.htmlFor = input.id;
  var row = el("div", "chat-form-row");
  var counter = el("span", "chat-counter");
  var sendBtn = el("button", "chat-send");
  sendBtn.type = "submit";
  // Phase 3: photo of a medicine pack. capture=environment opens the back
  // camera on phones; on a computer it is a normal file picker.
  var camBtn = el("button", "chat-cam", "📷");
  camBtn.type = "button";
  var camInput = el("input", "visually-hidden");
  camInput.type = "file";
  camInput.accept = "image/*";
  camInput.setAttribute("capture", "environment");
  camInput.tabIndex = -1;
  var rowEnd = el("div", "chat-form-actions");
  rowEnd.appendChild(camBtn);
  rowEnd.appendChild(sendBtn);
  row.appendChild(counter);
  row.appendChild(rowEnd);
  form.appendChild(camInput);
  form.appendChild(inputLabel);
  form.appendChild(input);
  form.appendChild(row);

  var disclaimer = el("p", "chat-disclaimer");

  panel.appendChild(head);
  panel.appendChild(log);
  panel.appendChild(suggest);
  panel.appendChild(form);
  panel.appendChild(disclaimer);

  function paintText() {
    fab.setAttribute("aria-label", t("chatOpen"));
    fab.title = t("chatOpen");
    subtitle.textContent = t("chatSubtitle");
    closeBtn.setAttribute("aria-label", t("chatClose"));
    resetBtn.setAttribute("aria-label", t("chatReset"));
    resetBtn.title = t("chatReset");
    input.placeholder = t("chatPlaceholder");
    inputLabel.textContent = t("chatPlaceholder");
    sendBtn.textContent = t("chatSend");
    camBtn.setAttribute("aria-label", t("photoButton"));
    camBtn.title = t("photoButton") + " — " + t("photoTip");
    disclaimer.textContent = t("chatDisclaimer");
    updateCounter();
    paintStarters();
    if (!log.children.length) addBot(t("chatHello"));
    else if (log.firstChild && log.firstChild.dataset.greeting) log.firstChild.querySelector(".chat-text").textContent = t("chatHello");
  }

  // Starter questions: 3 picked at random from a pool of 12, so each new
  // visit (and each "↺") shows a different mix.
  var POOL_SIZE = 12;
  var starterPicks = null;
  function pickStarters() {
    var all = [];
    for (var i = 1; i <= POOL_SIZE; i++) all.push(i);
    for (var j = all.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var tmp = all[j]; all[j] = all[k]; all[k] = tmp;
    }
    starterPicks = all.slice(0, 3);
  }
  function starters() {
    if (!starterPicks) pickStarters();
    return starterPicks.map(function (n) { return t("chatTry" + n); });
  }
  function paintStarters() {
    suggest.innerHTML = "";
    starters().forEach(function (q) {
      var b = el("button", "chat-chip", q);
      b.type = "button";
      b.addEventListener("click", function () { ask(q); });
      suggest.appendChild(b);
    });
  }

  function updateCounter() {
    counter.textContent = [...input.value].length + " / " + MAX_LEN;
  }

  // ---- Messages ----
  function addUser(text) {
    var b = el("div", "chat-msg chat-user");
    b.appendChild(el("p", "chat-text", text));
    log.appendChild(b);
    scroll();
  }

  function addBot(text) {
    var b = el("div", "chat-msg chat-bot");
    if (!log.children.length) b.dataset.greeting = "1";
    var p = el("p", "chat-text", text || "");
    b.appendChild(p);
    log.appendChild(b);
    scroll();
    return b;
  }

  function scroll() { log.scrollTop = log.scrollHeight; }

  var TAG = /\[\[([a-z0-9-]{1,60})#([A-Za-z]{1,30})\]\]/g;

  // Strip [[id#section]] tags (and an unfinished "[[..." at the end) from the
  // visible text; return the tags as sources.
  function splitSources(raw) {
    var sources = [];
    var seen = {};
    var visible = raw.replace(TAG, function (_, id, sec) {
      var key = id + "#" + sec;
      if (!seen[key]) { seen[key] = 1; sources.push({ id: id, sec: sec }); }
      return "";
    });
    visible = visible.replace(/\[\[[^\]]*$/, "").replace(/[ \t]+$/gm, "").trim();
    return { text: visible, sources: sources };
  }

  var POSES = ["wave", "happy", "think", "surprised", "warn"];

  // The last few turns, sent back so Panta understands "แล้วกินกับนมได้ไหม".
  // Kept in memory only: a reload or "↺" starts a new conversation.
  var MAX_TURNS = 4;
  var history = [];

  // Answers that carry a warning get the warning pose instead of the happy one.
  var WARN = /ห้าม|อันตราย|ไม่ควร|เสี่ยง|ระวัง|1669|หยุดยา|do not|don't|avoid|danger|risk|stop taking|emergency/i;

  // Next questions under a reply: the Worker's follow-ups for this medicine,
  // or the general examples after a greeting.
  function renderFollowups(bubble, list) {
    var box = el("div", "chat-followups");
    (list && list.length ? list : starters()).forEach(function (q) {
      var b = el("button", "chat-chip", q);
      b.type = "button";
      b.addEventListener("click", function () { ask(q); });
      box.appendChild(b);
    });
    bubble.appendChild(box);
  }

  function renderFeedback(bubble, question, topic) {
    var box = el("div", "chat-feedback");
    [["up", "👍", "chatUp"], ["down", "👎", "chatDown"]].forEach(function (v) {
      var b = el("button", "chat-vote", v[1]);
      b.type = "button";
      b.setAttribute("aria-label", t(v[2]));
      b.title = t(v[2]);
      b.addEventListener("click", function () {
        box.innerHTML = "";
        box.appendChild(el("span", "chat-vote-thanks", t("chatVoteThanks")));
        setPose(v[0] === "up" ? "happy" : "think");
        later(function () { if (!busy) setPose("idle"); }, 1600);
        fetch(base + "/api/feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ vote: v[0], question: question, topic: topic })
        }).catch(function () { /* a lost vote is fine */ });
      });
      box.appendChild(b);
    });
    bubble.appendChild(box);
  }

  function renderSources(bubble, sources, drugs) {
    var names = {};
    (drugs || []).forEach(function (d) { names[d.id] = d.name; });
    var valid = sources.filter(function (s) { return names[s.id]; });
    if (!valid.length) return;
    var box = el("div", "chat-sources");
    box.appendChild(el("span", "chat-sources-label", t("chatSources")));
    var seen = {};
    valid.forEach(function (s) {
      // A section the page doesn't have links to the drug page itself.
      var known = !!SECTION_LABEL[s.sec];
      var key = s.id + (known ? "#" + s.sec : "");
      if (seen[key]) return;
      seen[key] = true;
      var a = el("a", "chat-source");
      a.href = "drug.html?id=" + encodeURIComponent(s.id) + (known ? "#sec-" + encodeURIComponent(s.sec) : "");
      a.textContent = names[s.id] + (known ? " · " + t(SECTION_LABEL[s.sec]) : "");
      box.appendChild(a);
    });
    bubble.appendChild(box);
  }

  // ---- Photo of a medicine pack (Phase 3) ----
  var MAX_SIDE = 1024;

  // Shrink to at most 1024 px on the long side and re-encode as JPEG.
  // Re-encoding also drops EXIF data such as location.
  function shrinkPhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.naturalWidth * scale));
        c.height = Math.max(1, Math.round(img.naturalHeight * scale));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var data = c.toDataURL("image/jpeg", 0.8);
        if (data.indexOf("data:image/jpeg") !== 0) return reject(photoError(t("photoUnclear")));
        resolve(data);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(photoError(t("photoUnclear"))); };
      img.src = url;
    });
  }

  function addUserPhoto(dataUrl) {
    var b = el("div", "chat-msg chat-user chat-user-photo");
    var img = el("img", "chat-photo");
    img.src = dataUrl;
    img.alt = t("photoSent");
    b.appendChild(img);
    log.appendChild(b);
    scroll();
  }

  function readLine(r) {
    var parts = [].concat(r.brand || [], r.generic || []);
    if (r.strength) parts.push(r.strength);
    return parts.length ? t("photoRead") + " " + parts.join(" · ") : "";
  }

  // The visitor says which page it is: remember it so "กินกับนมได้ไหม" works next.
  function confirmDrug(bubble, m) {
    history.push({ q: t("photoSent"), a: t("photoIs") + " " + m.name, drugs: [m.id] });
    if (history.length > MAX_TURNS) history.shift();
    var box = bubble.querySelector(".chat-photo-actions");
    if (box) box.remove();
    var note = el("p", "chat-text", t("photoConfirmed").replace("{name}", m.name));
    bubble.appendChild(note);
    var links = el("div", "chat-sources");
    var a = el("a", "chat-source", t("photoOpen") + " " + m.name);
    a.href = "drug.html?id=" + encodeURIComponent(m.id);
    links.appendChild(a);
    bubble.appendChild(links);
    renderFollowups(bubble, m.followups);
    setPose("happy");
    later(function () { if (!busy) setPose("idle"); }, 2000);
    scroll();
  }

  // Only our own messages reach the visitor; a browser's "Failed to fetch"
  // or a JSON parse error does not.
  function photoError(msg) {
    var e = new Error(msg);
    e.forVisitor = true;
    return e;
  }

  function renderPhotoResult(bubble, res) {
    var textEl = bubble.querySelector(".chat-text");
    var matches = res.matches || [];
    var line = res.read ? readLine(res.read) : "";
    if (res.kind === "loose_pill") { textEl.textContent = t("photoLoose"); return; }
    if (res.kind === "not_medicine") { textEl.textContent = t("photoNotMed"); return; }
    if (res.kind === "unclear" || (!matches.length && !line)) { textEl.textContent = t("photoUnclear") + " " + t("photoTip"); return; }
    if (!matches.length) {
      textEl.textContent = line + "\n" + t("photoMissing");
      return;
    }
    // A name read with low confidence is never offered as the single answer.
    var unsure = res.confidence === "low";
    var one = !unsure && (matches.length === 1 || matches[0].score - matches[1].score >= 1.5);
    textEl.textContent = (one ? t("photoLikely").replace("{name}", matches[0].name) : unsure ? t("photoUnsure") : t("photoMany")) + (line ? "\n" + line : "");
    var box = el("div", "chat-photo-actions");
    (one ? [matches[0]] : matches).forEach(function (m) {
      var b = el("button", "chat-chip chat-chip-strong", one ? t("photoYes") : m.name);
      b.type = "button";
      b.addEventListener("click", function () { confirmDrug(bubble, m); });
      box.appendChild(b);
    });
    var no = el("button", "chat-chip", one ? t("photoNo") : t("photoNone"));
    no.type = "button";
    no.addEventListener("click", function () {
      box.remove();
      if (one && matches.length > 1) {
        renderPhotoResult(bubble, { kind: res.kind, confidence: res.confidence, read: res.read, matches: matches.slice(1).map(function (m) { return Object.assign({}, m, { score: 0 }); }) });
        return;
      }
      bubble.appendChild(el("p", "chat-text", t("photoRetry") + " " + t("photoTip")));
      scroll();
    });
    box.appendChild(no);
    bubble.appendChild(box);
  }

  function askPhoto(file) {
    if (!file || busy) return;
    wake();
    suggest.hidden = true;
    setBusy(true);
    var bubble;
    shrinkPhoto(file)
      .then(function (dataUrl) {
        addUserPhoto(dataUrl);
        bubble = addBot(t("photoReading"));
        bubble.classList.add("is-typing");
        return fetch(base + "/api/identify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image: dataUrl.slice(dataUrl.indexOf(",") + 1), lang: lang() })
        });
      })
      .then(function (r) {
        if (r.status === 413) throw photoError(t("photoTooBig"));
        if (r.status === 429) throw photoError(t("chatLimit"));
        if (!r.ok) throw photoError(t("chatError"));
        return r.json();
      })
      .then(function (res) {
        bubble.classList.remove("is-typing");
        renderPhotoResult(bubble, res);
        setBusy(false);
        setPose(res.matches && res.matches.length ? "happy" : "think");
        later(function () { if (!busy) setPose("idle"); }, 2000);
        scroll();
      })
      .catch(function (err) {
        if (!bubble) bubble = addBot("");
        bubble.classList.remove("is-typing");
        bubble.classList.add("is-error");
        bubble.querySelector(".chat-text").textContent = (err && err.forVisitor ? err.message : t("chatError"));
        setBusy(false);
        setPose("surprised");
        later(function () { if (!busy) setPose("idle"); }, 1800);
      });
  }

  camBtn.addEventListener("click", function () { if (!busy) camInput.click(); });
  camInput.addEventListener("change", function () {
    var f = camInput.files && camInput.files[0];
    camInput.value = "";
    if (f) askPhoto(f);
  });

  // ---- Talking to the Worker ----
  var busy = false;

  function setBusy(on) {
    busy = on;
    sendBtn.disabled = on;
    camBtn.disabled = on;
    input.disabled = on;
    setPose(on ? "think" : "idle");
  }

  function drugIdOnPage() {
    if (!/drug\.html$/.test(location.pathname)) return null;
    var id = new URLSearchParams(location.search).get("id");
    return id && /^[a-z0-9-]{1,60}$/.test(id) ? id : null;
  }

  function ask(question) {
    question = String(question || "").trim();
    if (!question || busy) return;
    if ([...question].length > MAX_LEN) question = [...question].slice(0, MAX_LEN).join("");
    wake();
    suggest.hidden = true;
    addUser(question);
    input.value = "";
    updateCounter();
    var bubble = addBot("");
    bubble.classList.add("is-typing");
    var textEl = bubble.querySelector(".chat-text");
    var raw = "";
    var drugs = [];
    var finished = false;
    var doneEvt = {};
    setBusy(true);

    fetch(base + "/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: question, lang: lang(), drugId: drugIdOnPage(), history: history })
    })
      .then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (body) {
            var msg = res.status === 429 ? (body.message || t("chatLimit")) : t("chatError");
            throw new Error(msg);
          });
        }
        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buf = "";
        function handle(evt) {
          if (evt.type === "delta") { if (!raw) setPose("talk"); raw += evt.text; }
          else if (evt.type === "replace") raw = evt.text;
          else if (evt.type === "done") { finished = true; drugs = evt.drugs || []; doneEvt = evt; }
          else if (evt.type === "error") throw new Error(evt.code === "busy" ? t("chatBusy") : t("chatError"));
          textEl.textContent = splitSources(raw).text;
          scroll();
        }
        function pump() {
          return reader.read().then(function (r) {
            if (r.done) return;
            buf += decoder.decode(r.value, { stream: true });
            var parts = buf.split("\n\n");
            buf = parts.pop();
            parts.forEach(function (chunk) {
              var line = chunk.split("\n").filter(function (l) { return l.indexOf("data: ") === 0; })[0];
              if (line) handle(JSON.parse(line.slice(6)));
            });
            return pump();
          });
        }
        return pump();
      })
      .then(function () {
        if (!finished) throw new Error(t("chatError"));
        var out = splitSources(raw);
        textEl.textContent = out.text;
        renderSources(bubble, out.sources, drugs);
        if (doneEvt.followups && doneEvt.followups.length) renderFollowups(bubble, doneEvt.followups);
        else if (doneEvt.suggest) renderFollowups(bubble);
        var answered = !doneEvt.smallTalk && !doneEvt.emergency && !doneEvt.notFound;
        if (answered) renderFeedback(bubble, question, doneEvt.topic || []);
        if (answered) {
          history.push({ q: question, a: out.text, drugs: doneEvt.topic || [] });
          if (history.length > MAX_TURNS) history.shift();
        }
        bubble.classList.remove("is-typing");
        setBusy(false);
        // Small talk says how to react (wave hello/bye, happy for thanks);
        // answers with a warning in them get the warning pose.
        var pose = POSES.indexOf(doneEvt.pose) >= 0 ? doneEvt.pose
          : doneEvt.emergency || (answered && WARN.test(out.text)) ? "warn" : "happy";
        setPose(pose);
        later(function () { setPose("idle"); }, pose === "warn" ? 3200 : pose === "wave" ? 1800 : 2200);
      })
      .catch(function (err) {
        bubble.classList.remove("is-typing");
        bubble.classList.add("is-error");
        textEl.textContent = (raw ? splitSources(raw).text + "\n\n" : "") + (err && err.message ? err.message : t("chatError"));
        setBusy(false);
        setPose("surprised");
        later(function () { setPose("idle"); }, 2200);
      })
      .then(function () { input.focus(); scroll(); });
  }

  // ---- Poses over time: wave on open, sleep when left alone ----
  var timers = [];
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  var sleepTimer = null;
  function wake() {
    if (fabMascot.className.indexOf("is-sleep") >= 0 && !busy) setPose("idle");
    clearTimeout(sleepTimer);
    sleepTimer = setTimeout(function () { if (!busy) setPose("sleep"); }, SLEEP_AFTER_MS);
  }

  function open() {
    // Not chatting yet: show a fresh set of starter questions each time.
    if (!history.length && !busy && !suggest.hidden) { pickStarters(); paintStarters(); }
    panel.hidden = false;
    fab.setAttribute("aria-expanded", "true");
    fab.classList.add("is-open");
    setPose("wave");
    later(function () { if (!busy) setPose("idle"); }, 1600);
    wake();
    input.focus();
  }
  function close() {
    panel.hidden = true;
    fab.setAttribute("aria-expanded", "false");
    fab.classList.remove("is-open");
    fab.focus();
  }

  fab.addEventListener("click", function () { panel.hidden ? open() : close(); });
  closeBtn.addEventListener("click", close);
  resetBtn.addEventListener("click", function () {
    if (busy) return;
    history = [];
    log.innerHTML = "";
    pickStarters();
    paintStarters();
    suggest.hidden = false;
    addBot(t("chatHello"));
    setPose("wave");
    later(function () { if (!busy) setPose("idle"); }, 1600);
    input.focus();
  });
  panel.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  input.addEventListener("input", function () { updateCounter(); wake(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(input.value); }
  });
  form.addEventListener("submit", function (e) { e.preventDefault(); ask(input.value); });
  ["pointermove", "keydown"].forEach(function (ev) { document.addEventListener(ev, wake, { passive: true }); });

  function mount() {
    document.body.appendChild(panel);
    document.body.appendChild(fab);
    paintText();
    setPose("idle");
    if (window.I18N) I18N.onChange(paintText);
    // Show the button only if the Worker is really there.
    fetch(base + "/api/health", { method: "GET" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.ok) return;
        fab.hidden = false;
        wake();
        // "📷 ถ่ายรูปกล่องยา" under the home search box.
        var shortcut = document.getElementById("panta-photo");
        if (shortcut) {
          shortcut.hidden = false;
          shortcut.addEventListener("click", function () { open(); camInput.click(); });
        }
      })
      .catch(function () { /* no Worker: keep the chat hidden */ });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
