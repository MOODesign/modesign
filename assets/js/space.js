/* Atmosphere: faint far-away stars, the blue cursor/touch glow, and the on-demand loader for the 3D scene.
   Plain script (not a module) so the stars and glow also work when the page is opened straight from disk. */
(function () {
  "use strict";
  var doc = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- stars ---------- */
  (function stars() {
    var c = document.createElement("canvas");
    c.className = "stars"; c.setAttribute("aria-hidden", "true");
    document.body.insertBefore(c, document.body.firstChild);
    var ctx = c.getContext("2d"), W = 0, H = 0, dpr = 1, list = [], queued = false;

    function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
    function build() {
      var r = rng(20260), n = Math.min(520, Math.round((W * H) / 4200));
      list = [];
      for (var i = 0; i < n; i++) {
        var d = r();                                   // 0 = very far, 1 = nearer
        var tint = r();
        list.push({
          x: r(), y: r(), d: d,
          s: 0.35 + d * 0.75,                          // radius in css px
          a: 0.12 + d * 0.38 + r() * 0.1,              // brightness stays low: they are far away
          c: tint > 0.8 ? "170,190,255" : tint > 0.55 ? "255,244,225" : "235,240,255"
        });
      }
    }
    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, matchMedia("(pointer: coarse)").matches ? 1.5 : 2);
      W = innerWidth; H = innerHeight;
      c.width = Math.round(W * dpr); c.height = Math.round(H * dpr);
      c.style.width = W + "px"; c.style.height = H + "px";
      build(); draw();
    }
    // scrolling fast stretches the stars into streaks, like a jump between pages
    var lastY = window.pageYOffset, vel = 0, anim = 0;
    // three depth layers drift with the cursor: far stars barely, near ones the most
    var LAYER = [4, 11, 24], px = 0, py = 0, tx = 0, ty = 0;
    if (fine && !reduce) addEventListener("pointermove", function (e) {
      tx = (e.clientX / W - 0.5) * -2; ty = (e.clientY / H - 0.5) * -2; queue();
    }, { passive: true });
    function draw() {
      queued = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var sy = reduce ? 0 : window.pageYOffset;
      var dy = sy - lastY; lastY = sy;
      vel += (Math.max(-90, Math.min(90, dy)) - vel) * 0.35;
      var warp = reduce ? 0 : vel;
      px += (tx - px) * 0.08; py += (ty - py) * 0.08;
      ctx.lineCap = "round";
      for (var i = 0; i < list.length; i++) {
        var s = list[i];
        var L = LAYER[s.d < 0.55 ? 0 : s.d < 0.85 ? 1 : 2];
        var y = ((s.y * H - sy * (0.04 + 0.16 * s.d) + py * L) % H + H) % H;   // far stars barely move, nearer ones drift more as the pages change
        var x = (((s.x * W + sy * 0.025 * s.d + px * L) % W) + W) % W;
        var len = warp * (0.4 + s.d * 2.2);
        ctx.globalAlpha = Math.min(1, s.a * (1 + Math.abs(warp) * 0.02));
        if (Math.abs(len) > 1.2) {
          ctx.strokeStyle = "rgb(" + s.c + ")"; ctx.lineWidth = s.s * 1.6;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + len); ctx.stroke();
        } else {
          ctx.fillStyle = "rgb(" + s.c + ")";
          ctx.beginPath(); ctx.arc(x, y, s.s, 0, 6.2832); ctx.fill();
        }
      }
      // keep drawing while the streaks settle back into points
      if (Math.abs(vel) > 0.3 || Math.abs(tx - px) + Math.abs(ty - py) > 0.002) { if (!anim) anim = requestAnimationFrame(function () { anim = 0; draw(); }); }
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(draw); } }
    resize();
    var lastW = innerWidth, touch = matchMedia("(pointer: coarse)").matches;
    addEventListener("resize", function () { if (touch && innerWidth === lastW) return; lastW = innerWidth; resize(); });
    if (!reduce) addEventListener("scroll", queue, { passive: true });
  })();

  /* ---------- blue glow: follows the cursor, pulses on every touch ---------- */
  (function glow() {
    if (reduce) return;
    var g = document.createElement("div");
    g.className = "glow"; g.setAttribute("aria-hidden", "true");
    document.body.appendChild(g);
    var tx = -999, ty = -999, cx = -999, cy = -999, raf = 0, hideT = 0;

    function place(x, y) { g.style.transform = "translate3d(" + x + "px," + y + "px,0)"; }
    function tick() {
      cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
      place(cx, cy);
      raf = (Math.abs(tx - cx) + Math.abs(ty - cy) > 0.5) ? requestAnimationFrame(tick) : 0;
    }
    function aim(x, y, snap) {
      tx = x; ty = y;
      if (snap || cx < -900) { cx = x; cy = y; place(x, y); }
      if (!raf) raf = requestAnimationFrame(tick);
    }
    function ripple(x, y) {
      var r = document.createElement("span");
      r.className = "ripple"; r.style.left = x + "px"; r.style.top = y + "px";
      document.body.appendChild(r);
      r.addEventListener("animationend", function () { r.remove(); });
    }

    addEventListener("pointermove", function (e) {
      if (e.pointerType === "mouse") { clearTimeout(hideT); g.classList.add("is-on"); aim(e.clientX, e.clientY, false); }
      else if (g.classList.contains("is-touch")) { aim(e.clientX, e.clientY, false); }
    }, { passive: true });
    document.addEventListener("mouseleave", function () { g.classList.remove("is-on"); });
    document.addEventListener("mouseenter", function () { if (fine) g.classList.add("is-on"); });

    addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      clearTimeout(hideT);
      g.classList.add("is-on", "is-touch"); aim(e.clientX, e.clientY, true); ripple(e.clientX, e.clientY);
    }, { passive: true });
    function release() {
      clearTimeout(hideT);
      hideT = setTimeout(function () { g.classList.remove("is-on", "is-touch"); }, 450);
    }
    addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") release(); }, { passive: true });
    addEventListener("pointercancel", function (e) { if (e.pointerType !== "mouse") release(); }, { passive: true });
  })();

  /* ---------- 3D scene (astronaut + planet), loaded after the intro ---------- */
  (function load3d() {
    var net = navigator.connection || {};
    // the static astronaut photo only shows if the 3D one can't: slow connection, no WebGL, load error or a long wait
    function fallback() { if (!doc.classList.contains("has-astro")) doc.classList.add("no-3d"); }
    setTimeout(fallback, 12000);
    if (net.saveData || /(^|-)2g$/.test(net.effectiveType || "")) { fallback(); return; }   // keep the light version on slow / data-saver connections
    var started = false;
    function go() {
      if (started) return; started = true;
      var run = function () {
        import("./scene3d.js?v=20261217g").then(function (m) { if (m.start() === false) fallback(); })
          .catch(function (err) { fallback(); console.warn("3D scene unavailable, keeping the static image.", err); });
      };
      if ("requestIdleCallback" in window) requestIdleCallback(run, { timeout: 2500 }); else setTimeout(run, 800);
    }
    if (doc.classList.contains("is-ready")) { go(); return; }
    new MutationObserver(function (_, mo) { if (doc.classList.contains("is-ready")) { mo.disconnect(); go(); } })
      .observe(doc, { attributes: true, attributeFilter: ["class"] });
  })();
})();
