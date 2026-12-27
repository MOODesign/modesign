/* MO design | portfolio. Plain JavaScript, no libraries. */
(function () {
  "use strict";

  var doc = document.documentElement;
  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var finePointer = !!(window.matchMedia && window.matchMedia("(hover:hover) and (pointer:fine)").matches);
  doc.classList.add("js");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  clearTimeout(window.__fs);   // main script loaded, cancel the failsafe from the page head

  var yr = $("#year"); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- Intro splash (plays on every visit) ----------
     Solid blue screen. Straight away the dark page pulls down from the top and the content
     appears. The blue page frame stays in place. */
  (function splashIntro() {
    var splash = $("#splash");
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!splash) { doc.classList.add("is-ready"); return; }
    if (reduce) { splash.remove(); doc.classList.add("is-ready"); return; }

    var HOLD = 120, DUR = 1100, started = false, revealed = false, t0 = 0;
    var maxR = window.innerHeight + 4;
    function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }  // easeInOutCubic

    function finish() {
      splash.remove();
      doc.classList.remove("splash-lock");
      doc.classList.add("is-ready");
    }
    function tick(now) {
      var p = Math.min(1, (now - t0) / DUR);
      splash.style.setProperty("--t", (ease(p) * maxR).toFixed(1) + "px");
      if (p > 0.08 && !revealed) { revealed = true; doc.classList.add("is-ready"); }   // headline starts as the circle opens
      if (p < 1) requestAnimationFrame(tick); else finish();
    }
    doc.classList.add("splash-lock");
    window.scrollTo(0, 0);
    setTimeout(function () { t0 = performance.now(); requestAnimationFrame(tick); }, HOLD);
  })();

  /* ---------- Pages: which one is on screen, entrances and exits ---------- */
  var scenes = $$(".scene");
  var spyLinks = $$("[data-spy]");
  // the page list shows in full when the page changes, then after 2 s only the current number stays
  var sideNav = $(".side-nav"), quietT = 0, lastId = "";
  function setActive(id) {
    spyLinks.forEach(function (a) { a.classList.toggle("is-active", a.getAttribute("data-spy") === id); });
    if (!sideNav || id === lastId) return;
    lastId = id;
    sideNav.classList.remove("is-quiet");
    clearTimeout(quietT);
    quietT = setTimeout(function () { sideNav.classList.add("is-quiet"); }, 2000);
  }
  setActive("home");

  // a page "arrives" when enough of it is on screen; it resets once it is fully gone,
  // so the entrance plays again every time you come back to it
  function sceneIn(sc) {
    if (sc.classList.contains("is-in")) return;
    sc.classList.add("is-in");
    sc.dispatchEvent(new CustomEvent("scene:in"));
  }
  if ("IntersectionObserver" in window) {
    var arrive = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var sc = en.target;
        if (en.isIntersecting) { if (doc.classList.contains("is-ready")) sceneIn(sc); else sc._pending = true; }
      });
    }, { rootMargin: "-38% 0px -38% 0px" });
    scenes.forEach(function (sc) { arrive.observe(sc); });
    var gone = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (!en.isIntersecting) { en.target.classList.remove("is-in"); en.target._pending = false; } });
    });
    scenes.forEach(function (sc) { gone.observe(sc); });
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setActive(en.target.id); });
    }, { rootMargin: "-49% 0px -50% 0px" });
    scenes.forEach(function (sc) { spy.observe(sc); });
    // when the intro finishes, start whichever page is on screen
    new MutationObserver(function (_, mo) {
      if (!doc.classList.contains("is-ready")) return;
      mo.disconnect();
      scenes.forEach(function (sc) { if (sc._pending || sc.getBoundingClientRect().top < innerHeight * 0.6 && sc.getBoundingClientRect().bottom > innerHeight * 0.4) sceneIn(sc); });
    }).observe(doc, { attributes: true, attributeFilter: ["class"] });
  } else {
    scenes.forEach(function (sc) { sc.classList.add("is-in"); });
  }

  /* ---------- Work: catalogue of spines on a sideways track ---------- */
  var projects = window.PROJECTS || [];
  var track = $("#track"), rail = $("#rail"), work = $("#work");
  var current = -1;          // index (in `projects`) of the project open in the pop-up

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function inkFor(hex) {     // dark text on light brand colours, white on dark ones
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return "#fff";
    var n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? "#111" : "#fff";
  }

  var cards = [];
  if (projects.length) track.textContent = "";   // the plain list in index.html makes way for the cards
  projects.forEach(function (p, i) {
    var card = el("button", "spine is-open");   // every project shows open as a square
    card.type = "button";
    card.setAttribute("data-index", i);
    card.setAttribute("aria-haspopup", "dialog");
    card.setAttribute("aria-label", "View " + p.title + (p.niche ? " (" + p.niche + ")" : ""));
    card.style.setProperty("--c", p.color || "#222");
    card.style.setProperty("--ink", inkFor(p.color));
    card.style.setProperty("--sd", Math.min(i, 12) * 45 + "ms");

    card.appendChild(el("span", "spine__num", String(i + 1).padStart(2, "0")));
    card.appendChild(el("span", "spine__title", p.title));

    var media = el("span", "spine__media");
    var phone = el("span", "phone"), screen = el("span", "phone__screen");
    var img = new Image();
    img.src = p.thumb || p.images[0]; img.alt = "";
    img.width = 560; img.height = 1760; img.loading = "lazy"; img.decoding = "async";
    screen.appendChild(img); phone.appendChild(screen); media.appendChild(phone);
    card.appendChild(media);

    var meta = el("span", "spine__meta");
    var txt = el("span"); txt.appendChild(el("b", null, p.title)); if (p.niche) txt.appendChild(el("small", null, p.niche));
    meta.appendChild(txt); meta.appendChild(el("em", null, "View"));
    card.appendChild(meta);

    // mouse: hovering opens the spine, so a click always lands on an open one.
    // touch: the first tap opens it, the second tap shows the designs.
    card.addEventListener("pointerdown", function (e) { card._touch = e.pointerType !== "mouse"; });
    card.addEventListener("click", function () {
      if (card._touch && !card.classList.contains("is-open")) {
        cards.forEach(function (c) { c.classList.toggle("is-open", c === card); });
        card._touch = false;
        // make sure the opened square fits on screen: nudge the page so the track slides it in
        var r = card.getBoundingClientRect(), h = card.offsetHeight;
        var over = r.left + h - (window.innerWidth - 16), under = 16 - r.left;
        var span = work.offsetHeight - window.innerHeight, ratio = shift > 0 ? span / shift : 1;
        if (over > 0) window.scrollBy({ top: over * ratio, behavior: reduceMotion ? "auto" : "smooth" });
        else if (under > 0) window.scrollBy({ top: -under * ratio, behavior: reduceMotion ? "auto" : "smooth" });
        return;
      }
      openProject(i);
    });
    var item = el("li"); item.appendChild(card); track.appendChild(item);
    cards.push(card);
  });

  // vertical scrolling moves the track sideways while the page is pinned
  // a steady screen height on phones (ignores the address bar sliding in and out)
  var vhCache = 0, vhW = 0;
  function stableVh() { if (!vhCache || vhW !== window.innerWidth) { vhCache = window.innerHeight; vhW = window.innerWidth; } return vhCache; }
  var shift = 0, workTop = 0, wcount = $("#work-count"), wbar = $("#work-bar");
  // phones and portrait screens: the catalogue is a normal row you swipe sideways
  var swipeMQ = window.matchMedia("(max-width:759px),(max-aspect-ratio:1/1)");
  function isSwipe() { return swipeMQ.matches; }
  function swipeProgress() {
    var max = rail.scrollWidth - rail.clientWidth;
    var p = max > 0 ? Math.max(0, Math.min(1, rail.scrollLeft / max)) : 0;
    if (wbar) wbar.parentNode.style.setProperty("--wp", p.toFixed(4));
    if (wcount) wcount.textContent = String(Math.min(cards.length, 1 + Math.round(p * (cards.length - 1)))).padStart(2, "0") + " / " + String(cards.length).padStart(2, "0");
  }
  if (rail) rail.addEventListener("scroll", function () { if (isSwipe()) swipeProgress(); }, { passive: true });
  function measureWork() {
    if (!work || !track) return;
    work.classList.toggle("is-swipe", isSwipe());
    if (isSwipe()) {
      shift = 0; work.style.height = ""; track.style.transform = "";
      workTop = work.getBoundingClientRect().top + window.pageYOffset;
      swipeProgress();
      return;
    }
    var vh = stableVh();
    var styles = getComputedStyle(track);
    var h = parseFloat(styles.height) || 400;
    // room for every spine plus one opened square, then a little air at the end
    var full = track.scrollWidth;
    shift = Math.max(0, full - rail.clientWidth - window.innerWidth * 0.32);
    work.style.height = (vh + shift * 1.1) + "px";
    workTop = work.getBoundingClientRect().top + window.pageYOffset;
    workScroll();
  }
  function workScroll() {
    if (!work || isSwipe()) return;
    var span = work.offsetHeight - window.innerHeight;
    var p = span > 0 ? Math.max(0, Math.min(1, (window.pageYOffset - workTop) / span)) : 0;
    track.style.transform = "translate3d(" + (-p * shift).toFixed(1) + "px,0,0)";
    if (wbar) wbar.parentNode.style.setProperty("--wp", p.toFixed(4));
    if (wcount) wcount.textContent = String(Math.min(cards.length, 1 + Math.round(p * (cards.length - 1)))).padStart(2, "0") + " / " + String(cards.length).padStart(2, "0");
  }
  // a sideways trackpad swipe over the catalogue scrolls it too
  if (rail) rail.addEventListener("wheel", function (e) {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 2) { e.preventDefault(); window.scrollBy(0, e.deltaX); }
  }, { passive: false });
  // keyboard: keep the focused spine on screen
  track.addEventListener("focusin", function (e) {
    var c = e.target.closest && e.target.closest(".spine"); if (!c) return;
    if (isSwipe()) { c.scrollIntoView({ inline: "center", block: "nearest", behavior: reduceMotion ? "auto" : "smooth" }); return; }
    var i = cards.indexOf(c), span = work.offsetHeight - window.innerHeight;
    var target = workTop + span * (i / Math.max(1, cards.length - 1));
    window.scrollTo({ top: target, behavior: reduceMotion ? "auto" : "smooth" });
  });

  /* ---------- Exits: each page drifts back and fades as the next one takes over ---------- */
  function exits() {
    var vh = window.innerHeight;
    scenes.forEach(function (sc) {
      var r = sc.getBoundingClientRect();
      // how far the page's bottom edge has travelled up through the screen (0 = still full, 1 = gone)
      var out = Math.max(0, Math.min(1, (vh - r.bottom) / (vh * 0.85)));
      if (sc.id === "contact" || reduceMotion) out = 0;
      out = Math.round(out * 500) / 500;
      if (sc._out === out) return;                     // nothing changed: skip the style write
      sc._out = out;
      var inner = sc._inner || (sc._inner = sc.querySelector(".scene__inner, .work__pin"));
      if (!inner) return;
      inner.style.opacity = out ? Math.max(0, 1 - out * 1.15).toFixed(3) : "";
      inner.style.transform = out ? "translate3d(0," + (-out * 9).toFixed(2) + "vh,0) scale(" + (1 - out * 0.07).toFixed(4) + ")" : "";
    });
  }

  /* ---------- Pop-up viewer ---------- */
  var dlg = $("#viewer");
  var vCat = $("#viewer-cat"), vTitle = $("#viewer-title"), vDesc = $("#viewer-desc"),
      vImgs = $("#viewer-images"), vBody = $("#viewer-body"), vCount = $("#viewer-count"),
      vLink = $("#viewer-link"), vLinkText = $("#viewer-link-text");

  // all projects, as indexes into `projects`
  function visibleIndexes() {
    return projects.map(function (p, i) { return i; });
  }

  function render(i) {
    var p = projects[i];
    current = i;
    vCat.textContent = p.niche || "";
    vCat.hidden = !p.niche;
    vTitle.textContent = p.title;
    vDesc.textContent = p.description || "Click any email to read it full size.";
    vDesc.hidden = false;
    vImgs.textContent = "";
    vImgs.setAttribute("data-mode", "grid");
    p.images.forEach(function (src, n) {
      var im = new Image();
      im.src = src;
      im.alt = p.title + " design " + (n + 1) + " of " + p.images.length;
      im.decoding = "async";
      if (n > 3) im.loading = "lazy";
      var fig = el("button", "shot");
      fig.type = "button";
      fig.setAttribute("aria-label", "Toggle full size view of design " + (n + 1));
      fig.appendChild(im);
      vImgs.appendChild(fig);
    });
    if (p.link) {
      vLink.href = p.link.href; vLinkText.textContent = p.link.text; vLink.hidden = false;
    } else { vLink.hidden = true; }
    var list = visibleIndexes();
    vCount.textContent = (list.indexOf(i) + 1) + " / " + list.length;
    vBody.scrollTop = 0;
  }

  function openProject(i) {
    render(i);
    if (!dlg.open) {
      var tile = cards[i] && (cards[i].querySelector(".phone") || cards[i]);
      var from = tile ? tile.getBoundingClientRect() : null;
      if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
      doc.classList.add("is-locked");
      // the pop-up grows out of the tile that was clicked
      if (from && !reduceMotion && dlg.animate) {
        var to = dlg.getBoundingClientRect();
        var dx = (from.left + from.width / 2) - (to.left + to.width / 2);
        var dy = (from.top + from.height / 2) - (to.top + to.height / 2);
        dlg.style.animation = "none";
        var a = dlg.animate([
          { transform: "translate(" + dx + "px," + dy + "px) scale(" + (from.width / to.width) + "," + (from.height / to.height) + ")", opacity: 0.2 },
          { transform: "none", opacity: 1 }
        ], { duration: 520, easing: "cubic-bezier(.2,.7,.2,1)" });
        a.onfinish = a.oncancel = function () { dlg.style.animation = ""; };
      }
    }
  }

  function step(dir) {
    var list = visibleIndexes();
    if (!list.length) return;
    var pos = list.indexOf(current);
    pos = (pos + dir + list.length) % list.length;
    render(list[pos]);
  }

  // click an email to read it full size (single column); click again to go back to the grid
  vImgs.addEventListener("click", function (e) {
    var shot = e.target.closest ? e.target.closest(".shot") : null;
    if (!shot) return;
    var reading = vImgs.getAttribute("data-mode") === "read";
    vImgs.setAttribute("data-mode", reading ? "grid" : "read");
    shot.scrollIntoView({ block: "start" });
  });

  $("#viewer-prev").addEventListener("click", function () { step(-1); });
  $("#viewer-next").addEventListener("click", function () { step(1); });
  $("#viewer-close").addEventListener("click", function () { dlg.close(); });

  // click on the dark area outside the pop-up closes it
  dlg.addEventListener("click", function (e) {
    var r = dlg.getBoundingClientRect();
    var outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside) dlg.close();
  });
  dlg.addEventListener("close", function () { doc.classList.remove("is-locked"); });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
  });


  /* ---------- Mission-control text: letters flicker through random characters before settling ---------- */
  var GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=/<>";
  function scramble(el, dur) {
    if (!el || reduceMotion) return;
    var final = el._final || (el._final = el.textContent);
    var n = final.length, t0 = performance.now(), D = dur || 700, id = (el._sid || 0) + 1;
    el._sid = id;
    (function frame(now) {
      if (el._sid !== id) return;
      var p = Math.min(1, (now - t0) / D), shown = Math.floor(p * n), out = "";
      for (var i = 0; i < n; i++) {
        var ch = final[i];
        out += (i < shown || ch === " ") ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      }
      el.textContent = out;
      if (p < 1) requestAnimationFrame(frame); else el.textContent = final;
    })(t0);
  }
  // the Work heading and hint, and the stat labels, decode each time their page arrives
  var workH = $("#work-title"), statLabels = $$("#stats span");
  if (work) work.addEventListener("scene:in", function () { scramble(workH, 650); });
  var expEl = $("#experience");
  if (expEl) expEl.addEventListener("scene:in", function () {
    statLabels.forEach(function (l, i) { setTimeout(function () { scramble(l, 800); }, 250 + i * 120); });
  });
  // the page numbers on the left decode when the page changes
  var lastSpy = "";
  new MutationObserver(function () {
    var a = $(".side-nav a.is-active"); if (!a || a === lastSpy) return; lastSpy = a;
    var lab = a.querySelector("span"); scramble(lab, 500);
  }).observe($(".side-nav") || document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });

  /* ---------- Contact heading lights up word by word as it scrolls in ---------- */
  var bigH = $("h2.big"), words = [];
  if (bigH) {
    $$(".line > span", bigH).forEach(function (sp) {
      var parts = sp.textContent.split(" ");
      sp.textContent = "";
      parts.forEach(function (w, i) {
        var s = el("span", "w", w); sp.appendChild(s); words.push(s);
        if (i < parts.length - 1) sp.appendChild(document.createTextNode(" "));
      });
    });
  }
  function litWords() {
    if (!words.length) return;
    var vh = window.innerHeight, r = bigH.getBoundingClientRect();
    // 0 when the heading's top enters at the bottom of the screen, 1 when it reaches 35% from the top
    var p = Math.max(0, Math.min(1, (vh - r.top) / (vh * 0.65)));
    var n = words.length;
    words.forEach(function (w, i) {
      var v = reduceMotion ? 1 : Math.max(0, Math.min(1, p * (n + 1.5) - i));
      v = Math.round(v * 100) / 100;
      if (w._v !== v) { w._v = v; w.style.setProperty("--lit", v); }
    });
  }

  /* ---------- Extra motion ---------- */
  // scroll progress line, the pinned catalogue and page exits all update in one frame
  var bar = $("#progress"), ticking = false;
  function onScroll() {
    ticking = false;
    var max = doc.scrollHeight - window.innerHeight;
    if (bar) bar.style.setProperty("--p", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
    workScroll(); exits(); litWords();
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  var rT, lastW = window.innerWidth, touch = !!(window.matchMedia && window.matchMedia("(pointer:coarse)").matches);
  window.addEventListener("resize", function () {
    if (touch && window.innerWidth === lastW) return;   // only the address bar moved
    lastW = window.innerWidth;
    clearTimeout(rT); rT = setTimeout(function () { measureWork(); onScroll(); }, 120);
  });
  measureWork(); onScroll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { measureWork(); onScroll(); });
  window.addEventListener("load", function () { measureWork(); onScroll(); });

  // the numbers count up every time the Experience page arrives
  var stats = $$("#stats strong");
  var expScene = $("#experience");
  if (stats.length && expScene && !reduceMotion) {
    var targets = stats.map(function (s) { var m = s.textContent.match(/(\d+)(.*)/); return m ? { n: +m[1], suf: m[2], el: s } : null; });
    var run = 0;
    function setAll(f) { targets.forEach(function (t) { if (t) t.el.textContent = Math.round(t.n * f) + t.suf; }); }
    setAll(0);
    expScene.addEventListener("scene:in", function () {
      var id = ++run, t0 = performance.now() + 250, D = 1700;
      (function stepN(now) {
        if (id !== run) return;
        var p = Math.max(0, Math.min(1, (now - t0) / D));
        setAll(1 - Math.pow(1 - p, 3));
        if (p < 1) requestAnimationFrame(stepN);
      })(performance.now());
    });
    new MutationObserver(function () { if (!expScene.classList.contains("is-in")) { run++; setAll(0); } })
      .observe(expScene, { attributes: true, attributeFilter: ["class"] });
  }

  // click the email row: copies the address AND opens a new email
  var copyBtn = $("#copy-email"), copyLabel = $("#copy-label"), copyTimer;
  if (copyBtn) copyBtn.addEventListener("click", function () {   // the link still opens a new email
    var text = copyBtn.getAttribute("data-copy");
    function done() {
      copyLabel.textContent = "Copied. Opening your email app";
      copyLabel.classList.add("is-copied");
      clearTimeout(copyTimer);
      copyTimer = setTimeout(function () { copyLabel.textContent = "Email"; copyLabel.classList.remove("is-copied"); }, 2200);
    }
    function fallback() {
      var t = document.createElement("textarea");
      t.value = text; t.setAttribute("readonly", ""); t.style.cssText = "position:fixed;opacity:0";
      document.body.appendChild(t); t.select();
      try { document.execCommand("copy"); done(); } catch (err) {}
      document.body.removeChild(t);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
  });
})();
