/* views-dates.js — Calendar and appointments, Lists, Find, and the note that can come with the gift. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money, doc = root.document;

  /* ================= Calendar ================= */

  var KIND = { wedding: 'Open the day-of timeline', reply: 'Guests', appointment: 'Appointment', payment: 'Payment', task: 'Checklist', leave: 'Honeymoon', 'return': 'Honeymoon', tripdate: 'Honeymoon', trip: 'Honeymoon' };

  function open(x) {
    if (x.type === 'appointment') App.appointmentForm(x.ref);
    else if (x.type === 'payment') App.paymentForm(x.ref);
    else if (x.type === 'task') App.taskForm(x.ref);
    else if (x.type === 'trip' || x.type === 'tripdate') App.tripForm(x.ref);
    else root.location.hash = '#/' + (x.type === 'reply' ? 'guests' : x.type === 'wedding' ? 'timeline' : 'honeymoon');
  }
  function amount(x) { return x.type === 'payment' ? money(Calc.signed(x.ref)) : x.type === 'trip' ? money(Calc.tripFigures(x.ref).owed) : ''; }
  // A month's undated checklist tasks, in one row that opens. This month's, and any that are late, start open.
  function tasksRow(x) {
    var day = App.shortDay(x.date), today = App.today(), key = 'cal-' + x.id, open = App.ui.open[key] === undefined ? x.id <= today.slice(0, 7) : App.ui.open[key];
    return h('li', null, h('button', { type: 'button', class: 'row', 'aria-expanded': open ? 'true' : 'false', 'data-key': key, onclick: function () { App.ui.open[key] = !open; App.render(); } },
      h('span', { class: 'day' }, h('b', { class: 'display' }, day[0]), h('span', null, day[1])),
      h('span', { class: 'main' }, h('b', null, x.title), h('span', null, x.date === App.S.settings.weddingDate ? 'By the wedding day' : 'By the end of the month'), x.date < today ? h('span', { class: 'tag late' }, App.plural(Calc.daysBetween(x.date, today), 'day') + ' overdue') : null),
      UI.icon('chevron', 'chev')), open ? h('ul', { class: 'rows inner' }, x.ref.map(App.taskRow)) : null);
  }
  function calendarRow(x) {
    if (x.type === 'tasks') return tasksRow(x);
    var day = App.shortDay(x.date), today = App.today(), late = x.date < today && (x.type === 'payment' || x.type === 'task' || x.type === 'trip' || x.type === 'reply'), end = amount(x);
    return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'cal-' + x.type + x.id, onclick: function () { open(x); } },
      h('span', { class: 'day' }, h('b', { class: 'display' }, day[0]), h('span', null, day[1])),
      h('span', { class: 'main' }, h('b', null, x.title), h('span', null, [App.time(x.time), x.type === 'payment' || x.type === 'trip' ? x.note : KIND[x.type], x.type === 'appointment' || x.type === 'reply' ? x.note : ''].filter(Boolean).join(' · ')), late ? h('span', { class: 'tag late' }, App.plural(Calc.daysBetween(x.date, today), 'day') + ' overdue') : null),
      end ? h('span', { class: 'end num' }, end) : null));
  }
  function byMonth(list) {
    var groups = [];
    list.forEach(function (x) { var m = x.date.slice(0, 7); if (!groups.length || groups[groups.length - 1].m !== m) groups.push({ m: m, list: [] }); groups[groups.length - 1].list.push(x); });
    return groups.map(function (g) { return h('section', { class: 'block' }, h('h2', null, App.month(g.m)), h('ul', { class: 'rows' }, g.list.map(calendarRow))); });
  }

  App.views.calendar = function () {
    var today = App.today(), wd = App.S.settings.weddingDate, all = Calc.calendar(App.S).filter(function (x) { return x.type !== 'reply' || !wd || wd >= today; });
    // Late payments and tasks stay in view until they are dealt with. Things that have simply happened move to the past.
    var past = all.filter(function (x) { return x.date < today && ['appointment', 'wedding', 'leave', 'return', 'tripdate'].indexOf(x.type) >= 0; }), ahead = all.filter(function (x) { return past.indexOf(x) < 0; });
    return { title: 'Calendar', action: btn('Add', function () { App.appointmentForm(null); }, 'primary', 'add-appt'), body: [
      ahead.length ? null : h('div', { class: 'notice' }, h('h2', null, 'No dates yet'), h('p', null, 'Add venue visits, tastings and fittings here. Payment due dates, checklist dates and honeymoon dates join them by themselves.'), h('div', { class: 'actions' }, btn('Add an appointment', function () { App.appointmentForm(null); }, 'primary', 'first-appt'))),
      ahead.length && !App.S.appointments.length ? h('p', { class: 'muted' }, 'Tap Add for venue visits, tastings and fittings. Payments, checklist and honeymoon dates show up here by themselves.') : null,
      byMonth(ahead),
      h('section', { class: 'block folds' }, ahead.some(function (x) { return x.date >= today; }) ? App.fold('cal-remind', 'Get reminders', [h('p', null, 'This planner cannot send alerts. Your phone’s own calendar can, so save these dates as a calendar file and open it there. Payments remind you three days ahead and appointments one day ahead.'),
        h('div', { class: 'actions' }, btn('Save dates for my calendar', function () { saveDates(ahead.filter(function (x) { return x.date >= today; }), 'wedding-dates'); }, '', 'cal-save')), h('p', { class: 'muted small' }, 'It is a copy. If a date changes here, save the file again.')]) : null,
        past.length ? App.fold('cal-past', 'Past (' + past.length + ')', h('ul', { class: 'rows' }, past.slice().reverse().map(calendarRow))) : null)
    ] };
  };

  function event(x) {
    var pay = x.type === 'payment' || x.type === 'trip';
    if (x.type === 'tasks') return { type: x.type, id: x.id, date: x.date, time: '', title: x.title + ' to finish', where: '', note: x.ref.map(function (t) { return t.title; }).join('\n'), alarm: false };
    return { type: x.type, id: x.id, date: x.date, time: x.time, title: (pay ? 'Pay ' : '') + x.title + (pay ? ', ' + amount(x) : ''), where: x.type === 'appointment' ? x.ref.where : '',
      note: x.type === 'appointment' ? [Calc.nameOf(App.S.vendors, x.ref.vendorId), x.ref.notes].filter(Boolean).join('\n') : pay ? x.note : '', alarm: pay || x.type === 'appointment' || x.type === 'reply' };
  }
  function saveDates(list, name) {
    if (!list.length) return UI.toast('There are no dates ahead to save.');
    UI.saveFile(name + '.ics', 'text/calendar', Calc.ics(list.map(event))).then(function (r) { if (r === 'downloaded') UI.toast('Calendar file saved. Open it to add the ' + (list.length === 1 ? 'date' : 'dates') + '.'); });
  }

  App.appointmentForm = function (a, preset) {
    var x = a || Object.assign({ title: '', date: null, time: '', where: '', vendorId: null, notes: '' }, preset || {});
    UI.form({
      title: a ? 'Edit appointment' : 'Add an appointment', focus: a ? null : 'title', more: 'Vendor, notes', fields: [
        { key: 'title', label: 'What', value: x.title, required: true, caps: 'sentences', placeholder: 'Venue visit, tasting, dress fitting' }, { key: 'date', label: 'Date', type: 'date', value: x.date }, { key: 'time', label: 'Time', type: 'time', value: x.time }, { key: 'where', label: 'Where', value: x.where, caps: 'sentences' },
        { key: 'vendorId', more: true, label: 'Vendor', type: 'select', value: x.vendorId || '', options: App.vendorOptions('No vendor') }, { key: 'newVendor', more: true, label: 'New vendor name', caps: 'words', show: function (v) { return v.vendorId === '+new'; } }, { key: 'notes', more: true, label: 'Notes', type: 'textarea', value: x.notes, placeholder: 'What to bring or ask' },
        { key: 'cal', type: 'node', make: function () { return a ? btn('Save for my calendar', function () { saveDates([{ type: 'appointment', id: a.id, date: a.date, time: a.time, title: a.title, ref: a }], 'appointment'); }) : null; }, show: function () { return !!a; } }],
      check: function (v) { var e = {}; if (!v.date) e.date = 'Choose a date.'; if (v.vendorId === '+new' && !v.newVendor) e.newVendor = 'Enter the vendor’s name.'; return e; },
      onSubmit: function (v) {
        App.change(function (S) {
          var next = { title: v.title, date: v.date, time: v.time, where: v.where, vendorId: App.vendorFrom(S, v), notes: v.notes };
          if (a) Object.assign(Calc.find(S.appointments, a.id), next); else S.appointments.push(Object.assign({ id: Store.uid() }, next));
        }, 'Appointment saved');
      },
      remove: a ? { run: function (close) { close(); App.change(function (S) { App.remove(S.appointments, a.id); }, a.title + ' deleted', true); } } : null
    });
  };

  /* ================= Lists ================= */

  App.addList = add;
  App.views.lists = function (id) {
    var S = App.S, l = id && Calc.find(S.lists, id);
    if (l) return listView(l);
    var unused = Store.STARTERS.filter(function (s) { return !S.lists.some(function (x) { return x.name === s[0]; }); });
    return { title: 'Lists', action: btn('New list', function () { nameForm(null); }, 'primary', 'add-list'), body: [
      S.lists.length ? h('section', { class: 'block' }, h('ul', { class: 'rows' }, S.lists.map(function (x) {
        var done = x.items.filter(function (i) { return i.done; }).length;
        return h('li', null, h('a', { class: 'row', href: '#/lists/' + x.id }, h('span', { class: 'main' }, h('b', null, x.name)), h('span', { class: 'end muted num' }, x.items.length ? done + ' of ' + x.items.length : 'Empty'), UI.icon('chevron', 'chev')));
      }))) : null,
      unused.length ? h('section', { class: 'block' }, h('h2', null, S.lists.length ? 'More to start from' : 'Start from one of these'), h('p', { class: 'muted small' }, 'Each comes with suggestions you can change, tick off and send to someone.'),
        h('div', { class: 'chips' }, unused.map(function (s) { return h('button', { type: 'button', class: 'chip', 'data-key': 'ls-' + s[0], onclick: function () { add(s[0], s[1]); } }, s[0]); }))) : null
    ] };
  };
  function add(name, items) {
    var id = Store.uid();
    App.change(function (S) { S.lists.push({ id: id, name: name, items: items.map(function (t) { return { id: Store.uid(), title: t, done: false }; }) }); }, null);
    root.location.hash = '#/lists/' + id;
  }
  function listView(l) {
    var id = l.id, done = l.items.filter(function (i) { return i.done; }).length;
    function mine(S) { return Calc.find(S.lists, id); }
    return { title: l.name, back: ['lists', 'Lists'], action: btn('Add', function () { itemsForm(id); }, 'primary', 'add-li'), body: [
      l.items.length ? h('section', { class: 'block' }, h('p', { class: 'muted' }, done + ' of ' + l.items.length + ' done.'), h('ul', { class: 'rows' }, l.items.map(function (i) { return App.tickRow(i, i.title, 'li-' + i.id, function (S) { return mine(S).items; }, function () { itemForm(id, i); }); }))) :
        h('div', { class: 'notice' }, h('h2', null, 'Nothing here yet'), h('p', null, 'Add as many lines as you like at once.')),
      h('div', { class: 'actions' }, l.items.length ? App.shareBtn('the list', l.name, function () { return listText(Calc.find(App.S.lists, id)); }, 'li-share') : null, done ? btn('Clear the ticks', function () { App.change(function (S) { mine(S).items.forEach(function (i) { i.done = false; }); }, 'Ticks cleared', true); }, '', 'li-clear') : null, btn('Rename or delete', function () { nameForm(l); }, '', 'li-name'))
    ] };
  }
  function listText(l) { return l.name + '\n\n' + l.items.map(function (i) { return (i.done ? '[x] ' : '[ ] ') + i.title; }).join('\n') + '\n'; }
  App.listText = listText;
  function nameForm(l) {
    UI.form({ title: l ? 'Edit list' : 'New list', focus: 'name', fields: [{ key: 'name', label: 'Name', value: l ? l.name : '', required: true, caps: 'sentences', placeholder: 'Ceremony readings, things to borrow' }],
      onSubmit: function (v) { if (l) App.change(function (S) { Calc.find(S.lists, l.id).name = v.name; }); else add(v.name, []); },
      remove: l ? { run: function (close) { close(); root.location.hash = '#/lists'; App.change(function (S) { App.remove(S.lists, l.id); }, l.name + ' deleted', true); } } : null });
  }
  function itemsForm(id) {
    UI.form({ title: 'Add to the list', focus: 'lines', fields: [{ key: 'lines', label: 'One on each line', type: 'textarea', rows: 5, caps: 'sentences', required: 'Enter at least one line.' }],
      onSubmit: function (v) { App.change(function (S) { v.lines.split('\n').map(function (t) { return t.trim(); }).filter(Boolean).forEach(function (t) { Calc.find(S.lists, id).items.push({ id: Store.uid(), title: t, done: false }); }); }); } });
  }
  function itemForm(id, i) {
    UI.form({ title: 'Edit line', fields: [{ key: 'title', label: 'Line', value: i.title, required: true, caps: 'sentences' }], onSubmit: function (v) { App.change(function (S) { Calc.find(Calc.find(S.lists, id).items, i.id).title = v.title; }); },
      remove: { run: function (close) { close(); App.change(function (S) { App.remove(Calc.find(S.lists, id).items, i.id); }, 'Deleted', true); } } });
  }

  /* ================= Find ================= */

  // Everything that can be searched. Vows are never included, and dress ideas are left out while they are covered.
  var ALSO = { budget: 'Costs, contingency, spending limit, who pays, history', payments: 'Deposits, due dates, receipts, month by month', guests: 'RSVP, replies, meals, allergies, gifts, thank-you notes, cost per guest', calendar: 'Appointments and reminders', vendors: 'Contacts, contracts, compare quotes', checklist: 'Tasks for each month',
    nj: 'Marriage license, name change, sales tax', party: 'Bridesmaids, groomsmen, outfits and jobs', seating: 'Tables and place cards', timeline: 'Schedule for the day', lists: 'Packing, photos, questions to ask', weather: 'Forecast and past years', tips: 'Gratuity and envelopes', owed: 'Shared costs', honeymoon: 'Trip, flights, hotel',
    registry: 'Gifts you asked for', mood: 'Colors, flowers, dress, photos', music: 'Songs', vows: 'Write and read your vows', settings: 'Backup, restore, color theme, currency, spreadsheets, start over' };
  function index() {
    var S = App.S, out = [];
    function add(where, title, more, run) { out.push({ where: where, title: title, sub: more.filter(Boolean).join(' · '), run: run }); }
    function go(page) { return function () { root.location.hash = '#/' + page; }; }
    App.NAV.forEach(function (n) { if (n[0] !== 'find' && n[0] !== 'more') add('Pages', n[1], [ALSO[n[0]] || ''], go(n[0])); });
    S.items.forEach(function (i) { add('Budget', i.name, [Calc.nameOf(S.categories, i.categoryId), Calc.nameOf(S.vendors, i.vendorId), i.notes], function () { App.itemSheet(i.id); }); });
    S.payments.forEach(function (p) { var t = p.tipId && Calc.find(S.tips, p.tipId); add('Payments', App.paymentTitle(p), [Calc.KIND_LABEL[p.kind] + ' ' + money(Calc.signed(p)), p.paidOn ? 'paid ' + App.date(p.paidOn) : p.due ? 'due ' + App.date(p.due) : '', p.method, p.notes], function () { if (t) App.tipForm(t); else App.paymentForm(p); }); });
    S.vendors.forEach(function (v) { add('Vendors', v.name, [v.service, v.contact, v.phone, v.email, v.included, v.contract], function () { App.vendorSheet(v.id); }); });
    S.households.forEach(function (x) { add('Guests', x.name, [x.address, x.notes, x.gifts.map(function (g) { return g.what; }).join(', ')], function () { App.householdSheet(x.id); }); });
    S.guests.forEach(function (g) { if (g.name) add('Guests', g.name, [Calc.nameOf(S.households, g.householdId), { yes: 'attending', no: 'declined', awaiting: 'awaiting reply' }[g.rsvp], g.meal, g.allergies, Calc.nameOf(S.tables, g.tableId)], function () { App.householdSheet(g.householdId); }); });
    S.appointments.forEach(function (a) { add('Calendar', a.title, [App.date(a.date), App.time(a.time), a.where, a.notes], function () { App.appointmentForm(a); }); });
    S.tasks.forEach(function (t) { add('Checklist', t.title, [App.month(t.month), t.done ? 'done' : '', t.notes], function () { App.taskForm(t); }); });
    S.events.forEach(function (e) { add('Day-of timeline', e.title, [App.time(e.time), e.where, e.who, e.notes], go('timeline')); });
    S.lists.forEach(function (l) { add('Lists', l.name, [], go('lists/' + l.id)); l.items.forEach(function (i) { add('Lists', i.title, [l.name], go('lists/' + l.id)); }); });
    S.party.forEach(function (p) { add('Bridal party', p.name, [p.role, p.outfit, p.phone, p.notes].concat(p.jobs.map(function (j) { return j.title; })), go('party')); });
    S.honeymoon.items.forEach(function (i) { add('Honeymoon', i.name, [i.kind, i.confirmation, i.notes], function () { App.tripForm(i); }); });
    S.tips.forEach(function (t) { add('Vendor tips', t.name, [t.handler, t.notes], function () { App.tipForm(t); }); });
    S.registry.forEach(function (r) { add('Gift registry', r.name, [Calc.nameOf(S.stores, r.storeId), r.notes], go('registry')); });
    S.songs.forEach(function (s) { add('Music', s.title, [s.artist, s.moment, s.notes], go('music')); });
    S.shared.forEach(function (c) { add('Paying me back', c.what, [money(c.total), c.notes], go('owed')); });
    S.colors.forEach(function (c) { if (c.name) add('Mood board', c.name, ['color'], go('mood')); });
    S.ideas.forEach(function (i) { if (i.group !== 'dress' || !S.settings.coverDress || App.ui.shown.dress) add('Mood board', i.title || 'Untitled idea', [i.note], go('mood/' + i.group)); });
    return out;
  }
  App.findAll = function (q) {
    var words = Calc.plain(q).split(/\s+/).filter(Boolean);
    return words.length ? index().filter(function (x) { var t = Calc.plain(x.title + ' ' + x.sub); return words.every(function (w) { return t.indexOf(w) >= 0; }); }) : [];
  };
  App.views.find = function () {
    var results = h('div', { 'aria-live': 'polite' });
    function draw() {
      var q = App.ui.find || '', list = App.findAll(q), groups = [];
      list.slice(0, 80).forEach(function (x) { var g = groups.filter(function (y) { return y.where === x.where; })[0]; if (!g) groups.push(g = { where: x.where, list: [] }); g.list.push(x); });
      results.replaceChildren();
      UI.add(results, !q.trim() ? [h('p', { class: 'muted' }, 'Search the pages, and every name, note, price and date you have entered. Vows are never searched.')] : !list.length ? [h('p', { class: 'empty' }, 'Nothing matches.')] : groups.map(function (g) {
        return h('section', { class: 'block' }, h('h2', null, g.where), h('ul', { class: 'rows' }, g.list.map(function (x) { return h('li', null, h('button', { type: 'button', class: 'row', onclick: x.run }, h('span', { class: 'main' }, h('b', null, x.title), x.sub ? h('span', { class: 'clip' }, x.sub) : null))); })));
      }).concat(list.length > 80 ? h('p', { class: 'muted small' }, 'Showing the first 80 of ' + list.length + '. Add another word to narrow it.') : null));
    }
    draw();
    return { title: 'Find', body: [h('input', { type: 'search', class: 'search', placeholder: 'A name, vendor, song or note', 'aria-label': 'Find', value: App.ui.find || '', 'data-key': 'find', autocomplete: 'off', autocapitalize: 'none', oninput: function (e) { App.ui.find = e.target.value; draw(); } }), results] };
  };

  /* ================= A note with the gift =================
     The words travel inside the link itself, after the # sign, which browsers never send to a website.
     They are not in the app's files and are not kept on the phone that opens them. */

  var LONGEST = 600;
  function pack(o) { var s = ''; new root.TextEncoder().encode(JSON.stringify(o)).forEach(function (b) { s += String.fromCharCode(b); }); return root.btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function unpack(t) {
    try {
      var s = root.atob(t.replace(/-/g, '+').replace(/_/g, '/')), o = JSON.parse(new root.TextDecoder().decode(Uint8Array.from(s, function (c) { return c.charCodeAt(0); })));
      function clean(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
      return o && clean(o.n, LONGEST).trim() ? { to: clean(o.t, 80), note: clean(o.n, LONGEST), from: clean(o.f, 80) } : null;
    } catch (e) { return null; }
  }
  App.noteLink = function (v) { return root.location.href.split('#')[0] + '#/note/' + pack({ t: v.to, n: v.note, f: v.from }); };
  App.views.note = function (part) {
    var n = unpack(part);
    if (!n) return { title: 'A note for you', body: h('div', { class: 'notice' }, h('p', null, 'This link is incomplete, so the note cannot be shown.'), h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/home' }, 'Open the planner'))) };
    return { title: n.to ? 'For ' + n.to : 'A note for you', after: function () { if (App.ui.opened !== part) { App.ui.opened = part; root.Scenes.envelope(n.to, function () { doc.getElementById('main').focus({ preventScroll: true }); }); } }, body: [h('section', { class: 'block letter' }, h('p', { class: 'pre reading' }, n.note), n.from ? h('p', { class: 'reading from' }, n.from) : null), h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/home', onclick: function (e) { e.preventDefault(); root.Scenes.start(App.plan()); root.location.replace('#/home'); } }, 'Open your wedding planner'))] };
  };
  // Not listed in the menus, so she does not come across it. Reached by adding #/gift to the address.
  App.views.gift = function () {
    var local = /^(localhost|127\.|\[::1\])/.test(root.location.hostname);
    return { title: 'Gift note', body: [h('p', { class: 'muted' }, 'Write a few words for the person you are giving this to. They appear when your link is opened, followed by the planner.'),
      local ? h('div', { class: 'notice strong' }, h('p', null, 'This copy only runs on this computer, so a link made here will not open on anyone’s phone. Come back to this page once the planner is online.')) : null,
      h('section', { class: 'block' }, h('p', null, 'The words are carried inside the link. They are not stored online, but anyone who has the link can read them.'), h('div', { class: 'actions' }, btn('Write the note', noteForm, 'primary', 'write-note')))] };
  };
  function noteForm() {
    UI.form({ title: 'Your note', submit: 'Make the link', focus: 'to', fields: [{ key: 'to', label: 'To', caps: 'words' }, { key: 'note', label: 'Your words', type: 'textarea', rows: 6, caps: 'sentences', required: 'Write something first.' }, { key: 'from', label: 'From', caps: 'words' }],
      check: function (v) { return v.note.length > LONGEST ? { note: 'Keep it to ' + LONGEST + ' characters. This is ' + v.note.length + '.' } : {}; },
      onSubmit: function (v) {
        var link = App.noteLink(v);
        setTimeout(function () { UI.sheet('Your link', function () { return h('div', { class: 'stack' }, h('p', null, 'Send this whole link. Open it yourself first to see how it looks.'), h('p', { class: 'small linktext' }, link), h('div', { class: 'actions' }, App.shareBtn('the link', 'A gift for you', function () { return link; }, 'note-copy'), App.outLink(link, 'See how it looks', 'btn'))); }); }, 0);
      } });
  }
})(window);
