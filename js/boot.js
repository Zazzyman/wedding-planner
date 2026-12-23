/* boot.js — starts the app, keeps it current, and sets up offline use. */
(function (root) {
  'use strict';
  var App = root.App, Store = root.Store, doc = root.document, day = App.today();

  doc.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); doc.getElementById('main').focus(); });
  root.addEventListener('hashchange', App.render);
  // A plan left open overnight should count down and mark overdue items for the new day.
  doc.addEventListener('visibilitychange', function () {
    if (!doc.hidden && App.today() !== day) { day = App.today(); App.render(); }
  });
  // Two tabs on one device share one plan, so follow changes made in the other tab.
  root.addEventListener('storage', function (e) {
    if (e.key === Store.KEY) { App.S = Store.load().state; App.render(); root.Photos.load().then(App.render, function () { /* no photos here */ }); }
  });
  App.render();
  root.Photos.load().then(function () {
    var old = Store.beforeRestore();
    App.render();
    return root.Photos.tidy(App.S.ideas.concat(old ? old.ideas : []).map(function (i) { return i.photoId; }).filter(Boolean));
  }).catch(function () { App.noPhotos = true; if (App.route().page === 'mood') App.render(); });

  if (!('serviceWorker' in root.navigator) || !/^https?:$/.test(root.location.protocol)) return;
  var sw = root.navigator.serviceWorker, updating = false, waiting = null;
  function ready(worker) { waiting = worker; App.updateReady = true; App.render(); }
  App.applyUpdate = function () { updating = true; if (waiting) waiting.postMessage('activate'); };
  sw.addEventListener('controllerchange', function () { if (updating) root.location.reload(); });
  sw.register('sw.js').then(function (reg) {
    if (reg.waiting && sw.controller) ready(reg.waiting);
    reg.addEventListener('updatefound', function () {
      var w = reg.installing;
      w.addEventListener('statechange', function () { if (w.state === 'installed' && sw.controller) ready(w); });
    });
  }).catch(function () { /* the planner still works, just not offline */ });
})(window);
