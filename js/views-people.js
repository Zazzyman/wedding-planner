/* views-people.js — Guests, cost per guest, meals and Seating. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money;
  var RSVP = { awaiting: 'Awaiting', yes: 'Attending', no: 'Declined' };

  function guestName(g) {
    if (g.name) return g.name;
    var hh = Calc.find(App.S.households, g.householdId);
    return g.plusOne ? 'Plus-one' + (hh ? ', ' + hh.name : '') : 'Name to come';
  }
  function members(S, id) { return S.guests.filter(function (g) { return g.householdId === id; }); }

  /* ================= Guests ================= */

  App.views.guests = function (part) {
    if (part !== 'cost' && part !== 'meals') part = '';
    var body = [App.seg('guests', part, [['', 'List'], ['cost', 'Cost per guest'], ['meals', 'Meals']])];
    return { title: 'Guests', body: body.concat(part === 'cost' ? costView() : part === 'meals' ? mealsView() : listView()), action: btn('Add household', function () { householdForm(null); }, 'primary', 'add-hh') };
  };

  var FILTERS = [['all', 'All'], ['awaiting', 'Awaiting reply'], ['yes', 'Attending'], ['no', 'Declined'], ['noinvite', 'Invite not sent'], ['noaddress', 'No address'], ['thanks', 'Thank-you due']];

  function listView() {
    var S = App.S, c = Calc.guestCounts(S);
    if (!S.households.length) {
      return [h('div', { class: 'notice' }, h('h2', null, 'No guests yet'), h('p', null, 'Add a household, then type one guest name per line. RSVPs, meals, allergies, gifts and thank-you notes are kept with each one.'), h('p', null, 'Already have a list in Notes, a message or a spreadsheet? Paste it in and every household is made at once.'), h('div', { class: 'actions' }, btn('Paste a whole list', pasteForm, 'primary', 'paste')))];
    }
    var results = h('div', { 'aria-live': 'off' });
    var search = h('input', { type: 'search', class: 'search', placeholder: 'Search names', 'aria-label': 'Search guests', value: App.ui.search, 'data-key': 'guest-search', autocomplete: 'off', oninput: function (e) { App.ui.search = e.target.value; draw(); } });
    var sent = S.households.filter(function (x) { return x.inviteSent; }).length, gifts = 0, due = 0;
    S.households.forEach(function (x) { x.gifts.forEach(function (g) { gifts++; if (!g.thanked) due++; }); });

    function draw() {
      var q = Calc.plain(App.ui.search.trim()), f = App.ui.filter;
      var list = S.households.map(function (x) {
        var all = members(S, x.id), people = f === 'yes' || f === 'no' || f === 'awaiting' ? all.filter(function (g) { return g.rsvp === f; }) : all;
        var hit = !q || Calc.plain(x.name).indexOf(q) >= 0, found = q ? people.filter(function (g) { return Calc.plain(g.name).indexOf(q) >= 0; }) : [];
        if (!hit) people = found;
        var keep = (hit || people.length) && (f === 'all' ? true : f === 'noinvite' ? !x.inviteSent : f === 'noaddress' ? !x.address.trim() : f === 'thanks' ? x.gifts.some(function (g) { return !g.thanked; }) : people.length > 0);
        return keep ? { house: x, people: people, all: all, found: found } : null;
      }).filter(Boolean);
      // One letter can match nearly everyone. Households only unfold once the search is down to a few.
      list.forEach(function (x) { x.named = x.found.length > 0 && list.length <= 8; });
      results.replaceChildren();
      UI.add(results, list.length ? list.map(householdBlock) : [h('p', { class: 'empty' }, 'No one matches.'), h('div', { class: 'actions' }, btn('Show everyone', function () { App.ui.search = ''; App.ui.filter = 'all'; App.render(); }, '', 'gf-reset'))]);
    }
    draw();
    return [
      h('section', { class: 'block' }, h('div', { class: 'stats' }, [[c.invited, 'invited'], [c.yes, 'attending'], [c.awaiting, 'awaiting'], [c.no, 'declined']].map(function (x) { return h('div', null, h('b', null, x[0]), h('span', null, x[1])); })),
        h('p', { class: 'muted small' }, 'Invitations sent: ' + sent + ' of ' + S.households.length + ' households.' + (gifts ? ' ' + App.plural(gifts, 'gift') + ', ' + App.plural(due, 'thank-you note') + ' to send.' : '')), replyLine(c)),
      search,
      h('div', { class: 'filters', role: 'group', 'aria-label': 'Show' }, FILTERS.map(function (f) { return h('button', { type: 'button', class: 'chip', 'aria-pressed': App.ui.filter === f[0] ? 'true' : 'false', 'data-key': 'gf-' + f[0], onclick: function () { App.ui.filter = f[0]; App.render(); } }, f[1]); })),
      results,
      h('section', { class: 'block folds' }, App.fold('guest-files', 'Paste or export a list', [
        h('div', { class: 'actions' }, btn('Paste a whole list', pasteForm, '', 'paste'), btn('Export guests to CSV', function () { App.exportCSV('guests'); }), btn('Export addresses to CSV', function () { App.exportCSV('addresses'); })),
        h('p', { class: 'muted small' }, 'The address file has one row for each household, ready for printing envelope labels.')]))
    ];
  }

  function replyLine(c) {
    var by = App.S.settings.replyBy, days = by && Calc.daysBetween(App.today(), by), late = by && days < 0 && c.awaiting > 0;
    return h('div', { class: 'block-head foot' }, h('span', { class: late ? 'over' : '' }, !by ? 'No reply-by date yet.' : 'Replies due ' + App.date(by) + (!c.awaiting ? '. Everyone has answered.' : days < 0 ? ', ' + App.plural(-days, 'day') + ' ago. ' + c.awaiting + ' still to chase.' : days === 0 ? ', today.' : ', in ' + App.plural(days, 'day') + '.')), btn(by ? 'Change' : 'Set date', replyForm, 'quiet', 'reply-by'));
  }
  function replyForm() {
    UI.form({ title: 'Reply-by date', fields: [{ key: 'replyBy', label: 'Ask for replies by', type: 'date', value: App.S.settings.replyBy, help: 'Pick a day before your caterer needs the final headcount. It shows on Home and in the calendar until everyone has answered.' }],
      onSubmit: function (v) { App.change(function (S) { S.settings.replyBy = v.replyBy; }, 'Saved'); } });
  }

  /* ---------- pasting a whole list ---------- */

  function fresh(text, skip) {
    var list = Calc.readHouseholds(text), r = skip ? Calc.leaveOut(list, App.S) : { list: list, known: 0 };
    r.guests = Calc.sum(r.list, function (x) { return x.people.length + x.plus; }); r.houses = r.list.filter(function (x) { return !x.into; }).length;
    r.what = [r.houses ? App.plural(r.houses, 'household') : '', r.guests ? App.plural(r.guests, 'guest') : ''].filter(Boolean).join(', ');
    return r;
  }
  function pasteForm() {
    UI.form({
      title: 'Paste a whole list', submit: 'Add them', focus: 'text', fields: [
        { key: 'how', type: 'note', label: 'One household on each line, with commas between names. Add “+1” or “+2” for guests without a name yet. To name the household, put it first with a colon, like “The Lees: Ana, Ben”.' },
        { key: 'text', label: 'Your list', type: 'textarea', rows: 7, caps: 'words', required: 'Paste or type at least one name.' }, { type: 'live' }, { key: 'skip', label: 'Leave out names already on my list', type: 'check', value: true }],
      live: function (v) {
        if (!v.text) return [];
        var r = fresh(v.text, v.skip), out = [(r.what ? r.what + ' to add.' : 'Nobody new to add.') + (r.known ? ' ' + App.plural(r.known, 'name') + ' already on your list.' : '')];
        r.list.slice(0, 4).forEach(function (x) { out.push(x.name + ': ' + (x.people.concat(x.plus ? App.plural(x.plus, 'plus-one') : []).join(', ') || 'no names yet')); });
        if (r.list.length > 4) out.push('and ' + (r.list.length - 4) + ' more');
        return out;
      },
      check: function (v) { return fresh(v.text, v.skip).list.length ? {} : { text: v.text ? 'Everyone here is already on your list.' : 'Paste or type at least one name.' }; },
      onSubmit: function (v) {
        var r = fresh(v.text, v.skip);
        App.change(function (S) {
          r.list.forEach(function (x) {
            var id = x.into || Store.uid();
            if (!x.into) S.households.push({ id: id, name: x.name, address: '', inviteSent: false, notes: '', gifts: [] });
            x.people.forEach(function (n) { S.guests.push(person(id, n)); });
            for (var i = 0; i < x.plus; i++) S.guests.push(person(id, '', true));
          });
        }, r.what + ' added', true);
      }
    });
  }

  function rsvpSelect(g) {
    var s = h('select', { class: 'mini ' + g.rsvp, 'aria-label': 'RSVP for ' + guestName(g), 'data-key': 'rsvp-' + g.id, onchange: function (e) { var v = e.target.value; App.change(function (S) { Calc.find(S.guests, g.id).rsvp = v; }); } },
      Object.keys(RSVP).map(function (k) { return h('option', { value: k }, RSVP[k]); }));
    s.value = g.rsvp;
    return s;
  }
  function personRow(g) {
    var note = [g.plusOne && g.name ? 'plus-one' : '', g.meal, g.allergies ? 'Allergies: ' + g.allergies : ''].filter(Boolean).join(' · ');
    return h('li', { class: 'row' }, h('button', { type: 'button', class: 'main', 'data-key': 'g-' + g.id, onclick: function () { personForm(g); } }, h('b', null, g.name || (g.plusOne ? 'Plus-one' : 'Name to come')), note ? h('span', null, note) : null), rsvpSelect(g));
  }
  // One word, or one short count, for how a whole household has answered.
  function replies(list) {
    var n = list.length, yes = list.filter(function (g) { return g.rsvp === 'yes'; }).length, no = list.filter(function (g) { return g.rsvp === 'no'; }).length;
    if (!n) return null;
    if (yes === n) return h('span', { class: 'tag yes' }, RSVP.yes);
    if (no === n) return h('span', { class: 'tag quiet' }, RSVP.no);
    return h('span', { class: 'tag quiet' }, yes + no === 0 ? RSVP.awaiting : yes + no === n ? yes + ' of ' + n + ' attending' : (yes + no) + ' of ' + n + ' replied');
  }
  // Name, count and reply. A tap opens the people, and searching for someone opens their household.
  function householdBlock(x) {
    var hh = x.house, due = hh.gifts.filter(function (g) { return !g.thanked; }).length, key = 'hh-' + hh.id, unanswered = x.all.filter(function (g) { return g.rsvp === 'awaiting'; }).length, who = unanswered === x.all.length ? 'All' : 'The rest', open = App.ui.open[key] === undefined ? x.named : App.ui.open[key];
    return h('section', { class: 'block cat' },
      h('button', { type: 'button', class: 'row', 'aria-expanded': open ? 'true' : 'false', 'data-key': key, onclick: function () { if (open === x.named) App.ui.open[key] = !open; else delete App.ui.open[key]; App.render(); } },
        h('span', { class: 'main' }, h('b', null, hh.name), h('span', null, x.found.length && !open ? x.found.map(guestName).join(', ') : x.all.length ? App.plural(x.all.length, 'guest') : 'No guests yet')), replies(x.all), UI.icon('chevron', 'chev')),
      open ? h('div', { class: 'inside' },
        x.people.length ? h('ul', { class: 'rows' }, x.people.map(personRow)) : h('p', { class: 'empty' }, x.all.length ? 'No one here matches.' : 'No guests in this household yet.'),
        x.all.length > 1 && unanswered ? h('div', { class: 'actions' }, btn(who + ' attending', function () { replyAll(hh, 'yes'); }, '', 'ya-' + hh.id), btn(who + ' declined', function () { replyAll(hh, 'no'); }, '', 'na-' + hh.id)) : null,
        h('p', { class: 'tags' }, h('span', { class: 'tag' }, hh.inviteSent ? 'Invite sent' : 'Invite not sent'), due ? h('span', { class: 'tag late' }, App.plural(due, 'thank-you') + ' due') : hh.gifts.length ? h('span', { class: 'tag' }, 'Thanked') : null),
        btn('Address, gifts and more', function () { householdSheet(hh.id); }, 'quiet', 'hs-' + hh.id)) : null);
  }

  // Replies mostly come in one card for the whole household. Anyone who has already answered keeps their answer.
  function replyAll(hh, rsvp) {
    App.change(function (S) { members(S, hh.id).forEach(function (g) { if (g.rsvp === 'awaiting') g.rsvp = rsvp; }); }, hh.name + ': ' + RSVP[rsvp].toLowerCase(), true);
  }

  function householdSheet(id) {
    UI.sheet(function () { var x = Calc.find(App.S.households, id); return x ? x.name : ''; }, function () {
      var S = App.S, x = Calc.find(S.households, id);
      if (!x) return null;
      return h('div', null,
        x.address ? h('p', { class: 'pre muted' }, x.address) : null, x.notes ? h('p', { class: 'pre small' }, x.notes) : null,
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: x.inviteSent, 'data-key': 'inv', onchange: function (e) { var on = e.target.checked; App.change(function (S) { Calc.find(S.households, id).inviteSent = on; }); } }), h('span', null, 'Invitation sent')),
        h('h3', { class: 'section-title' }, 'Guests'), h('ul', { class: 'rows' }, members(S, id).map(personRow)),
        h('div', { class: 'actions' }, btn('Add guest', function () { personForm(null, id); }, '', 'hh-add'), btn('Add plus-one', function () { App.change(function (S) { S.guests.push(person(id, '', true)); }, 'Plus-one added', true); }, '', 'hh-plus')),
        h('h3', { class: 'section-title' }, 'Gifts and thank-you notes'),
        x.gifts.length ? h('ul', { class: 'rows' }, x.gifts.map(function (g) {
          return h('li', { class: 'row' }, h('button', { type: 'button', class: 'main', 'data-key': 'gift-' + g.id, onclick: function () { giftForm(id, g); } }, h('b', null, g.what)),
            h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: g.thanked, 'data-key': 'th-' + g.id, onchange: function (e) { var on = e.target.checked; App.change(function (S) { Calc.find(Calc.find(S.households, id).gifts, g.id).thanked = on; }); } }), h('span', null, 'Thanked')));
        })) : h('p', { class: 'empty' }, 'No gifts recorded.'),
        h('div', { class: 'actions' }, btn('Add gift', function () { giftForm(id, null); }, '', 'hh-gift'), btn('Edit household', function () { householdForm(x); }, 'primary', 'hh-edit')));
    });
  }

  App.householdSheet = householdSheet;

  function person(householdId, name, plusOne) { return { id: Store.uid(), householdId: householdId, name: name, plusOne: !!plusOne, rsvp: 'awaiting', meal: '', allergies: '', tableId: null }; }

  function householdForm(x) {
    UI.form({
      title: x ? 'Edit household' : 'Add a household', focus: x ? null : 'name', more: 'Invitation, mailing address, notes',
      fields: [
        { key: 'name', label: 'Household name', value: x ? x.name : '', required: true, caps: 'words' }
      ].concat(x ? [] : [
        { key: 'people', label: 'Guests, one name per line', type: 'textarea', rows: 4, caps: 'words' }, { key: 'plus', label: 'Add a plus-one', type: 'check' }
      ], [
        { key: 'inviteSent', more: !x, label: 'Invitation sent', type: 'check', value: x && x.inviteSent }, { key: 'address', more: !x, label: 'Mailing address', type: 'textarea', rows: 3, value: x ? x.address : '' }, { key: 'notes', more: !x, label: 'Notes', type: 'textarea', rows: 2, value: x ? x.notes : '' }
      ]),
      onSubmit: function (v) {
        App.change(function (S) {
          if (x) return Object.assign(Calc.find(S.households, x.id), v);
          var id = Store.uid();
          S.households.push({ id: id, name: v.name, address: v.address, inviteSent: v.inviteSent, notes: v.notes, gifts: [] });
          v.people.split('\n').map(function (n) { return n.trim(); }).filter(Boolean).forEach(function (n) { S.guests.push(person(id, n)); });
          if (v.plus) S.guests.push(person(id, '', true));
        }, 'Household saved');
      },
      remove: x ? { run: function (close) {
        var n = members(App.S, x.id).length;
        function go() { close(); App.change(function (S) { App.remove(S.households, x.id); S.guests = S.guests.filter(function (g) { return g.householdId !== x.id; }); }, x.name + ' deleted', true); }
        if (n) UI.ask({ title: 'Delete ' + x.name + '?', body: 'This also deletes its ' + App.plural(n, 'guest') + ' and gift records.', yes: 'Delete', danger: true, run: go }); else go();
      } } : null
    });
  }

  function personForm(g, householdId) {
    var S = App.S, x = g || person(householdId, '', false);
    UI.form({
      title: g ? guestName(g) : 'Add a guest', focus: g ? null : 'name',
      fields: [
        { key: 'name', label: 'Name', value: x.name, caps: 'words', help: x.plusOne ? 'Leave blank until you know who is coming.' : null }, { key: 'plusOne', label: 'This is a plus-one', type: 'check', value: x.plusOne },
        { key: 'rsvp', label: 'RSVP', type: 'select', value: x.rsvp, options: Object.keys(RSVP).map(function (k) { return { value: k, label: RSVP[k] }; }) },
        { key: 'meal', label: 'Meal choice', type: 'select', value: x.meal, options: [{ value: '', label: 'Not chosen' }].concat(mealList().map(function (m) { return { value: m, label: m }; }), [{ value: '+new', label: 'Add a meal choice' }]) },
        { key: 'newMeal', label: 'New meal choice', caps: 'sentences', show: function (v) { return v.meal === '+new'; } },
        { key: 'allergies', label: 'Allergies and diet', value: x.allergies, caps: 'sentences' },
        { key: 'tableId', label: 'Table', type: 'select', value: x.tableId || '', options: [{ value: '', label: 'Not seated' }].concat(S.tables.map(function (t) { return { value: t.id, label: t.name }; })), show: function (v) { return S.tables.length > 0 && v.rsvp !== 'no'; } }
      ],
      check: function (v) {
        var e = {};
        if (v.meal === '+new' && !v.newMeal) e.newMeal = 'Enter the meal choice.';
        if (!v.name && !v.plusOne) e.name = 'Enter a name, or mark this as a plus-one.';
        return e;
      },
      onSubmit: function (v) {
        App.change(function (S) {
          var meal = v.meal === '+new' ? v.newMeal : v.meal;
          if (meal && S.settings.meals.indexOf(meal) < 0) S.settings.meals.push(meal);
          var next = { name: v.name, plusOne: v.plusOne, rsvp: v.rsvp, meal: meal, allergies: v.allergies, tableId: v.tableId || null };
          if (g) Object.assign(Calc.find(S.guests, g.id), next); else S.guests.push(Object.assign(x, next));
        }, 'Guest saved');
      },
      remove: g ? { run: function (close) { close(); App.change(function (S) { App.remove(S.guests, g.id); }, guestName(g) + ' removed', true); } } : null
    });
  }

  function giftForm(householdId, g) {
    var listed = App.S.registry, picked = function (v) { return listed.length > 0 && !!v.registryId; };
    UI.form({
      title: g ? 'Edit gift' : 'Add a gift', focus: g ? null : 'what',
      fields: [
        { key: 'registryId', label: 'From the registry', type: 'select', value: g && g.registryId || '', options: [{ value: '', label: 'Not a registry gift' }].concat(listed.map(function (r) { return { value: r.id, label: r.name }; })), show: function () { return listed.length > 0; } },
        { key: 'what', label: 'Gift', value: g ? g.what : '', required: true, caps: 'sentences' }, { key: 'qty', label: 'How many', type: 'count', value: g ? g.qty : 1, show: picked }, { key: 'thanked', label: 'Thank-you note sent', type: 'check', value: g && g.thanked }],
      onChange: function (key, v, set) { if (key === 'registryId' && v.registryId && !v.what) set('what', Calc.nameOf(listed, v.registryId)); },
      check: function (v) { return picked(v) && !v.qty ? { qty: 'Enter 1 or more.' } : {}; },
      onSubmit: function (v) { v.registryId = v.registryId || null; v.qty = v.registryId ? v.qty : 1; App.change(function (S) { var l = Calc.find(S.households, householdId).gifts; if (g) Object.assign(Calc.find(l, g.id), v); else l.push(Object.assign({ id: Store.uid() }, v)); }); },
      remove: g ? { run: function (close) { close(); App.change(function (S) { App.remove(Calc.find(S.households, householdId).gifts, g.id); }, 'Gift deleted', true); } } : null
    });
  }

  App.giftForm = giftForm;

  function mealList() {
    var out = App.S.settings.meals.slice();
    App.S.guests.forEach(function (g) { if (g.meal && out.indexOf(g.meal) < 0) out.push(g.meal); });
    return out;
  }

  function mealsView() {
    var S = App.S, yes = S.guests.filter(function (g) { return g.rsvp === 'yes'; }), diet = S.guests.filter(function (g) { return g.allergies && g.rsvp !== 'no'; });
    var none = yes.filter(function (g) { return !g.meal; }).length;
    return [
      h('section', { class: 'block' }, h('h2', null, 'Meals for confirmed guests'), App.ledger(mealList().map(function (m) { return [m, yes.filter(function (g) { return g.meal === m; }).length]; }).concat([['Not chosen yet', none], ['Confirmed guests', yes.length, 'total']]))),
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Meal choices'), btn('Add', function () { mealForm(null); }, 'quiet', 'meal-add')),
        mealList().length ? h('ul', { class: 'rows' }, mealList().map(function (m) { return h('li', null, h('button', { type: 'button', class: 'row', onclick: function () { mealForm(m); } }, h('span', { class: 'main' }, h('b', null, m)), h('span', { class: 'end muted' }, 'Edit'))); })) : h('p', { class: 'empty' }, 'Add the choices your caterer offers.')),
      h('section', { class: 'block' }, h('h2', null, 'Allergies and diet'), diet.length ? h('ul', { class: 'rows' }, diet.map(function (g) {
        return h('li', null, h('button', { type: 'button', class: 'row', onclick: function () { personForm(g); } }, h('span', { class: 'main' }, h('b', null, guestName(g)), h('span', null, g.allergies)), h('span', { class: 'end muted small' }, g.tableId ? Calc.nameOf(S.tables, g.tableId) : 'Not seated')));
      })) : h('p', { class: 'empty' }, 'None recorded.')),
      S.guests.length ? h('section', { class: 'block' }, h('h2', null, 'For your caterer'), h('p', { class: 'muted small' }, 'The headcount, meal counts, allergies and meals at each table. It gives names only for allergies.'),
        h('div', { class: 'actions' }, App.shareBtn('the summary', 'Meals and allergies', App.mealsText, 'meal-share'), btn('Print', function () { App.print('meals'); }, '', 'meal-print'), btn('Save as a page', function () { App.savePaper('meals'); }, '', 'meal-page'))) : null
    ];
  }

  function mealFacts() {
    var S = App.S, c = Calc.guestCounts(S), yes = S.guests.filter(function (g) { return g.rsvp === 'yes'; }), names = mealList();
    function count(list) { return names.concat('').map(function (m) { return [m || 'Not chosen yet', list.filter(function (g) { return g.meal === m; }).length]; }).filter(function (x) { return x[1]; }); }
    return { counts: c, meals: count(yes), sub: [S.settings.names, S.settings.weddingDate ? App.longDate(S.settings.weddingDate) : ''].filter(Boolean).join(' · '),
      diet: S.guests.filter(function (g) { return g.allergies && g.rsvp !== 'no'; }).map(function (g) { return [guestName(g) + (g.rsvp === 'awaiting' ? ' (not confirmed)' : ''), g.allergies, Calc.nameOf(S.tables, g.tableId) || 'Not seated']; }),
      tables: S.tables.map(function (t) { var l = yes.filter(function (g) { return g.tableId === t.id; }); return [t.name, l.length, count(l).map(function (x) { return x[1] + ' ' + x[0]; }).join(', ')]; }).filter(function (t) { return t[1]; }) };
  }
  App.mealsText = function () {
    var f = mealFacts();
    return ['Meals and allergies', f.sub].filter(Boolean).join('\n') + '\n\nConfirmed guests: ' + f.counts.yes + '\nStill waiting to hear from: ' + f.counts.awaiting + '\n' +
      (f.meals.length ? '\nMEALS\n' + f.meals.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n') + '\n' : '') + '\nALLERGIES AND DIET\n' + (f.diet.length ? f.diet.map(function (x) { return x[0] + ': ' + x[1] + ' [' + x[2] + ']'; }).join('\n') : 'None recorded.') + '\n' +
      (f.tables.length ? '\nBY TABLE\n' + f.tables.map(function (x) { return x[0] + ': ' + App.plural(x[1], 'guest') + ' (' + x[2] + ')'; }).join('\n') + '\n' : '') + '\nAs of ' + App.date(App.today()) + '\n';
  };
  App.papers.meals = App.papers.guests = function () {
    var f = mealFacts();
    return { title: 'Meals and allergies', file: 'meals-and-allergies', nodes: [h('h1', null, 'Meals and allergies'), h('p', null, [f.sub, 'As of ' + App.date(App.today())].filter(Boolean).join(' · ')),
      App.paperTable(['Meal', 'Confirmed guests'], f.meals.concat({ sum: ['Total confirmed', f.counts.yes] }), [1]), h('p', null, 'Still waiting to hear from ' + f.counts.awaiting + '.'),
      h('h2', null, 'Allergies and diet'), f.diet.length ? App.paperTable(['Guest', 'Allergy or diet', 'Table'], f.diet) : h('p', null, 'None recorded.'), f.tables.length ? [h('h2', null, 'By table'), App.paperTable(['Table', 'Guests', 'Meals'], f.tables)] : null] };
  };
  function mealForm(m) {
    UI.form({
      title: m ? 'Edit meal choice' : 'Add a meal choice', focus: 'name', fields: [{ key: 'name', label: 'Meal choice', value: m || '', required: true, caps: 'sentences', help: m ? 'Renaming updates every guest who chose it.' : null }],
      check: function (v) { return v.name !== m && mealList().indexOf(v.name) >= 0 ? { name: 'That choice is already on the list.' } : {}; },
      onSubmit: function (v) {
        App.change(function (S) {
          var l = S.settings.meals, i = l.indexOf(m);
          if (i >= 0) l[i] = v.name; else l.push(v.name);
          if (m) S.guests.forEach(function (g) { if (g.meal === m) g.meal = v.name; });
        });
      },
      remove: m ? { run: function (close) { close(); App.change(function (S) { S.settings.meals = S.settings.meals.filter(function (x) { return x !== m; }); S.guests.forEach(function (g) { if (g.meal === m) g.meal = ''; }); }, m + ' deleted', true); } } : null
    });
  }

  /* ---------- cost per guest ---------- */

  function countSource(hc) {
    return { planned: 'your planned number', confirmed: 'confirmed guests only', notDeclined: 'everyone who has not declined', 'planned-empty': 'your planned number, until guests are added' }[hc.source];
  }

  App.headcountForm = function () {
    var S = App.S, c = Calc.guestCounts(S);
    UI.form({
      title: 'Guest count for costs',
      fields: [
        { key: 'plannedGuests', label: 'Planned guest count', type: 'count', value: S.settings.plannedGuests, help: 'Sets the plan. It stays put, so you can see what a bigger or smaller list does to the cost.' },
        { key: 'mode', label: 'Today’s headcount', type: 'select', value: S.settings.headcountMode, help: 'Per-guest quotes are multiplied by this. Switch to the guest list once it is complete.', options: [
          { value: 'planned', label: 'My planned number' }, { value: 'notDeclined', label: 'Guest list: not declined (' + (c.yes + c.awaiting) + ')' }, { value: 'confirmed', label: 'Guest list: confirmed only (' + c.yes + ')' }] }
      ],
      onSubmit: function (v) { App.ui.whatIf = null; App.change(function (S) { S.settings.plannedGuests = v.plannedGuests; S.settings.headcountMode = v.mode; }, 'Guest count saved'); }
    });
  };

  function costView() {
    var S = App.S, hc = Calc.headcount(S), n = hc.count, g = Calc.guestCost(S), now = Calc.costAt(S, n), out = h('div', null);
    var guess = App.ui.whatIf === null ? n : App.ui.whatIf, low = Math.max(0, Math.min(n, guess) - 50), high = Math.max(n, guess) + 50;

    function each(total, count) { var a = Calc.averagePerGuest(total, count); return a === null ? '–' : money(a); }
    function draw(count) {
      var total = Calc.costAt(S, count), diff = total - now;
      out.replaceChildren();
      UI.add(out, [App.ledger([
        ['If ' + App.plural(count, 'guest') + ' come', money(total), 'total'],
        [diff === 0 ? 'Same as today' : diff > 0 ? 'More than today' : 'Less than today', money(Math.abs(diff))], ['Average for each guest', each(total, count)]])]);
    }
    draw(guess);
    var label = h('output', null, String(guess));
    var slider = h('input', { type: 'range', min: String(low), max: String(high), step: '1', 'aria-label': 'Number of guests', 'data-key': 'whatif', oninput: function (e) { App.ui.whatIf = Number(e.target.value); label.textContent = e.target.value; draw(App.ui.whatIf); } });
    slider.value = String(guess);
    var steps = [-20, -10, 0, 10, 20].map(function (d) { return n + d; }).filter(function (x) { return x >= 0; });

    var listed = Calc.guestCounts(S), onList = listed.yes + listed.awaiting;
    return [
      hc.source === 'planned' && onList > 0 && onList !== n ? h('div', { class: 'notice' }, h('p', null, 'Your guest list has ' + App.plural(onList, 'person', 'people') + ' who ' + (onList === 1 ? 'has' : 'have') + ' not declined. Costs still use your planned ' + n + '. When the list is complete, switch to it.'), h('div', { class: 'actions' }, btn('Use the guest list', function () { App.ui.whatIf = null; App.change(function (S) { S.settings.headcountMode = 'notDeclined'; }, 'Costs now follow the guest list', true); }, '', 'use-list'))) : null,
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Today’s headcount: ' + n), btn('Change', App.headcountForm, 'quiet', 'hc')), h('p', { class: 'muted small' }, 'Counting ' + countSource(hc) + '.'),
        App.ledger([
          ['Costs that stay the same', money(g.fixed)], [h('span', null, 'Costs per guest', h('small', null, money(g.perGuest) + ' × ' + n)), money(g.perGuest * n)], ['Expected cost', money(now), 'total'],
          [h('span', null, 'Average for each guest', h('small', null, 'everything divided by ' + n + ', rounded')), each(now, n), 'gap'], ['Cost of one more guest', money(g.perGuest)]]),
        h('p', { class: 'muted small' }, 'Contingency is not included. Items with a final bill count as fixed.')),
      g.perGuest === 0 ? h('div', { class: 'notice' }, h('p', null, 'Nothing is priced per guest yet, so the total does not move with the headcount. In Budget, set items such as catering to “Per guest”.')) : null,
      h('section', { class: 'block' }, h('h2', null, 'What if the headcount changes?'), h('div', { class: 'block-head' }, h('span', { class: 'muted' }, 'Guests'), h('b', { class: 'num' }, label)), slider, out),
      h('section', { class: 'block' }, h('h2', null, 'Side by side'), h('div', { class: 'scroller', tabindex: '0', role: 'region', 'aria-label': 'Cost by headcount' }, h('table', null,
        h('thead', null, h('tr', null, ['Guests', 'Total', 'Change', 'Each'].map(function (x) { return h('th', { scope: 'col' }, x); }))),
        h('tbody', null, steps.map(function (x) { var t = Calc.costAt(S, x); return h('tr', null, h('th', { scope: 'row' }, x + (x === n ? ' (today)' : '')), h('td', null, money(t)), h('td', null, t === now ? '–' : (t > now ? '+' : '') + money(t - now)), h('td', null, each(t, x))); })))))
    ];
  }

  /* ================= Seating ================= */

  App.views.seating = function () {
    var S = App.S, coming = S.guests.filter(function (g) { return g.rsvp !== 'no'; }), loose = coming.filter(function (g) { return !g.tableId; }), picked = App.ui.picked;
    Object.keys(picked).forEach(function (id) { if (!coming.some(function (g) { return g.id === id; })) delete picked[id]; });
    var n = Object.keys(picked).length;
    function chip(g) {
      return h('button', { type: 'button', class: 'chip', 'aria-pressed': picked[g.id] ? 'true' : 'false', 'data-key': 'seat-' + g.id, onclick: function () { if (picked[g.id]) delete picked[g.id]; else picked[g.id] = true; App.render(); } }, guestName(g), g.rsvp === 'awaiting' ? h('small', null, '(awaiting)') : null);
    }
    function byHousehold(list) {
      return S.households.map(function (x) {
        var l = list.filter(function (g) { return g.householdId === x.id; });
        if (!l.length) return null;
        return h('div', { class: 'stack' }, h('div', { class: 'block-head' }, h('h3', null, x.name), l.length > 1 ? btn('Select all', function () { l.forEach(function (g) { picked[g.id] = true; }); App.render(); }, 'quiet', 'all-' + x.id) : null), h('div', { class: 'chips' }, l.map(chip)));
      });
    }
    return {
      title: 'Seating', action: btn('Add table', function () { tableForm(null); }, 'primary', 'add-table'),
      body: [
        h('p', { class: 'muted' }, !S.guests.length ? 'Add guests first, then seat them here.' : (coming.length - loose.length) + ' of ' + coming.length + ' guests seated. Tap guests to select them, then move them together. Declined guests are left out.'),
        S.tables.map(function (t) {
          var l = coming.filter(function (g) { return g.tableId === t.id; }), over = t.seats !== null && l.length > t.seats;
          return h('section', { class: 'block' }, h('div', { class: 'block-head at-table' }, root.Scenes.table(l.length, t.seats), h('h2', null, t.name), btn('Edit', function () { tableForm(t); }, 'quiet', 'table-' + t.id)),
            h('p', null, h('span', { class: 'tag' + (over ? ' late' : '') }, t.seats === null ? App.plural(l.length, 'guest') : l.length + ' of ' + t.seats + ' seats' + (over ? ', ' + (l.length - t.seats) + ' too many' : ''))),
            l.length ? h('div', { class: 'chips seats' }, l.map(chip)) : h('p', { class: 'empty' }, 'Empty.'));
        }),
        loose.length ? h('section', { class: 'block stack' }, h('h2', null, 'Not seated (' + loose.length + ')'), byHousehold(loose)) : null,
        S.tables.length && coming.length > loose.length ? [h('div', { class: 'actions' }, App.shareBtn('the plan', 'Seating plan', App.seatingText, 'seat-share'), btn('Print', function () { App.print('seating'); }, '', 'seat-print'), btn('Save as a page', function () { App.savePaper('seating'); }, '', 'seat-page')), h('p', { class: 'muted small' }, 'Lists every table, then everyone from A to Z with their table, for place cards or the person at the door.')] : null,
        n ? h('div', { class: 'pickbar' }, h('span', null, n + ' selected'), h('span', { class: 'chips' }, btn('Clear', function () { App.ui.picked = {}; App.render(); }, 'quiet'), btn('Move to…', moveSheet, '', 'move'))) : null
      ]
    };
  };

  function seatFacts() {
    var S = App.S, set = S.settings, coming = S.guests.filter(function (g) { return g.rsvp !== 'no'; });
    var names = coming.filter(function (g) { return g.tableId; }).map(function (g) { return [guestName(g), Calc.nameOf(S.tables, g.tableId)]; }).sort(function (a, b) { return a[0].localeCompare(b[0]); });
    return { sub: [set.names, set.weddingDate ? App.longDate(set.weddingDate) : ''].filter(Boolean).join(' · '), names: names, loose: coming.length - names.length,
      tables: S.tables.map(function (t) { var l = coming.filter(function (g) { return g.tableId === t.id; }).map(guestName); return [t.name, l.length, l.join(', ')]; }).filter(function (t) { return t[1]; }) };
  }
  App.seatingText = function () {
    var f = seatFacts();
    return ['Seating plan', f.sub].filter(Boolean).join('\n') + '\n\n' + f.tables.map(function (t) { return t[0] + ' (' + t[1] + ')\n' + t[2] + '\n'; }).join('\n') + '\nA TO Z\n' + f.names.map(function (n) { return n[0] + ': ' + n[1]; }).join('\n') + '\n' + (f.loose ? '\nNot seated yet: ' + f.loose + '\n' : '');
  };
  App.papers.seating = function () {
    var f = seatFacts();
    return { title: 'Seating plan', file: 'seating-plan', nodes: [h('h1', null, 'Seating plan'), h('p', null, f.sub), App.paperTable(['Table', 'Guests', 'Who'], f.tables), h('h2', null, 'Everyone from A to Z'), App.paperTable(['Name', 'Table'], f.names), f.loose ? h('p', null, 'Not seated yet: ' + f.loose) : null] };
  };

  function moveSheet() {
    var ids = Object.keys(App.ui.picked);
    var s = UI.sheet('Move ' + App.plural(ids.length, 'guest'), function () {
      var S = App.S;
      function go(tableId, name) { return function () { App.ui.picked = {}; s.close(); App.change(function (S) { S.guests.forEach(function (g) { if (ids.indexOf(g.id) >= 0) g.tableId = tableId; }); }, App.plural(ids.length, 'guest') + (tableId ? ' moved to ' + name : ' unseated'), true); }; }
      return h('div', null, S.tables.length ? null : h('p', { class: 'empty' }, 'Add a table first.'), h('ul', { class: 'rows' }, S.tables.map(function (t) {
        var n = S.guests.filter(function (g) { return g.tableId === t.id && g.rsvp !== 'no'; }).length;
        return h('li', null, h('button', { type: 'button', class: 'row', onclick: go(t.id, t.name) }, h('span', { class: 'main' }, h('b', null, t.name)), h('span', { class: 'end muted' }, t.seats === null ? App.plural(n, 'guest') : n + ' of ' + t.seats + ' seats')));
      }), h('li', null, h('button', { type: 'button', class: 'row', onclick: go(null) }, h('span', { class: 'main' }, h('b', null, 'Not seated'))))));
    });
  }

  function tableForm(t) {
    var S = App.S, prev = S.tables[S.tables.length - 1], taken = S.tables.map(function (x) { return x.name; }), n = taken.length + 1;
    while (taken.indexOf('Table ' + n) >= 0) n++;
    UI.form({
      title: t ? 'Edit table' : 'Add tables',
      fields: [{ key: 'name', label: 'Name', value: t ? t.name : 'Table ' + n, required: true, caps: 'words' }, { key: 'seats', label: 'Seats', type: 'count', value: t ? t.seats : prev ? prev.seats : null, help: 'Leave blank for no limit.' },
        { key: 'many', label: 'How many tables like this', type: 'count', value: 1, show: function () { return !t; } }, { type: 'live' }],
      live: function (v) { if (t || !(v.many > 1 && v.many <= 60) || !v.name) return []; var l = Calc.tableNames(v.name, v.many, taken); return ['Adds ' + l[0] + ' to ' + l[l.length - 1] + '.']; },
      check: function (v) { return !t && !(v.many >= 1 && v.many <= 60) ? { many: 'Enter a number from 1 to 60.' } : {}; },
      onSubmit: function (v) {
        if (t) return App.change(function (S) { Object.assign(Calc.find(S.tables, t.id), { name: v.name, seats: v.seats }); }, 'Table saved');
        App.change(function (S) { Calc.tableNames(v.name, v.many, taken).forEach(function (name) { S.tables.push({ id: Store.uid(), name: name, seats: v.seats }); }); }, v.many === 1 ? 'Table saved' : v.many + ' tables added', v.many > 1);
      },
      remove: t ? { run: function (close) { close(); App.change(function (S) { App.remove(S.tables, t.id); S.guests.forEach(function (g) { if (g.tableId === t.id) g.tableId = null; }); }, t.name + ' deleted. Its guests are not seated now.', true); } } : null
    });
  }
})(window);
