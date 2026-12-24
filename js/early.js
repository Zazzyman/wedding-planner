/* early.js — runs before anything is drawn, so the saved color theme is right from the first moment
   and an opening scene does not flash the page underneath it. */
(function () {
  'use strict';
  var page = document.documentElement;
  try {
    var saved = /"theme":"([a-z]+)"/.exec(localStorage.getItem('wedding-planner:data') || ''), look = JSON.parse(localStorage.getItem('wedding-planner:look') || '{}') || {};
    if (saved) page.dataset.theme = saved[1];
    var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, note = /^#\/?note\//.test(location.hash);
    if (!calm && (note || (look.opening !== 'off' && !sessionStorage.getItem('wedding-planner:opened')))) page.classList.add('curtain');
  } catch (e) { /* storage is blocked: the planner opens plainly */ }
  // Never leave the page covered, whatever happens to the rest.
  setTimeout(function () { page.classList.remove('curtain'); }, 4000);
})();
