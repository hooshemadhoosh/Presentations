// deck.js — reveal.js setup for the biophysics deck
Reveal.initialize({
  rtl: true,
  transition: 'none', // the sand transition intercepts navigation (sand.js)
  keyboard: false, // sand.js owns keys (fragments + sand)
  touch: false, // sand.js owns swipe
  progress: true,
  slideNumber: true,
  hash: true,
  controls: true,
  center: true,
  width: 1280,
  height: 720,
  margin: 0.04,
  plugins: window.RevealNotes ? [window.RevealNotes] : []
});

// Pause any video that is not on the current slide.
Reveal.on('slidechanged', function () {
  document.querySelectorAll('.vplayer video').forEach(function (v) {
    if (!v.closest('.present')) v.pause();
  });
});
