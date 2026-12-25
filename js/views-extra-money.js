/* views-extra-money.js — Honeymoon, Vendor tips and Paying me back. All sums come from calc.js. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money;

  /* ================= Honeymoon ================= */

  App.views.honeymoon = function () {
    var S = App.S, H = S.honeymoon, t = Calc.tripTotals(S), named = H.place || H.start || H.limit !== null;
    var nights = H.start && H.end ? Calc.daysBetween(H.start, H.end) : null;
    var kinds = Store.TRIP_KINDS.filter(function (k) { return H.items.some(function (i) { return i.kind === k; }); });
    return { title: 'Honeymoon', action: btn('Add item', function () { App.tripForm(null); }, 'primary', 'add-trip'), body: [
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, H.place || 'Your trip'), btn(named ? 'Edit trip' : 'Set up the trip', detailsForm, 'quiet', 'trip-details')),
        H.start || H.end ? h('p', null, [H.start ? App.date(H.start) : '', H.end ? App.date(H.end) : ''].filter(Boolean).join(' to ') + (nights > 0 ? ' · ' + App.plural(nights, 'night') : '')) : h('p', { class: 'muted' }, 'Add the place, dates and what you want to spend.'),
        H.notes ? h('p', { class: 'pre small' }, H.notes) : null),
      h('section', { class: 'block' }, h('h2', null, 'Honeymoon budget'), App.ledger([
        ['Most you want to spend', H.limit === null ? 'Not set' : money(H.limit)], ['Planned', money(t.planned)], ['Expected cost', money(t.expected)],
        t.left === null ? null : [t.left < 0 ? 'Over your limit' : 'Left to spend', money(t.left), 'total', t.left < 0 ? 'over' : ''],
        ['Paid so far', money(t.paid), 'gap'], [t.owed < 0 ? 'Paid more than expected cost' : 'Still owed', money(t.owed), '', t.owed < 0 ? 'over' : '']]),
        h('p', { class: 'muted small' }, 'This budget stands alone. It is never added to the wedding budget. Expected cost is the booked price, or else your plan.')),
      kinds.map(function (k) {
        var list = H.items.filter(function (i) { return i.kind === k; });
        return h('section', { class: 'block' }, h('h2', null, k), h('ul', { class: 'rows' }, list.map(tripRow)));
      }),
      H.items.length ? null : h('div', { class: 'notice' }, h('h2', null, 'Nothing planned yet'), h('p', null, 'Add flights, a place to stay and anything else. Each can have a date, a confirmation number and a balance due, which also shows on Home.')),
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'To do before you go'), btn('Add', function () { todoForm(null); }, 'quiet', 'trip-todo')),
        H.todos.length ? h('ul', { class: 'rows' }, H.todos.map(function (x) { return tickRow(x, x.title, 'td-' + x.id, function (S) { return S.honeymoon.todos; }, function () { todoForm(x); }); })) : h('p', { class: 'empty' }, 'Passports, time off, a house sitter. Add your own.')),
      H.items.length ? h('div', { class: 'actions' }, btn('Export honeymoon to CSV', function () { App.exportCSV('honeymoon'); })) : null
    ] };
  };

  // A simple tick-off line, used for honeymoon tasks and for wedding party jobs.
  function tickRow(x, title, key, listIn, edit, note) {
    return h('li', { class: 'row' + (x.done ? ' done' : '') },
      h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': x.done ? 'true' : 'false', 'aria-label': title, 'data-key': key, onclick: function () { App.change(function (S) { Calc.find(listIn(S), x.id).done = !x.done; }, x.done ? null : 'Done', true); } }),
      h('button', { type: 'button', class: 'main', 'data-key': key + 'e', onclick: edit }, h('b', null, title), note ? h('span', null, note) : null));
  }
  App.tickRow = tickRow;

  function tripRow(i) {
    var f = Calc.tripFigures(i), late = i.due && f.owed > 0 && i.due < App.today();
    var note = [i.date ? App.date(i.date) : '', i.confirmation ? 'Confirmation ' + i.confirmation : '', i.actual !== null ? 'booked price' : i.planned !== null ? 'planned only' : 'no amounts yet'].filter(Boolean).join(' · ');
    return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'trip-' + i.id, onclick: function () { App.tripForm(i); } },
      h('span', { class: 'main' }, h('b', null, i.name), h('span', null, note), i.due && f.owed > 0 ? h('span', { class: late ? 'over' : '' }, (late ? 'Overdue since ' : 'Balance due ') + App.date(i.due)) : null),
      h('span', { class: 'end num' }, money(f.expected), h('span', { class: f.owed < 0 ? 'over' : '' }, f.owed === 0 && f.paid ? 'paid in full' : f.owed < 0 ? money(-f.owed) + ' overpaid' : money(f.owed) + ' owed'))));
  }

  function detailsForm() {
    var H = App.S.honeymoon;
    UI.form({
      title: 'Your trip', fields: [{ key: 'place', label: 'Where', value: H.place, caps: 'words' }, { key: 'start', label: 'Leaving', type: 'date', value: H.start }, { key: 'end', label: 'Coming back', type: 'date', value: H.end },
        { key: 'limit', label: 'Most you want to spend', type: 'money', value: H.limit }, { key: 'notes', label: 'Notes', type: 'textarea', value: H.notes }],
      check: function (v) { return v.start && v.end && v.end < v.start ? { end: 'This is before the day you leave.' } : {}; },
      onSubmit: function (v) { App.change(function (S) { Object.assign(S.honeymoon, v); }, 'Trip saved'); }
    });
  }

  App.tripPaid = function (id) { App.change(function (S) { var i = Calc.find(S.honeymoon.items, id); i.paid = Calc.tripFigures(i).expected; }, 'Marked paid in full', true); };
  App.tripForm = function (i) {
    var x = i || { name: '', kind: 'Flights', planned: null, actual: null, paid: null, due: null, date: null, confirmation: '', notes: '' };
    UI.form({
      title: i ? 'Edit honeymoon item' : 'Add a honeymoon item', focus: i ? null : 'name',
      fields: [
        { key: 'name', label: 'Item', value: x.name, required: true, caps: 'sentences' }, { key: 'kind', label: 'Type', type: 'select', value: x.kind, options: Store.TRIP_KINDS.map(function (k) { return { value: k, label: k }; }) },
        { key: 'planned', label: 'Planned', type: 'money', value: x.planned }, { key: 'actual', label: 'Booked price', type: 'money', value: x.actual, help: 'Leave blank until you book it.' }, { key: 'paid', label: 'Paid so far', type: 'money', value: x.paid },
        { type: 'live' },
        { key: 'due', label: 'Balance due', type: 'date', value: x.due }, { key: 'date', label: 'Date of travel, stay or activity', type: 'date', value: x.date }, { key: 'confirmation', label: 'Confirmation number', value: x.confirmation, caps: 'characters' }, { key: 'notes', label: 'Notes', type: 'textarea', value: x.notes }
      ],
      live: function (v) {
        if (v.planned === null && v.actual === null && v.paid === null) return [];
        var f = Calc.tripFigures(v);
        return ['Expected cost ' + money(f.expected) + '. Paid ' + money(f.paid) + ', ' + (f.owed < 0 ? 'which is ' + money(-f.owed) + ' too much.' : 'still owed ' + money(f.owed) + '.')];
      },
      onSubmit: function (v) { App.change(function (S) { var l = S.honeymoon.items; if (i) Object.assign(Calc.find(l, i.id), v); else l.push(Object.assign({ id: Store.uid() }, v)); }, 'Saved'); },
      remove: i ? { run: function (close) { close(); App.change(function (S) { App.remove(S.honeymoon.items, i.id); }, i.name + ' deleted', true); } } : null
    });
  };
  function todoForm(x) {
    UI.form({
      title: x ? 'Edit task' : 'Add a task', focus: x ? null : 'title', fields: [{ key: 'title', label: 'Task', value: x ? x.title : '', required: true, caps: 'sentences' }],
      onSubmit: function (v) { App.change(function (S) { var l = S.honeymoon.todos; if (x) Calc.find(l, x.id).title = v.title; else l.push({ id: Store.uid(), title: v.title, done: false }); }); },
      remove: x ? { run: function (close) { close(); App.change(function (S) { App.remove(S.honeymoon.todos, x.id); }, 'Task deleted', true); } } : null
    });
  }

  /* ================= Vendor tips ================= */

  /* Typical US amounts, as published by one guide. They are shown as estimates with the source and never filled in.
     Checked 2026-12-23. */
  var SOURCE = { name: 'WeddingWire', url: 'https://www.weddingwire.com/wedding-ideas/wedding-tipping-guide', dated: '2020-10-23', read: '2026-12-23' };
  var GUIDE = [
    ['hair', 'Hair and makeup', '15% to 20% of their fee', 'percent'], ['caterer', 'Caterer', '15% to 20% of the food bill, if service is not already included', 'percent'], ['servers', 'Servers', 'about $20 or more for each server', 'each'],
    ['bar', 'Bartenders', '10% to 15% of the bar total', 'percent'], ['musicians', 'Band or musicians', '$25 to $50 for each musician', 'each'], ['dj', 'DJ', '10% to 15% of their bill', 'percent'],
    ['photo', 'Photographer or videographer', '$100 to $200 if they work for a larger company. Not needed if they own the business', 'flat'], ['officiant', 'Officiant', '$50 to $100 for a civil officiant, or a donation of $100 to $300 to a house of worship', 'flat'],
    ['delivery', 'Delivery and setup', '$5 to $20 for each person', 'each'], ['drivers', 'Drivers', '15% to 20%, if it is not already in the fee', 'percent'], ['planner', 'Planner', 'optional, 10% to 20%', 'percent']
  ];
  function guide(key) { return GUIDE.filter(function (g) { return g[0] === key; })[0] || null; }
  function estimate(g) { return 'Estimate for the US: ' + g[2] + '. Source: ' + SOURCE.name + ', ' + App.date(SOURCE.dated) + '.'; }

  App.views.tips = function () {
    var S = App.S, t = Calc.tipTotals(S), inBudget = !!S.settings.tipItemId, people = [];
    S.tips.forEach(function (x) { if (x.handler && !x.included && people.indexOf(x.handler) < 0) people.push(x.handler); });
    var unused = GUIDE.filter(function (g) { return !S.tips.some(function (x) { return x.guide === g[0]; }); });
    return { title: 'Vendor tips', action: btn('Add tip', function () { App.tipForm(null); }, 'primary', 'add-tip'), body: [
      S.tips.length ? h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Totals'), btn('Rounding', roundForm, 'quiet', 'tip-round')), App.ledger([
        ['All tips', money(t.total), 'total'], ['Handed over', money(t.given), 'gap'], ['Still to hand over', money(t.left)], ['Envelopes ready', t.ready + ' of ' + t.count]]),
        S.settings.tipRound ? h('p', { class: 'muted small' }, 'Each tip is rounded up to the next ' + money(S.settings.tipRound) + '.') : null) : h('div', { class: 'notice' }, h('h2', null, 'Work out tips before the day'), h('p', null, 'Set a percentage, an amount for each person or one set amount. Tick each one off as it is handed over.')),
      S.tips.length ? h('section', { class: 'block' }, h('h2', null, 'Tips'), h('ul', { class: 'rows' }, S.tips.map(tipRow))) : null,
      people.length ? h('section', { class: 'block' }, h('h2', null, 'Who hands them over'), App.ledger(people.map(function (p) {
        var l = S.tips.filter(function (x) { return x.handler === p && !x.givenOn && !x.included; });
        return [h('span', null, p, h('small', null, l.length ? l.map(function (x) { return x.name; }).join(', ') : 'all done')), money(Calc.sum(l, function (x) { return Calc.tipAmount(x, S); }))];
      })), h('div', { class: 'actions' }, App.shareBtn('the list', 'Vendor tips', tipsText, 'tip-share'))) : null,
      S.tips.length ? h('section', { class: 'block' }, h('h2', null, 'Tips and the budget'),
        h('p', null, inBudget ? 'Tips are counted in the wedding budget as one item called ' + Calc.nameOf(S.items, S.settings.tipItemId) + '. It stays in step with this page.' : 'Tips are not in the wedding budget yet. Skip this if you already planned for them there, or they would be counted twice.'),
        h('div', { class: 'actions' }, inBudget ? btn('Take tips out of the budget', dropFromBudget, '', 'tip-out') : btn('Count tips in the budget', addToBudget, '', 'tip-in'))) : null,
      unused.length ? h('section', { class: 'block' }, h('h2', null, 'Who people often tip'), h('p', { class: 'muted small' }, 'Tap one to add it. The amount starts blank.'), h('div', { class: 'chips' }, unused.map(function (g) { return h('button', { type: 'button', class: 'chip', 'data-key': 'tg-' + g[0], onclick: function () { App.tipForm(null, g); } }, g[1]); }))) : null,
      h('section', { class: 'block' }, h('details', { class: 'more' }, h('summary', null, 'Typical amounts (estimates)'),
        h('p', { class: 'muted small' }, 'US estimates from one guide. Other guides give different numbers, and many contracts already include a tip, so check those first.'),
        h('dl', { class: 'terms small' }, GUIDE.map(function (g) { return [h('dt', null, g[1]), h('dd', null, g[2])]; }), h('dt', null, 'Florist and cake baker'), h('dd', null, 'not expected')),
        h('p', { class: 'small' }, 'Source: ', App.outLink(SOURCE.url, SOURCE.name + ' tipping guide'), ', published ' + App.date(SOURCE.dated) + ', read ' + App.date(SOURCE.read) + '.'))),
      S.tips.length ? h('div', { class: 'actions' }, btn('Export tips to CSV', function () { App.exportCSV('tips'); })) : null
    ] };
  };

  function howWorked(t) {
    if (t.included) return 'Already in their bill';
    if (t.method === 'percent') return t.bps === null ? 'No percentage yet' : Calc.formatPercent(t.bps) + ' of ' + money(Calc.tipBase(t, App.S));
    if (t.method === 'each') return t.amount === null || t.people === null ? 'No amount yet' : App.plural(t.people, 'person', 'people') + ' at ' + money(t.amount);
    return t.amount === null ? 'No amount yet' : 'Set amount';
  }
  function tipRow(t) {
    var a = Calc.tipAmount(t, App.S), sub = [t.givenOn ? 'Given ' + App.date(t.givenOn) : howWorked(t), t.handler ? 'from ' + t.handler : ''].filter(Boolean).join(' · ');
    return h('li', { class: 'row' },
      t.included ? null : h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': t.givenOn ? 'true' : 'false', 'aria-label': 'Handed over: ' + t.name, 'data-key': 'tip-' + t.id, onclick: function () {
        if (!t.givenOn && !a) return App.tipForm(t);
        App.change(function (S) { var x = Calc.find(S.tips, t.id); if (x.givenOn) { x.givenOn = null; x.given = null; } else { x.given = Calc.tipAmount(x, S); x.givenOn = App.today(); } }, t.givenOn ? 'Marked not given' : 'Handed over', true);
      } }),
      h('button', { type: 'button', class: 'row', 'data-key': 'tipe-' + t.id, onclick: function () { App.tipForm(t); } }, h('span', { class: 'main' }, h('b', null, t.name), h('span', null, sub), t.ready && !t.givenOn && !t.included ? h('span', null, h('span', { class: 'tag' }, 'Envelope ready')) : null), h('span', { class: 'end num' }, t.included ? 'Included' : money(a))));
  }

  App.tipForm = function (t, g) {
    var S = App.S, x = t || { name: g ? g[1] : '', vendorId: null, guide: g ? g[0] : '', method: g ? g[3] : 'percent', bps: null, amount: null, people: null, baseMode: 'custom', base: null, included: false, handler: '', ready: false, givenOn: null, given: null, notes: '' };
    var known = guide(x.guide), open = function (v) { return !v.included; }, pct = function (v) { return open(v) && v.method === 'percent'; };
    function draft(v) { return Object.assign({}, v, { vendorId: v.vendorId || null, baseMode: v.vendorId ? v.baseMode : 'custom', givenOn: null }); }
    UI.form({
      title: t ? 'Edit tip' : 'Add a tip', focus: t || g ? null : 'name',
      fields: [
        { key: 'name', label: 'Who', value: x.name, required: true, caps: 'sentences' }, { key: 'vendorId', label: 'Vendor', type: 'select', value: x.vendorId || '', options: App.vendorOptions('Not linked to a vendor').filter(function (o) { return o.value !== '+new'; }), show: function () { return S.vendors.length > 0; } },
        { key: 'included', label: 'A tip is already in their bill', type: 'check', value: x.included, help: 'Look for “gratuity” or “service charge” in the contract.' },
        { key: 'method', label: 'Work it out as', type: 'select', value: x.method, options: [{ value: 'percent', label: 'A percentage' }, { value: 'each', label: 'An amount for each person' }, { value: 'flat', label: 'One set amount' }], show: open },
        { key: 'bps', label: 'Percentage', type: 'percent', value: x.bps, show: pct },
        { key: 'baseMode', label: 'Percentage of', type: 'select', value: x.baseMode, options: [{ value: 'custom', label: 'An amount I type' }, { value: 'vendor', label: 'This vendor’s cost in the budget' }], show: function (v) { return pct(v) && !!v.vendorId; } },
        { key: 'base', label: 'Bill amount', type: 'money', value: x.base, help: 'Many people leave out tax.', show: function (v) { return pct(v) && (!v.vendorId || v.baseMode === 'custom'); } },
        { key: 'amount', label: 'Amount', type: 'money', value: x.amount, show: function (v) { return open(v) && v.method !== 'percent'; } }, { key: 'people', label: 'How many people', type: 'count', value: x.people, show: function (v) { return open(v) && v.method === 'each'; } },
        { type: 'live' },
        { key: 'handler', label: 'Who hands it over', value: x.handler, caps: 'words', show: open }, { key: 'ready', label: 'Envelope is ready', type: 'check', value: x.ready, show: open },
        { key: 'isGiven', label: 'It has been handed over', type: 'check', value: !!x.givenOn, show: open }, { key: 'givenOn', label: 'Handed over on', type: 'date', value: x.givenOn || App.today(), show: function (v) { return open(v) && v.isGiven; } },
        { key: 'given', label: 'Amount handed over', type: 'money', value: x.given, help: 'Leave blank to use the amount above.', show: function (v) { return open(v) && v.isGiven; } },
        { key: 'notes', label: 'Notes', type: 'textarea', value: x.notes, rows: 2 }
      ],
      onChange: function (key, v, set) { if (key === 'vendorId' && v.vendorId && v.base === null) set('baseMode', 'vendor'); },
      live: function (v) {
        if (v.included) return ['Nothing extra to hand over.'];
        var d = draft(v), a = Calc.tipAmount(d, S), out = known ? [estimate(known)] : [];
        if (d.method === 'percent' && d.bps !== null) out.push(Calc.formatPercent(d.bps) + ' of ' + money(Calc.tipBase(d, S)) + ' = ' + money(Calc.percentOf(Calc.tipBase(d, S), d.bps)));
        if (d.method === 'each' && d.amount !== null && d.people !== null) out.push(money(d.amount) + ' × ' + d.people + ' = ' + money(d.amount * d.people));
        if (a) out.push('Tip: ' + money(a) + (S.settings.tipRound ? ', rounded up to the next ' + money(S.settings.tipRound) : ''));
        return out;
      },
      check: function (v) { return !v.included && v.isGiven && !v.givenOn ? { givenOn: 'Enter the date.' } : {}; },
      onSubmit: function (v) {
        App.change(function (S) {
          var next = draft(v), given = !v.included && v.isGiven;
          delete next.isGiven;
          next.guide = x.guide; next.ready = !v.included && v.ready;
          next.given = given ? (v.given !== null ? v.given : Calc.tipAmount(next, S)) : null; next.givenOn = given ? v.givenOn : null;
          if (t) Object.assign(Calc.find(S.tips, t.id), next); else S.tips.push(Object.assign({ id: Store.uid() }, next));
        }, 'Tip saved');
      },
      remove: t ? { run: function (close) { close(); App.change(function (S) { App.remove(S.tips, t.id); }, t.name + ' deleted', true); } } : null
    });
  };

  function roundForm() {
    UI.form({
      title: 'Round each tip', fields: [{ key: 'step', label: 'Round up to', type: 'select', value: String(App.S.settings.tipRound), options: [{ value: '0', label: 'The exact amount' }].concat([100, 500, 1000, 2000].map(function (n) { return { value: String(n), label: 'The next ' + money(n) }; })), help: 'Handy for cash. Tips already handed over do not change.' }],
      onSubmit: function (v) { App.change(function (S) { S.settings.tipRound = Number(v.step); }); }
    });
  }
  function addToBudget() {
    App.change(function (S) {
      var c = S.categories.filter(function (k) { return k.name === 'Other'; })[0] || S.categories[0];
      if (!c) { c = { id: Store.uid(), name: 'Other' }; S.categories.push(c); }
      var it = { id: Store.uid(), name: 'Vendor tips', categoryId: c.id, vendorId: null, basis: 'fixed', planned: null, quoted: 0, actual: null, split: [], notes: '' };
      S.items.push(it); S.settings.tipItemId = it.id;
    }, 'Tips are now in the budget', true);
  }
  function dropFromBudget() {
    App.change(function (S) {
      var id = S.settings.tipItemId;
      S.payments = S.payments.filter(function (p) { return !p.tipId; });
      // Any payment that did not come from this page keeps its budget item.
      if (S.payments.some(function (p) { return p.itemId === id; })) Calc.find(S.items, id).quoted = null; else App.remove(S.items, id);
      S.settings.tipItemId = null;
    }, 'Tips are out of the budget. This page is unchanged.', true);
  }
  function tipsText() {
    var S = App.S, by = {}, order = [];
    S.tips.filter(function (t) { return !t.included && !t.givenOn; }).forEach(function (t) { var k = t.handler || 'Not decided'; if (!by[k]) { by[k] = []; order.push(k); } by[k].push(t); });
    return 'Tips to hand over\n' + order.map(function (k) { return '\n' + k + '\n' + by[k].map(function (t) { return '- ' + t.name + ': ' + money(Calc.tipAmount(t, S)) + (t.notes ? ' (' + t.notes + ')' : ''); }).join('\n'); }).join('\n') + '\n';
  }
  App.tipsText = tipsText;

  /* ================= Paying me back ================= */

  function owesText(c) { return c > 0 ? 'owes you' : c < 0 ? 'you owe them' : 'settled'; }

  App.views.owed = function () {
    var S = App.S, t = Calc.sharedTotals(S);
    return { title: 'Paying me back', action: btn('Add cost', function () { sharedForm(null); }, 'primary', 'add-shared'), body: [
      S.shared.length || S.friends.length ? h('section', { class: 'block' }, App.ledger([
        ['Costs you paid up front', money(t.total)], ['Your own share', money(t.mine)], ['Others’ shares', money(t.shared)], ['Paid back so far', money(t.repaid)], [t.outstanding < 0 ? 'You owe others' : 'Still to come back', money(Math.abs(t.outstanding)), 'total']]),
        h('p', { class: 'muted small' }, 'For things you bought and split, like a shared house or matching robes. It does not change the wedding budget.')) :
        h('div', { class: 'notice' }, h('h2', null, 'Bought something for the group?'), h('p', null, 'Add what you paid and who shared it. This works out each share and keeps track of who has paid you back. It does not change the wedding budget.')),
      t.list.length ? h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'People'), btn('Add', function () { friendForm(null); }, 'quiet', 'add-friend')), h('ul', { class: 'rows' }, t.list.slice().sort(function (a, b) { return b.owes - a.owes; }).map(function (x) {
        return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'fr-' + x.friend.id, onclick: function () { friendSheet(x.friend.id); } },
          h('span', { class: 'main' }, h('b', null, x.friend.name), h('span', { class: 'num' }, x.shares ? money(x.repaid) + ' of ' + money(x.shares) + ' paid back' : 'No shared costs')), h('span', { class: 'end num' }, money(Math.abs(x.owes)), h('span', null, owesText(x.owes)))));
      }))) : null,
      S.shared.length ? h('section', { class: 'block' }, h('h2', null, 'Shared costs'), h('ul', { class: 'rows' }, S.shared.slice().sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : (b.date || '') > (a.date || '') ? 1 : 0; }).map(function (c) {
        return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'sc-' + c.id, onclick: function () { sharedForm(c); } },
          h('span', { class: 'main' }, h('b', null, c.what), h('span', null, [c.date ? App.date(c.date) : '', c.shares.map(function (s) { return Calc.nameOf(S.friends, s.friendId); }).join(', ')].filter(Boolean).join(' · '))), h('span', { class: 'end num' }, money(c.total))));
      }))) : null,
      S.shared.length ? h('div', { class: 'actions' }, btn('Export to CSV', function () { App.exportCSV('paid-back'); })) : null
    ] };
  };

  function friendSheet(id) {
    UI.sheet(function () { return Calc.nameOf(App.S.friends, id); }, function () {
      var S = App.S, x = Calc.sharedTotals(S).list.filter(function (f) { return f.friend.id === id; })[0];
      if (!x) return null;
      var rows = [];
      S.shared.forEach(function (c) { c.shares.forEach(function (s) { if (s.friendId === id) rows.push({ date: c.date, title: c.what, note: 'Their share of ' + money(c.total), amount: s.amount, open: function () { sharedForm(c); }, key: 'fs-' + c.id }); }); });
      S.repayments.forEach(function (r) { if (r.friendId === id) rows.push({ date: r.date, title: 'Paid you back', note: r.method, amount: -r.amount, open: function () { repayForm(id, r); }, key: 'rp-' + r.id }); });
      rows.sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : (a.date || '') > (b.date || '') ? 1 : 0; });
      return h('div', null, App.ledger([['Their shares', money(x.shares)], ['Paid back', money(x.repaid)], [x.owes < 0 ? 'You owe them' : 'Still owes you', money(Math.abs(x.owes)), 'total']]),
        h('div', { class: 'actions' }, btn('Record a repayment', function () { repayForm(id, null); }, 'primary', 'repay'), x.owes > 0 ? App.shareBtn('a summary', 'What is left to pay back', function () { return friendText(id); }, 'fr-share') : null, btn('Edit name', function () { friendForm(x.friend); }, '', 'fr-edit')),
        h('h3', { class: 'section-title' }, 'History'), rows.length ? h('ul', { class: 'rows' }, rows.map(function (r) {
          return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': r.key, onclick: r.open }, h('span', { class: 'main' }, h('b', null, r.title), h('span', null, [r.date ? App.date(r.date) : 'No date', r.note].filter(Boolean).join(' · '))), h('span', { class: 'end num' }, money(r.amount))));
        })) : h('p', { class: 'empty' }, 'Nothing yet.'));
    });
  }
  function friendText(id) {
    var S = App.S, x = Calc.sharedTotals(S).list.filter(function (f) { return f.friend.id === id; })[0];
    return 'Shared costs for ' + x.friend.name + '\n\n' + S.shared.map(function (c) { var s = c.shares.filter(function (y) { return y.friendId === id; })[0]; return s ? c.what + (c.date ? ' (' + App.date(c.date) + ')' : '') + ': ' + money(s.amount) + '\n' : ''; }).join('') +
      '\nTotal: ' + money(x.shares) + '\nPaid back: ' + money(x.repaid) + '\nLeft to pay: ' + money(x.owes) + '\n';
  }
  App.friendText = friendText;

  function friendForm(f) {
    var used = f && (App.S.shared.some(function (c) { return c.shares.some(function (s) { return s.friendId === f.id; }); }) || App.S.repayments.some(function (r) { return r.friendId === f.id; }));
    UI.form({
      title: f ? 'Edit name' : 'Add a person', focus: 'name', fields: [{ key: 'name', label: 'Name', value: f ? f.name : '', required: true, caps: 'words', help: used ? 'To delete this person, first take them out of their shared costs and repayments.' : null }],
      onSubmit: function (v) { App.change(function (S) { if (f) Calc.find(S.friends, f.id).name = v.name; else S.friends.push({ id: Store.uid(), name: v.name }); }); },
      remove: f && !used ? { run: function (close) { close(); App.change(function (S) { App.remove(S.friends, f.id); }, f.name + ' deleted', true); } } : null
    });
  }

  function repayForm(friendId, r) {
    var x = Calc.sharedTotals(App.S).list.filter(function (f) { return f.friend.id === friendId; })[0], before = x.owes + (r ? r.amount : 0);
    UI.form({
      title: r ? 'Edit repayment' : 'Repayment from ' + x.friend.name,
      fields: [{ key: 'amount', label: 'Amount', type: 'money', value: r ? r.amount : before > 0 ? before : null, required: true }, { type: 'live' }, { key: 'date', label: 'Date', type: 'date', value: r ? r.date : App.today() }, { key: 'method', label: 'How', value: r ? r.method : '', placeholder: 'Cash, transfer, app' }],
      live: function (v) { var left = before - (v.amount || 0); return [left > 0 ? 'After this, ' + money(left) + ' is left.' : left === 0 ? 'After this, they are settled.' : 'This is ' + money(-left) + ' more than they owe.']; },
      check: function (v) { return v.amount ? {} : { amount: 'Enter an amount above zero.' }; },
      onSubmit: function (v) { App.change(function (S) { if (r) Object.assign(Calc.find(S.repayments, r.id), v); else S.repayments.push(Object.assign({ id: Store.uid(), friendId: friendId }, v)); }, 'Repayment saved'); },
      remove: r ? { run: function (close) { close(); App.change(function (S) { App.remove(S.repayments, r.id); }, 'Repayment deleted', true); } } : null
    });
  }

  function sharedForm(c) {
    var S = App.S, friends = S.friends, x = c || { what: '', date: App.today(), total: null, shares: [], notes: '' };
    var others = Calc.sum(x.shares, function (s) { return s.amount; }), me = c ? c.total > others : true;
    var even = !c || String(Calc.splitEvenly(c.total, c.shares.length, me).parts) === String(c.shares.map(function (s) { return s.amount; }));
    var custom = function (v) { return v.how === 'custom'; };
    var fields = [{ key: 'what', label: 'What it was', value: x.what, required: true, caps: 'sentences' }, { key: 'total', label: 'What you paid', type: 'money', value: x.total, required: true }, { key: 'date', label: 'Date', type: 'date', value: x.date },
      { key: 'how', label: 'Split', type: 'select', value: even ? 'even' : 'custom', options: [{ value: 'even', label: 'Evenly' }, { value: 'custom', label: 'By exact amounts' }], show: function () { return friends.length > 0; } },
      { key: 'me', label: 'Count me in the split', type: 'check', value: me, show: function (v) { return !custom(v); } }];
    friends.forEach(function (f) {
      var s = x.shares.filter(function (y) { return y.friendId === f.id; })[0];
      fields.push({ key: 'in-' + f.id, label: f.name, type: 'check', value: !!s, show: function (v) { return !custom(v); } }, { key: 'amt-' + f.id, label: f.name + ' owes', type: 'money', value: s ? s.amount : null, show: custom });
    });
    fields.push({ key: 'names', label: friends.length ? 'Anyone new, one name per line' : 'Who shared it, one name per line', type: 'textarea', rows: 3, caps: 'words', show: function (v) { return !custom(v); } }, { type: 'live' }, { key: 'notes', label: 'Notes', type: 'textarea', rows: 2, value: x.notes });

    // A name typed again means the person already in the list, not a second one.
    function typed(v) { return custom(v) ? [] : v.names.split('\n').map(function (n) { return n.trim(); }).filter(function (n, i, a) { return n && a.findIndex(function (o) { return Calc.plain(o) === Calc.plain(n); }) === i; }); }
    function names(v) { return typed(v).filter(function (n) { return !Calc.named(friends, n); }); }
    function chosen(v) { var also = typed(v).map(function (n) { return Calc.named(friends, n); }); return friends.filter(function (f) { return custom(v) ? v['amt-' + f.id] > 0 : v['in-' + f.id] || also.indexOf(f) >= 0; }); }
    function count(v) { return chosen(v).length + (custom(v) ? 0 : names(v).length); }
    function asked(v) { return Calc.sum(chosen(v), function (f) { return v['amt-' + f.id]; }); }
    UI.form({
      title: c ? 'Edit shared cost' : 'Add a shared cost', focus: c ? null : 'what', fields: fields,
      onChange: function (key, v, set) {
        // Moving to exact amounts starts from the even split, so only the differences need typing.
        if (key !== 'how' || !custom(v) || !v.total || friends.some(function (f) { return v['amt-' + f.id] !== null; })) return;
        var ticked = friends.filter(function (f) { return v['in-' + f.id]; }), p = Calc.splitEvenly(v.total, ticked.length, v.me).parts;
        ticked.forEach(function (f, i) { set('amt-' + f.id, p[i]); });
      },
      live: function (v) {
        if (!v.total || !count(v)) return [];
        if (custom(v)) return [money(asked(v)) + ' comes back to you. ' + (asked(v) > v.total ? 'That is more than you paid.' : 'Your own share is ' + money(v.total - asked(v)) + '.')];
        var r = Calc.splitEvenly(v.total, count(v), v.me), p = r.parts, same = p[0] === p[p.length - 1];
        return [App.plural(count(v), 'person owes ', 'people owe ') + money(p[p.length - 1]) + (count(v) > 1 ? ' each' : '') + (same ? '.' : ', and the first ' + p.filter(function (a) { return a === p[0]; }).length + ' a cent more.'), v.me ? 'Your own share is ' + money(r.mine) + '.' : 'You are not sharing this one.'];
      },
      check: function (v) {
        var e = {};
        if (!v.total) e.total = 'Enter what you paid.';
        if (!count(v)) e[custom(v) ? 'amt-' + friends[0].id : 'names'] = custom(v) ? 'Enter at least one amount.' : friends.length ? 'Tick someone above, or add a name.' : 'Add at least one name.';
        if (custom(v) && v.total && asked(v) > v.total) e.total = 'The shares add up to ' + money(asked(v)) + ', which is more than this.';
        return e;
      },
      onSubmit: function (v) {
        App.change(function (S) {
          var ids = chosen(v).map(function (f) { return f.id; }), parts;
          if (custom(v)) parts = ids.map(function (id) { return v['amt-' + id]; });
          else {
            names(v).forEach(function (n) { var f = { id: Store.uid(), name: n }; S.friends.push(f); ids.push(f.id); });
            parts = Calc.splitEvenly(v.total, ids.length, v.me).parts;
          }
          var next = { what: v.what, date: v.date, total: v.total, notes: v.notes, shares: ids.map(function (id, i) { return { friendId: id, amount: parts[i] }; }) };
          if (c) Object.assign(Calc.find(S.shared, c.id), next); else S.shared.push(Object.assign({ id: Store.uid() }, next));
        }, 'Shared cost saved');
      },
      remove: c ? { run: function (close) { close(); App.change(function (S) { App.remove(S.shared, c.id); }, c.what + ' deleted. Repayments are kept.', true); } } : null
    });
  }
})(window);
