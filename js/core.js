/* core.js — holds the current data, saves every change, and draws the current page. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, h = UI.h, doc = root.document;

  var loaded = Store.load();
  var App = root.App = {
    S: loaded.state, problem: loaded.problem, views: {}, updateReady: false,
    ui: { open: {}, picked: {}, filter: 'all', search: '', months: {}, whatIf: null }
  };

  /* ---------- formats ---------- */
  var LOCALE = { USD: 'en-US', CAD: 'en-CA', GBP: 'en-GB', EUR: 'en-IE', AUD: 'en-AU' };
  function locale() { return LOCALE[App.S.settings.currency]; }
  App.money = function (c) { return Calc.formatMoney(c, App.S.settings.currency); };
  App.today = function () { return Calc.todayISO(); };
  function asDate(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +(p[2] || 1))); }
  App.date = function (iso) { return iso ? asDate(iso).toLocaleDateString(locale(), { timeZone: 'UTC' }) : ''; };
  App.longDate = function (iso) { return asDate(iso).toLocaleDateString(locale(), { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); };
  App.month = function (ym) { return asDate(ym + '-01').toLocaleDateString(locale(), { timeZone: 'UTC', month: 'long', year: 'numeric' }); };
  App.time = function (t) {
    if (!t) return '';
    var p = t.split(':');
    return new Date(Date.UTC(2000, 0, 1, +p[0], +p[1])).toLocaleTimeString(locale(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
  };
  App.when = function (days) {
    if (days === 0) return 'Due today';
    if (days === 1) return 'Due tomorrow';
    if (days === -1) return '1 day overdue';
    return days < 0 ? -days + ' days overdue' : 'In ' + days + ' days';
  };
  App.plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many || one + 's'); };

  /* ---------- changes ---------- */
  var askedToPersist = false;
  function store() {
    var ok = Store.save(App.S);
    App.problem = ok ? null : 'full';
    if (!askedToPersist && root.navigator.storage && root.navigator.storage.persist) {
      askedToPersist = true;
      root.navigator.storage.persist().catch(function () { /* the browser may say no */ });
    }
    return ok;
  }
  App.store = store;
  // Every edit goes through here: snapshot, apply, save, redraw, and offer Undo when asked to.
  App.change = function (fn, message, undo) {
    var before = JSON.stringify(App.S);
    UI.hideToast();
    fn(App.S);
    App.S.updatedAt = new Date().toISOString();
    App.S.changesSinceBackup++;
    var ok = store();
    App.render();
    if (!ok) return UI.toast('This change could not be saved on this device. Make a backup now, in Settings.');
    if (message) UI.toast(message, undo ? { label: 'Undo', run: function () { App.S = JSON.parse(before); store(); App.render(); } } : null);
  };
  App.replace = function (state) { App.S = state; var ok = store(); App.ui.picked = {}; App.render(); return ok; };
  App.remove = function (list, id) { var i = list.findIndex(function (x) { return x.id === id; }); if (i >= 0) list.splice(i, 1); };

  /* ---------- pages ---------- */
  var NAV = [
    ['home', 'Home', 'home'], ['budget', 'Budget', 'budget'], ['payments', 'Payments', 'payments'],
    ['vendors', 'Vendors', 'vendors', 'wide'], ['guests', 'Guests', 'guests'], ['checklist', 'Checklist', 'checklist', 'wide'],
    ['seating', 'Seating', 'seating', 'wide'], ['timeline', 'Day-of timeline', 'timeline', 'wide'], ['settings', 'Settings', 'settings', 'wide'], ['more', 'More', 'more', 'narrow']
  ];
  var UNDER_MORE = ['vendors', 'checklist', 'seating', 'timeline', 'settings'];
  App.NAV = NAV;

  function route() {
    var p = root.location.hash.replace(/^#\/?/, '').split('/');
    return { page: App.views[p[0]] ? p[0] : 'home', part: p[1] || '' };
  }
  App.route = route;

  var last = null, main = doc.getElementById('main'), nav = doc.getElementById('nav');
  App.render = function () {
    var r = route(), where = r.page + '/' + r.part, same = last === where, y = root.scrollY;
    var key = doc.activeElement && main.contains(doc.activeElement) ? doc.activeElement.dataset.key : null;
    var theme = App.S.settings.theme;
    doc.documentElement.dataset.theme = theme;
    var view = App.views[r.page](r.part);
    main.replaceChildren();
    UI.add(main, [h('div', { class: 'head' }, h('div', null, UNDER_MORE.indexOf(r.page) >= 0 ? h('a', { class: 'back narrow', href: '#/more' }, 'More') : null, h('h1', { class: r.page === 'home' ? 'sr' : '' }, view.title)), view.action || null), view.body]);
    doc.title = view.title === 'Home' ? 'Wedding planner' : view.title + ' · Wedding planner';
    var current = UNDER_MORE.indexOf(r.page) >= 0 ? 'more' : r.page;
    nav.replaceChildren();
    UI.add(nav, NAV.map(function (n) {
      var on = n[0] === r.page || n[0] === current;
      return h('a', { href: '#/' + n[0], class: n[3] || '', 'aria-current': on ? 'page' : null }, UI.icon(n[2]), n[1]);
    }));
    var bg = root.getComputedStyle(doc.documentElement).getPropertyValue('--bg').trim();
    doc.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
    if (same) root.scrollTo(0, y); else { root.scrollTo(0, 0); if (last !== null) main.focus({ preventScroll: true }); }
    if (same && key) { var el = main.querySelector('[data-key="' + key + '"]'); if (el) el.focus({ preventScroll: true }); }
    last = where;
    UI.redrawSheets();
  };

  /* ---------- shared pieces ---------- */
  App.seg = function (page, part, list) {
    return h('div', { class: 'seg', role: 'navigation', 'aria-label': 'Views' }, list.map(function (x) {
      return h('a', { href: '#/' + page + (x[0] ? '/' + x[0] : ''), 'aria-current': part === x[0] ? 'page' : null }, x[1]);
    }));
  };
  App.ledger = function (rows) {
    return h('dl', { class: 'ledger' }, rows.filter(Boolean).map(function (r) {
      return h('div', { class: r[2] || '' }, h('dt', null, r[0]), h('dd', { class: r[3] || '' }, r[1]));
    }));
  };
  App.difference = function (c) { return c === 0 ? 'on plan' : c > 0 ? 'under plan' : 'over plan'; };
  App.fig = function (label, value, note, cls) { return h('div', null, h('dt', null, label), h('dd', { class: cls || '' }, value, note ? h('small', null, note) : null)); };

  App.vendorOptions = function (none) {
    return [{ value: '', label: none || 'No vendor yet' }].concat(App.S.vendors.map(function (v) { return { value: v.id, label: v.name }; }), [{ value: '+new', label: 'Add a new vendor' }]);
  };
  // Run inside App.change: turns the vendor choice in a form into a vendor id.
  App.vendorFrom = function (S, values) {
    if (values.vendorId !== '+new') return values.vendorId || null;
    var v = { id: Store.uid(), name: values.newVendor, service: '', status: 'considering', contact: '', phone: '', email: '', website: '', included: '', contract: '', signed: false };
    S.vendors.push(v); return v.id;
  };
  App.isIOS = /iPhone|iPad|iPod/.test(root.navigator.userAgent) || (root.navigator.platform === 'MacIntel' && root.navigator.maxTouchPoints > 1);
  App.installed = root.navigator.standalone === true || root.matchMedia('(display-mode: standalone)').matches;
})(window);
