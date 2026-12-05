// lightbox.js — fullscreen image viewer for the IIT Table 1 figure.
//
// Click/tap an image marked [data-lightbox] to open a fullscreen overlay
// showing it at full size. Click the image to toggle between fit-to-screen
// and natural size (scrollable, so every cell stays readable); close via
// the × button, clicking outside the image, or Esc. Scoped to
// [data-lightbox] only — no other image is affected, and the bio modal
// (bios.js) is untouched. Works on desktop and on phones.
(function () {
  'use strict';

  var overlay = document.createElement('div');
  overlay.className = 'img-lightbox';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'نمایش تمام‌صفحهٔ تصویر');
  var img = document.createElement('img');
  overlay.appendChild(img);
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'img-lightbox-close';
  closeBtn.setAttribute('aria-label', 'بستن');
  closeBtn.innerHTML = '&times;';
  overlay.appendChild(closeBtn);
  document.body.appendChild(overlay);

  var lastFocus = null;
  function open(src, alt) {
    lastFocus = document.activeElement;
    img.src = src;
    img.alt = alt || '';
    overlay.classList.add('open');
    overlay.classList.remove('zoomed');
    // Stop the page behind (the stacked phone document scrolls) while
    // the overlay is open; restored on close.
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeBtn.focus();
  }
  function close() {
    overlay.classList.remove('open', 'zoomed');
    img.removeAttribute('src');
    document.body.style.overflow = '';
    document.documentElement.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  // Click the image to toggle fit-to-screen / natural size (scrollable).
  img.addEventListener('click', function (e) {
    e.stopPropagation();
    overlay.classList.toggle('zoomed');
  });
  closeBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    close();
  });
  // Click outside the image (on the overlay backdrop) closes.
  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && overlay.classList.contains('open')) close();
  });
  // Delegated: any [data-lightbox] image opens the viewer. Capture
  // phase (v48): in stacked mode the bubble-phase listener never
  // fired — the click did not reach document — so run it in capture,
  // which fires before any descendant can stop the event. Direct
  // listeners on the images themselves are added too, as a second
  // path: even if propagation is stopped elsewhere, a click that
  // lands on the image still opens the viewer.
  function openFrom(el) {
    if (!el) return;
    open(el.currentSrc || el.src, el.alt || '');
  }
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-lightbox]') : null;
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    openFrom(t);
  }, true);
  // Direct listeners (images present at load; the delegated capture
  // listener above covers any added later).
  document.querySelectorAll('[data-lightbox]').forEach(function (imgEl) {
    imgEl.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      openFrom(imgEl);
    });
  });
})();
