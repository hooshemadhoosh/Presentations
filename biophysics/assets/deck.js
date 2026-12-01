// deck.js — reveal.js setup for the biophysics deck
//
// Portrait phones: the deck is a plain scrolling document — Reveal.js
// must NOT initialise there. Its layout (which scales the 16:9 slide
// and hides every non-present section) runs AFTER the first paint and
// blanks the stacked page: the page shows correctly for a moment, then
// goes empty. So on phones we skip Reveal entirely; the nav buttons
// scroll instead (sand.js stackedNav), the counter stays hidden, and
// the sand transition and bio modal work without Reveal.
var STACKED_QUERY = '(max-width: 700px) and (orientation: portrait)';
function isStackedViewport() {
  // ?stack=1 forces the phone layout at any width (diagnostic hook).
  return /[?&]stack=1/.test(location.search) ||
    (window.matchMedia && window.matchMedia(STACKED_QUERY).matches);
}
var revealStarted = false;
function startReveal() {
  if (revealStarted) return;
  revealStarted = true;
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
  // Pause any video that is not on the current slide.
  Reveal.on('slidechanged', function () {
    document.querySelectorAll('.vplayer video').forEach(function (v) {
      if (!v.closest('.present')) v.pause();
    });
  });
  Reveal.on('slidechanged', updateCount);
  if (Reveal.isReady && Reveal.isReady()) updateCount();
  else Reveal.on('ready', updateCount);
}

// Portrait phones: stack the slides as a scrollable document instead of
// letterboxing a 16:9 slide into a thin unreadable strip (theme.css
// html.mobile-stack rules). Re-checked on resize / rotation.
function updateStack() {
  var stacked = isStackedViewport();
  document.documentElement.classList.toggle('mobile-stack', stacked);
  if (!stacked) {
    // Back to a desktop layout: start Reveal (once) so the deck works.
    startReveal();
  } else if (revealStarted) {
    // Rotated to portrait after Reveal started: clear the inline layout
    // styles Reveal set on .slides and <body> so the stacked CSS rules
    // (which carry !important) take over cleanly.
    var slides = document.querySelector('.reveal .slides');
    if (slides) {
      slides.style.transform = '';
      slides.style.left = '';
      slides.style.top = '';
      slides.style.bottom = '';
      slides.style.right = '';
      slides.style.width = '';
      slides.style.height = '';
      slides.style.zoom = '';
    }
    document.body.style.height = '';
  }
}
updateStack();
window.addEventListener('resize', updateStack);
window.addEventListener('orientationchange', updateStack);

// Slide counter ("اسلاید ۳ از ۴۱") in faint type at the bottom centre.
var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function faNum(n) { return String(n).replace(/\d/g, function (d) { return FA_DIGITS[+d]; }); }
function updateCount() {
  var el = document.getElementById('slide-count');
  if (!el || !revealStarted) return;
  var idx = Reveal.getIndices().h;
  var total = Reveal.getTotalSlides();
  el.textContent = 'اسلاید ' + faNum(idx + 1) + ' از ' + faNum(total);
}
