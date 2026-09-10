// Voxel topography grid — animated background (vanilla port of VoxelTopographyGrid.tsx)
// Renders into a fixed, full-viewport <canvas id="voxel-bg"> placed behind all content.
// Config can be tweaked via the OPTS object below.
(function () {
  "use strict";

  var OPTS = {
    tileSize: 28,
    maxHeight: 70,
    primaryColor: "#1b3f8f",              // Pharrex navy
    wireColor: "rgba(23, 162, 198, 0.35)", // Pharrex teal
    speed: 0.015,
    background: "#0a1836"                  // deep navy
  };

  var prefersReducedMotion =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ─── Canvas setup ───────────────────────────────────────────────
  var canvas = document.getElementById("voxel-bg");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "voxel-bg";
    document.body.insertBefore(canvas, document.body.firstChild);
  }

  var ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;

  var width = 0;
  var height = 0;
  var time = 0;
  var animationFrameId = 0;

  var mouse = { x: -1000, y: -1000, targetX: -1000, targetY: -1000 };

  // ─── Colour pre-computation ─────────────────────────────────────
  function hexToRgb(hex) {
    var cleanHex = hex.replace("#", "");
    if (cleanHex.length === 3) {
      cleanHex = cleanHex
        .split("")
        .map(function (c) { return c + c; })
        .join("");
    }
    var bigint = parseInt(cleanHex, 16);
    return {
      r: (bigint >> 16) & 255,
      g: (bigint >> 8) & 255,
      b: bigint & 255
    };
  }

  var baseRgb = hexToRgb(OPTS.primaryColor);

  var leftFaceColor =
    "rgba(" +
    Math.floor(baseRgb.r * 0.45) + ", " +
    Math.floor(baseRgb.g * 0.45) + ", " +
    Math.floor(baseRgb.b * 0.45) + ", 0.85)";

  var rightFaceColor =
    "rgba(" +
    Math.floor(baseRgb.r * 0.65) + ", " +
    Math.floor(baseRgb.g * 0.65) + ", " +
    Math.floor(baseRgb.b * 0.65) + ", 0.85)";

  var topColorLUT = new Array(101);
  for (var i = 0; i <= 100; i++) {
    var ratio = i / 100;
    var lr = Math.floor(baseRgb.r * (0.55 + ratio * 0.45));
    var lg = Math.floor(baseRgb.g * (0.55 + ratio * 0.45));
    var lb = Math.floor(baseRgb.b * (0.55 + ratio * 0.45));
    topColorLUT[i] = "rgb(" + lr + "," + lg + "," + lb + ")";
  }

  // ─── Resize ─────────────────────────────────────────────────────
  function handleResize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.scale(dpr, dpr);
  }

  window.addEventListener("resize", handleResize, { passive: true });
  handleResize();

  // ─── Pointer tracking ───────────────────────────────────────────
  function handlePointerMove(e) {
    mouse.targetX = e.clientX;
    mouse.targetY = e.clientY;
  }
  function handlePointerLeaveWindow() {
    mouse.targetX = -1000;
    mouse.targetY = -1000;
  }

  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  document.addEventListener("pointerleave", handlePointerLeaveWindow, { passive: true });

  // ─── Grid constants ─────────────────────────────────────────────
  var tileW = OPTS.tileSize * 0.866025; // cos(30deg)
  var tileH = OPTS.tileSize * 0.5;      // sin(30deg)
  var maxRadiusSq = 220 * 220;
  var invMaxHeight = 1 / (OPTS.maxHeight + 55);

  // ─── Render loop ────────────────────────────────────────────────
  function draw() {
    time += OPTS.speed;

    mouse.x += (mouse.targetX - mouse.x) * 0.32;
    mouse.y += (mouse.targetY - mouse.y) * 0.32;

    var mx = mouse.x;
    var my = mouse.y;

    ctx.fillStyle = OPTS.background;
    ctx.fillRect(0, 0, width, height);

    var gridCols = Math.ceil(width / tileW) + 4;
    var gridRows = Math.ceil(height / tileH) + 8;

    var originX = width * 0.5;
    var originY = height / 3.2;

    var startR = -Math.floor(gridRows / 2);
    var endR = Math.ceil(gridRows / 2);
    var startC = -Math.floor(gridCols / 2);
    var endC = Math.ceil(gridCols / 2);

    for (var r = startR; r < endR; r++) {
      for (var c = startC; c < endC; c++) {
        var isoX = originX + (c - r) * tileW;
        var isoY = originY + (c + r) * tileH;

        var dx = isoX - mx;
        var dy = isoY - my;
        var distSq = dx * dx + dy * dy;

        var wave1 = Math.sin(time * 2 + c * 0.25 + r * 0.25);
        var wave2 = Math.cos(time * 1.5 + c * 0.15 - r * 0.3);
        var h = (wave1 + wave2 + 2) * 0.25 * OPTS.maxHeight;

        if (distSq < maxRadiusSq) {
          var dist = Math.sqrt(distSq);
          var influence = 1 - dist / 220;
          h += influence * influence * 55;
        }

        var py = isoY - h;

        if (
          isoX + tileW < 0 ||
          isoX - tileW > width ||
          py + h + 15 < 0 ||
          py - tileH > height
        ) {
          continue;
        }

        var topP1Y = py - tileH;
        var topP2X = isoX + tileW;
        var topP3Y = py + tileH;
        var topP4X = isoX - tileW;

        var sideBottomShift = h + 15;

        // Left side face
        ctx.beginPath();
        ctx.moveTo(topP4X, py);
        ctx.lineTo(isoX, topP3Y);
        ctx.lineTo(isoX, topP3Y + sideBottomShift);
        ctx.lineTo(topP4X, py + sideBottomShift);
        ctx.closePath();
        ctx.fillStyle = leftFaceColor;
        ctx.fill();

        // Right side face
        ctx.beginPath();
        ctx.moveTo(isoX, topP3Y);
        ctx.lineTo(topP2X, py);
        ctx.lineTo(topP2X, py + sideBottomShift);
        ctx.lineTo(isoX, topP3Y + sideBottomShift);
        ctx.closePath();
        ctx.fillStyle = rightFaceColor;
        ctx.fill();

        // Top face
        ctx.beginPath();
        ctx.moveTo(isoX, topP1Y);
        ctx.lineTo(topP2X, py);
        ctx.lineTo(isoX, topP3Y);
        ctx.lineTo(topP4X, py);
        ctx.closePath();

        var rawLight = h * invMaxHeight;
        var lightRatio = rawLight > 1 ? 1 : rawLight < 0.1 ? 0.1 : rawLight;
        var lutIdx = (lightRatio * 100) | 0;

        ctx.fillStyle = topColorLUT[lutIdx];
        ctx.fill();

        ctx.strokeStyle = OPTS.wireColor;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }

    if (!prefersReducedMotion) {
      animationFrameId = requestAnimationFrame(draw);
    }
  }

  // Pause the loop when the tab is hidden (saves battery / CPU).
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      cancelAnimationFrame(animationFrameId);
    } else if (!prefersReducedMotion) {
      animationFrameId = requestAnimationFrame(draw);
    }
  });

  draw(); // Renders one static frame if reduced motion is preferred.
})();
