// Landing page: fill the stat counters from the published data files.
(function () {
  "use strict";

  function setCount(el, n) {
    if (!el) return;
    var target = Number(n) || 0;
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || target <= 0) { el.textContent = String(target); return; }
    var start = performance.now();
    var dur = 700;
    function tick(now) {
      var p = Math.min(1, (now - start) / dur);
      el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  Promise.all([
    fetch("data/drugs.json").then(function (r) { return r.json(); }),
    fetch("data/categories.json").then(function (r) { return r.json(); })
  ])
    .then(function (res) {
      setCount(document.getElementById("stat-drugs"), res[0].length);
      setCount(document.getElementById("stat-cats"), res[1].length);
    })
    .catch(function () {
      document.getElementById("stat-drugs").textContent = "–";
      document.getElementById("stat-cats").textContent = "–";
    });
})();
