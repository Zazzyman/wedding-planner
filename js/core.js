/* core.js — holds the current data, saves every change, and draws the current page. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, h = UI.h, btn = UI.btn, doc = root.document;

  var loaded = Store.load();
  Calc.syncTips(loaded.state);
  var App = root.App = {
    S: loaded.state, problem: loaded.problem, views: {}, updateReady: false,
    ui: { open: {}, picked: {}, filter: 'all', search: '', months: {}, whatIf: null, shown: {} }
  };

  /* ---------- formats ---------- */
  var LOCALE = { USD: 'en-US', CAD: 'en-CA', GBP: 'en-GB', EUR: 'en-IE', AUD: 'en-AU' };
  function locale() { return LOCALE[App.S.settings.currency]; }
  App.money = function (c) { return Calc.formatMoney(c, App.S.settings.currency); };
  App.today = function () { return Calc.todayISO(); };
  App.clock = function () { var d = new Date(); return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); };
  App.dayClock = function () { return Calc.dayClock(App.S.settings.weddingDate, App.today(), App.clock()); };
  App.isTheDay = function () { return App.dayClock() !== null; };
  function asDate(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +(p[2] || 1))); }
  App.date = function (iso) { return iso ? asDate(iso).toLocaleDateString(locale(), { timeZone: 'UTC' }) : ''; };
  App.longDate = function (iso) { return asDate(iso).toLocaleDateString(locale(), { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }); };
  // Day of the month and short weekday, for the calendar: ['14', 'Sat'].
  App.shortDay = function (iso) { return [String(+iso.slice(8)), asDate(iso).toLocaleDateString(locale(), { timeZone: 'UTC', weekday: 'short' })]; };
  App.month = function (ym) { return asDate(ym + '-01').toLocaleDateString(locale(), { timeZone: 'UTC', month: 'long', year: 'numeric' }); };
  App.shortMonth = function (ym) { return asDate(ym + '-01').toLocaleDateString(locale(), { timeZone: 'UTC', month: 'short', year: 'numeric' }); };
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
    try { fn(App.S); } catch (e) {
      // What was being edited is gone, most likely deleted in another window. The plan stays exactly as it was.
      root.console.error(e); App.S = JSON.parse(before); App.render();
      return UI.toast('Nothing was saved. This may have been deleted in another window.');
    }
    Calc.syncTips(App.S);
    App.S.updatedAt = new Date().toISOString();
    App.S.changesSinceBackup++;
    // The history keeps every change to the money. An Undo takes its line away again with everything else.
    var log = App.S.log;
    Calc.moneyLog(JSON.parse(before), App.S).forEach(function (l) { l.at = App.S.updatedAt; log.push(l); });
    if (log.length > Store.LOG_MAX) log.splice(0, log.length - Store.LOG_MAX);
    var ok = store();
    App.render();
    if (!ok) return UI.toast('This change could not be saved on this device. Make a backup now, in Settings.');
    if (message) UI.toast(message, undo ? { label: 'Undo', run: function () { App.S = JSON.parse(before); store(); App.render(); } } : null);
  };
  App.replace = function (state) { Calc.syncTips(state); App.S = state; var ok = store(); App.ui.picked = {}; App.render(); return ok; };
  App.remove = function (list, id) { var i = list.findIndex(function (x) { return x.id === id; }); if (i >= 0) list.splice(i, 1); };

  /* ---------- pages ---------- */
  // Name, title, icon, where it shows, and the group it is folded into under More. An empty group is always in view there.
  var NAV = [
    ['home', 'Home', 'home'], ['budget', 'Budget', 'budget'], ['payments', 'Payments', 'payments'],
    ['guests', 'Guests', 'guests'],
    ['find', 'Find', 'find', 'wide'],
    ['calendar', 'Calendar', 'calendar', 'wide', ''], ['vendors', 'Vendors', 'vendors', 'wide', ''], ['checklist', 'Checklist', 'checklist', 'wide', ''], ['nj', 'New Jersey rules', 'rules', 'wide', 'Planning the day'], ['party', 'Bridal party', 'party', 'wide', 'Planning the day'], ['seating', 'Seating', 'seating', 'wide', 'Planning the day'],
    ['timeline', 'Day-of timeline', 'timeline', 'wide', 'Planning the day'], ['lists', 'Lists', 'lists', 'wide', 'Planning the day'], ['weather', 'Weather', 'weather', 'wide', 'Planning the day'],
    ['tips', 'Vendor tips', 'tips', 'wide', 'Money and gifts'], ['owed', 'Paying me back', 'owed', 'wide', 'Money and gifts'], ['honeymoon', 'Honeymoon', 'honeymoon', 'wide', 'Money and gifts'], ['registry', 'Gift registry', 'registry', 'wide', 'Money and gifts'],
    ['mood', 'Mood board', 'mood', 'wide', 'Ideas and words'], ['music', 'Music', 'music', 'wide', 'Ideas and words'], ['vows', 'Vows', 'vows', 'wide', 'Ideas and words'],
    ['settings', 'Settings', 'settings', 'wide', ''], ['more', 'More', 'more', 'narrow']
  ];
  var UNDER_MORE = NAV.filter(function (n) { return n[3] === 'wide'; }).map(function (n) { return n[0]; });
  App.NAV = NAV;

  function route() {
    var p = root.location.hash.replace(/^#\/?/, '').split('/');
    return { page: Object.prototype.hasOwnProperty.call(App.views, p[0]) ? p[0] : 'home', part: p[1] || '' };
  }
  App.route = route;

  var last = null, main = doc.getElementById('main'), nav = doc.getElementById('nav'), slider = h('i', { class: 'slider', 'aria-hidden': 'true' });

  // The tab bar is built once, so the marker can glide from one tab to the next.
  UI.add(nav, [slider].concat(NAV.map(function (n) { return h('a', { href: '#/' + n[0], class: n[3] || '' }, UI.icon(n[2]), h('span', null, n[1])); })));
  function showTab(page, current) {
    Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
      var n = a.getAttribute('href').slice(2);
      if (n === page || n === current) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    slide();
  }
  function slide() {
    var a = Array.prototype.filter.call(nav.querySelectorAll('a[aria-current]'), function (x) { return x.offsetWidth; })[0];
    if (a) { slider.style.width = a.offsetWidth + 'px'; slider.style.transform = 'translateX(' + a.offsetLeft + 'px)'; }
  }
  root.addEventListener('resize', slide);
  // Once the large title has scrolled away, the bar at the top takes over its name.
  function stick() { var bar = main.querySelector('.topbar'); if (bar) bar.classList.toggle('stuck', root.scrollY > 34); }
  root.addEventListener('scroll', stick, { passive: true });

  // Which way a new page comes in: deeper from the right, back from the left, and side by side with a simple rise.
  function direction(from, to) {
    if (from === null) return 'rise';
    var a = from.split('/')[0], b = to.split('/')[0];
    return a === 'more' && UNDER_MORE.indexOf(b) >= 0 ? 'deeper' : b === 'more' && UNDER_MORE.indexOf(a) >= 0 ? 'back' : 'rise';
  }
  App.render = function () {
    var r = route(), where = r.page + '/' + r.part, same = last === where, y = root.scrollY;
    var key = doc.activeElement && main.contains(doc.activeElement) ? doc.activeElement.dataset.key : null;
    var theme = App.S.settings.theme;
    doc.documentElement.dataset.theme = theme;
    var view = App.views[r.page](r.part);
    var back = view.back ? h('a', { class: 'back', href: '#/' + view.back[0] }, view.back[1]) : UNDER_MORE.indexOf(r.page) >= 0 ? h('a', { class: 'back narrow', href: '#/more' }, 'More') : null;
    // A page moves in once, when it is opened. Saving a change redraws it in place.
    var enter = !same || (root.Scenes && root.Scenes.playing());
    main.className = enter ? 'enter ' + (same ? 'rise' : direction(last, where)) : '';
    doc.documentElement.dataset.page = r.page;
    main.replaceChildren();
    UI.add(main, [r.page === 'home' ? null : h('div', { class: 'topbar' + (back ? '' : ' level') + (view.back ? ' deep' : '') }, back, h('span', { class: 'bar-title', 'aria-hidden': 'true' }, view.title), view.action || null), h('h1', { class: r.page === 'home' ? 'sr' : '' }, view.title), view.body]);
    doc.title = view.title === 'Home' ? 'Wedding planner' : view.title + ' · Wedding planner';
    var current = UNDER_MORE.indexOf(r.page) >= 0 ? 'more' : r.page;
    showTab(r.page, current);
    var bg = root.getComputedStyle(doc.documentElement).getPropertyValue('--bg').trim();
    doc.querySelector('meta[name="theme-color"]').setAttribute('content', bg);
    if (same) root.scrollTo(0, y); else { root.scrollTo(0, 0); if (last !== null) main.focus({ preventScroll: true }); }
    stick();
    if (same && key) { var el = main.querySelector('[data-key="' + key + '"]'); if (el) el.focus({ preventScroll: true }); }
    last = where;
    if (App.ui.just) { var t = main.querySelector('[data-key="' + App.ui.just + '"]'); if (t) t.classList.add('just'); App.ui.just = null; }
    UI.redrawSheets();
    if (view.after) view.after();
  };
  // Remembers which box was just ticked, so its mark can be drawn in rather than simply appear.
  main.addEventListener('click', function (e) { var t = e.target.closest('.tick'); App.ui.just = t ? t.dataset.key : null; }, true);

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
  // Total, spent and left, then one line saying what is still to pay. Total minus spent is always left.
  // Until something is planned, the most she wants to spend stands in for the total. `quiet` leaves out what is still missing.
  App.totals = function (b, quiet) {
    var t = b.total, m = App.money, limit = !b.items.planned && b.limit.amount !== null, total = limit ? b.limit.amount : t.planned;
    var left = total - t.paid, free = total - t.expected, over = total > 0 && free < 0, spent = h('i', { class: 'paid' }), missing = App.missing(b), say = '';
    function big(label, c, cls) { return h('div', null, h('dt', null, label), h('dd', { class: 'display ' + (cls || '') }, m(c).replace(/\.00$/, ''))); }
    spent.style.width = Math.max(0, Math.min(1, t.paid / Math.max(total, 1))) * 100 + '%';
    var past = m(-free) + (limit ? ' past your limit.' : ' over budget.'), end = !total ? '.' : free > 0 ? ', which leaves ' + m(free) + ' free.' : over ? ', which goes ' + past : ', right on budget.';
    if (missing) say = quiet ? '' : missing;
    else if (t.owed > 0) say = 'Still to pay: ' + m(t.owed) + end;
    else if (t.owed < 0) say = 'You have paid ' + m(-t.owed) + ' more than the expected cost.';
    else if (t.expected > 0) say = 'Everything is paid' + (over ? ', ' + past : '.');
    var long = [total, t.paid, left].some(function (c) { return c % 100 || Math.abs(c) >= 100000000; });
    return [h('dl', { class: 'trio' + (long ? ' long' : '') }, big(limit ? 'Your limit' : 'Total budget', total || null), big('Spent', t.paid), !total ? big('Left', null) : big(left < 0 ? 'Over by' : 'Left', Math.abs(left), left < 0 ? 'over' : '')),
      h('div', { class: 'bar', role: 'img', 'aria-label': 'Spent ' + m(t.paid) + (total ? ' of ' + (limit ? 'a limit' : 'a total budget') + ' of ' + m(total) : '') }, t.paid > 0 && total ? spent : null),
      say ? h('p', { class: 'small ' + (!missing && (over || t.owed < 0) ? 'over' : 'muted') }, say) : null,
      b.limit.amount !== null && b.limit.left < 0 ? h('p', { class: 'small over' }, 'The plan is ' + m(-b.limit.left) + ' past the most you want to spend.') : null];
  };
  // What has to be entered before the totals mean anything, or nothing.
  App.missing = function (b) {
    var p = b.gaps.price, names = p.slice(0, 2).map(function (i) { return i.name; }).concat(p.length > 2 ? p.length - 2 + ' more' : []).join(p.length > 2 ? ', ' : ' and ');
    return b.gaps.count ? 'Some items are priced per guest. Set how many guests you expect, and they will be added up.' : p.length ? 'No price yet for ' + names + '. Add it to see what is still to pay.' : '';
  };
  // A folded section. Every change redraws the page, so which ones are open is remembered here until the planner closes.
  App.fold = function (key, label, kids, note, open) {
    var was = App.ui.open[key];
    return h('details', { class: 'more', open: was === undefined ? !!open : was, ontoggle: function (e) { App.ui.open[key] = e.target.open; } },
      h('summary', { 'data-key': 'fold-' + key }, h('span', null, label, note ? h('small', null, note) : null)), kids);
  };
  App.difference = function (c) { return c === 0 ? 'on plan' : c > 0 ? 'under plan' : 'over plan'; };
  App.fig = function (label, value, note, cls) { return h('div', null, h('dt', null, label), h('dd', { class: cls || '' }, value, note ? h('small', null, note) : null)); };

  App.vendorOptions = function (none) {
    return [{ value: '', label: none || 'No vendor yet' }].concat(App.S.vendors.map(function (v) { return { value: v.id, label: v.name }; }), [{ value: '+new', label: 'Add a new vendor' }]);
  };
  // Run inside App.change: turns the vendor choice in a form into a vendor id.
  App.vendorFrom = function (S, values) {
    if (values.vendorId !== '+new') return values.vendorId || null;
    var known = Calc.named(S.vendors, values.newVendor);
    if (known) return known.id;
    var v = { id: Store.uid(), name: values.newVendor, service: '', status: 'considering', contact: '', phone: '', email: '', website: '', included: '', contract: '', signed: false, quote: null, quoteBasis: 'fixed', photos: [] };
    S.vendors.push(v); return v.id;
  };
  // Only ordinary web addresses become links, so a pasted "javascript:" address does nothing.
  App.webLink = function (u) { return /^https?:\/\//i.test(u) ? u : /^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(u) ? 'https://' + u : null; };
  App.outLink = function (url, label, cls) { return h('a', { class: cls || null, href: url, target: '_blank', rel: 'noopener noreferrer' }, label); };
  App.tel = function (phone) { return 'tel:' + Calc.dial(phone); };
  App.canShareText = function () { return UI.isTouch() && !!root.navigator.share; };
  App.shareText = function (title, text, plan) {
    var n = root.navigator, b = plan || 'Nothing was shared.';
    if (App.canShareText()) return n.share({ title: title, text: text }).catch(function (e) { if (e.name !== 'AbortError') UI.toast('Sharing did not work here. ' + b); });
    if (n.clipboard) return n.clipboard.writeText(text).then(function () { UI.toast('Copied. Paste it into a message or email.'); }, function () { UI.toast('Copying was blocked. ' + b); });
    UI.toast('Copying is not available here. ' + b);
  };
  App.shareBtn = function (label, title, text, key) { return btn((App.canShareText() ? 'Share ' : 'Copy ') + label, function () { App.shareText(title, text()); }, '', key); };

  /* ---------- photos of receipts and papers ---------- */

  var PAPER = 1500; // longest side in pixels, large enough to read small print
  // Shrinks and stores photos one at a time, so a large batch does not run a phone out of memory.
  App.keepPhotos = function (files, longest) {
    var made = {}, ids = [], bad = 0;
    UI.toast(files.length > 1 ? 'Preparing ' + files.length + ' photos' : 'Preparing the photo');
    return files.reduce(function (p, f) {
      return p.then(function () { return root.Photos.shrink(f, longest); }).then(function (data) { var id = Store.uid(); made[id] = data; ids.push(id); }, function () { bad++; });
    }, Promise.resolve()).then(function () { return ids.length ? root.Photos.putAll(made) : null; }).then(function () { return { ids: ids, bad: bad, full: false }; }, function () { return { ids: [], bad: files.length, full: true }; });
  };
  App.photoTrouble = function (r, rest) { return !r.bad ? '' : r.full ? 'This device could not keep the photo. It may be out of space.' : App.plural(r.bad, 'photo') + ' could not be opened.' + (rest ? ' The rest was saved.' : ''); };
  // Adds photos to a payment or vendor. `list` is 'payments' or 'vendors'.
  App.attach = function (list, id, files) {
    if (!files.length) return;
    App.keepPhotos(files, PAPER).then(function (r) {
      if (!r.ids.length) return UI.toast(App.photoTrouble(r));
      App.change(function (S) { var x = Calc.find(S[list], id); if (x) x.photos = (x.photos || []).concat(r.ids); }, r.bad ? App.photoTrouble(r, true) : App.plural(r.ids.length, 'photo') + ' saved');
    });
  };
  App.thumbs = function (list, id) {
    var x = Calc.find(App.S[list], id);
    if (!x || !x.photos || !x.photos.length) return null;
    return h('ul', { class: 'thumbs' }, x.photos.map(function (p, i) {
      var src = root.Photos.get(p);
      return h('li', null, h('button', { type: 'button', 'aria-label': 'Open photo ' + (i + 1), 'data-key': 'ph-' + p, onclick: function () { photoSheet(list, id, p); } }, src ? h('img', { src: src, alt: '' }) : h('span', { class: 'blank small' }, 'Not on this device')));
    }));
  };
  function photoSheet(list, id, p) {
    var s = UI.sheet('Photo', function () {
      var src = root.Photos.get(p);
      return h('div', { class: 'stack' }, src ? h('img', { class: 'full', src: src, alt: 'Saved photo' }) : h('p', null, 'This photo is not on this device. Restore a backup that has it.'),
        h('div', { class: 'actions' }, btn('Remove photo', function () { s.close(); App.change(function (S) { var x = Calc.find(S[list], id); if (x) x.photos = x.photos.filter(function (q) { return q !== p; }); }, 'Photo removed', true); }, 'danger')));
    });
  }

  /* ---------- printing, and pages to send ---------- */

  // Each entry gives { title, file, nodes } for one page that can be printed or saved.
  App.papers = {};
  function paper(page) { return (App.papers[page] || App.papers.timeline)(); }
  function fillPrint(page) { var p = doc.getElementById('print'); p.replaceChildren(); UI.add(p, paper(page).nodes); }
  App.print = function (page) { printing = page; fillPrint(page); root.print(); printing = null; };
  var printing = null;
  root.addEventListener('beforeprint', function () { fillPrint(printing || route().page); });
  App.paperPage = function (page) {
    var box = h('div', null), p = paper(page), safe = doc.createElement('title'); UI.add(box, p.nodes); safe.textContent = p.title;
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + safe.outerHTML + '<style>body{font:16px/1.5 -apple-system,"Segoe UI",sans-serif;color:#1c2b26;max-width:760px;margin:0 auto;padding:24px 16px}h1{font:500 28px/1.2 Optima,Candara,sans-serif;margin:0 0 4px}h2{font:500 20px/1.3 Optima,Candara,sans-serif;margin:28px 0 6px}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:8px 10px 8px 0;border-bottom:1px solid #c9d5cf}td:first-child{font-weight:600}.n{text-align:right;font-variant-numeric:tabular-nums}.sum td{border-top:1px solid #1c2b26;border-bottom:3px double #1c2b26;font-weight:600}tr{break-inside:avoid}.wide{display:block;overflow-x:auto;font-size:14px}.wide .n{white-space:nowrap}@media print{.wide{display:table;font-size:9pt}}.stack td:first-child{white-space:nowrap}@media(max-width:560px){.stack thead{display:none}.stack tr{display:block;padding:8px 0;border-bottom:1px solid #c9d5cf}.stack td{display:block;border:0;padding:0}.stack td:empty{display:none}}</style></head><body>' + box.innerHTML + '</body></html>\n';
  };
  App.savePaper = function (page) { UI.saveFile(paper(page).file + '.html', 'text/html', App.paperPage(page)).then(function (r) { if (r === 'downloaded') UI.toast('Page saved. Open it to print or send it.'); }); };
  // A table for paper. Columns named in `right` hold numbers.
  App.paperTable = function (heads, rows, right, cls) {
    function c(i) { return right && right.indexOf(i) >= 0 ? 'n' : null; }
    return h('table', { class: cls || null }, h('thead', null, h('tr', null, heads.map(function (x, i) { return h('th', { scope: 'col', class: c(i) }, x); }))),
      h('tbody', null, rows.map(function (r) { return h('tr', { class: r.sum ? 'sum' : null }, (r.sum || r).map(function (x, i) { return h('td', { class: c(i) }, x); })); })));
  };

  App.isIOS = /iPhone|iPad|iPod/.test(root.navigator.userAgent) || (root.navigator.platform === 'MacIntel' && root.navigator.maxTouchPoints > 1);
  App.installed = root.navigator.standalone === true || root.matchMedia('(display-mode: standalone)').matches;
})(window);
