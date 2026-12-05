// player.js — Video.js 10 player for the presentation deck.
//
// The video is a native <video> with a native <track> (WebVTT); the
// subtitles are rendered by the browser from that track. Video.js 10
// (@videojs/html, vendored in assets/videojs/videojs.js, no CDN) provides
// the skin: play/pause, ±10s seek, volume, speed menu, CC toggle, PiP,
// fullscreen and hotkeys. A small custom transcript panel is built from
// the native TextTrack cues (click-to-seek, active highlight, auto-scroll).
//
// No button carries Persian text — icons/shapes only. Persian wording is
// kept only in aria-label / title tooltips. The transcript header title
// («متن و زمان‌بندی») is a title, not a button, so it stays as text.
// The player UI is forced to English (lang="en" on <video-player>) so no
// Video.js control renders a Persian label.
(function () {
  'use strict';

  var FA = '۰۱۲۳۴۵۶۷۸۹';
  function faDigits(s) { return String(s).replace(/\d/g, function (d) { return FA[+d]; }); }
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return faDigits(m + ':' + (s < 10 ? '0' : '') + s);
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  // The real event target, even inside a shadow DOM (composedPath reveals
  // it; e.target is retargeted to the host element).
  function realTarget(e) {
    if (e.composedPath) { var p = e.composedPath(); if (p && p.length) return p[0]; }
    return e.target;
  }

  // Icons for the custom parts (transcript toggle + close). Everything
  // else (play, volume, fullscreen, CC, speed) is a Video.js icon/symbol.
  var ICONS = {
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };
  // Exact speed menu, set on the skin's playback-rate radio group.
  var SPEEDS = '0.5 0.75 1 1.25 1.5 2';

  // Minimal WebVTT parser (fallback only — the transcript normally reads
  // the native TextTrack; this runs if that track never loads its cues).
  function parseVTT(text) {
    var cues = [];
    function toSec(s) {
      var m = /^(\d+):(\d{2}):(\d{2})\.(\d{3})$/.exec(s) || /^(\d{2}):(\d{2})\.(\d{3})$/.exec(s);
      if (!m) return null;
      if (m.length === 5) return (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) + (+m[4]) / 1000;
      return (+m[1]) * 60 + (+m[2]) + (+m[3]) / 1000;
    }
    String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').split(/\n\n+/).forEach(function (b) {
      var lines = b.split('\n').filter(function (l) { return l.trim() !== ''; });
      if (!lines.length) return;
      var i = 0;
      if (lines[0].indexOf('-->') === -1) i = 1; // optional numeric cue id
      if (i >= lines.length) return;
      var tm = lines[i].split('-->');
      if (tm.length !== 2) return;
      var start = toSec(tm[0].trim()), end = toSec(tm[1].trim());
      if (start == null || end == null) return;
      var txt = lines.slice(i + 1).join('\n').trim();
      if (txt) cues.push({ start: start, end: end, text: txt });
    });
    return cues;
  }

  function initPlayer(root) {
    var video = root.querySelector('video');
    if (!video) return;
    var playerEl = root.querySelector('video-player');
    var skinEl = root.querySelector('video-skin');
    var trackEl = video.querySelector('track');
    var vttUrl = root.getAttribute('data-vtt') || (trackEl ? trackEl.getAttribute('src') : '') || '';
    var transcriptEl = root.querySelector('.vp-transcript');
    // Only a subtitles/captions track counts as "has cues". Dinani
    // carries a kind="metadata" track (see index.html) purely so its
    // <video> is structurally identical to the subtitled players — it
    // must NOT produce a transcript or a CC button.
    var hasCues = !!trackEl && (trackEl.kind === 'subtitles' || trackEl.kind === 'captions');
    root.tabIndex = 0;

    // ---------------- transcript ----------------
    var cueBtns = [];
    var cues = []; // [{start, end, text}]
    var currentCue = -1;
    var trList = null;
    var trClose = null;
    if (transcriptEl) {
      // Header (side panel — fullscreen, and normal view on desktop;
      // CSS hides it where the transcript is a strip below the video):
      // a title and a close button (× shape, not text).
      var trHead = el('div', 'vp-tr-head');
      trHead.appendChild(el('span', 'vp-tr-title', 'متن و زمان‌بندی'));
      trClose = el('button', 'vp-tr-close', ICONS.close);
      trClose.type = 'button';
      trClose.setAttribute('aria-label', 'بستن متن');
      trClose.title = 'بستن متن';
      trHead.appendChild(trClose);
      transcriptEl.appendChild(trHead);
      // Drag handle for the mobile bottom sheet.
      transcriptEl.appendChild(el('div', 'vp-tr-grip'));
      trList = el('div', 'vp-tr-list');
      transcriptEl.appendChild(trList);
    }
    // Scrim for the mobile bottom sheet (tap to dismiss).
    var scrim = el('div', 'vp-scrim');
    root.appendChild(scrim);
    scrim.addEventListener('click', function () { hideSheet(); });

    function buildCueList() {
      if (!trList) return;
      trList.innerHTML = '';
      cueBtns = cues.map(function (c) {
        var b = el('button', '', '<span class="t">' + fmt(c.start) + '</span>' + escapeHtml(c.text));
        b.type = 'button';
        b.addEventListener('click', function () {
          video.currentTime = c.start + 0.05;
          video.play();
          root.focus();
        });
        trList.appendChild(b);
        return b;
      });
      currentCue = -1;
      updateActiveCue();
    }

    // Only scroll the active cue into view while the transcript is
    // actually visible. Scrolling a hidden panel (desktop: tr-hidden
    // collapses the column to 0 and fades it; mobile: the sheet is
    // closed, or only peeking where the list is display:none) forces a
    // synchronous layout against a panel that is mid-hide and can make
    // the browser scroll ancestors unexpectedly — on phones this fought
    // the toggle and broke the UI. The highlight still updates; only
    // the scrolling is skipped. (isMobile/isFS are function
    // declarations below; they are hoisted, and this only runs after
    // init, so calling them here is safe.)
    function transcriptVisible() {
      // Normal view (desktop): the transcript is a side panel that the
      // toggle can hide (tr-hidden) — do not scroll a hidden panel.
      if (root.classList.contains('tr-hidden')) return false;
      if (!isFS()) return true; // normal mode, panel shown: always visible
      if (isMobile()) return root.classList.contains('sheet-open');
      return true;
    }
    // Scroll ONLY the transcript's own scroll container (the side panel
    // on desktop, the strip below the video on phones, the cue list in
    // the fullscreen sheet) — never scrollIntoView(). scrollIntoView
    // scrolls EVERY scrollable ancestor, including the PAGE: in stacked
    // (phone) mode a playing video kept yanking the page back to its
    // slide whenever the active cue changed, because the transcript
    // panel was off-screen and scrollIntoView pulled it back into view.
    // Adjusting the panel's scrollTop keeps the active cue visible
    // inside the panel and leaves the page scroll alone (on desktop
    // the video slide is always in view, so the behaviour is identical).
    function scrollCueIntoView(btn) {
      var el = btn;
      while (el && el !== root) {
        if (el.scrollHeight > el.clientHeight + 1) {
          var pr = el.getBoundingClientRect();
          var br = btn.getBoundingClientRect();
          var top = el.scrollTop + (br.top - pr.top);
          var bottom = top + br.height;
          if (top < el.scrollTop) el.scrollTop = top;
          else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
          return;
        }
        el = el.parentElement;
      }
    }
    function updateActiveCue() {
      if (!cues.length) return;
      var t = video.currentTime;
      var idx = -1;
      for (var i = 0; i < cues.length; i++) {
        if (t >= cues[i].start && t <= cues[i].end) { idx = i; break; }
      }
      if (idx === currentCue) return;
      currentCue = idx;
      cueBtns.forEach(function (b, j) { b.classList.toggle('active', j === idx); });
      if (idx >= 0 && cueBtns[idx] && transcriptVisible()) scrollCueIntoView(cueBtns[idx]);
      syncCaptionOverlay();
    }

    // Cues come from the native TextTrack (the same track that renders the
    // subtitles). If it never loads, fall back to fetching + parsing the
    // .vtt ourselves so the transcript still works.
    function cuesFromTrack() {
      if (!trackEl || !trackEl.track) return [];
      var tc = trackEl.track;
      if (!tc.cues || !tc.cues.length) return [];
      var out = [];
      for (var i = 0; i < tc.cues.length; i++) {
        var c = tc.cues[i];
        out.push({ start: c.startTime, end: c.endTime, text: c.text });
      }
      return out;
    }
    function tryLoadFromTrack() {
      var got = cuesFromTrack();
      if (got.length) { cues = got; buildCueList(); return true; }
      return false;
    }
    if (hasCues) {
      if (!tryLoadFromTrack()) {
        if (trackEl) trackEl.addEventListener('load', tryLoadFromTrack);
        setTimeout(function () {
          if (cues.length || !vttUrl) return;
          fetch(vttUrl).then(function (r) { return r.text(); }).then(function (t) {
            var got = parseVTT(t);
            if (got.length && !cues.length) { cues = got; buildCueList(); }
          }).catch(function () { /* keep the transcript empty */ });
        }, 3000);
      }
      if (trackEl && trackEl.track) trackEl.track.addEventListener('cuechange', updateActiveCue);
      video.addEventListener('timeupdate', updateActiveCue);
    } else {
      // No subtitles (Dinani, Persian audio): hide the transcript entirely.
      if (transcriptEl) transcriptEl.style.display = 'none';
      root.classList.add('no-cues');
    }

    // ---------------- HTML caption overlay (mobile only) ----------------
    // Native ::cue cannot be relied on in the user's phone browsers:
    // Firefox keeps its own default (default font + black background)
    // and Samsung Internet's Video Assistant can take over playback and
    // render its own subtitles, ignoring the page's ::cue entirely. So
    // on phones (innerWidth <= 700) the subtitles are rendered as page
    // content over the video, in Arad, white text with the same dark
    // outline and no black background, positioned above the control bar
    // like the native lift. Desktop keeps native ::cue unchanged. The
    // overlay div is a light-DOM child of <video-skin>, slotted into
    // <media-container> (position:relative in the skin), so it anchors
    // to the video box; it is created in onSkinReady, after the skin
    // has initialised, so the extra child cannot confuse the skin's
    // upgrade. The track's mode is the single source of truth for
    // on/off: 'disabled' = off, anything else = on. On mobile the mode
    // is 'hidden' (native must not render too — no doubling); on
    // desktop it is 'showing' (native ::cue renders).
    var captionEl = null;
    var ccBtn = null;
    function overlayActive() { return hasCues && isMobile(); }
    function captionsOn() {
      return !trackEl || !trackEl.track || trackEl.track.mode !== 'disabled';
    }
    function syncCaptionOverlay() {
      if (!captionEl) return;
      if (!overlayActive() || !captionsOn() || currentCue < 0 || !cues[currentCue]) {
        captionEl.classList.remove('show');
        return;
      }
      var txt = cues[currentCue].text;
      if (captionEl.textContent !== txt) captionEl.textContent = txt;
      captionEl.classList.add('show');
    }
    function syncCcButton() {
      // The skin shows the captions-on icon when the CC button carries
      // [data-active] (subtitlesShowing -> data-active) and the off icon
      // otherwise. On mobile the track mode is 'hidden', which the skin
      // reads as off, so force the icon to match the overlay state.
      // Desktop: the skin manages the button; don't touch it.
      if (!ccBtn || !overlayActive()) return;
      var want = captionsOn();
      var has = ccBtn.hasAttribute('data-active');
      if (want && !has) ccBtn.setAttribute('data-active', '');
      else if (!want && has) ccBtn.removeAttribute('data-active');
    }
    function setCaptions(on) {
      if (!hasCues || !trackEl || !trackEl.track) return;
      trackEl.track.mode = overlayActive()
        ? (on ? 'hidden' : 'disabled')
        : (on ? 'showing' : 'disabled');
      syncCaptionOverlay();
      syncCcButton();
    }
    function updateCaptionMode() {
      // Re-derive the on/off choice from the track's actual mode (the
      // skin's CC button changes it directly on desktop) and re-apply
      // it for the current renderer. Called on init and on resize, so
      // rotating the phone preserves the user's choice.
      setCaptions(captionsOn());
    }
    // The skin's CC button toggles the track mode itself; on mobile that
    // would set mode='showing' (native renders AND the overlay shows —
    // doubled subtitles). Intercept it (capture phase, like the
    // fullscreen intercept) only while the overlay is active, and toggle
    // the overlay instead. On desktop, let the skin handle it.
    root.addEventListener('click', function (e) {
      if (!overlayActive()) return;
      var path = (e.composedPath && e.composedPath()) || [];
      for (var i = 0; i < path.length; i++) {
        var n = path[i];
        if (n && n.tagName === 'MEDIA-CAPTIONS-BUTTON') {
          e.preventDefault();
          e.stopPropagation();
          setCaptions(!captionsOn());
          break;
        }
      }
    }, true);
    window.addEventListener('resize', updateCaptionMode);
    // Deterministic track mode (v48): the browser sets a `default`
    // track to 'showing' when the video's metadata loads — possibly
    // AFTER updateCaptionMode() already set it to 'hidden' on mobile,
    // leaving the native track rendering AND the overlay showing
    // (doubled subtitles, and the native one carries the black
    // background in fullscreen). The race is timing-dependent per
    // video (different IUTBox streams load metadata at different
    // moments), which is why the Nagel and Chalmers videos rendered
    // differently. Fix it at the root: drop the `default` attribute
    // (our JS owns the mode from now on) and establish the initial
    // ON state explicitly; then re-assert the mode whenever the
    // browser could have touched it (metadata load, track load,
    // play), so it can never drift back to 'showing' on mobile.
    // updateCaptionMode() re-derives from the current mode, so a
    // user who turned captions off stays off.
    if (trackEl) trackEl.removeAttribute('default');
    setCaptions(true);
    video.addEventListener('loadedmetadata', updateCaptionMode);
    video.addEventListener('play', updateCaptionMode);
    if (trackEl) trackEl.addEventListener('load', updateCaptionMode);

    // ---------------- fullscreen ----------------
    // Guards the delayed fallback: a later toggle or a fullscreen exit
    // invalidates any pending "did fullscreen engage?" check.
    var fsToken = 0;
    function isFS() {
      return document.fullscreenElement === root || root.classList.contains('pseudo-fs');
    }
    // The skin's fullscreen button (found once the skin is ready). The
    // skin's own isFullscreen stays false — it checks the container, but
    // .vplayer is the fullscreen element — so the button's enter/exit icon
    // would otherwise never switch. Sync its data-fullscreen attribute
    // from the real state (isFS()).
    var fsBtn = null;
    function syncFsButton() {
      // Nav sync first: it must run even if the skin button is not
      // ready yet (fullscreen can be entered before onSkinReady
      // step 6 sets fsBtn).
      syncDeckNav();
      if (!fsBtn) return;
      if (isFS()) fsBtn.setAttribute('data-fullscreen', '');
      else fsBtn.removeAttribute('data-fullscreen');
    }
    // Deck nav vs player controls (v51): the deck's fixed prev/next
    // buttons (.deck-nav, bottom corners) sit exactly over the left
    // end of the player's control bar in fullscreen, where the Pause
    // button lives — in the cloud browser the nav button painted
    // above Pause and it could not be clicked. Hide the whole nav
    // while ANY player is fullscreen (real or pseudo); slide
    // navigation is meaningless then, and the buttons return on
    // exit. Global state (any player), so it is safe to call from
    // every player's fullscreen hooks; syncFsButton() runs on all of
    // them (enterPseudoFS, toggleFS, fullscreenchange, the root
    // click handler, skin init) and the Escape handler calls it
    // explicitly. The CSS rule is in player.css (html.vp-fullscreen
    // .deck-nav). Desktop is unaffected outside fullscreen.
    function syncDeckNav() {
      var anyFS = !!document.querySelector('.vplayer.pseudo-fs') ||
        (document.fullscreenElement && document.fullscreenElement.classList &&
         document.fullscreenElement.classList.contains('vplayer'));
      document.documentElement.classList.toggle('vp-fullscreen', anyFS);
    }
    function enterPseudoFS() {
      root.classList.add('pseudo-fs');
      setSectionPseudoFS(true);
      // Mobile fullscreen: the transcript bottom sheet (position:
      // absolute, bottom:0, z-index:6) sits ON TOP of the video's
      // bottom edge, covering the control bar — its buttons cannot
      // be tapped while the sheet is peeking. Default the sheet to
      // hidden on entering fullscreen on a phone, so the bar is
      // reachable; the transcript toggle (visible in fullscreen)
      // opens it on demand. Exiting fullscreen resets the sheet
      // (see the fullscreenchange handler below).
      if (isMobile()) root.classList.add('sheet-hidden');
      syncFsButton();
      syncBgNet();
    }
    // Pseudo-fullscreen stacking (v50): the .vplayer is
    // position:fixed, but it lives inside its <section>, which
    // reveal.css gives z-index:10 — so the fixed player is capped
    // by the section and LATER slides (same z-index, later in DOM)
    // paint OVER it: the next slide covers the bottom of the player,
    // the control bar and the fullscreen button become unclickable,
    // and the video looks "cut off" mid-frame. Real fullscreen
    // escapes this (top layer); pseudo-fs does not. Lift the whole
    // section above its siblings while pseudo-fs is active; the CSS
    // rule is in player.css (.has-pseudo-fs). Every place that
    // removes .pseudo-fs must also call this with false.
    function setSectionPseudoFS(on) {
      var sec = root.closest ? root.closest('section') : null;
      if (sec) sec.classList.toggle('has-pseudo-fs', !!on);
    }
    function toggleFS() {
      if (document.fullscreenElement === root) { fsToken++; document.exitFullscreen(); return; }
      if (root.classList.contains('pseudo-fs')) {
        fsToken++;
        root.classList.remove('pseudo-fs');
        setSectionPseudoFS(false);
        syncFsButton();
        syncBgNet();
        return;
      }
      var token = ++fsToken;
      if (root.requestFullscreen) {
        var p = root.requestFullscreen();
        // Some browsers (headless/automated ones) refuse fullscreen: fall
        // back to a CSS pseudo-fullscreen so the button still works.
        if (p && p.catch) p.catch(function () { enterPseudoFS(); });
        // And some neither reject nor enter fullscreen (silent failure):
        // if nothing engaged shortly after the request, use pseudo-fs.
        setTimeout(function () {
          if (token !== fsToken) return;
          if (document.fullscreenElement !== root && !root.classList.contains('pseudo-fs')) enterPseudoFS();
        }, 800);
      } else {
        enterPseudoFS();
      }
    }
    document.addEventListener('fullscreenchange', function () {
      // A real fullscreen exit invalidates any pending silent-failure check.
      if (document.fullscreenElement !== root) fsToken++;
      // The 800ms silent-failure fallback (toggleFS and the container
      // redirect) can fire enterPseudoFS() while real fullscreen is
      // still engaging slowly (>800ms on Android), leaving BOTH real
      // fullscreen AND the pseudo-fs class. Exiting real fullscreen
      // then left the pseudo-fs class (position:fixed; inset:0;
      // z-index:9999) covering the page — the "exiting fullscreen
      // breaks the page UI" defect. So: when real fullscreen engages
      // on this player, drop pseudo-fs; when it exits to nothing, drop
      // pseudo-fs too and reset the mobile sheet state (scoped to
      // :fullscreen/.pseudo-fs in CSS, so removing it on exit is
      // harmless and resets the sheet to peek). Another element's
      // fullscreen is left alone.
      if (document.fullscreenElement === root) {
        root.classList.remove('pseudo-fs');
        setSectionPseudoFS(false);
        // Mobile fullscreen: hide the transcript bottom sheet by
        // default (see enterPseudoFS) so it does not cover the
        // control bar; the toggle opens it on demand.
        if (isMobile()) root.classList.add('sheet-hidden');
      } else if (document.fullscreenElement === null) {
        root.classList.remove('pseudo-fs');
        setSectionPseudoFS(false);
        root.classList.remove('sheet-open', 'sheet-hidden');
      }
      syncFsButton();
      syncBgNet();
    });
    // The skin's fullscreen button decides its state from the container,
    // but .vplayer is the fullscreen element, so the skin's toggle never
    // exits. Intercept the button's click (capture phase, before the
    // skin's own handler) while fullscreen and exit ourselves; when not
    // fullscreen, let the click through so the skin enters fullscreen
    // (via the container.requestFullscreen redirect below).
    // (No Persian text on any button — icons/shapes only; this only
    // changes behaviour, not labels.)
    root.addEventListener('click', function (e) {
      var path = (e.composedPath && e.composedPath()) || [];
      var onFsBtn = false;
      for (var i = 0; i < path.length; i++) {
        var n = path[i];
        if (n && n.tagName === 'MEDIA-FULLSCREEN-BUTTON') { onFsBtn = true; break; }
      }
      if (!onFsBtn) return;
      if (document.fullscreenElement === root) {
        e.preventDefault();
        e.stopPropagation();
        fsToken++;
        document.exitFullscreen();
      } else if (root.classList.contains('pseudo-fs')) {
        e.preventDefault();
        e.stopPropagation();
        fsToken++;
        root.classList.remove('pseudo-fs');
        setSectionPseudoFS(false);
        syncFsButton();
        syncBgNet();
      }
      // Not fullscreen: let the click through (the skin enters fullscreen).
    }, true);

    // ---------------- transcript panel / mobile sheet ----------------
    // The toggle is an icon (list glyph), never the word «متن». It floats
    // in the top corner and is visible in fullscreen and in normal view
    // on desktop (CSS), where the transcript is a side panel; hidden on
    // narrow screens, where the transcript is a strip below the video.
    // (It cannot live inside the skin's control bar: the bar is inside
    // Video.js's shadow DOM, and forking the skin just for one button
    // would lose upstream fixes. The floating button is the equivalent.)
    var btnTr = el('button', 'vp-tr-toggle on', ICONS.list);
    btnTr.type = 'button';
    btnTr.setAttribute('aria-label', 'متن و زمان‌بندی');
    btnTr.title = 'متن و زمان‌بندی';
    root.appendChild(btnTr);
    if (!hasCues) btnTr.style.display = 'none';

    function setTranscriptPanel(show) {
      root.classList.toggle('tr-hidden', !show);
      btnTr.classList.toggle('on', show);
      // The two hiding mechanisms must never be active at once: if the
      // panel was hidden via the mobile sheet and the user rotates to
      // landscape, the desktop path would otherwise show a panel the
      // sheet state still hides (and vice versa). Clear the sheet
      // state when the desktop panel is used.
      root.classList.remove('sheet-open', 'sheet-hidden');
    }
    // Mobile bottom sheet states: peek (default) / open / hidden.
    function showSheet() {
      root.classList.add('sheet-open'); root.classList.remove('sheet-hidden');
      // Clear the desktop hiding class too (see setTranscriptPanel):
      // a panel hidden in landscape must not stay invisible — the
      // desktop .tr-hidden rule forces opacity: 0 at any width — after
      // rotating to portrait and opening the sheet.
      root.classList.remove('tr-hidden');
    }
    function hideSheet() { root.classList.add('sheet-hidden'); root.classList.remove('sheet-open'); }
    function toggleSheet() {
      if (root.classList.contains('sheet-open')) hideSheet();
      else showSheet();
    }
    function isMobile() { return window.innerWidth <= 700; }
    btnTr.addEventListener('click', function () {
      if (isMobile() && isFS()) toggleSheet();
      else setTranscriptPanel(root.classList.contains('tr-hidden'));
    });
    if (trClose) trClose.addEventListener('click', function () {
      if (isMobile() && isFS()) hideSheet();
      else setTranscriptPanel(false);
    });
    // Swipe-down on the sheet (drag the grip / header area) dismisses it.
    var sheetTouch = null;
    if (transcriptEl) {
      transcriptEl.addEventListener('touchstart', function (e) {
        if (!(isMobile() && isFS())) return;
        sheetTouch = { y0: e.touches[0].clientY, dy: 0 };
      }, { passive: true });
      transcriptEl.addEventListener('touchmove', function (e) {
        if (!sheetTouch) return;
        sheetTouch.dy = e.touches[0].clientY - sheetTouch.y0;
        if (sheetTouch.dy > 0) transcriptEl.style.transform = 'translateY(' + sheetTouch.dy + 'px)';
      }, { passive: true });
      transcriptEl.addEventListener('touchend', function () {
        if (!sheetTouch) return;
        var dy = sheetTouch.dy;
        sheetTouch = null;
        transcriptEl.style.transform = '';
        if (dy > 80) hideSheet();
      }, { passive: true });
    }

    // ---------------- Video.js upgrade-dependent setup ----------------
    // Runs once the vendored bundle has defined <video-skin> and its
    // shadow DOM exists. The skin's shadow root is OPEN, so the container
    // and the settings groups are reachable from here.
    function onSkinReady(fn) {
      function tryRun() {
        if (skinEl && skinEl.shadowRoot) { fn(skinEl); return true; }
        return false;
      }
      if (tryRun()) return;
      if (window.customElements && customElements.whenDefined) {
        customElements.whenDefined('video-skin').then(function () {
          requestAnimationFrame(function () {
            if (tryRun()) return;
            var n = 0;
            (function poll() {
              if (tryRun() || ++n > 30) return;
              requestAnimationFrame(poll);
            })();
          });
        });
      }
    }
    onSkinReady(function (skin) {
      var shadow = skin.shadowRoot;
      var container = shadow.querySelector('media-container');
      if (container) {
        // (1) Video.js makes the <media-container> fullscreen by default;
        // the transcript panel (a child of .vplayer, outside the skin)
        // would be excluded. Redirect fullscreen to .vplayer instead, so
        // the transcript survives fullscreen.
        container.requestFullscreen = function () {
          var token = ++fsToken;
          if (root.requestFullscreen) {
            var p = root.requestFullscreen.apply(root, arguments);
            if (p && p.catch) p.catch(function () { enterPseudoFS(); });
            setTimeout(function () {
              if (token !== fsToken) return;
              if (document.fullscreenElement !== root && !root.classList.contains('pseudo-fs')) enterPseudoFS();
            }, 800);
            return p;
          }
          return HTMLElement.prototype.requestFullscreen.apply(container, arguments);
        };
        // (2) Bar-visible state → light-DOM class. The native <track>
        // captions are rendered by the BROWSER, and the skin's
        // --media-caption-track-y variable cannot move them (v31 proved
        // it: the cue sat at the same position with the bar shown and
        // hidden). The reason is structural: the vendored bundle
        // contains no <video> element at all, so the <video> is slotted
        // light-DOM content and the skin's adopted-stylesheet rules
        // like `media-container video::-webkit-media-text-track-
        // container` can never match it. Only a DOCUMENT rule can move
        // the native captions, via the video's own UA pseudo-element
        // (see player.css) — and a document rule cannot see the skin's
        // data-controls-visible attribute (it lives on <media-container>
        // inside this shadow root). So mirror that state onto .vplayer
        // as .controls-visible and let player.css key the lift off the
        // class. The skin sets data-controls-visible on media-container
        // itself (videojs.js: Wr={controlsVisible:"data-controls-visible"}).
        // Whether the control bar is force-visible (stacked document
        // or <=700px phone). Used by syncControlsVisible (below) so
        // the caption overlay lifts above the forced bar, and by
        // syncBarForce (step 4b) for the injected rule. Function
        // declaration, so it is hoisted and usable throughout this
        // callback.
        function wantBarForce() {
          return document.documentElement.classList.contains('mobile-stack') || window.innerWidth <= 700;
        }
        var syncControlsVisible = function () {
          root.classList.toggle('controls-visible', wantBarForce() || container.hasAttribute('data-controls-visible'));
        };
        syncControlsVisible();
        if (window.MutationObserver) {
          new MutationObserver(syncControlsVisible).observe(container, { attributes: true, attributeFilter: ['data-controls-visible'] });
        }
      }
      // (3) Exact speed menu: 0.5 0.75 1 1.25 1.5 2.
      var rateGroup = shadow.querySelector('media-playback-rate-radio-group');
      if (rateGroup) rateGroup.setAttribute('rates', SPEEDS);
      // (4) Shadow-root fix, injected as one <style> into the skin
      // (a document stylesheet cannot reach inside the shadow root):
      // Speed menu height: the menu's visible height is ~223px but
      //  its content is ~236px (header ~35px + 6 items x ~33.5px), so 2x
      //  is cut off by ~13px. The height is JS-set by the skin's
      //  popover via --media-menu-height /
      //  --media-menu-available-height, and the popup is capped at
      //  min(available, 56*spacing) = 224px — that is the binding
      //  constraint, not the menu content (the previous fix only raised
      //  the content's max-height, which is why it did nothing: the
      //  content cannot exceed the popup's JS-set height). So raise the
      //  variables the popover reads (260px > 236px content, with room
      //  to spare) and the popup/content caps. The !important beats the
      //  popover's inline variable assignment.
      // (The caption lift used to live here too — two
      // --media-caption-track-y rules — but it is REMOVED: the skin's
      // variable cannot move the browser's native <track> captions
      // (v31 proved it), because the <video> is slotted and the skin's
      // adopted rules never match it. The lift is now a document rule
      // on the video's own UA pseudo-element, keyed off the
      // .controls-visible class mirrored in (2) above. Do NOT re-add
      // the variable rules here.)
      try {
        var skinFixStyle = document.createElement('style');
        skinFixStyle.textContent = '.media-menu-popup{--media-menu-height:260px !important;--media-menu-available-height:260px !important;max-height:340px !important;}' +
          '.media-menu-content{max-height:340px !important;}' +
          // Theme the skin's chrome (control bar, menus, slider) so it
          // follows the ACTIVE palette. The skin's own adopted
          // stylesheet hardcodes these on .media-skin inside the shadow
          // root (--media-background:#000, --media-backdrop:#000,
          // --media-controls:#00000059, --media-popover:#ffffff1a,
          // --media-muted:#ffffff26, --media-foreground:#fff, ...), so
          // the --media-* values set on .vplayer in player.css never
          // reach the chrome: a declaration on .media-skin (the closest
          // ancestor inside the shadow tree) shadows the inherited
          // value. Only --media-accent-color / --media-accent-text-color
          // flow through, because the skin reads them via var(). The
          // dark bar the user sees on light palettes is the bottom
          // gradient scrim, which the skin derives from
          // --media-backdrop (#000). Re-declaring the variables here,
          // on .media-skin inside the shadow root, wins (this <style>
          // comes after the adopted sheets; !important makes it
          // certain). The values are var(--theme-var) references, so
          // they follow palette changes LIVE with no re-injection:
          // palette.js sets --bg/--ink/... on :root and they inherit
          // into the shadow tree. The video frame stays #000 and ::cue
          // is untouched.
          '.media-skin{' +
          '--media-background:var(--bg) !important;' +
          '--media-foreground:var(--ink) !important;' +
          '--media-backdrop:var(--bg) !important;' +
          '--media-controls:var(--bg2) !important;' +
          '--media-controls-foreground:var(--ink) !important;' +
          '--media-popover:var(--bg2) !important;' +
          '--media-popover-foreground:var(--ink) !important;' +
          '--media-muted:color-mix(in srgb, var(--ink) 18%, transparent) !important;' +
          '--media-muted-foreground:var(--muted) !important;' +
          '--media-border:color-mix(in srgb, var(--ink) 16%, transparent) !important;' +
          '--media-ring:color-mix(in srgb, var(--gold) 45%, transparent) !important;' +
          '--media-surface:var(--bg2) !important;' +
          '--media-accent-color:var(--teal-bright) !important;' +
          '--media-accent-text-color:var(--bg) !important;' +
          '}' +
          // On a coarse pointer (phone/tablet) the control bar must never
          // get stuck hidden: the skin auto-hides it 2s after the last
          // interaction (data-controls-visible removed -> opacity:0,
          // pointer-events:none, translated/scaled/blurred), and on
          // touch the only way back is a tap on the video — which the
          // pinch-zoom touch-action (defect 1) could cancel, so the
          // buttons vanished and never came back. Force the bar (and its
          // backdrop) visible on coarse pointers. Desktop (fine pointer)
          // keeps the auto-hide exactly as now. The big centre play
          // button is deliberately untouched: it is meant to hide while
          // playing.
          '@media (pointer:coarse){' +
          '.video-controls-content:not([data-visible]),' +
          '.video-controls-content:not([data-visible]) .video-controls-primary,' +
          '.video-controls-content:not([data-visible]) .video-controls-secondary' +
          '{opacity:1!important;pointer-events:auto!important;visibility:visible!important;translate:0 0!important;scale:1 1!important;filter:none!important;}' +
          '.video-controls-backdrop:not([data-visible]){opacity:1!important;visibility:visible!important;}' +
          '}';
        shadow.appendChild(skinFixStyle);
        // (4b) Stacked/mobile force-visible (v48). The coarse rule
        // above only helps where (pointer:coarse) matches, and it
        // cannot fix the pre-start state on its own: the skin also
        // hides the bar with visibility:hidden before the video
        // starts (.video-controls-content:not([data-started])),
        // which opacity/pointer-events alone cannot undo. On a phone
        // (stacked document or <=700px) the bar must ALWAYS be
        // visible and tappable, whatever the skin's data-visible /
        // data-started state is. So inject a second, unconditional
        // rule (no media query) and keep it in the shadow root only
        // while the player is in stacked/mobile mode; on desktop it
        // is removed, so the auto-hide stays exactly as now. The
        // matching .controls-visible class (which lifts the caption
        // overlay above the bar) is kept on while forced — see
        // syncControlsVisible, which also reads wantBarForce().
        // Managed on resize/orientationchange too (rotation).
        var barForceStyle = null;
        var BAR_FORCE_CSS = '.video-controls-content,.video-controls-primary,.video-controls-secondary{opacity:1!important;pointer-events:auto!important;visibility:visible!important;translate:0 0!important;scale:1 1!important;filter:none!important;}' +
          '.video-controls-backdrop{opacity:1!important;visibility:visible!important;}';
        function syncBarForce() {
          var want = wantBarForce();
          if (want && !barForceStyle) {
            barForceStyle = document.createElement('style');
            barForceStyle.textContent = BAR_FORCE_CSS;
            shadow.appendChild(barForceStyle);
          } else if (!want && barForceStyle) {
            barForceStyle.remove();
            barForceStyle = null;
          }
          syncControlsVisible();
        }
        syncBarForce();
        window.addEventListener('resize', syncBarForce);
        window.addEventListener('orientationchange', syncBarForce);
      } catch (e) { /* leave the skin's menu cap */ }
      // (5) No subtitles: hide the skin's CC button too (the transcript
      // and the toggle are already hidden above).
      if (!hasCues) {
        var ccBtn = shadow.querySelector('media-captions-button');
        if (ccBtn) ccBtn.style.display = 'none';
      }
      // (6) Fullscreen button: remember it so the exit intercept and the
      // icon sync can reach it.
      fsBtn = shadow.querySelector('media-fullscreen-button');
      syncFsButton();
      // (7) HTML caption overlay (mobile only; see the overlay block
      // above). The div is a light-DOM child of <video-skin>, slotted
      // into <media-container> (position:relative), so it anchors to
      // the video box. Created here, after the skin has initialised,
      // so the extra child cannot confuse the skin's upgrade.
      // The skin re-syncs the CC button's [data-active] from the track
      // mode, which is 'hidden' on mobile (reads as off), so watch the
      // button and re-apply the overlay state if the skin changes it.
      if (hasCues && !captionEl) {
        captionEl = el('div', 'vp-caption');
        captionEl.setAttribute('dir', 'rtl');
        captionEl.setAttribute('lang', 'fa');
        captionEl.setAttribute('aria-hidden', 'true');
        skin.appendChild(captionEl);
        ccBtn = shadow.querySelector('media-captions-button');
        if (ccBtn && window.MutationObserver) {
          new MutationObserver(syncCcButton).observe(ccBtn, { attributes: true, attributeFilter: ['data-active'] });
        }
        updateCaptionMode();
      }
    });

    // ---------------- keyboard ----------------
    function togglePlay() { if (video.paused) video.play(); else video.pause(); }
    // Capture phase: arrows seek ±5s. This runs before the skin's own
    // hotkeys (±10s), so the arrows never reach them. On mobile the 'c'
    // key is also captured: the skin's own 'c' hotkey sets the track
    // mode to 'showing' directly, which would re-enable the native
    // renderer alongside the overlay (doubled subtitles + black
    // background). On mobile toggle the overlay instead; on desktop
    // let the skin handle 'c' as before.
    // 'f' is captured too (v50): the skin's own 'f' hotkey checks the
    // container, but .vplayer is the fullscreen element, so the skin
    // thinks it is NOT fullscreen and re-requests it instead of
    // exiting — F could enter but never exit when focus was inside
    // the skin (on a control button, which is where focus lands after
    // clicking the fullscreen button). Capture it first and let
    // toggleFS() own both directions.
    root.addEventListener('keydown', function (e) {
      var t = realTarget(e);
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        var d = e.key === 'ArrowRight' ? 5 : -5;
        video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + d));
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        e.stopPropagation();
        toggleFS();
      } else if ((e.key === 'c' || e.key === 'C') && overlayActive()) {
        e.preventDefault();
        e.stopPropagation();
        setCaptions(!captionsOn());
      }
    }, true);
    // Bubble phase: the remaining shortcuts, only when the skin's hotkey
    // did not already handle the key (it calls preventDefault when it does,
    // so defaultPrevented tells us). This covers the case where focus is on
    // the player root or on a transcript button, where the skin's hotkeys
    // (which listen inside the skin) never see the key.
    root.addEventListener('keydown', function (e) {
      var t = realTarget(e);
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
      if (e.defaultPrevented) return; // the skin already handled it
      var k = e.key;
      if (k === ' ' || e.code === 'Space') {
        // A focused button already toggles on Space natively: don't double it.
        if (t && t.tagName === 'BUTTON') return;
        e.preventDefault();
        togglePlay();
      } else if (k === 'k' || k === 'K') {
        togglePlay();
      } else if (k === 'j' || k === 'J') {
        video.currentTime = Math.max(0, video.currentTime - 10);
      } else if (k === 'l' || k === 'L') {
        video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
      } else if (k === 'f' || k === 'F') {
        toggleFS();
      } else if (k === 'm' || k === 'M') {
        video.muted = !video.muted;
      } else if (k === 'c' || k === 'C') {
        // Only a subtitles/captions track toggles (Dinani's metadata
        // track must never be touched by the captions key). On mobile
        // the overlay is the renderer, so toggle it (which sets
        // mode='hidden', not 'showing', so the native track never
        // doubles it).
        if (hasCues && trackEl && trackEl.track) {
          if (overlayActive()) setCaptions(!captionsOn());
          else {
            var tr = trackEl.track;
            tr.mode = (tr.mode === 'showing') ? 'disabled' : 'showing';
          }
        }
      } else if (k === 'Escape' && root.classList.contains('pseudo-fs')) {
        fsToken++;
        root.classList.remove('pseudo-fs');
        setSectionPseudoFS(false);
        syncBgNet();
        syncDeckNav();
      }
    });

    // ---------------- play state / focus ----------------
    video.addEventListener('play', function () { root.classList.add('has-played'); syncBgNet(); }); // the poster never returns
    video.addEventListener('pause', syncBgNet);
    video.addEventListener('ended', syncBgNet);
    // After clicking any control, keep keyboard focus on the player root so
    // Space/arrows always mean "control the video" (and never leak to the deck).
    root.addEventListener('click', function (e) {
      if (e.target.closest('button')) root.focus();
    });
    // Clicking outside the player returns keyboard focus to the deck: in
    // Chrome a click on plain slide area does not move focus by itself, so
    // without this the arrows would keep seeking the video forever.
    if (!document.__vpBlurBound) {
      document.__vpBlurBound = true;
      document.addEventListener('click', function (e) {
        if (e.target.closest('.vplayer')) return;
        var a = document.activeElement;
        if (a && a.closest && a.closest('.vplayer')) a.blur();
      });
    }

    // ---------------- Video.js load fallback ----------------
    // If the vendored bundle never defines the player (e.g. a bad push),
    // fall back to the browser's native controls so the video still plays.
    // The transcript and subtitles (native <track>) keep working regardless.
    setTimeout(function () {
      if (!window.customElements || !customElements.get('video-player')) {
        video.controls = true;
        return;
      }
      // The skin upgraded but rendered no usable play button (this is what
      // the Dinani slide showed: a lone play button that never responds).
      // Native controls guarantee the video can still be played.
      if (skinEl && skinEl.shadowRoot && !skinEl.shadowRoot.querySelector('media-play-button')) {
        video.controls = true;
      }
    }, 5000);
    // A video that fails to load at all (network/server) should show the
    // browser's own error UI instead of a dead skin.
    video.addEventListener('error', function () {
      video.controls = true;
    });
  }

  // Pause the background graph (net.js) while a video is playing or a
  // player is fullscreen, and resume it otherwise. The canvas is a
  // full-viewport rAF repaint (O(n^2) node links) that never pauses on
  // its own; during video playback — and in fullscreen, where it is
  // invisible behind the fullscreen top layer — it only steals CPU and
  // compositor time from the video, which is what makes fullscreen lag
  // and feel slow to load on a laptop that is otherwise fast enough.
  // Pausing keeps quality identical (same 720p file); it just stops
  // the competing work. Scans all players, so it is safe to call from
  // any player's play/pause/ended/fullscreen hooks.
  function syncBgNet() {
    if (!window.__bgNet) return;
    var anyPlaying = false, anyFS = false;
    document.querySelectorAll('.vplayer').forEach(function (root) {
      var v = root.querySelector('video');
      if (v && !v.paused && !v.ended) anyPlaying = true;
      if (root.classList.contains('pseudo-fs') || document.fullscreenElement === root) anyFS = true;
    });
    if (anyPlaying || anyFS) window.__bgNet.pause();
    else window.__bgNet.resume();
  }

  document.querySelectorAll('.vplayer').forEach(initPlayer);

  // ---------------- close player overlays on slide change ----------------
  // The settings/speed menu is a popover inside the skin's shadow DOM;
  // it stayed floating over the next slide after navigating away. Close
  // every open media-menu (and reset the mobile bottom sheet) whenever
  // the slide changes. The desktop transcript panel needs no reset: it
  // lives inside .vplayer, so it is hidden with its slide.
  function closeAllPlayerOverlays() {
    document.querySelectorAll('.vplayer').forEach(function (root) {
      var skin = root.querySelector('video-skin');
      if (skin && skin.shadowRoot) {
        skin.shadowRoot.querySelectorAll('media-menu').forEach(function (m) {
          try {
            if (typeof m.close === 'function') m.close();
            else if ('open' in m) m.open = false;
          } catch (e) { /* leave the menu as is */ }
          // Belt and braces: drop the open attribute so the popup hides
          // even if the close call above did not take.
          if (m.hasAttribute && m.hasAttribute('data-open')) m.removeAttribute('data-open');
        });
      }
      root.classList.remove('sheet-open', 'sheet-hidden');
    });
  }
  // Reveal is loaded before this script (see index.html), and .on() may
  // be called before Reveal.initialize() — the listener fires on every
  // later slide change. (On a stacked phone layout Reveal never starts,
  // so there is no slide change to close for.)
  if (window.Reveal && typeof Reveal.on === 'function') {
    Reveal.on('slidechanged', closeAllPlayerOverlays);
  }
})();
