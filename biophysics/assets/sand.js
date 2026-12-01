// sand.js — the signature slide transition: slide content dissolves into
// sand-like particles that fall away, then the next slide gathers from
// particles. The snapshot samples the live DOM (each character's rect via
// Range + the card frame), so Persian letter-shaping stays correct —
// html2canvas breaks it — and no SVG/canvas taint can occur.
// Any failure falls back to a burst of particles (never a stuck deck).
(function () {
  'use strict';
  var canvas = document.getElementById('sand');
  if (!canvas || !window.Reveal) return;
  var ctx = canvas.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0;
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
        var scale = Math.min(1, 560 / sw);
        var cw = Math.round(sw * scale), ch = Math.round(sh * scale);
        dbg('snap: ' + sw + 'x' + sh + ' -> ' + cw + 'x' + ch + ' (dom)');
        var off = document.createElement('canvas');
        off.width = cw; off.height = ch;
        var ctx = off.getContext('2d');
        // Card frame: bright outline + a translucent fill so the whole
        // card dissolves, not just the letters.
        var card = slide.querySelector('.card');
        if (card) {
          var cr = card.getBoundingClientRect();
          var cx = (cr.left - rect.left) * scale, cy = (cr.top - rect.top) * scale;
          ctx.fillStyle = 'rgba(45,212,191,0.55)';
          ctx.fillRect(cx, cy, cr.width * scale, cr.height * scale);
          ctx.strokeStyle = '#5eead4'; ctx.lineWidth = 2;
          ctx.strokeRect(cx, cy, cr.width * scale, cr.height * scale);
        }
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
  function makeParticles(snap) {
    var step = (W < 700 || H < 500) ? 6 : 4;
    var parts = [];
    var max = 12000;
    for (var y = 0; y < snap.h; y += step) {
      for (var x = 0; x < snap.w; x += step) {
        var i = (y * snap.w + x) * 4;
        if (snap.data[i + 3] > 128) {
          var sx = snap.rect.left + (x / snap.w) * snap.rect.width;
          var sy = snap.rect.top + (y / snap.h) * snap.rect.height;
          parts.push({
            hx: sx, hy: sy,
            x: sx, y: sy,
            vx: 0, vy: 0,
            r: snap.data[i], g: snap.data[i + 1], b: snap.data[i + 2],
            s: 1 + Math.random() * 1.4
          });
          if (parts.length >= max) return parts;
        }
      }
    }
    return parts;
  }

  function drawParts(parts, alpha) {
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      ctx.fillStyle = 'rgba(' + p.r + ',' + p.g + ',' + p.b + ',' + alpha.toFixed(3) + ')';
      ctx.fillRect(p.x, p.y, p.s, p.s);
    }
  }

  function animate(parts, phase, dur) {
    return new Promise(function (resolve) {
      var start = performance.now();
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        if (phase === 'out') {
          for (var i = 0; i < parts.length; i++) {
            var p = parts[i];
            p.vy += 0.35;
            p.vx += (Math.random() - 0.5) * 0.6;
            p.x += p.vx; p.y += p.vy;
          }
          drawParts(parts, 1 - t);
        } else {
          for (var j = 0; j < parts.length; j++) {
            var q = parts[j];
            var dx = q.hx - q.x, dy = q.hy - q.y;
            q.vx = q.vx * 0.82 + dx * 0.045;
            q.vy = q.vy * 0.82 + dy * 0.045;
            q.x += q.vx; q.y += q.vy;
          }
          var e = 1 - Math.pow(1 - t, 2);
          drawParts(parts, Math.min(1, e * 1.4));
        }
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      }
      requestAnimationFrame(frame);
    });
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
    return animate(parts, 'out', 500);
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
    if (transitioning || reduced) {
      if (dir > 0) Reveal.next(); else Reveal.prev();
      return;
    }
    if (dir > 0 && Reveal.isLastSlide()) return;
    if (dir < 0 && Reveal.isFirstSlide()) return;
    transitioning = true;
    dbg('go ' + (dir > 0 ? 'next' : 'prev'));
    try {
      var from = Reveal.getCurrentSlide();
      var snap = await snapshotSlide(from);
      if (snap) {
        var parts = makeParticles(snap);
        dbg('dissolve parts=' + parts.length);
        // scatter a little first so the dissolve reads as grains, not a fade
        parts.forEach(function (p) {
          p.vx = (Math.random() - 0.5) * 2;
          p.vy = -Math.random() * 2;
        });
        await animate(parts, 'out', 550);
      } else {
        dbg('snap1 NULL -> burst fallback');
        await burst();
      }
      if (dir > 0) Reveal.next(); else Reveal.prev();
      // let the new slide lay out, then gather its particles
      await new Promise(function (r) { setTimeout(r, 60); });
      var to = Reveal.getCurrentSlide();
      var snap2 = await snapshotSlide(to);
      if (snap2) {
        var parts2 = makeParticles(snap2);
        dbg('assemble parts=' + parts2.length);
        parts2.forEach(function (p) {
          p.x = p.hx + (Math.random() - 0.5) * 260;
          p.y = p.hy + (Math.random() - 0.5) * 200 + 120;
          p.vx = 0; p.vy = 0;
        });
        await animate(parts2, 'in', 700);
      } else {
        dbg('snap2 NULL -> fade fallback');
        to.style.transition = 'opacity .45s ease';
        to.style.opacity = '0';
        await new Promise(function (r) {
          requestAnimationFrame(function () { to.style.opacity = '1'; setTimeout(r, 480); });
        });
        to.style.transition = '';
        to.style.opacity = '';
      }
      ctx.clearRect(0, 0, W, H);
    } catch (e) {
      dbg('go EXCEPTION ' + e.message);
      try { if (dir > 0) Reveal.next(); else Reveal.prev(); } catch (e2) { /* ignore */ }
    }
    transitioning = false;
  }

  function isStacked() {
    return document.documentElement.classList.contains('mobile-stack');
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
    // Cover: assemble the title from particles once on load.
    if (!reduced) {
      setTimeout(async function () {
        var snap = await snapshotSlide(Reveal.getCurrentSlide());
        if (!snap) return;
        var parts = makeParticles(snap);
        parts.forEach(function (p) {
          p.x = p.hx + (Math.random() - 0.5) * 300;
          p.y = p.hy + (Math.random() - 0.5) * 220 + 140;
        });
        await animate(parts, 'in', 900);
        ctx.clearRect(0, 0, W, H);
      }, 350);
    }
  }

  if (Reveal.isReady && Reveal.isReady()) init();
  else Reveal.on('ready', init);
})();
