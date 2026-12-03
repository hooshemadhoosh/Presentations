// net.js — floating network background (watermark) for the biophysics deck.
// Drifting nodes; an edge appears between two close nodes and fades with
// distance; electric pulses travel along random existing edges.
// Very low opacity by design: this is a watermark, never the content.
(function () {
  'use strict';
  var canvas = document.getElementById('bg-net');
  if (!canvas) return;
  var ctx = canvas.getContext('2d');
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  var W = 0, H = 0, nodes = [], pulses = [];
  var LINK = 130;            // px — edge threshold (scaled by viewport)
  var MAX_LINK_ALPHA = 0.13;
  var NODE_ALPHA = 0.38; // a touch more vivid than 0.30 — the coloured
  // vertices read a little stronger now, but still a faint watermark.
  var PULSE_MAX = 14;
  var mouse = { x: -9999, y: -9999 };
  var running = true, last = 0, spawnIn = 1200;
  // Palette state: the node colours, pulse tail, pulse tip and edge
  // colour for the ACTIVE palette (palette.js drives this via
  // __bgNet.setPalette). Defaults are the deck's default palette
  // (Dark Luxury): teal anchor, bright aqua accent, gold, aqua again;
  // a bright tip (the text colour) with an aqua tail; lavender-grey
  // edges. The tip is the text colour (--ink via palette.js) so the
  // meteor stays visible on light palettes too — a fixed white tip
  // would vanish against a white background.
  var PAL = {
    nodes: ['0,128,128', '45,212,191', '251,191,36', '45,212,191'],
    pulse: '45,212,191',
    tip: '255,255,255',
    edge: '168,168,200'
  };
  function pickNodeColor() {
    var roll = Math.random();
    return roll < 0.35 ? PAL.nodes[0] : (roll < 0.60 ? PAL.nodes[1] : (roll < 0.85 ? PAL.nodes[2] : PAL.nodes[3]));
  }
  // Pause/resume hook for the video player: while a video is playing
  // (and in fullscreen, where this canvas is invisible behind the
  // fullscreen top layer) the animation is suspended so it stops
  // competing with video decode/render for CPU and the compositor.
  // Pausing skips all drawing — the rAF loop stays alive but cheap
  // (step() returns immediately when !running) — and resuming resets
  // `last` so the frame delta does not jump. Defined early so it
  // exists even when prefers-reduced-motion keeps the loop stopped.
  window.__bgNet = {
    pause: function () { running = false; },
    resume: function () { running = true; last = performance.now(); },
    // Recolour the graph for the active palette (palette.js): reassigns
    // each node's colour from the new pool (positions and velocities
    // are kept, so the graph does not jump). Call with no argument (or
    // null) to restore the default (Dark Luxury) colours.
    setPalette: function (p) {
      if (!p) p = { nodes: ['0,128,128', '45,212,191', '251,191,36', '45,212,191'], pulse: '45,212,191', tip: '255,255,255', edge: '168,168,200' };
      if (p.nodes && p.nodes.length === 4) PAL.nodes = p.nodes;
      if (p.pulse) PAL.pulse = p.pulse;
      if (p.tip) PAL.tip = p.tip;
      if (p.edge) PAL.edge = p.edge;
      for (var i = 0; i < nodes.length; i++) nodes[i].c = pickNodeColor();
    }
  };

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    LINK = Math.max(100, Math.min(170, Math.min(W, H) * 0.16));
    seed();
  }

  function seed() {
    var target = Math.max(60, Math.min(160, Math.floor(W * H / 9000)));
    nodes = [];
    for (var i = 0; i < target; i++) {
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        r: 1.2 + Math.random() * 1.6,
        c: pickNodeColor() // from the active palette's pool (PAL.nodes)
      });
    }
  }

  function step(t) {
    if (!running) { requestAnimationFrame(step); return; }
    var dt = Math.min(50, t - last); last = t;
    var k = dt / 16.7;
    ctx.clearRect(0, 0, W, H);
    var i, j, a, b, dx, dy, d2, d, alpha;

    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      dx = a.x - mouse.x; dy = a.y - mouse.y; d2 = dx * dx + dy * dy;
      if (d2 < 14400 && d2 > 1) {
        d = Math.sqrt(d2);
        a.vx += (dx / d) * 0.02 * k;
        a.vy += (dy / d) * 0.02 * k;
      }
      a.x += a.vx * k; a.y += a.vy * k;
      var sp = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
      if (sp > 0.45) { a.vx *= 0.45 / sp; a.vy *= 0.45 / sp; }
      if (a.x < -20) a.x = W + 20; if (a.x > W + 20) a.x = -20;
      if (a.y < -20) a.y = H + 20; if (a.y > H + 20) a.y = -20;
    }

    var links = [];
    for (i = 0; i < nodes.length; i++) {
      for (j = i + 1; j < nodes.length; j++) {
        a = nodes[i]; b = nodes[j];
        dx = a.x - b.x; dy = a.y - b.y; d2 = dx * dx + dy * dy;
        if (d2 < LINK * LINK) {
          d = Math.sqrt(d2);
          alpha = (1 - d / LINK) * MAX_LINK_ALPHA;
          // Neutral edges: the node colours are the colour story; a
          // coloured web would fight them. (PAL.edge is lavender-grey
          // on dark palettes, a light slate on white ones.)
          ctx.strokeStyle = 'rgba(' + PAL.edge + ',' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          links.push([i, j]);
        }
      }
    }

    spawnIn -= dt;
    if (spawnIn <= 0 && pulses.length < PULSE_MAX && links.length) {
      var L = links[Math.floor(Math.random() * links.length)];
      // Pulses are a bright tip fading to the accent tail.
      pulses.push({ a: L[0], b: L[1], p: 0, speed: 0.011 + Math.random() * 0.01 });
      spawnIn = 400 + Math.random() * 800;
    }

    for (i = pulses.length - 1; i >= 0; i--) {
      var pu = pulses[i];
      pu.p += pu.speed * k;
      if (pu.p >= 1) { pulses.splice(i, 1); continue; }
      a = nodes[pu.a]; b = nodes[pu.b];
      if (!a || !b) { pulses.splice(i, 1); continue; }
      var px = a.x + (b.x - a.x) * pu.p;
      var py = a.y + (b.y - a.y) * pu.p;
      var pa = Math.sin(pu.p * Math.PI) * 0.55;
      // A METEOR, not an orb: a bright tip (the text colour) with the
      // accent tail streaming behind it, like the current travelling
      // along the card's frame. The tail runs backwards along the edge
      // the pulse came from.
      var ex = b.x - a.x, ey = b.y - a.y;
      var el = Math.sqrt(ex * ex + ey * ey) || 1;
      var ux = ex / el, uy = ey / el;
      var TL = 30; // tail length in px
      var tx = px - ux * TL, ty = py - uy * TL;
      var g = ctx.createLinearGradient(px, py, tx, ty);
      g.addColorStop(0, 'rgba(' + PAL.tip + ',' + pa.toFixed(3) + ')');
      g.addColorStop(0.35, 'rgba(' + PAL.pulse + ',' + (pa * 0.85).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(' + PAL.pulse + ',0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
      // The bright tip itself, a small dot.
      ctx.fillStyle = 'rgba(' + PAL.tip + ',' + pa.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill();
    }

    for (i = 0; i < nodes.length; i++) {
      a = nodes[i];
      ctx.fillStyle = 'rgba(' + a.c + ',' + NODE_ALPHA + ')';
      ctx.beginPath(); ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(step);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; });
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    last = performance.now();
  });

  resize();
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return; // static page: the canvas stays empty, the deck is unaffected
  }
  last = performance.now();
  requestAnimationFrame(step);
})();
