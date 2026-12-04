// sand.js — the signature slide transition (v15 spec):
//   1. the slide's own content turns into sand grains, at full size
//      (never shrunk), and never sinks into the page;
//   2. swirl (SLOW) — spread and rotation happen TOGETHER, in one
//      continuous motion: the grains spread apart (out, then back in —
//      a breathing open-and-close) WHILE rotating around the centre as
//      a gentle vortex, slow enough to follow with the eye, all turning
//      the SAME way (DIR = 1); inner grains turn faster than the outer
//      ones (differential winding); but the turn is NOT a rigid disc —
//      every grain has its own speed (a random multiplier on its wind)
//      and a small wobble in its path, so the grains never move in
//      unison; the grain COUNT morphs to the next slide's count —
//      grains fade in when the next slide is denser, fade out when it
//      is sparser — and the grains never collapse to a point or burst
//      out of one;
//   3. settle — the grains STOP, then move to the new slide's letter
//      positions and connect into its content; the real slide fades in
//      under them.
// The snapshot samples the live DOM (each character's rect via Range),
// so Persian letter-shaping stays correct — html2canvas breaks it —
// and no SVG/canvas taint can occur.
// Any failure falls back to a burst of particles (never a stuck deck).
(function () {
  'use strict';
  var canvas = document.getElementById('sand');
  if (!canvas || !window.Reveal) return;
  var ctx = canvas.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0;
  // The vortex turns ONE way only: DIR = 1 is clockwise on screen
  // (y grows downward, so a growing angle reads as clockwise).
  var DIR = 1;
  var transitioning = false;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Debug: ?sanddebug=1 shows a small log box (top-left) with the last
  // snapshot/transition events, so a browser check can report WHY the
  // transition fell back to an instant cut instead of guessing.
  var DEBUG = /[?&]sanddebug=1/.test(location.search);
  var log = [];
  function dbg(m) {
    log.push(m);
    if (!DEBUG) return;
    var d = document.getElementById('sand-dbg');
    if (!d) {
      d = document.createElement('div');
      d.id = 'sand-dbg';
      d.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99999;max-width:46vw;max-height:120px;overflow:auto;background:rgba(0,0,0,0.88);color:#5eead4;font:11px monospace;direction:ltr;text-align:left;padding:8px;border-radius:8px;white-space:pre-wrap;';
      document.body.appendChild(d);
    }
    d.textContent = log.slice(-30).join('\n');
  }

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  // ---- snapshot ---------------------------------------------------------
  // The grains ARE the slide's text, so their colour is the text colour
  // (--ink) at transition time — read from the computed style so it
  // follows the active palette. On dark palettes --ink is cream/white
  // (the old fixed #f5f0e6); on light palettes it is dark ink, so the
  // sand stays visible against a white background. Never a fixed colour.
  function varRgb(name, fallback) {
    var v = '';
    try { v = getComputedStyle(document.documentElement).getPropertyValue(name) || ''; } catch (e) {}
    v = String(v).trim();
    var m = /^#([0-9a-fA-F]{6})$/.exec(v);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    m = /^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/.exec(v);
    if (m) return [+m[1], +m[2], +m[3]];
    return fallback;
  }
  function inkRgb() { return varRgb('--ink', [245, 240, 230]); }

  // The old route (SVG foreignObject -> canvas) never worked in Chrome:
  // getImageData throws "tainted by cross-origin data", so every snapshot
  // failed and the transition fell back to a burst. Instead, sample the
  // live DOM directly: every character's rect (via Range) plus the card
  // frame, drawn as plain rects on an offscreen canvas. Same-origin by
  // construction, no taint, no async load, no 2.5s timeout.
  function snapshotSlide(slide) {
    return new Promise(function (resolve) {
      try {
        var rect = slide.getBoundingClientRect();
        var sw = Math.max(320, Math.round(rect.width));
        var sh = Math.max(200, Math.round(rect.height));
        var scale = Math.min(1, 800 / sw);
        var cw = Math.round(sw * scale), ch = Math.round(sh * scale);
        dbg('snap: ' + sw + 'x' + sh + ' -> ' + cw + 'x' + ch + ' (dom)');
        var off = document.createElement('canvas');
        off.width = cw; off.height = ch;
        var ctx = off.getContext('2d');
        // Only the slide's own content (text and elements) becomes sand:
        // the card's frame and background are NOT sampled, so the card
        // itself never turns into sand — it simply hides with the slide
        // while its texts and elements break apart.
        // Every visible character's rect, in the text colour (--ink at
        // snapshot time, so the grains follow the active palette).
        var ink = inkRgb();
        ctx.fillStyle = 'rgb(' + ink[0] + ',' + ink[1] + ',' + ink[2] + ')';
        var walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT, null);
        var node, count = 0;
        while ((node = walker.nextNode())) {
          var text = node.nodeValue;
          if (!text || !text.trim()) continue;
          var range = document.createRange();
          for (var i = 0; i < text.length; i++) {
            var c = text[i];
            if (c === ' ' || c === '\n' || c === '\t' || c === '\r') continue;
            try {
              range.setStart(node, i); range.setEnd(node, i + 1);
              var r = range.getBoundingClientRect();
              if (!r.width || !r.height) continue;
              ctx.fillRect((r.left - rect.left) * scale, (r.top - rect.top) * scale,
                Math.max(1, r.width * scale), Math.max(1, r.height * scale));
              count++;
            } catch (e) { /* ignore */ }
          }
          range.detach();
        }
        var data = ctx.getImageData(0, 0, cw, ch).data;
        var opaque = 0;
        for (var k = 3; k < data.length; k += 4) if (data[k] > 128) opaque++;
        dbg('snap: OK opaque=' + opaque + ' chars=' + count);
        resolve({ data: data, w: cw, h: ch, rect: rect });
      } catch (e) { dbg('snap: EXCEPTION ' + e.message); resolve(null); }
    });
  }

  // ---- particles --------------------------------------------------------
  // Fine sand: the snapshot is sampled adaptively so the grain count stays
  // near a target (dense slides get a coarser step, sparse slides a finer
  // one) instead of truncating the bottom of the slide once a cap is hit.
  // Grains keep their size through the whole transition (never shrunk).
  function makeParticles(snap) {
    var small = (W < 700 || H < 500);
    var target = small ? 9000 : 16000;
    // Pass 1: estimate the opaque area with a coarse step.
    var est = 0, estStep = 4;
    for (var y = 0; y < snap.h; y += estStep) {
      for (var x = 0; x < snap.w; x += estStep) {
        if (snap.data[(y * snap.w + x) * 4 + 3] > 128) est++;
      }
    }
    var step = Math.max(small ? 3 : 2, Math.round(Math.sqrt(est * estStep * estStep / target)));
    var parts = [];
    for (var yy = 0; yy < snap.h; yy += step) {
      for (var xx = 0; xx < snap.w; xx += step) {
        var i = (yy * snap.w + xx) * 4;
        if (snap.data[i + 3] > 128) {
          var sx = snap.rect.left + (xx / snap.w) * snap.rect.width;
          var sy = snap.rect.top + (yy / snap.h) * snap.rect.height;
          parts.push({
            hx: sx, hy: sy,
            x: sx, y: sy,
            fa: 1, // fade alpha (1 = fully visible)
            r: snap.data[i], g: snap.data[i + 1], b: snap.data[i + 2],
            s: 1.0 + Math.random() * 1.2
          });
        }
      }
    }
    dbg('grains: step=' + step + ' parts=' + parts.length);
    return parts;
  }

  // A very light breeze sound for each slide change: a soft, gentle
  // 2-second swell (pink noise, lowpassed, slow gust). It plays only
  // on a user-initiated navigation, so autoplay policy is satisfied;
  // a missing or not-yet-loaded file fails silently (catch).
  function playBreezeSound() {
    var a = document.getElementById('breeze-sound');
    if (!a) return;
    try {
      a.volume = 0.7;
      a.currentTime = 0;
      var p = a.play();
      if (p && p.catch) p.catch(function () { /* audio not ready; skip */ });
    } catch (e) { /* no audio; the transition still runs */ }
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function drawParts(parts, alpha) {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      var a = alpha * (p.fa !== undefined ? p.fa : 1);
      if (a <= 0.01) continue;
      ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + a.toFixed(3) + ')';
      ctx.fillRect(p.x, p.y, p.s, p.s);
    }
  }

  // The swirl (SLOW) — spread and rotation happen TOGETHER, not one
  // after the other. The grains break out of the slide and, in one
  // continuous motion: spread apart (out, then back in — a breathing
  // open-and-close) WHILE rotating around the centre as a gentle
  // vortex. The radius never collapses to a point (no sinking) and the
  // grains never burst out of one. Every grain has its own speed (a
  // random multiplier on its wind) and a small wobble in its path, so
  // the cloud never spins like a rigid page; the overall rotation is
  // still ONE way (DIR = 1) and inner grains are faster on average.
  // While swirling, the grain COUNT morphs to the next slide's count:
  // grains fade in when the next slide is denser, fade out when it is
  // sparser. Each grain remembers its target (the new slide's letter
  // position) for the settle phase.
  function phaseSwirl(oldParts, newParts, dur) {
    var cx = W / 2, cy = H / 2;
    var maxR = Math.sqrt(cx * cx + cy * cy);
    var grains = [];
    var n = Math.max(oldParts.length, newParts.length);
    for (var i = 0; i < n; i++) {
      var g;
      if (i < oldParts.length && i < newParts.length) {
        var o = oldParts[i];
        g = { hx: o.hx, hy: o.hy, x: o.x, y: o.y,
              tx: newParts[i].hx, ty: newParts[i].hy,
              fa: 1, fa0: 1, fa1: 1,
              r: o.r, g: o.g, b: o.b, s: o.s };
      } else if (i < oldParts.length) {
        var o2 = oldParts[i];
        g = { hx: o2.hx, hy: o2.hy, x: o2.x, y: o2.y,
              tx: null, ty: null,
              fa: 1, fa0: 1, fa1: 0,
              r: o2.r, g: o2.g, b: o2.b, s: o2.s };
      } else {
        var nw = newParts[i];
        g = { hx: nw.hx, hy: nw.hy, x: nw.hx, y: nw.hy,
              tx: nw.hx, ty: nw.hy,
              fa: 0, fa0: 0, fa1: 1,
              r: nw.r, g: nw.g, b: nw.b, s: nw.s };
      }
      // Spread direction: outward radial + generous scatter + a slight
      // tangential push, so the cloud spreads apart in every direction.
      var dx = g.hx - cx, dy = g.hy - cy;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      g.sx = (dx / d) * 0.9 + (Math.random() - 0.5) * 1.0 + (-dy / d) * 0.25;
      g.sy = (dy / d) * 0.9 + (Math.random() - 0.5) * 1.0 + (dx / d) * 0.25;
      // Turns during the swirl: 0.35 at the edge .. 1.1 near the centre
      // (inner grains faster), each with its own random speed.
      g.wind = (0.35 + (1 - d / maxR) * 0.75) * (0.65 + Math.random() * 0.7);
      // Small organic wobble (both start at 0, so no jump on the first
      // frame): the radius breathes ±3–8% and the angle wobbles
      // ±0.08–0.23 rad — never a collapse, never a reversal.
      g.wobAmp = 0.03 + Math.random() * 0.05;
      g.wobFreq = 0.5 + Math.random() * 1.5;
      g.wobPhase = Math.random() * Math.PI * 2;
      g.wobSin0 = Math.sin(g.wobPhase);
      g.aWobAmp = 0.08 + Math.random() * 0.15;
      g.aWobFreq = 0.5 + Math.random() * 1.5;
      g.aWobPhase = Math.random() * Math.PI * 2;
      g.aWobSin0 = Math.sin(g.aWobPhase);
      grains.push(g);
    }
    dbg('swirl grains=' + grains.length + ' old=' + oldParts.length + ' new=' + newParts.length);
    return new Promise(function (resolve) {
      var start = performance.now();
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = t; // steady, unhurried: the eye can follow each grain
        // Open-then-close: 0 -> 1 -> 0, so the cloud spreads apart and
        // comes back together WHILE it rotates.
        var sp = Math.sin(e * Math.PI);
        for (var i = 0; i < grains.length; i++) {
          var p = grains[i];
          // Spread position (home + outward drift), then rotate it
          // around the centre by this grain's own angle.
          var px = p.hx + p.sx * 160 * sp - cx;
          var py = p.hy + p.sy * 160 * sp - cy;
          var th = DIR * p.wind * Math.PI * 2 * e +
            p.aWobAmp * (Math.sin(p.aWobPhase + p.aWobFreq * e * Math.PI * 2) - p.aWobSin0);
          var c = Math.cos(th), s = Math.sin(th);
          var rx = px * c - py * s, ry = px * s + py * c;
          var rs = 1 + p.wobAmp * (Math.sin(p.wobPhase + p.wobFreq * e * Math.PI * 2) - p.wobSin0);
          p.x = cx + rx * rs;
          p.y = cy + ry * rs;
          p.fa = p.fa0 + (p.fa1 - p.fa0) * e;
        }
        drawParts(grains, 1);
        if (t < 1) requestAnimationFrame(frame); else resolve(grains);
      }
      requestAnimationFrame(frame);
    });
  }

  // Phase 3 — settle: the grains STOP (the swirl freezes), then ease
  // into the new slide's letter positions and connect into its content.
  function phaseSettle(grains, dur) {
    return new Promise(function (resolve) {
      var start = performance.now();
      var moving = [];
      grains.forEach(function (p) {
        if (p.tx === null || p.fa < 0.5) return; // faded-out grains stay gone
        moving.push(p);
        p.x0 = p.x; p.y0 = p.y;
      });
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; // ease-in-out
        for (var i = 0; i < moving.length; i++) {
          var p = moving[i];
          p.x = p.x0 + (p.tx - p.x0) * e;
          p.y = p.y0 + (p.ty - p.y0) * e;
          p.fa = 1;
        }
        drawParts(grains, 1);
        if (t < 1) requestAnimationFrame(frame); else resolve(grains);
      }
      requestAnimationFrame(frame);
    });
  }

  // Reveal the real slide under the grains, then fade the grains away.
  function revealSlide(slide, parts) {
    dbg('reveal');
    slide.style.transition = 'opacity .3s ease';
    slide.classList.remove('sand-hide');
    var start = performance.now(), dur = 280;
    return new Promise(function (resolve) {
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        drawParts(parts, 1 - t);
        if (t < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    }).then(function () {
      ctx.clearRect(0, 0, W, H);
      setTimeout(function () { slide.style.transition = ''; }, 350);
    });
  }

  function clearSandHide() {
    document.querySelectorAll('.sand-hide').forEach(function (s) { s.classList.remove('sand-hide'); });
  }

  // Generic sand burst used when a snapshot fails, so a transition is
  // never a plain cut: grains burst from the centre and fall away.
  // Colours are built from the ACTIVE palette at burst time: the text
  // colour (--ink) is the core (so the burst is always visible), plus
  // the palette's accent hues (gold, teal, violet, coral).
  function burstColors() {
    var ink = inkRgb();
    return [
      varRgb('--gold', [251, 191, 36]), varRgb('--gold', [251, 191, 36]), varRgb('--gold', [251, 191, 36]),
      ink, ink,
      varRgb('--teal-bright', [45, 212, 191]),
      varRgb('--violet', [167, 139, 250]),
      varRgb('--coral', [251, 113, 133])
    ];
  }
  function burst() {
    var parts = [];
    var colors = burstColors();
    for (var i = 0; i < 900; i++) {
      var a = Math.random() * Math.PI * 2, r = Math.random() * 60;
      var col = colors[Math.floor(Math.random() * colors.length)];
      parts.push({
        hx: W / 2, hy: H / 2,
        x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r,
        vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 4,
        fa: 1,
        r: col[0], g: col[1], b: col[2], s: 1 + Math.random() * 1.6
      });
    }
    return new Promise(function (resolve) {
      var start = performance.now(), dur = 500;
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          p.vy += 0.35; p.vx += (Math.random() - 0.5) * 0.6;
          p.x += p.vx; p.y += p.vy;
        }
        drawParts(parts, 1 - t);
        if (t < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // ---- navigation -------------------------------------------------------
  function hasNextFragment() {
    var cur = Reveal.getCurrentSlide();
    return cur && cur.querySelector('.fragment:not(.visible)');
  }
  function hasPrevFragment() {
    var cur = Reveal.getCurrentSlide();
    return cur && cur.querySelector('.fragment.visible');
  }

  // The shared sand transition from the current slide to another one.
  // `navigate` performs the Reveal move (next / prev / slide(index));
  // `dir` is +1/-1 and is used only for the debug line. go() and
  // goToSlide() are thin wrappers that check their own guards
  // (first/last slide, same slide, out of range) and then call this,
  // so prev/next and arbitrary jumps run the exact same transition.
  async function transitionTo(navigate, dir) {
    if (window.closeBioModal) window.closeBioModal();
    // On a phone Reveal never starts (deck.js skips it) — navigation
    // there is stackedNav, so transitionTo() must never run without
    // Reveal ready.
    if (!Reveal.isReady || !Reveal.isReady()) return;
    if (transitioning || reduced) {
      navigate();
      return;
    }
    transitioning = true;
    dbg('go ' + (dir > 0 ? 'next' : 'prev'));
    playBreezeSound(); // a user click/key started this, so audio may play
    var from = Reveal.getCurrentSlide();
    try {
      var snap = await snapshotSlide(from);
      var oldParts = snap ? makeParticles(snap) : null;
      if (oldParts) {
        // The grains ARE the content now: hide the real slide the instant
        // the grains form, so the break-apart is real, not grains drawn
        // over intact text. Draw them once at home so the canvas is
        // never blank while the new slide is being prepared.
        from.classList.add('sand-hide');
        drawParts(oldParts, 1);
        dbg('swirl parts=' + oldParts.length);
      } else {
        dbg('snap1 NULL -> burst fallback');
        await burst();
      }
      // Change slide while the grains are the content (both slides stay
      // hidden), then snapshot the new slide so the swirl can morph the
      // grain count toward it.
      navigate();
      var to = Reveal.getCurrentSlide();
      from.classList.remove('sand-hide');
      to.classList.add('sand-hide');
      await sleep(60); // let the new slide lay out
      var snap2 = await snapshotSlide(to);
      if (snap2 && oldParts) {
        var newParts = makeParticles(snap2);
        dbg('swirl new=' + newParts.length);
        // Spread AND rotation together: the cloud opens and closes
        // while it rotates, then settles into the new slide.
        var grains = await phaseSwirl(oldParts, newParts, 2000);
        dbg('settle');
        await phaseSettle(grains, 650); // stop, connect, build the new slide
        await revealSlide(to, grains);
      } else if (snap2) {
        var parts2 = makeParticles(snap2);
        dbg('build parts=' + parts2.length);
        await phaseSettle(parts2.map(function (p) {
          return { x: p.hx, y: p.hy, tx: p.hx, ty: p.hy, fa: 1, r: p.r, g: p.g, b: p.b, s: p.s };
        }), 1);
        await revealSlide(to, parts2);
      } else {
        dbg('snap2 NULL -> fade fallback');
        to.style.transition = 'opacity .45s ease';
        to.classList.remove('sand-hide');
        await sleep(480);
        to.style.transition = '';
      }
      ctx.clearRect(0, 0, W, H);
    } catch (e) {
      dbg('go EXCEPTION ' + e.message);
      clearSandHide();
      try { navigate(); } catch (e2) { /* ignore */ }
    }
    transitioning = false;
  }

  async function go(dir) {
    if (window.closeBioModal) window.closeBioModal();
    if (!Reveal.isReady || !Reveal.isReady()) return;
    if (dir > 0 && Reveal.isLastSlide()) return;
    if (dir < 0 && Reveal.isFirstSlide()) return;
    await transitionTo(function () { if (dir > 0) Reveal.next(); else Reveal.prev(); }, dir);
  }

  // Jump to an arbitrary slide index with the full sand transition.
  // In stacked (phone) mode it scrolls to the section instead. Does
  // nothing for the current slide or an out-of-range index, and never
  // interrupts a transition already in progress.
  function goToSlide(index) {
    if (isStacked()) {
      var secs = Array.prototype.slice.call(document.querySelectorAll('.reveal .slides section'));
      var t = secs[index];
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (!Reveal.isReady || !Reveal.isReady()) return;
    var total = Reveal.getTotalSlides();
    if (index < 0 || index >= total) return;
    var cur = Reveal.getIndices().h;
    if (index === cur) return;
    if (transitioning) return;
    var dir = index > cur ? 1 : -1;
    transitionTo(function () { Reveal.slide(index); }, dir);
  }
  window.__deckGoTo = goToSlide;

  function isStacked() {
    return document.documentElement.classList.contains('mobile-stack') ||
      (window.matchMedia && window.matchMedia('(max-width: 700px) and (orientation: portrait)').matches);
  }

  // In stacked (portrait-phone) mode the deck is a scrolling document:
  // arrow keys and swipes belong to the browser, and the nav buttons
  // scroll to the neighbouring section instead of changing slides.
  function stackedNav(dir) {
    var secs = Array.prototype.slice.call(document.querySelectorAll('.reveal .slides section'));
    if (!secs.length) return;
    var y = window.scrollY + 100, idx = 0;
    secs.forEach(function (s, i) {
      if (s.getBoundingClientRect().top + window.scrollY <= y) idx = i;
    });
    var t = secs[Math.min(secs.length - 1, Math.max(0, idx + dir))];
    if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function onKey(e) {
    // A bio card is open: its own keys (Escape) close it; arrows stay put.
    var bio = document.getElementById('bio-modal');
    if (bio && bio.classList.contains('open')) return;
    if (isStacked()) return; // let the browser scroll in stacked mode
    if (transitioning) { e.preventDefault(); return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
    // Keys inside the video player belong to the player (seek/play), not the deck.
    if (e.target.closest && e.target.closest('.vplayer')) return;
    // In RTL, ArrowLeft means "next".
    if (e.key === 'ArrowLeft' || e.key === ' ' || e.key === 'PageDown') {
      e.preventDefault();
      if (e.key === ' ' && hasNextFragment()) { Reveal.nextFragment(); return; }
      go(1);
    } else if (e.key === 'ArrowRight' || e.key === 'PageUp') {
      e.preventDefault();
      if (hasPrevFragment()) { Reveal.prevFragment(); return; }
      go(-1);
    } else if (e.key === 'Home') { e.preventDefault(); Reveal.slide(0); }
    else if (e.key === 'End') { e.preventDefault(); Reveal.slide(Number.MAX_SAFE_INTEGER); }
  }

  // touch swipe (Reveal touch is off; we own it)
  var tx = 0, ty = 0;
  function onTouchStart(e) {
    if (isStacked()) return;
    if (e.touches.length !== 1) return;
    tx = e.touches[0].clientX; ty = e.touches[0].clientY;
  }
  function onTouchEnd(e) {
    if (isStacked()) return;
    if (transitioning || tx === 0) return;
    var dx = e.changedTouches[0].clientX - tx;
    var dy = e.changedTouches[0].clientY - ty;
    tx = 0; ty = 0;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) {
      // RTL: swipe left = next
      go(dx < 0 ? 1 : -1);
    } else if (Math.abs(dy) > 60) {
      go(dy < 0 ? 1 : -1);
    }
  }

  function onControlClick(e) {
    if (isStacked()) return;
    var b = e.target.closest('.navigate-left, .navigate-right, .navigate-up, .navigate-down');
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    if (b.classList.contains('navigate-left')) go(1);       // RTL: left = next
    else if (b.classList.contains('navigate-right')) go(-1);
    else if (b.classList.contains('navigate-down')) go(1);
    else go(-1);
  }

  // Mouse side buttons (X1 = back, X2 = forward): prev / next slide.
  // preventDefault on both mousedown and mouseup stops the browser
  // from treating them as history back/forward. Never navigate while
  // a bio modal is open (same guard as onKey).
  function onMouseSide(e) {
    if (e.button !== 3 && e.button !== 4) return;
    var bio = document.getElementById('bio-modal');
    if (bio && bio.classList.contains('open')) return;
    e.preventDefault();
    if (isStacked()) stackedNav(e.button === 3 ? -1 : 1);
    else go(e.button === 3 ? -1 : 1);
  }
  function onMouseSideUp(e) {
    if (e.button === 3 || e.button === 4) e.preventDefault();
  }

  function init() {
    // Controls work whether or not Reveal started: on a phone Reveal
    // never starts (deck.js skips it) and the nav buttons scroll the
    // document instead, so set the controls up immediately.
    dbg('init: sand controls active');
    document.addEventListener('keydown', onKey, true);
    var rev = document.querySelector('.reveal');
    rev.addEventListener('touchstart', onTouchStart, { passive: true });
    rev.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('click', onControlClick, true);
    document.addEventListener('mousedown', onMouseSide, true);
    document.addEventListener('mouseup', onMouseSideUp, true);
    // Table of contents: every TOC entry is a real link (#/N); route
    // the click through the sand transition instead of the hash.
    var tocList = document.querySelector('.toc ol');
    if (tocList) tocList.addEventListener('click', function (e) {
      var a = (e.target && e.target.closest) ? e.target.closest('a[href^="#/"]') : null;
      if (!a) return;
      e.preventDefault();
      var idx = parseInt(a.getAttribute('href').slice(2), 10);
      if (!isNaN(idx)) goToSlide(idx);
    });
    // Toolbar TOC button: jump back to the TOC slide (#/1).
    var tocBtn = document.getElementById('toc-btn');
    if (tocBtn) tocBtn.addEventListener('click', function () { goToSlide(1); });
    // Big labelled nav buttons (.deck-nav): sand transition on desktop,
    // smooth scroll to the neighbouring section in stacked phone mode.
    var btnPrev = document.getElementById('nav-prev');
    var btnNext = document.getElementById('nav-next');
    if (btnPrev) btnPrev.addEventListener('click', function () {
      if (isStacked()) stackedNav(-1); else go(-1);
    });
    if (btnNext) btnNext.addEventListener('click', function () {
      if (isStacked()) stackedNav(1); else go(1);
    });
    // Cover intro: only on desktop, once Reveal is ready. On a phone
    // the deck is a scrolling document and the cover must simply stay
    // visible — the intro (which hides the cover while it builds) would
    // blank the first screen.
    if (!reduced && !isStacked()) {
      if (Reveal.isReady && Reveal.isReady()) coverIntro();
      else Reveal.on('ready', coverIntro);
    }
  }

  // Cover: the title assembles the same way as a slide transition —
  // spread, gentle swirl, then settle into the cover text.
  function coverIntro() {
    if (reduced || isStacked()) return;
    setTimeout(async function () {
      var cover = Reveal.getCurrentSlide();
      var safety = setTimeout(function () { cover.classList.remove('sand-hide'); }, 5000);
      try {
        cover.classList.add('sand-hide');
        var snap = await snapshotSlide(cover);
        if (!snap) { cover.classList.remove('sand-hide'); return; }
        var parts = makeParticles(snap);
        dbg('cover swirl parts=' + parts.length);
        drawParts(parts, 1);
        var grains = await phaseSwirl(parts, parts, 1400);
        await phaseSettle(grains, 600);
        await revealSlide(cover, grains);
      } catch (e) {
        dbg('cover EXCEPTION ' + e.message);
        cover.classList.remove('sand-hide');
        ctx.clearRect(0, 0, W, H);
      } finally {
        clearTimeout(safety);
      }
    }, 350);
  }

  init();
})();
