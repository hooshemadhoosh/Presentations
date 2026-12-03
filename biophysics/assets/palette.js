// palette.js — palette switcher for the biophysics deck.
//
// Ten palettes, all based on teal #008080. Applying a palette sets the
// theme CSS variables on :root (documentElement), so the whole deck
// re-themes live — no reload, no content change. The choice persists in
// localStorage; until the user picks one, the deck keeps its default
// theme (Indigo Night, the :root stylesheet). The background graph
// (net.js) follows the active palette via window.__bgNet.setPalette().
(function () {
  'use strict';

  var STORAGE_KEY = 'biophysics-palette';
  var TEAL = '#008080'; // the anchor colour every palette is built on

  /* ---------------- colour helpers ---------------- */
  function hexToRgb(hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbTriplet(hex) { // 'r,g,b' — the form net.js stores node colours in
    var c = hexToRgb(hex);
    return c[0] + ',' + c[1] + ',' + c[2];
  }
  function mix(a, b, t) { // linear blend; t = fraction of b (0..1); returns '#rrggbb'
    var ca = hexToRgb(a), cb = hexToRgb(b);
    var c = ca.map(function (v, i) { return Math.round(v + (cb[i] - v) * t); });
    return '#' + c.map(function (v) { var s = v.toString(16); return s.length === 1 ? '0' + s : s; }).join('');
  }
  function rgba(hex, alpha) { return 'rgba(' + rgbTriplet(hex) + ',' + alpha + ')'; }

  /* ---------------- the ten palettes (exact colours) ----------------
     Each palette carries: bg (slide background), card (card surface),
     text (main text), muted (secondary text), accent (primary highlight),
     accent2 (second highlight), accent3 (optional third highlight),
     border (card/section borders), light (true = white/paper theme). */
  var PALETTES = [
    { id: 'mono', name: 'تک‌رنگ', tag: 'Monochromatic', light: false,
      bg: '#008080', card: '#006666', text: '#ffffff', muted: '#cfe8e8',
      accent: '#2dd4bf', accent2: '#5eead4', border: '#4da3a3' },
    { id: 'complement', name: 'مکمل', tag: 'Complementary', light: false,
      bg: '#008080', card: '#006666', text: '#ffffff', muted: '#cfe8e8',
      accent: '#ff6b5e', accent2: '#ffb4a2', border: '#4da3a3' },
    { id: 'analogous', name: 'هم‌جوار', tag: 'Analogous', light: false,
      bg: '#008080', card: '#006666', text: '#ffffff', muted: '#cfe8e8',
      accent: '#059669', accent2: '#0284c7', border: '#4da3a3' },
    { id: 'triadic', name: 'سه‌گانه', tag: 'Triadic', light: false,
      bg: '#008080', card: '#006666', text: '#ffffff', muted: '#cfe8e8',
      accent: '#f59e0b', accent2: '#e11d48', border: '#4da3a3' },
    { id: 'artdeco', name: 'آرت‌دکو', tag: 'Art Deco', light: false,
      bg: '#008080', card: '#006666', text: '#ffffff', muted: '#f0e6d2',
      accent: '#ffd700', accent2: '#c8a951', border: '#4da3a3' },
    { id: 'light-mono', name: 'روشنِ تک‌رنگ', tag: 'Light Monochromatic', light: true,
      bg: '#ffffff', card: '#f0f7f7', text: '#134e4a', muted: '#5b7a7a',
      accent: '#008080', accent2: '#0d9488', border: '#d1e0e0' },
    { id: 'light-complement', name: 'روشنِ مکمل', tag: 'Light Complementary', light: true,
      bg: '#ffffff', card: '#f8fafc', text: '#1f2937', muted: '#64748b',
      accent: '#008080', accent2: '#f43f5e', border: '#e2e8f0' },
    { id: 'paper', name: 'کاغذ و فیروزه', tag: 'Warm Paper', light: true,
      bg: '#faf7f0', card: '#ffffff', text: '#1c1917', muted: '#78716c',
      accent: '#008080', accent2: '#b45309', border: '#e7e0d0' },
    { id: 'light-triadic', name: 'روشنِ سه‌گانه', tag: 'Light Triadic', light: true,
      bg: '#ffffff', card: '#f8fafc', text: '#1f2937', muted: '#64748b',
      accent: '#008080', accent2: '#d97706', accent3: '#7c3aed', border: '#e2e8f0' },
    { id: 'luxury', name: 'تیرهٔ لوکس', tag: 'Dark Luxury', light: false,
      bg: '#042f2e', card: '#0b3a3a', text: '#ffffff', muted: '#9fc5c5',
      accent: '#2dd4bf', accent2: '#fbbf24', border: '#1f4d4d' }
  ];

  /* The default theme (Indigo Night) lives in the :root stylesheet.
     Restoring it means removing the inline variables below, and giving
     the graph back its original colours (the same values net.js seeds). */
  var DEFAULT_GRAPH = {
    nodes: ['13,148,136', '167,139,250', '251,191,36', '251,113,133'],
    pulse: '251,191,36',
    edge: '168,168,200'
  };

  /* ---------------- derive the full theme-variable set ----------------
     The theme's variables have fixed meanings (theme.css header):
     --bg/--bg2 ground, --teal/--turquoise structure, --gold insight,
     --violet mystery, --coral experience, --ink/--muted text.
     Text colours must stay readable, so on a dark (teal) background
     they are light tints of the accent, while the saturated accent is
     kept for graphics (progress, card border, currents). On a light
     background the saturated colours are readable as-is. */
  function themeVars(p) {
    var light = !!p.light;
    var third = p.accent3 || p.accent2; // the "mystery" slot
    return {
      '--bg': p.bg,
      '--bg2': p.card,
      '--ink': p.text,
      '--muted': p.muted,
      '--card': rgba(p.text, light ? 0.05 : 0.06),
      '--card-line': p.border,
      '--teal': TEAL,
      '--teal-bright': light ? '#0d9488' : '#2dd4bf',
      '--teal-soft': light ? TEAL : '#ffffff', // headings: teal on white, white on teal
      '--turquoise': light ? '#0d9488' : '#2dd4bf',
      '--turquoise-soft': light ? '#14b8a6' : '#5eead4',
      '--gold': light ? p.accent : mix(p.accent, '#ffffff', 0.55),
      '--gold-deep': light ? p.accent2 : p.accent,
      '--gold-soft': light ? mix(p.accent, '#ffffff', 0.35) : mix(p.accent, '#ffffff', 0.75),
      '--violet': light ? third : mix(third, '#ffffff', 0.5),
      '--violet-deep': third,
      '--violet-soft': light ? mix(third, '#ffffff', 0.3) : mix(third, '#ffffff', 0.6),
      '--coral': light ? (p.accent2 || p.accent) : mix(p.accent2 || p.accent, '#ffffff', 0.55),
      '--coral-deep': p.accent2 || p.accent
    };
  }

  /* ---------------- graph colours for a palette ----------------
     Node pool: the teal anchor (35%), the primary accent (25%), the
     second highlight (25%), the third highlight or the accent again
     (15%) — the same weights net.js seeds with. The pulse tail is the
     primary accent; edges stay neutral (light grey on white, lavender
     on dark) so the coloured nodes carry the story. */
  function graphColors(p) {
    return {
      nodes: [rgbTriplet(TEAL), rgbTriplet(p.accent), rgbTriplet(p.accent2),
              rgbTriplet(p.accent3 || p.accent)],
      pulse: rgbTriplet(p.accent),
      edge: p.light ? '100,116,139' : '168,168,200'
    };
  }

  var THEME_VAR_NAMES = Object.keys(themeVars(PALETTES[0]));
  var rootEl = document.documentElement;

  function findPalette(id) {
    for (var i = 0; i < PALETTES.length; i++) {
      if (PALETTES[i].id === id) return PALETTES[i];
    }
    return null;
  }

  /* ---------------- apply ---------------- */
  var currentId = 'default';
  function applyPalette(id) {
    var p = (id === 'default') ? null : findPalette(id);
    if (id !== 'default' && !p) { id = 'default'; p = null; }
    if (p) {
      var vars = themeVars(p);
      Object.keys(vars).forEach(function (name) { rootEl.style.setProperty(name, vars[name]); });
      if (window.__bgNet) window.__bgNet.setPalette(graphColors(p));
    } else {
      // Back to Indigo Night: drop the inline variables so the :root
      // stylesheet values take over again, and restore the graph.
      THEME_VAR_NAMES.forEach(function (name) { rootEl.style.removeProperty(name); });
      if (window.__bgNet) window.__bgNet.setPalette(DEFAULT_GRAPH);
    }
    currentId = id;
    try { localStorage.setItem(STORAGE_KEY, id); } catch (e) { /* private mode */ }
    markActiveRow();
  }

  /* ---------------- the panel ---------------- */
  var panel = null, btn = null, rows = {};

  function swatchStyle(bg, accent) {
    return 'background: linear-gradient(135deg, ' + bg + ' 55%, ' + accent + ' 55%);';
  }
  function makeRow(id, name, tag, themeWord, bg, accent) {
    var row = document.createElement('button');
    row.type = 'button';
    row.className = 'palette-row';
    row.setAttribute('role', 'option');
    row.setAttribute('data-palette', id);
    row.setAttribute('aria-checked', 'false');
    row.title = name + ' — ' + tag;
    row.innerHTML =
      '<span class="palette-swatch" style="' + swatchStyle(bg, accent) + '" aria-hidden="true"></span>' +
      '<span class="palette-row-text">' +
        '<span class="palette-name">' + name + '</span>' +
        '<span class="palette-tag">' + tag + ' • ' + themeWord + '</span>' +
      '</span>' +
      '<span class="palette-check" aria-hidden="true">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>' +
      '</span>';
    row.addEventListener('click', function () { applyPalette(id); });
    return row;
  }
  function buildPanel() {
    if (!panel) return;
    // First row: the default theme (Indigo Night).
    panel.appendChild(makeRow('default', 'پیش‌فرض', 'Indigo Night', 'تیره', '#12122e', '#fbbf24'));
    PALETTES.forEach(function (p) {
      var row = makeRow(p.id, p.name, p.tag, p.light ? 'روشن' : 'تیره', p.bg, p.accent);
      rows[p.id] = row;
      panel.appendChild(row);
    });
    rows['default'] = panel.querySelector('[data-palette="default"]');
  }
  function markActiveRow() {
    Object.keys(rows).forEach(function (id) {
      rows[id].setAttribute('aria-checked', id === currentId ? 'true' : 'false');
    });
  }

  /* ---------------- wire the toolbar button + panel ---------------- */
  function closePanel() {
    if (!panel || panel.hidden) return;
    panel.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
  function togglePanel() {
    if (!panel) return;
    var open = panel.hidden;
    panel.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', String(open));
  }

  btn = document.getElementById('palette-btn');
  panel = document.getElementById('palette-panel');
  if (!btn || !panel) return; // switcher markup missing: leave the deck alone

  buildPanel();
  btn.addEventListener('click', function (e) { e.stopPropagation(); togglePanel(); });
  document.addEventListener('click', function (e) {
    if (!panel.hidden && !panel.contains(e.target) && e.target !== btn && !btn.contains(e.target)) closePanel();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closePanel();
  });

  /* ---------------- init: restore the saved palette ---------------- */
  var saved = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch (e) { /* private mode */ }
  applyPalette(saved && (saved === 'default' || findPalette(saved)) ? saved : 'default');
})();
