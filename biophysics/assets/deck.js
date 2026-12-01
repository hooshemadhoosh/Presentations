// deck.js — reveal.js setup for the biophysics deck
Reveal.initialize({
  rtl: true,
  transition: 'none', // the sand transition intercepts navigation (sand.js)
  keyboard: false, // sand.js owns keys (fragments + sand)
  touch: false, // sand.js owns swipe
  progress: true,
  slideNumber: false, // the deck shows its own Persian counter instead (#slide-count)
  hash: true,
  controls: false, // the deck uses its own big labelled nav buttons (.deck-nav)
  center: true,
  width: 1280,
  height: 720,
  margin: 0.02,
  plugins: window.RevealNotes ? [window.RevealNotes] : []
});

// Portrait phones: stack the slides as a scrollable document instead of
// letterboxing a 16:9 slide into a thin unreadable strip (theme.css
// html.mobile-stack rules). Re-checked on resize / rotation.
function updateStack() {
  // ?stack=1 forces the phone layout at any width (diagnostic hook).
  var forced = /[?&]stack=1/.test(location.search);
  var stacked = forced || window.matchMedia('(max-width: 700px) and (orientation: portrait)').matches;
  document.documentElement.classList.toggle('mobile-stack', stacked);
}
updateStack();
window.addEventListener('resize', updateStack);
window.addEventListener('orientationchange', updateStack);

// Pause any video that is not on the current slide.
Reveal.on('slidechanged', function () {
  document.querySelectorAll('.vplayer video').forEach(function (v) {
    if (!v.closest('.present')) v.pause();
  });
});

// Slide counter ("اسلاید ۳ از ۴۱") in faint type at the bottom centre.
var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function faNum(n) { return String(n).replace(/\d/g, function (d) { return FA_DIGITS[+d]; }); }
function updateCount() {
  var el = document.getElementById('slide-count');
  if (!el) return;
  var idx = Reveal.getIndices().h;
  var total = Reveal.getTotalSlides();
  el.textContent = 'اسلاید ' + faNum(idx + 1) + ' از ' + faNum(total);
}
Reveal.on('slidechanged', updateCount);
if (Reveal.isReady && Reveal.isReady()) updateCount();
else Reveal.on('ready', updateCount);
