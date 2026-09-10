// Depth flip headline — vanilla port of DepthFlipText.tsx (GSAP-based 3D hinge flip).
// Cycles through short phrases, flipping each line on an X axis hinged behind the glyphs.
// Loads GSAP core from CDN; falls back to a plain crossfade if GSAP or the font is
// unavailable, or if the user prefers reduced motion.
(function () {
  "use strict";

  // Phrases per language. Adjust freely — keep them short so they fit on one line.
  var PHRASES = {
    th: [
      "ค้นหาข้อมูลยา",
      "รู้ก่อนใช้ ปลอดภัยกว่า",
      "สรรพคุณ ขนาด ข้อควรระวัง"
    ],
    en: [
      "Search drug information",
      "Know before you use",
      "Uses, dosage & warnings"
    ]
  };

  var HOLD = 1.8;          // seconds a phrase rests before flipping
  var DURATION = 1.1;      // flip duration (seconds)
  var CHAR_STAGGER = 0.02;
  var EASE = "power4.inOut";
  var CHAR_PERSPECTIVE = 1200;

  var host = document.getElementById("flip-headline");
  if (!host) return;

  var reduced =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var tl = null;
  var timer = 0;
  var idx = 0;
  var phrases = [];

  function currentLang() {
    return (window.I18N && I18N.getLang && I18N.getLang()) || "th";
  }

  function makePhrase(text, isNext) {
    var p = document.createElement("p");
    p.className = "flip-phrase" + (isNext ? " is-next" : "");
    p.textContent = text;
    return p;
  }

  // Wrap each visible character in its own inline-block span (spaces kept as
  // non-breaking gaps that are not animated).
  function splitChars(el) {
    var text = el.textContent;
    el.textContent = "";
    var chars = [];
    for (var i = 0; i < text.length; i++) {
      var ch = text.charAt(i);
      var span = document.createElement("span");
      span.className = "flip-char";
      span.textContent = ch === " " ? " " : ch;
      el.appendChild(span);
      if (ch !== " ") chars.push(span);
    }
    return chars;
  }

  function clearScheduled() {
    if (tl) { tl.kill(); tl = null; }
    if (timer) { clearTimeout(timer); timer = 0; }
  }

  function render() {
    clearScheduled();
    host.innerHTML = "";

    var nextIdx = (idx + 1) % phrases.length;
    var currentEl = makePhrase(phrases[idx], false);
    var nextEl = makePhrase(phrases[nextIdx], true);
    host.appendChild(currentEl);
    host.appendChild(nextEl);

    if (phrases.length < 2) return;

    var advance = function () {
      idx = nextIdx;
      render();
    };

    // Fallback path: plain crossfade.
    if (reduced || !window.gsap) {
      currentEl.style.opacity = "1";
      nextEl.style.opacity = "0";
      timer = setTimeout(function () {
        currentEl.style.opacity = "0";
        nextEl.style.opacity = "1";
        timer = setTimeout(advance, 350);
      }, HOLD * 1000);
      return;
    }

    var curChars = splitChars(currentEl);
    var nxtChars = splitChars(nextEl);
    if (!curChars.length) return;

    // Hinge the rotation half a line-height BEHIND each glyph so rotationX 0
    // resolves to identity — the faces start/end exactly on their layout box.
    var faceOffset = curChars[0].offsetHeight / 2;
    var faceProps = {
      transformOrigin: "50% 50% " + -faceOffset + "px",
      transformPerspective: CHAR_PERSPECTIVE,
      backfaceVisibility: "hidden",
      force3D: true
    };

    gsap.set([currentEl, nextEl], { opacity: 1 });
    gsap.set(curChars, Object.assign({}, faceProps, { rotationX: 0 }));
    gsap.set(nxtChars, Object.assign({}, faceProps, { rotationX: -90 }));

    tl = gsap.timeline({ delay: HOLD, onComplete: advance });
    tl.to(
      curChars,
      { rotationX: 90, duration: DURATION, ease: EASE, stagger: CHAR_STAGGER },
      0
    );
    tl.to(
      nxtChars,
      { rotationX: 0, duration: DURATION, ease: EASE, stagger: CHAR_STAGGER },
      0
    );
  }

  function build() {
    phrases = PHRASES[currentLang()] || PHRASES.th;
    idx = 0;
    host.style.opacity = "1";
    render();
  }

  // Splitting against a fallback font measures the wrong glyph height, so wait
  // for the real font before the first flip.
  var fontsReady = (document.fonts && document.fonts.ready) || Promise.resolve();
  fontsReady.then(build);

  if (window.I18N && I18N.onChange) I18N.onChange(build);

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      clearScheduled();
    } else if (phrases.length) {
      render();
    }
  });
})();
