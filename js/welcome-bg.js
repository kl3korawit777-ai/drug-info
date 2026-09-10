// Landing background — a slow drifting constellation of nodes and links.
// Reads as a knowledge / molecular graph: quiet, academic, non-distracting.
// Honors prefers-reduced-motion (renders one static frame) and pauses when
// the tab is hidden.
(function () {
  "use strict";

  var canvas = document.getElementById("welcome-bg");
  if (!canvas) return;
  var ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  var reduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0;
  var nodes = [];
  var raf = 0;

  // Read theme colours from CSS so the canvas always matches the palette.
  var css = getComputedStyle(document.documentElement);
  var BG = (css.getPropertyValue("--bg") || "#f4f7f9").trim();
  var INK = (css.getPropertyValue("--primary") || "#1f8a70").trim();

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    var count = Math.round(Math.min(120, Math.max(36, (W * H) / 16000)));
    nodes = [];
    for (var i = 0; i < count; i++) {
      var speed = 0.45 + Math.random() * 0.7;
      var ang = Math.random() * Math.PI * 2;
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        r: Math.random() * 2 + 1
      });
    }
  }

  var LINK_DIST = 165;
  var LINK_DIST_SQ = LINK_DIST * LINK_DIST;

  function frame() {
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, W, H);

    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (!reduced) {
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < -20) n.x = W + 20;
        else if (n.x > W + 20) n.x = -20;
        if (n.y < -20) n.y = H + 20;
        else if (n.y > H + 20) n.y = -20;
      }
    }

    // Links
    for (var a = 0; a < nodes.length; a++) {
      for (var b = a + 1; b < nodes.length; b++) {
        var dx = nodes[a].x - nodes[b].x;
        var dy = nodes[a].y - nodes[b].y;
        var d2 = dx * dx + dy * dy;
        if (d2 > LINK_DIST_SQ) continue;
        var alpha = (1 - d2 / LINK_DIST_SQ) * 0.32;
        ctx.strokeStyle = hexToRgba(INK, alpha);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(nodes[a].x, nodes[a].y);
        ctx.lineTo(nodes[b].x, nodes[b].y);
        ctx.stroke();
      }
    }

    // Nodes
    ctx.fillStyle = hexToRgba(INK, 0.75);
    for (var k = 0; k < nodes.length; k++) {
      ctx.beginPath();
      ctx.arc(nodes[k].x, nodes[k].y, nodes[k].r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!reduced) raf = requestAnimationFrame(frame);
  }

  function hexToRgba(hex, a) {
    var h = hex.replace("#", "");
    if (h.length === 3) h = h.split("").map(function (c) { return c + c; }).join("");
    var n = parseInt(h, 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  window.addEventListener("resize", function () {
    resize();
    if (reduced) frame();
  }, { passive: true });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) cancelAnimationFrame(raf);
    else if (!reduced) raf = requestAnimationFrame(frame);
  });

  resize();
  frame();
})();
