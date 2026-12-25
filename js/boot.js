/* boot.js — starts the app, keeps it current, and sets up offline use. */
(function (root) {
  'use strict';
  var App = root.App, Store = root.Store, doc = root.document, day = App.today();

  doc.querySelector('.skip').addEventListener('click', function (e) { e.preventDefault(); doc.getElementById('main').focus(); });
  root.addEventListener('hashchange', function () { root.UI.closeSheets(); App.render(); });
  function follow() { App.S = Store.load().state; App.render(); root.Photos.load().then(App.render, function () { /* no photos here */ }); }
  // A copy that was asleep hears nothing about changes made in another one, so it looks again when it comes back.
  // Without this it would save its old plan over the newer one. Changes that could not be saved here are never dropped.
  function catchUp() {
    var at = Store.savedAt();
    if (!at || at === App.S.updatedAt || App.problem) return false;
    follow(); return true;
  }
  root.addEventListener('pageshow', function (e) { if (e.persisted) catchUp(); });
  // A plan left open overnight should count down and mark overdue items for the new day.
  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden || catchUp()) return;
    if (App.today() !== day || App.isTheDay()) { day = App.today(); App.render(); }
  });
  // On the wedding day itself, Home and the timeline follow the clock.
  setInterval(function () {
    var page = App.route().page;
    if (!doc.hidden && App.isTheDay() && (page === 'home' || page === 'timeline') && !doc.querySelector('dialog[open]')) App.render();
  }, 60000);
  // Two tabs on one device share one plan, so follow changes made in the other tab.
  root.addEventListener('storage', function (e) {
    if (e.key === Store.KEY) follow();
  });
  App.render();
  root.Scenes.start(App.plan(), App.route().page === 'note');
  root.Photos.load().then(function () {
    var old = Store.beforeRestore();
    App.render();
    // If the plan itself could not be read, nothing here can tell which photos are still wanted. Keep them all.
    if (App.problem) return null;
    return root.Photos.tidy(Store.photoIds(App.S).concat(old ? Store.photoIds(old) : []));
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
