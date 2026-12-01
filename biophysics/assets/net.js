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
  var NODE_ALPHA = 0.30;
  var PULSE_MAX = 6;
  var mouse = { x: -9999, y: -9999 };
  var running = true, last = 0, spawnIn = 1200;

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
    var target = Math.max(36, Math.min(100, Math.floor(W * H / 16000)));
    nodes = [];
    for (var i = 0; i < target; i++) {
      // The network is mostly teal (structure), with turquoise light
      // and a few violet mystery nodes — a faint nebula, not a rainbow.
      var roll = Math.random();
      nodes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        r: 1.2 + Math.random() * 1.6,
        c: roll < 0.6 ? '125,211,200' : (roll < 0.85 ? '64,224,208' : '167,139,250')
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
          ctx.strokeStyle = 'rgba(94,234,212,' + alpha.toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          links.push([i, j]);
        }
      }
    }

    spawnIn -= dt;
    if (spawnIn <= 0 && pulses.length < PULSE_MAX && links.length) {
      var L = links[Math.floor(Math.random() * links.length)];
      // Pulses are the travelling energy: mostly turquoise light,
      // sometimes violet (the mystery travelling with it).
      var col = Math.random() < 0.7 ? ['64,224,208', '153,246,228'] : ['167,139,250', '196,181,253'];
      pulses.push({ a: L[0], b: L[1], p: 0, speed: 0.011 + Math.random() * 0.01, c: col[0], c2: col[1] });
      spawnIn = 900 + Math.random() * 1600;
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
      ctx.fillStyle = 'rgba(' + pu.c + ',' + (pa * 0.35).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(' + pu.c2 + ',' + pa.toFixed(3) + ')';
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
