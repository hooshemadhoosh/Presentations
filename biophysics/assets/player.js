// player.js — icon-only video player: fullscreen + clickable transcript.
// No text labels on buttons (icons only); the transcript is kept exactly
// as the user liked it: every cue is a button that seeks to that moment.
(function () {
  'use strict';
  var FA = '۰۱۲۳۴۵۶۷۸۹';
  function faDigits(s) { return String(s).replace(/\d/g, function (d) { return FA[+d]; }); }
  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return faDigits(m + ':' + (s < 10 ? '0' : '') + s);
  }
  var ICONS = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
    fwd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>',
    vol: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M18.8 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    cc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10.5 10.5a2.2 2.2 0 1 0 0 3M17.5 10.5a2.2 2.2 0 1 0 0 3" stroke-linecap="round"/></svg>',
    fs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    fsExit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>'
  };
  var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function initPlayer(root) {
    var video = root.querySelector('video');
    // Cue files declare their array with const, which does NOT become a
    // window property — window[name] alone would find nothing and leave
    // the player with no subtitles and an empty transcript. Resolve the
    // named global properly (var files work via window; const via Function).
    function resolveCues(name) {
      if (!name) return []; // videos without subtitles (e.g. Persian Dinani)
      if (window[name]) return window[name];
      try { var v = Function('return (' + name + ')')(); return Array.isArray(v) ? v : []; } catch (e) { return []; }
    }
    var cues = resolveCues(root.dataset.cues);
    video.src = root.dataset.video;
    video.preload = 'metadata';
    video.playsInline = true;
    root.tabIndex = 0;

    var stage = root.querySelector('.vp-stage');
    var sub = root.querySelector('.vp-sub');
    var subSpan = document.createElement('span');
    sub.appendChild(subSpan);
    var bigPlay = el('button', 'vp-bigplay', ICONS.play);
    bigPlay.setAttribute('aria-label', 'play');
    stage.appendChild(bigPlay);

    // controls bar
    var bar = el('div', 'vp-controls');
    var btnPlay = el('button', '', ICONS.play); btnPlay.setAttribute('aria-label', 'play / pause');
    var btnBack = el('button', '', ICONS.back); btnBack.setAttribute('aria-label', 'back 10 seconds');
    var btnFwd = el('button', '', ICONS.fwd); btnFwd.setAttribute('aria-label', 'forward 10 seconds');
    var time = el('span', 'vp-time', faDigits('0:00') + ' / ' + faDigits('0:00'));
    var prog = el('div', 'vp-progress');
    var track = el('div', 'vp-track');
    var buffered = el('div', 'vp-buffered');
    var played = el('div', 'vp-played');
    var knob = el('div', 'vp-knob');
    track.appendChild(buffered); track.appendChild(played);
    prog.appendChild(track); prog.appendChild(knob);
    var btnSpeed = el('button', 'vp-speed', '1×'); btnSpeed.setAttribute('aria-label', 'playback speed');
    var speedMenu = el('div', 'vp-speedmenu');
    SPEEDS.forEach(function (s) {
      var b = el('button', s === 1 ? 'on' : '', faDigits(String(s)) + '×');
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        video.playbackRate = s;
        btnSpeed.textContent = faDigits(String(s)) + '×';
        speedMenu.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        speedMenu.classList.remove('open');
      });
      speedMenu.appendChild(b);
    });
    var btnCC = el('button', 'on', ICONS.cc); btnCC.setAttribute('aria-label', 'subtitles');
    var btnMute = el('button', '', ICONS.vol); btnMute.setAttribute('aria-label', 'mute');
    var vol = el('input', 'vp-vol');
    vol.type = 'range'; vol.min = 0; vol.max = 1; vol.step = 0.05; vol.value = 1;
    vol.setAttribute('aria-label', 'volume');
    var btnFS = el('button', '', ICONS.fs); btnFS.setAttribute('aria-label', 'fullscreen');
    bar.appendChild(btnPlay); bar.appendChild(btnBack); bar.appendChild(btnFwd);
    bar.appendChild(time); bar.appendChild(prog);
    bar.appendChild(btnSpeed); bar.appendChild(btnCC); bar.appendChild(btnMute);
    bar.appendChild(vol); bar.appendChild(btnFS);
    root.appendChild(bar);
    root.appendChild(speedMenu);

    // transcript
    var tr = el('div', 'vp-transcript');
    var cueBtns = cues.map(function (c) {
      var b = el('button', '', '<span class="t">' + fmt(c.start) + '</span>' + escapeHtml(c.text));
      b.addEventListener('click', function () {
        video.currentTime = c.start + 0.05;
        video.play();
      });
      tr.appendChild(b);
      return b;
    });
    root.appendChild(tr);
    // no subtitles: hide the CC toggle and the empty transcript panel
    if (cues.length === 0) { btnCC.style.display = 'none'; tr.style.display = 'none'; }

    function escapeHtml(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function setPlaying(p) {
      root.classList.toggle('playing', p);
      if (p) root.classList.add('has-played'); // the poster never returns
      btnPlay.innerHTML = p ? ICONS.pause : ICONS.play;
    }
    function togglePlay() { if (video.paused) video.play(); else video.pause(); }
    video.addEventListener('play', function () { setPlaying(true); });
    video.addEventListener('pause', function () { setPlaying(false); });
    video.addEventListener('click', togglePlay);
    btnPlay.addEventListener('click', togglePlay);
    bigPlay.addEventListener('click', togglePlay);
    btnBack.addEventListener('click', function () { video.currentTime = Math.max(0, video.currentTime - 10); });
    btnFwd.addEventListener('click', function () { video.currentTime = Math.min(video.duration || 0, video.currentTime + 10); });

    var currentCue = -1;
    video.addEventListener('timeupdate', function () {
      var t = video.currentTime, d = video.duration || 0;
      time.textContent = fmt(t) + ' / ' + fmt(d);
      var pct = d ? (t / d) * 100 : 0;
      played.style.width = pct + '%';
      knob.style.left = pct + '%';
      var idx = -1;
      for (var i = 0; i < cues.length; i++) {
        if (t >= cues[i].start && t <= cues[i].end) { idx = i; break; }
      }
      if (idx !== currentCue) {
        currentCue = idx;
        subSpan.textContent = idx >= 0 ? cues[idx].text : '';
        cueBtns.forEach(function (b, j) { b.classList.toggle('active', j === idx); });
        if (idx >= 0 && cueBtns[idx]) {
          cueBtns[idx].scrollIntoView({ block: 'center' });
        }
      }
    });
    video.addEventListener('progress', function () {
      try {
        var d = video.duration;
        if (d && video.buffered.length) {
          buffered.style.width = (video.buffered.end(video.buffered.length - 1) / d * 100) + '%';
        }
      } catch (e) { /* ignore */ }
    });
    video.addEventListener('loadedmetadata', function () {
      time.textContent = fmt(0) + ' / ' + fmt(video.duration);
    });

    var seeking = false;
    function seekFromEvent(e) {
      var r = track.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width;
      x = Math.max(0, Math.min(1, x));
      video.currentTime = x * (video.duration || 0);
    }
    prog.addEventListener('pointerdown', function (e) { seeking = true; prog.setPointerCapture(e.pointerId); seekFromEvent(e); });
    prog.addEventListener('pointermove', function (e) { if (seeking) seekFromEvent(e); });
    prog.addEventListener('pointerup', function () { seeking = false; });

    btnSpeed.addEventListener('click', function (e) {
      e.stopPropagation();
      // Anchor the menu above the speed button: its left edge lines up with
      // the button's left edge (relative to the player box).
      var pr = root.getBoundingClientRect(), br = btnSpeed.getBoundingClientRect();
      speedMenu.style.left = (br.left - pr.left) + 'px';
      speedMenu.classList.toggle('open');
    });
    document.addEventListener('click', function () { speedMenu.classList.remove('open'); });

    btnCC.addEventListener('click', function () {
      root.classList.toggle('subs-off');
      var off = root.classList.contains('subs-off');
      btnCC.classList.toggle('on', !off);
      btnCC.classList.toggle('cc-off', off);
    });
    btnMute.addEventListener('click', function () {
      video.muted = !video.muted;
      btnMute.innerHTML = video.muted ? ICONS.mute : ICONS.vol;
    });
    vol.addEventListener('input', function () {
      video.volume = parseFloat(vol.value);
      video.muted = video.volume === 0;
      btnMute.innerHTML = video.muted ? ICONS.mute : ICONS.vol;
    });

    function isFS() { return document.fullscreenElement === root || root.classList.contains('pseudo-fs'); }
    function enterPseudoFS() {
      root.classList.add('pseudo-fs');
      btnFS.innerHTML = ICONS.fsExit;
    }
    // Guards the delayed fallback: a later toggle or a fullscreen exit
    // invalidates any pending "did fullscreen engage?" check.
    var fsToken = 0;
    function toggleFS() {
      if (document.fullscreenElement === root) { fsToken++; document.exitFullscreen(); return; }
      if (root.classList.contains('pseudo-fs')) {
        fsToken++;
        root.classList.remove('pseudo-fs');
        btnFS.innerHTML = ICONS.fs;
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
    btnFS.addEventListener('click', toggleFS);
    document.addEventListener('fullscreenchange', function () {
      if (!isFS()) fsToken++;
      btnFS.innerHTML = isFS() ? ICONS.fsExit : ICONS.fs;
    });

    root.addEventListener('keydown', function (e) {
      if (e.target.tagName === 'INPUT') return;
      // A focused button already toggles on Space natively: don't double it.
      if ((e.code === 'Space' || e.key === 'k') && e.target.closest('button')) return;
      if (e.code === 'Space' || e.key === 'k') { e.preventDefault(); e.stopPropagation(); togglePlay(); }
      else if (e.key === 'ArrowRight') { e.stopPropagation(); video.currentTime += 5; }
      else if (e.key === 'ArrowLeft') { e.stopPropagation(); video.currentTime -= 5; }
      else if (e.key === 'f' || e.key === 'F') { e.stopPropagation(); toggleFS(); }
      else if (e.key === 'm' || e.key === 'M') { e.stopPropagation(); btnMute.click(); }
      else if (e.key === 'Escape' && root.classList.contains('pseudo-fs')) {
        root.classList.remove('pseudo-fs');
        btnFS.innerHTML = ICONS.fs;
      }
    });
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
  }

  document.querySelectorAll('.vplayer').forEach(initPlayer);
})();
