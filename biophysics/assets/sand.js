// sand.js — the signature slide transition: slide content dissolves into
// sand-like particles that fall away, then the next slide gathers from
// particles. Snapshot via SVG foreignObject (the browser itself renders it,
// so Persian letter-shaping stays correct — html2canvas breaks it).
// Any failure falls back to a plain instant switch (never a stuck deck).
(function () {
  'use strict';
  var canvas = document.getElementById('sand');
  if (!canvas || !window.Reveal) return;
  var ctx = canvas.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0;
  var transitioning = false;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Debug: ?sanddebug=1 shows a small log box (bottom-left) with the last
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
      d.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:99999;max-width:46vw;max-height:40vh;overflow:auto;background:rgba(0,0,0,0.88);color:#5eead4;font:11px monospace;direction:ltr;text-align:left;padding:8px;border-radius:8px;white-space:pre-wrap;';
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
  // Only the font faces + a minimal rule set go into the SVG: inlining ALL
  // page CSS made the snapshot SVG huge and slow (fonts.css alone is 96KB
  // of base64), which could time out the snapshot and kill the transition.
  var SNAPSHOT_RULES = [
    ".reveal{font-family:'Arad',Tahoma,sans-serif;color:#e8f5f2;text-align:right;direction:rtl}",
    "h1,h2,h3{color:#5eead4;font-weight:800;line-height:1.5;margin:0.2em 0}",
    "h1{font-size:64px;font-weight:900}h2{font-size:46px}h3{font-size:36px;color:#2dd4bf}",
    "p,li{font-size:27px;line-height:2;color:#e8f5f2}",
    ".muted{color:#9fc6bd}strong{color:#5eead4}",
    ".kicker{color:#2dd4bf;font-size:21px;font-weight:700}",
    ".bismillah{color:#5eead4;font-size:32px;font-weight:700}",
    ".subtitle{color:#9fc6bd;font-size:27px;line-height:2}",
    ".names{font-size:29px;line-height:2.1}",
    ".defbox{background:rgba(255,255,255,0.06);border:1px solid rgba(94,234,212,0.22);border-radius:14px;padding:0.7em 1em}",
    ".defbox .deflabel{color:#2dd4bf;font-weight:700;font-size:24px}",
    "blockquote{background:rgba(255,255,255,0.06);border-right:4px solid #14b8a6;padding:0.6em 0.9em;font-size:26px;line-height:2}",
    ".verdicts{display:flex;gap:0.8em}.verdicts .v{flex:1;background:rgba(255,255,255,0.06);border:1px solid rgba(94,234,212,0.22);border-radius:14px;padding:0.7em 0.9em;font-size:26px;line-height:2}",
    ".toc ol{list-style:none;font-size:26px;line-height:2.3;padding:0}"
  ].join('\n');

  function snapshotCss() {
    var css = '';
    for (var i = 0; i < document.styleSheets.length; i++) {
      try {
        var rules = document.styleSheets[i].cssRules;
        if (!rules) continue;
        for (var j = 0; j < rules.length; j++) {
          if (rules[j].type === CSSRule.FONT_FACE_RULE) css += rules[j].cssText + '\n';
        }
      } catch (e) { /* cross-origin sheet: skip */ }
    }
    return css + SNAPSHOT_RULES;
  }

  function prepareClone(slide) {
    var clone = slide.cloneNode(true);
    clone.removeAttribute('id');
    clone.style.cssText = 'position:static;transform:none;left:0;top:0;width:100%;height:100%;margin:0;';
    // Videos, canvases and iframes cannot be snapshotted: replace with a box.
    clone.querySelectorAll('video, canvas, iframe').forEach(function (n) {
      var box = document.createElement('div');
      box.textContent = '▶';
      box.style.cssText = 'background:#06231f;border:1px solid rgba(94,234,212,.35);border-radius:16px;color:#5eead4;display:flex;align-items:center;justify-content:center;font-size:64px;width:100%;aspect-ratio:16/9;';
      n.replaceWith(box);
    });
    // Images must become data URIs inside an SVG-as-image.
    clone.querySelectorAll('img').forEach(function (img) {
      try {
        if (img.complete && img.naturalWidth) {
          var c = document.createElement('canvas');
          c.width = img.naturalWidth; c.height = img.naturalHeight;
          c.getContext('2d').drawImage(img, 0, 0);
          img.src = c.toDataURL('image/png');
        } else {
          img.remove();
        }
      } catch (e) { img.remove(); }
    });
    return clone;
  }

  function snapshotSlide(slide) {
    return new Promise(function (resolve) {
      try {
        var rect = slide.getBoundingClientRect();
        var sw = Math.max(320, Math.round(rect.width));
        var sh = Math.max(200, Math.round(rect.height));
        var scale = Math.min(1, 560 / sw);
        var cw = Math.round(sw * scale), ch = Math.round(sh * scale);
        dbg('snap: ' + sw + 'x' + sh + ' -> ' + cw + 'x' + ch);
        var clone = prepareClone(slide);
        var svg =
          '<svg xmlns="http://www.w3.org/2000/svg" width="' + sw + '" height="' + sh + '">' +
          '<foreignObject width="100%" height="100%">' +
          '<div xmlns="http://www.w3.org/1999/xhtml" style="width:' + sw + 'px;height:' + sh + 'px;">' +
          '<style>' + snapshotCss().replace(/<\//g, '<\\/') + '</style>' +
          new XMLSerializer().serializeToString(clone) +
          '</div></foreignObject></svg>';
        dbg('snap: svg bytes=' + svg.length);
        var done = false;
        var img = new Image();
        img.onload = function () {
          if (done) return; done = true;
          try {
            var off = document.createElement('canvas');
            off.width = cw; off.height = ch;
            var octx = off.getContext('2d');
            octx.drawImage(img, 0, 0, cw, ch);
            var data = octx.getImageData(0, 0, cw, ch).data;
            URL.revokeObjectURL(img.src);
            var opaque = 0;
            for (var k = 3; k < data.length; k += 4) if (data[k] > 128) opaque++;
            dbg('snap: OK opaque=' + opaque);
            resolve({ data: data, w: cw, h: ch, rect: rect });
          } catch (e) { dbg('snap: getImageData FAIL ' + e.message); resolve(null); }
        };
        img.onerror = function () { if (done) return; done = true; dbg('snap: img.onerror'); resolve(null); };
        img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
        setTimeout(function () { if (done) return; done = true; dbg('snap: TIMEOUT 2500ms'); resolve(null); }, 2500); // never hang the deck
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
