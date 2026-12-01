// sand.js — the signature slide transition, in four phases:
//   1. break + spread (SLOW) — the slide's own content turns into very
//      fine sand grains (the real slide hides the instant the grains
//      form, so the grains ARE the content) and the grains drift apart,
//      spreading out a little — loose sand, gently;
//   2. infall (FAST) — the grains are pulled into the centre, speeding
//      up as they fall, all turning the SAME way (one vortex);
//   3. orbit (SLOWER) — the grains circle the centre as a compact disc
//      and tighten into one bright point;
//   4. build (FAST) — the black hole runs in reverse: grains spiral out
//      from the point and land as the new slide, then the real slide
//      fades in under them.
// The vortex is differential: a grain's winding depends on how far its
// home is from the centre, so grains near the centre turn more — they
// are FASTER than the grains at the edges — and the disc shears into
// visible spiral arms, like a galaxy.
// The snapshot samples the live DOM (each character's rect via Range +
// the card frame), so Persian letter-shaping stays correct — html2canvas
// breaks it — and no SVG/canvas taint can occur.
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
        // Every visible character's rect, in the text colour.
        var walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT, null);
        var node, count = 0;
        ctx.fillStyle = '#e8f5f2';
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
            // Home radius from the centre: the vortex winds each grain
            // by an amount that depends on it, so inner grains (small
            // rHome) turn more — they are faster than the outer ones.
            rHome: Math.sqrt(Math.pow(sx - W / 2, 2) + Math.pow(sy - H / 2, 2)),
            r: snap.data[i], g: snap.data[i + 1], b: snap.data[i + 2],
            s: 0.8 + Math.random() * 1.0
          });
        }
      }
    }
    dbg('grains: step=' + step + ' parts=' + parts.length);
    return parts;
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function drawParts(parts, alpha, glow) {
    ctx.clearRect(0, 0, W, H);
    if (glow && glow.a > 0.01) {
      // The black hole's heart is violet (the mystery) with a turquoise
      // accretion glow (the light) around it.
      var g = ctx.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, glow.r);
      g.addColorStop(0, 'rgba(196,181,253,' + (0.6 * glow.a).toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(64,224,208,' + (0.28 * glow.a).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(64,224,208,0)');
      ctx.fillStyle = g;
      ctx.fillRect(glow.x - glow.r, glow.y - glow.r, glow.r * 2, glow.r * 2);
      // accretion ring + bright core: the black-hole point itself
      ctx.beginPath();
      ctx.arc(glow.x, glow.y, 26, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(64,224,208,' + (0.8 * glow.a).toFixed(3) + ')';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(glow.x, glow.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(237,233,254,' + glow.a.toFixed(3) + ')';
      ctx.fill();
    }
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + alpha.toFixed(3) + ')';
      ctx.fillRect(p.x, p.y, p.s, p.s);
    }
  }

  // Phase 1 — break + spread (SLOW): the text dissolves into grains
  // and the grains drift apart, spreading out a little — loose sand.
  function phaseBreakSpread(parts, dur) {
    var cx = W / 2, cy = H / 2;
    return new Promise(function (resolve) {
      var start = performance.now();
      parts.forEach(function (p) {
        var dx = p.hx - cx, dy = p.hy - cy;
        var d = Math.sqrt(dx * dx + dy * dy) || 1;
        // outward radial drift (the spread) + a small random scatter
        p.sx = (dx / d) * 0.45 + (Math.random() - 0.5) * 0.5;
        p.sy = (dy / d) * 0.45 + (Math.random() - 0.5) * 0.5;
      });
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = 1 - Math.pow(1 - t, 2); // gentle ease-out: slow and soft
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          p.x = p.hx + p.sx * e * 80;
          p.y = p.hy + p.sy * e * 80;
        }
        drawParts(parts, 1);
        if (t < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // Phase 2 — infall (FAST): the grains are pulled into the centre,
  // accelerating as they fall, all turning the same way. Inner grains
  // wind more turns in the same time, so they are faster — the
  // differential rotation that shears the cloud into spiral arms.
  function phaseInfall(parts, dur) {
    var cx = W / 2, cy = H / 2;
    var maxR = Math.sqrt(cx * cx + cy * cy);
    return new Promise(function (resolve) {
      var start = performance.now();
      parts.forEach(function (p) {
        var dx = p.x - cx, dy = p.y - cy;
        p.r0 = Math.sqrt(dx * dx + dy * dy) || 1;
        p.a0 = Math.atan2(dy, dx);
        p.wind = 0.3 + (1 - p.rHome / maxR) * 0.6; // 0.3 edge .. 0.9 centre
      });
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = t * t; // accelerate inward
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          var r = p.r0 * (1 - 0.88 * e); // compress to 12% of the radius
          var a = p.a0 + DIR * p.wind * Math.PI * 2 * e;
          p.x = cx + r * Math.cos(a);
          p.y = cy + r * Math.sin(a);
        }
        drawParts(parts, 1, { x: cx, y: cy, r: 120, a: t * 0.5 });
        if (t < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // Phase 3 — orbit (SLOWER): the grains circle the centre as a compact
  // disc, winding steadily, and tighten into one bright point.
  function phaseOrbit(parts, dur) {
    var cx = W / 2, cy = H / 2;
    var maxR = Math.sqrt(cx * cx + cy * cy);
    return new Promise(function (resolve) {
      var start = performance.now();
      parts.forEach(function (p) {
        var dx = p.x - cx, dy = p.y - cy;
        p.r0 = Math.sqrt(dx * dx + dy * dy) || 1;
        p.a0 = Math.atan2(dy, dx);
        p.wind = 0.5 + (1 - p.rHome / maxR) * 0.8; // 0.5 edge .. 1.3 centre
      });
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = t; // steady, unhurried collapse
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          var r = p.r0 * (1 - e);
          var a = p.a0 + DIR * p.wind * Math.PI * 2 * e;
          p.x = cx + r * Math.cos(a);
          p.y = cy + r * Math.sin(a);
        }
        drawParts(parts, 1, { x: cx, y: cy, r: 90, a: 0.5 + t * 0.5 });
        if (t < 1) requestAnimationFrame(frame); else resolve();
      }
      requestAnimationFrame(frame);
    });
  }

  // Phase 4 — build (FAST): the black hole runs in reverse — grains
  // spiral out from the centre point and land as the new slide.
  function phaseBuild(parts, dur) {
    var cx = W / 2, cy = H / 2;
    var maxR = Math.sqrt(cx * cx + cy * cy);
    return new Promise(function (resolve) {
      var start = performance.now();
      parts.forEach(function (p) {
        var dx = p.hx - cx, dy = p.hy - cy;
        p.r1 = Math.sqrt(dx * dx + dy * dy) || 1;
        p.a1 = Math.atan2(dy, dx);
        p.wind = 0.5 + (1 - p.rHome / maxR) * 0.8;
      });
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var e = 1 - Math.pow(1 - t, 2); // fast start, gentle landing
        for (var i = 0; i < parts.length; i++) {
          var p = parts[i];
          var r = p.r1 * e;
          var a = p.a1 - DIR * p.wind * Math.PI * 2 * (1 - e);
          p.x = cx + r * Math.cos(a);
          p.y = cy + r * Math.sin(a);
        }
        drawParts(parts, Math.min(1, 0.35 + e));
        if (t < 1) requestAnimationFrame(frame); else resolve();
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
  // never a plain cut: teal grains burst from the centre and fall away.
  function burst() {
    var parts = [];
    for (var i = 0; i < 900; i++) {
      var a = Math.random() * Math.PI * 2, r = Math.random() * 60;
      parts.push({
        hx: W / 2, hy: H / 2,
        x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r,
        vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 4,
        r: 45, g: 212, b: 191, s: 1 + Math.random() * 1.6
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

  async function go(dir) {
    if (window.closeBioModal) window.closeBioModal();
    if (transitioning || reduced) {
      if (dir > 0) Reveal.next(); else Reveal.prev();
      return;
    }
    if (dir > 0 && Reveal.isLastSlide()) return;
    if (dir < 0 && Reveal.isFirstSlide()) return;
    transitioning = true;
    dbg('go ' + (dir > 0 ? 'next' : 'prev'));
    var from = Reveal.getCurrentSlide();
    try {
      var snap = await snapshotSlide(from);
      if (snap) {
        var parts = makeParticles(snap);
        // The grains ARE the content now: hide the real slide the instant
        // the grains form, so the break-apart is real, not grains drawn
        // over intact text.
        from.classList.add('sand-hide');
        dbg('break+spread parts=' + parts.length);
        await phaseBreakSpread(parts, 500); // slow: dissolve + spread
        dbg('infall');
        await phaseInfall(parts, 400);      // fast: pulled into the centre
        dbg('orbit');
        await phaseOrbit(parts, 450);       // slower: circle the centre
        await sleep(100); // hold the bright point for a beat
      } else {
        dbg('snap1 NULL -> burst fallback');
        await burst();
      }
      if (dir > 0) Reveal.next(); else Reveal.prev();
      var to = Reveal.getCurrentSlide();
      from.classList.remove('sand-hide');
      // Keep the new slide hidden until its grains have built it.
      to.classList.add('sand-hide');
      await sleep(60); // let the new slide lay out
      var snap2 = await snapshotSlide(to);
      if (snap2) {
        var parts2 = makeParticles(snap2);
        dbg('build parts=' + parts2.length);
        await phaseBuild(parts2, 400); // fast: spiral out and land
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
      try { if (dir > 0) Reveal.next(); else Reveal.prev(); } catch (e2) { /* ignore */ }
    }
    transitioning = false;
  }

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

  function init() {
    dbg('init: Reveal ready, sand active');
    document.addEventListener('keydown', onKey, true);
    var rev = document.querySelector('.reveal');
    rev.addEventListener('touchstart', onTouchStart, { passive: true });
    rev.addEventListener('touchend', onTouchEnd, { passive: true });
    document.addEventListener('click', onControlClick, true);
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
    // Cover: the title builds from a burst of grains out of the centre
    // point — the same language as the slide transitions.
    if (!reduced) {
      setTimeout(async function () {
        var cover = Reveal.getCurrentSlide();
        var safety = setTimeout(function () { cover.classList.remove('sand-hide'); }, 4000);
        try {
          cover.classList.add('sand-hide');
          var snap = await snapshotSlide(cover);
          if (!snap) { cover.classList.remove('sand-hide'); return; }
          var parts = makeParticles(snap);
          dbg('cover build parts=' + parts.length);
          await phaseBuild(parts, 700);
          await revealSlide(cover, parts);
        } catch (e) {
          dbg('cover EXCEPTION ' + e.message);
          cover.classList.remove('sand-hide');
          ctx.clearRect(0, 0, W, H);
        } finally {
          clearTimeout(safety);
        }
      }, 350);
    }
  }

  if (Reveal.isReady && Reveal.isReady()) init();
  else Reveal.on('ready', init);
})();
