/* views-money.js — Budget, Payments and Vendors. All sums come from calc.js. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money;

  /* ================= Budget ================= */

  App.views.budget = function (part) {
    var S = App.S, b = Calc.budget(S);
    if (part !== 'table' && part !== 'payers') part = '';
    var body = [App.seg('budget', part, [['', 'Categories'], ['table', 'Full table'], ['payers', 'Who pays']])];
    if (part === 'payers') body = body.concat(payersView(b));
    else if (part === 'table') body = body.concat(tableView(b));
    else body = body.concat(categoriesView(b));
    return { title: 'Budget', body: body, action: btn('Add item', function () { App.itemForm(null); }, 'primary', 'add-item') };
  };

  function contingencyName() {
    var c = App.S.settings.contingency;
    return 'Contingency' + (c.mode === 'percent' && c.value ? ' (' + Calc.formatPercent(c.value) + ' of planned)' : '');
  }

  function totalsBlock(b) {
    var t = b.total, ct = b.contingency;
    return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Totals'), btn('Set contingency', contingencyForm, 'quiet', 'contingency')),
      App.ledger([
        ['Planned items', money(b.items.planned)],
        [contingencyName(), money(ct.amount)],
        ['Total budget', money(t.planned), 'total'],
        ['Expected cost', money(t.expected), 'gap'],
        [t.difference < 0 ? 'Over budget' : 'Left in the budget', money(t.difference), '', t.difference < 0 ? 'over' : ''],
        ['Paid so far', money(t.paid), 'gap'],
        [t.owed < 0 ? 'Paid more than expected cost' : 'Still owed', money(t.owed), '', t.owed < 0 ? 'over' : '']
      ]),
      ct.overrun > 0 ? h('p', { class: 'small' }, 'Items are ' + money(ct.overrun) + ' over plan in total. ' +
        (ct.overrun <= ct.amount ? 'The contingency covers it, with ' + money(ct.left) + ' left.' : ct.amount ? 'That uses all of the contingency and goes ' + money(ct.overrun - ct.amount) + ' past it.' : 'There is no contingency set to cover it.')) : null);
  }

  function warnings(b) {
    var list = [], S = App.S;
    if (S.items.some(function (i) { return i.basis === 'guest' && i.planned !== null; }) && S.settings.plannedGuests === null) {
      list.push(h('div', { class: 'notice strong' }, h('p', null, 'Some items are priced per guest, but there is no planned guest count yet. Their plan counts as zero until you set one.'), h('div', { class: 'actions' }, btn('Set planned guest count', App.headcountForm))));
    }
    var over = b.rows.filter(function (r) { return r.fig.unscheduled < 0; });
    if (over.length) {
      list.push(h('div', { class: 'notice strong' }, h('p', null, 'Payments add up to more than the expected cost for: ' + over.map(function (r) { return r.item.name + ' (by ' + money(-r.fig.unscheduled) + ')'; }).join(', ') + '. Check the quote or the final bill.')));
    }
    return list;
  }

  function categoriesView(b) {
    var used = b.categories.filter(function (c) { return c.rows.length; }), unused = b.categories.filter(function (c) { return !c.rows.length; });
    return warnings(b).concat([
      totalsBlock(b),
      used.length ? h('h2', { class: 'section-title' }, 'Categories') : null,
      used.map(categoryBlock),
      h('h2', { class: 'section-title' }, used.length ? 'Not used yet' : 'Start with a category'),
      used.length ? null : h('p', { class: 'muted' }, 'Tap one to add its first item. Every amount starts blank.'),
      h('div', { class: 'chips' }, unused.map(function (c) { return h('button', { type: 'button', class: 'chip', 'data-key': 'cat-' + c.category.id, onclick: function () { App.itemForm(null, c.category.id); } }, c.category.name); })),
      h('div', { class: 'actions' }, btn('Edit categories', editCategories, '', 'edit-cats'), exportBtn()),
      checksBlock(b), termsBlock()
    ]);
  }

  function exportBtn() { return btn('Export budget to CSV', function () { App.exportCSV('budget'); }, '', 'csv-budget'); }
  App.exportCSV = function (kind) {
    var make = { budget: Calc.budgetCSV, payments: Calc.paymentsCSV, guests: Calc.guestsCSV, honeymoon: Calc.honeymoonCSV, tips: Calc.tipsCSV, 'paid-back': Calc.sharedCSV };
    var text = make[kind](App.S, App.today());
    UI.saveFile('wedding-' + kind + '-' + App.today() + '.csv', 'text/csv', text).then(function (r) { if (r === 'downloaded') UI.toast('CSV file created. It opens in Excel.'); });
  };

  function figures(f, withNotes) {
    return h('dl', { class: 'figs' },
      App.fig('Planned', money(f.planned)),
      App.fig('Quoted', f.quoted === null ? '–' : money(f.quoted), withNotes && f.items > 1 ? f.quotedItems + ' of ' + f.items + ' quoted' : null),
      App.fig('Actual', f.actual === null ? '–' : money(f.actual), withNotes && f.items > 1 ? f.actualItems + ' of ' + f.items + ' final' : null),
      App.fig('Paid', money(f.paid)),
      App.fig('Still owed', money(f.owed), f.owed < 0 ? 'overpaid' : null, f.owed < 0 ? 'over' : ''),
      App.fig('Difference', money(f.difference), App.difference(f.difference), f.difference < 0 ? 'over' : ''));
  }

  function categoryBlock(c) {
    var t = c.totals, id = c.category.id, open = !!App.ui.open[id];
    var shown = Object.assign({}, t, { quoted: t.quotedItems ? t.quoted : null, actual: t.actualItems ? t.actual : null });
    return h('section', { class: 'block cat' },
      h('button', { type: 'button', class: 'row', 'aria-expanded': open ? 'true' : 'false', 'data-key': 'cat-' + id, onclick: function () { App.ui.open[id] = !open; App.render(); } },
        UI.icon('chevron', 'chev'), h('span', { class: 'main' }, h('b', null, c.category.name), h('span', null, App.plural(t.items, 'item'))),
        h('span', { class: 'end num' }, money(t.expected), h('span', { class: t.difference < 0 ? 'over' : '' }, t.difference === 0 ? (t.expected ? 'on plan' : 'no cost yet') : money(t.difference) + (t.difference < 0 ? ' over' : ' under')))),
      open ? h('div', { class: 'inside' }, figures(shown, true),
        h('ul', { class: 'rows' }, c.rows.map(function (r) { return h('li', null, itemRow(r)); })),
        btn('Add item to ' + c.category.name, function () { App.itemForm(null, id); }, 'quiet', 'add-' + id)) : null);
  }

  function itemRow(r) {
    var S = App.S, f = r.fig, v = Calc.nameOf(S.vendors, r.item.vendorId);
    var note = [v, r.item.basis === 'guest' ? 'per guest' : '', f.basis === 'none' ? 'no amounts yet' : f.basis === 'actual' ? 'final bill' : f.basis === 'quoted' ? 'quoted' : 'planned only'].filter(Boolean).join(' · ');
    return h('button', { type: 'button', class: 'row', 'data-key': 'item-' + r.item.id, onclick: function () { App.itemSheet(r.item.id); } },
      h('span', { class: 'main' }, h('b', null, r.item.name), h('span', null, note)),
      h('span', { class: 'end num' }, money(f.expected), h('span', { class: f.owed < 0 ? 'over' : '' }, f.owed === 0 && f.paid > 0 ? 'paid in full' : money(f.owed) + ' owed')));
  }

  function tableView(b) {
    var used = b.categories.filter(function (c) { return c.rows.length; }), t = b.total, ct = b.contingency.amount;
    function cell(v, cls) { return h('td', { class: cls || '' }, v); }
    function diff(v) { return cell(money(v), v < 0 ? 'over' : ''); }
    return warnings(b).concat([
      h('section', { class: 'block' }, h('p', { class: 'muted small' }, 'Scroll sideways for every column. Parentheses mean over plan or overpaid.'),
        h('div', { class: 'scroller', tabindex: '0', role: 'region', 'aria-label': 'Budget table' }, h('table', { class: 'pin' },
          h('thead', null, h('tr', null, ['Category', 'Planned', 'Quoted', 'Actual', 'Expected', 'Paid', 'Still owed', 'Difference'].map(function (x) { return h('th', { scope: 'col' }, x); }))),
          h('tbody', null, used.map(function (c) {
            var x = c.totals;
            return h('tr', null, h('th', { scope: 'row' }, c.category.name), cell(money(x.planned)), cell(x.quotedItems ? money(x.quoted) : '–'), cell(x.actualItems ? money(x.actual) : '–'), cell(money(x.expected)), cell(money(x.paid)), diff(x.owed), diff(x.difference));
          }), h('tr', null, h('th', { scope: 'row' }, 'Contingency'), cell(money(ct)), cell('–'), cell('–'), cell(money(0)), cell(money(0)), cell(money(0)), diff(ct))),
          h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), cell(money(t.planned)), cell(money(t.quoted)), cell(money(t.actual)), cell(money(t.expected)), cell(money(t.paid)), diff(t.owed), diff(t.difference))))),
        h('div', { class: 'actions' }, exportBtn())),
      h('section', { class: 'block' }, h('h2', null, 'How firm the expected cost is'), App.ledger([
        ['From final bills', money(b.basis.actual)], ['From quotes', money(b.basis.quoted)], ['From your plan only', money(b.basis.planned)], ['Expected cost', money(t.expected), 'total']])),
      checksBlock(b), termsBlock()
    ]);
  }

  function checksBlock(b) {
    var good = b.checks.filter(function (c) { return c.ok; }).length, all = good === b.checks.length;
    return h('section', { class: 'block' }, h('details', { class: 'more', open: !all }, h('summary', null, all ? 'All ' + good + ' cross-checks agree' : (b.checks.length - good) + ' cross-checks do not agree'),
      h('p', { class: 'muted small' }, 'Each line works out one number two separate ways. They should always match.'),
      h('ul', { class: 'rows' }, b.checks.map(function (c) {
        return h('li', { class: 'row' }, h('span', { class: 'main' }, h('b', null, c.name), h('span', { class: 'num' }, money(c.left) + (c.ok ? ' = ' : ' is not ') + money(c.right))), h('span', { class: 'tag' + (c.ok ? '' : ' late') }, c.ok ? 'Agrees' : 'Check'));
      }))));
  }

  function termsBlock() {
    var T = [
      ['Planned', 'What you mean to spend. Per-guest items use your planned guest count, so the plan does not move by itself.'],
      ['Quoted', 'What the vendor quoted. Per-guest quotes use today’s headcount.'],
      ['Actual', 'The final bill, as a total. Once it is in, it replaces the quote and no longer moves with the headcount.'],
      ['Expected cost', 'The best number so far: the actual, or else the quote, or else the plan.'],
      ['Paid', 'Payments marked paid, less refunds.'],
      ['Still owed', 'Expected cost minus paid. Items with only a plan are included, because you still expect to pay them.'],
      ['Difference', 'Planned minus expected cost. In parentheses, it is over plan.'],
      ['Contingency', 'Money set aside for surprises. It is part of the total budget but is never counted as a cost.']
    ];
    return h('section', { class: 'block' }, h('details', { class: 'more' }, h('summary', null, 'How the numbers work'), h('dl', { class: 'terms small' }, T.map(function (t) { return [h('dt', null, t[0]), h('dd', null, t[1])]; }))));
  }

  /* ---------- who pays ---------- */

  function payersView(b) {
    var p = b.payers;
    function shares(x) {
      return x.items.length ? h('ul', { class: 'rows' }, x.items.map(function (i) {
        return h('li', null, h('button', { type: 'button', class: 'row', onclick: function () { App.itemSheet(i.item.id); } }, h('span', { class: 'main' }, h('b', null, i.item.name), i.bps < 10000 ? h('span', null, Calc.formatPercent(i.bps) + ' share') : null), h('span', { class: 'end num' }, money(i.amount))));
      })) : h('p', { class: 'empty' }, 'Nothing assigned yet.');
    }
    return [
      p.list.length ? null : h('div', { class: 'notice' }, h('h2', null, 'Who is contributing?'), h('p', null, 'Add each person or household, with the amount they have offered if you know it. Then choose who pays on each budget item.'), h('div', { class: 'actions' }, btn('Add a person', function () { payerForm(null); }, 'primary'))),
      p.list.map(function (x) {
        return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, x.payer.name), btn('Edit', function () { payerForm(x.payer); }, 'quiet', 'payer-' + x.payer.id)),
          h('dl', { class: 'figs' }, App.fig('Share of costs', money(x.assigned)), App.fig('Paid', money(x.paid)), App.fig('Still to pay', money(x.toPay), x.toPay < 0 ? 'paid extra' : null, x.toPay < 0 ? 'over' : ''),
            App.fig('Offered', x.payer.contribution === null ? '–' : money(x.payer.contribution)), App.fig('Offer left', x.room === null ? '–' : money(x.room), x.room !== null && x.room < 0 ? 'more than offered' : null, x.room < 0 ? 'over' : '')),
          shares(x));
      }),
      p.list.length && (p.unassigned.assigned || p.unassigned.paid) ? h('section', { class: 'block' }, h('h2', null, 'Not assigned to anyone'),
        h('dl', { class: 'figs' }, App.fig('Share of costs', money(p.unassigned.assigned)), App.fig('Paid', money(p.unassigned.paid), p.unassigned.paid ? 'no payer recorded' : null), App.fig('Still to pay', money(p.unassigned.toPay), null, p.unassigned.toPay < 0 ? 'over' : '')), shares(p.unassigned)) : null,
      p.list.length ? h('section', { class: 'block' }, h('h2', null, 'Everyone together'), App.ledger([
        ['Offered', money(p.total.contribution)], ['Expected cost', money(p.total.assigned)],
        [p.total.contribution - p.total.assigned < 0 ? 'Offers fall short by' : 'Offers left over', money(p.total.contribution - p.total.assigned), 'total', p.total.contribution < p.total.assigned ? 'over' : ''],
        ['Paid', money(p.total.paid), 'gap'], ['Still to pay', money(p.total.toPay)]])) : null,
      p.list.length ? h('div', { class: 'actions' }, btn('Add a person', function () { payerForm(null); })) : null
    ];
  }

  function payerForm(p) {
    UI.form({
      title: p ? 'Edit contributor' : 'Add a contributor', focus: p ? null : 'name',
      fields: [{ key: 'name', label: 'Name', value: p ? p.name : '', required: true, caps: 'words' }, { key: 'contribution', label: 'Amount offered (optional)', type: 'money', value: p ? p.contribution : null, help: 'Leave blank if there is no set amount.' }],
      onSubmit: function (v) { App.change(function (S) { if (p) Object.assign(Calc.find(S.payers, p.id), v); else S.payers.push(Object.assign({ id: Store.uid() }, v)); }, 'Saved'); },
      remove: p ? { run: function (close) {
        close(); App.change(function (S) {
          App.remove(S.payers, p.id);
          S.items.forEach(function (i) { i.split = i.split.filter(function (s) { return s.payerId !== p.id; }); });
          S.payments.forEach(function (x) { if (x.payerId === p.id) x.payerId = null; });
        }, p.name + ' removed. Their share is now unassigned.', true);
      } } : null
    });
  }

  function contingencyForm() {
    var c = App.S.settings.contingency;
    UI.form({
      title: 'Contingency', fields: [
        { key: 'mode', label: 'Set it as', type: 'select', value: c.mode, options: [{ value: 'percent', label: 'A percentage of planned items' }, { value: 'amount', label: 'A fixed amount' }] },
        { key: 'percent', label: 'Percentage', type: 'percent', value: c.mode === 'percent' ? c.value : null, show: function (v) { return v.mode === 'percent'; } },
        { key: 'amount', label: 'Amount', type: 'money', value: c.mode === 'amount' ? c.value : null, show: function (v) { return v.mode === 'amount'; } }
      ],
      live: function (v) {
        var planned = Calc.budget(App.S).items.planned, r = v.mode === 'percent' ? Calc.percentOf(planned, v.percent || 0) : v.amount || 0;
        return [money(planned) + ' planned + ' + money(r) + ' contingency = ' + money(planned + r) + ' total budget'];
      },
      onSubmit: function (v) { App.change(function (S) { S.settings.contingency = { mode: v.mode, value: v.mode === 'percent' ? v.percent : v.amount }; }, 'Contingency saved'); }
    });
  }

  function editCategories() {
    UI.sheet('Categories', function () {
      return h('div', null, h('ul', { class: 'rows' }, App.S.categories.map(function (c) {
        var n = App.S.items.filter(function (i) { return i.categoryId === c.id; }).length;
        return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'ec-' + c.id, onclick: function () { categoryForm(c); } }, h('span', { class: 'main' }, h('b', null, c.name)), h('span', { class: 'end muted' }, n ? App.plural(n, 'item') : 'Unused')));
      })), btn('Add a category', function () { categoryForm(null); }, 'primary', 'ec-new'));
    });
  }
  function categoryForm(c) {
    var used = c && App.S.items.some(function (i) { return i.categoryId === c.id; });
    UI.form({
      title: c ? 'Rename category' : 'Add a category', focus: 'name', fields: [{ key: 'name', label: 'Name', value: c ? c.name : '', required: true, caps: 'sentences', help: used ? 'To delete this category, move or delete its items first.' : null }],
      onSubmit: function (v) { App.change(function (S) { if (c) Calc.find(S.categories, c.id).name = v.name; else S.categories.push({ id: Store.uid(), name: v.name }); }); },
      remove: c && !used ? { run: function (close) { close(); App.change(function (S) { App.remove(S.categories, c.id); }, c.name + ' deleted', true); } } : null
    });
  }

  /* ---------- one budget item ---------- */

  App.itemSheet = function (id) {
    UI.sheet(function () { var i = Calc.find(App.S.items, id); return i ? i.name : ''; }, function (api) {
      var S = App.S, it = Calc.find(S.items, id);
      if (!it) return null;
      var f = Calc.itemFigures(it, S), vendor = Calc.find(S.vendors, it.vendorId), pays = Calc.sortPayments(S.payments.filter(function (p) { return p.itemId === id; }));
      var who = it.split.map(function (s) { return Calc.nameOf(S.payers, s.payerId) + (s.bps < 10000 ? ' ' + Calc.formatPercent(s.bps) : ''); }).join(', ');
      return h('div', null,
        h('p', { class: 'muted' }, [Calc.nameOf(S.categories, it.categoryId), vendor ? vendor.name : 'no vendor yet', who ? 'paid by ' + who : 'no payer yet'].join(' · ')),
        figures(f), perGuestLine(it, f) ? h('p', { class: 'small muted' }, perGuestLine(it, f)) : null,
        it.notes ? h('p', { class: 'small pre' }, it.notes) : null,
        h('div', { class: 'actions' }, btn('Edit item', function () { App.itemForm(it); }, 'primary', 'edit-item'), isTips(it) ? h('a', { class: 'btn', href: '#/tips', onclick: function () { api.close(); } }, 'Open vendor tips') : btn('Add payment', function () { App.paymentForm(null, { itemId: id }); }, '', 'item-pay'), vendor ? btn('Open vendor', function () { App.vendorSheet(vendor.id); }) : null),
        h('h3', { class: 'section-title' }, 'Payments'),
        pays.length ? h('ul', { class: 'rows' }, pays.map(function (p) { return h('li', null, paymentRow(p, true)); })) : h('p', { class: 'empty' }, 'None yet.'),
        f.unscheduled !== 0 && (pays.length || f.basis === 'quoted' || f.basis === 'actual') ? h('p', { class: 'small ' + (f.unscheduled < 0 ? 'over' : 'muted') }, f.unscheduled > 0 ? money(f.unscheduled) + ' has no payment scheduled yet.' : 'Payments are ' + money(-f.unscheduled) + ' more than the expected cost.') : null);
    });
  };
  // The one budget item that the tip calculator keeps up to date.
  function isTips(it) { return !!it && it.id === App.S.settings.tipItemId; }
  function perGuestLine(it, f) {
    if (it.basis !== 'guest') return '';
    var S = App.S, n = Calc.headcount(S).count, out = [];
    if (it.planned !== null) out.push('Planned: ' + money(it.planned) + ' × ' + (S.settings.plannedGuests || 0) + ' planned guests = ' + money(f.planned) + '.');
    if (it.quoted !== null) out.push('Quoted: ' + money(it.quoted) + ' × ' + n + ' guests today = ' + money(f.quoted) + '.');
    else if (it.planned !== null && it.actual === null) out.push('Expected: ' + money(it.planned) + ' × ' + n + ' guests today = ' + money(f.expected) + '.');
    return out.join(' ');
  }

  App.itemForm = function (item, categoryId) {
    var S = App.S, it = item || { name: '', categoryId: categoryId || S.categories[0].id, vendorId: null, basis: 'fixed', planned: null, quoted: null, actual: null, split: [], notes: '' };
    var tips = isTips(item), own = function () { return !tips; };
    var guest = function (v) { return v.basis === 'guest'; }, split = function (v) { return v.who === 'split'; };
    var who = !it.split.length ? '' : it.split.length === 1 && it.split[0].bps === 10000 ? it.split[0].payerId : 'split';
    var whoOptions = [{ value: '', label: 'Not decided' }].concat(S.payers.map(function (p) { return { value: p.id, label: p.name }; }), S.payers.length ? [{ value: 'split', label: 'Split by percentage' }] : [], [{ value: '+new', label: 'Add a new person' }]);
    var fields = [
      { key: 'tipnote', type: 'note', label: 'The cost and payments here come from Vendor tips. Change them there. You can still set a plan and who pays.', show: function () { return tips; } },
      { key: 'name', label: 'Item', value: it.name || (categoryId ? Calc.nameOf(S.categories, categoryId) : ''), required: true, caps: 'sentences' },
      { key: 'categoryId', label: 'Category', type: 'select', value: it.categoryId, options: S.categories.map(function (c) { return { value: c.id, label: c.name }; }) },
      { key: 'basis', label: 'Priced', type: 'select', show: own, value: it.basis, options: [{ value: 'fixed', label: 'Fixed price' }, { value: 'guest', label: 'Per guest' }] },
      { key: 'plannedGuests', label: 'Planned guest count', type: 'count', value: S.settings.plannedGuests, show: guest, help: 'Used for every per-guest plan in the budget.' },
      { key: 'planned', label: 'Planned', type: 'money', value: it.planned, help: 'For per-guest items, enter the price for one guest.' },
      { key: 'quoted', label: 'Quoted', type: 'money', show: own, value: it.quoted, help: 'Include tax, service and tips if the vendor charges them.' },
      { key: 'actual', label: 'Actual (final bill)', type: 'money', show: own, value: it.actual, help: 'Always the full total. Leave blank until the final bill arrives.' },
      { type: 'live' },
      { key: 'vendorId', label: 'Vendor', type: 'select', show: own, value: it.vendorId || '', options: App.vendorOptions() },
      { key: 'newVendor', label: 'New vendor name', caps: 'words', show: function (v) { return v.vendorId === '+new'; } },
      { key: 'who', label: 'Who is paying', type: 'select', value: who, options: whoOptions },
      { key: 'newPayer', label: 'New person’s name', caps: 'words', show: function (v) { return v.who === '+new'; } }
    ];
    S.payers.forEach(function (p) {
      var s = it.split.filter(function (x) { return x.payerId === p.id; })[0];
      fields.push({ key: 'pct-' + p.id, label: p.name + ' (%)', type: 'percent', value: s ? s.bps : null, show: split });
    });
    fields.push({ key: 'notes', label: 'Notes', type: 'textarea', value: it.notes });

    function shares(v) {
      if (v.who === 'split') return S.payers.map(function (p) { return { payerId: p.id, bps: v['pct-' + p.id] || 0 }; }).filter(function (x) { return x.bps > 0; });
      return v.who && v.who !== '+new' ? [{ payerId: v.who, bps: 10000 }] : [];
    }
    function draft(v) {
      return { id: it.id || 'draft', name: v.name, categoryId: v.categoryId, basis: v.basis, planned: v.planned, quoted: v.quoted, actual: v.actual, split: [], vendorId: null, notes: '' };
    }
    UI.form({
      title: item ? 'Edit item' : 'Add an item', fields: fields,
      live: function (v) {
        var copy = Object.assign({}, S, { settings: Object.assign({}, S.settings, { plannedGuests: v.plannedGuests }) }), d = draft(v), f = Calc.itemFigures(d, copy), lines = [];
        if (f.basis === 'none') return [];
        if (d.basis === 'guest') {
          var n = Calc.headcount(copy).count;
          if (d.planned !== null) lines.push('Planned: ' + money(d.planned) + ' × ' + (v.plannedGuests || 0) + ' = ' + money(f.planned));
          if (d.quoted !== null) lines.push('Quoted: ' + money(d.quoted) + ' × ' + n + ' guests today = ' + money(f.quoted));
        }
        lines.push('Expected cost ' + money(f.expected) + ', ' + (f.difference === 0 ? 'on plan' : money(Math.abs(f.difference)) + (f.difference < 0 ? ' over plan' : ' under plan')));
        if (f.paid) lines.push('Paid ' + money(f.paid) + ', still owed ' + money(f.owed));
        return lines;
      },
      onChange: function (key, v, set) {
        if (key !== 'who' || v.who !== 'split') return;
        if (S.payers.some(function (p) { return v['pct-' + p.id] !== null; })) return;
        Calc.allocate(10000, S.payers.map(function () { return Math.floor(10000 / S.payers.length); })).parts.forEach(function (n, i, a) {
          set('pct-' + S.payers[i].id, i === a.length - 1 ? 10000 - Calc.sum(a.slice(0, -1)) : n);
        });
      },
      check: function (v) {
        var e = {}, parts = shares(v), t = Calc.sum(parts, function (x) { return x.bps; });
        if (v.vendorId === '+new' && !v.newVendor) e.newVendor = 'Enter the vendor’s name.';
        if (v.who === '+new' && !v.newPayer) e.newPayer = 'Enter their name.';
        if (t > 10000) e['pct-' + parts[parts.length - 1].payerId] = 'The shares add up to ' + Calc.formatPercent(t) + '. Keep them to 100% or less.';
        return e;
      },
      onSubmit: function (v) {
        var parts = shares(v);
        App.change(function (S) {
          if (v.who === '+new') { var p = { id: Store.uid(), name: v.newPayer, contribution: null }; S.payers.push(p); parts = [{ payerId: p.id, bps: 10000 }]; }
          var next = { name: v.name, categoryId: v.categoryId, basis: v.basis, planned: v.planned, quoted: v.quoted, actual: v.actual, vendorId: App.vendorFrom(S, v), split: parts, notes: v.notes };
          if (v.basis === 'guest') S.settings.plannedGuests = v.plannedGuests;
          if (item) Object.assign(Calc.find(S.items, it.id), next); else S.items.push(Object.assign({ id: Store.uid() }, next));
          App.ui.open[v.categoryId] = true;
        }, 'Item saved');
      },
      remove: item ? { run: function (close) {
        var n = App.S.payments.filter(function (p) { return p.itemId === it.id; }).length;
        function go() { close(); App.change(function (S) { App.remove(S.items, it.id); S.payments = S.payments.filter(function (p) { return p.itemId !== it.id; }); }, it.name + ' deleted', true); }
        if (!n) return go();
        UI.ask({ title: 'Delete ' + it.name + '?', body: 'This also deletes its ' + App.plural(n, 'payment') + ', including any marked paid.', yes: 'Delete both', danger: true, run: go });
      } } : null
    });
  };

  /* ================= Payments ================= */

  App.views.payments = function () {
    var S = App.S, today = App.today(), t = Calc.paymentTotals(S, today), sorted = Calc.sortPayments(S.payments), b = Calc.budget(S);
    var open = sorted.filter(function (p) { return !p.paidOn; }), paid = sorted.filter(function (p) { return p.paidOn; });
    var groups = [];
    open.forEach(function (p) {
      var st = Calc.paymentStatus(p, today), name = st === 'overdue' ? 'Overdue' : st === 'nodate' ? 'No due date' : App.month(p.due.slice(0, 7));
      if (!groups.length || groups[groups.length - 1].name !== name) groups.push({ name: name, list: [] });
      groups[groups.length - 1].list.push(p);
    });
    var loose = b.rows.filter(function (r) { return r.fig.unscheduled > 0 && (r.fig.basis === 'quoted' || r.fig.basis === 'actual'); });
    return {
      title: 'Payments', action: btn('Add payment', function () { App.paymentForm(null); }, 'primary', 'add-payment'),
      body: [
        S.payments.length ? h('section', { class: 'block' }, App.ledger([
          t.overdueCount ? ['Overdue (' + t.overdueCount + ')', money(t.overdue), '', 'over'] : null,
          ['Due in the next 30 days', money(t.next30)], ['All unpaid payments', money(t.unpaid)], ['Paid so far', money(t.paid)]])) :
          h('div', { class: 'notice' }, h('h2', null, 'No payments yet'), h('p', null, 'Add each deposit, installment and balance with its due date. They sort themselves by what is due next, and paid ones flow into the budget.')),
        groups.map(function (g) { return h('section', { class: 'block' }, h('h2', { class: g.name === 'Overdue' ? 'over' : '' }, g.name), h('ul', { class: 'rows' }, g.list.map(function (p) { return h('li', null, paymentRow(p)); }))); }),
        loose.length ? h('section', { class: 'block' }, h('h2', null, 'Owed, with no payment scheduled'), h('ul', { class: 'rows' }, loose.map(function (r) {
          return h('li', { class: 'row' }, h('span', { class: 'main' }, h('b', null, r.item.name), h('span', { class: 'num' }, money(r.fig.unscheduled))), btn('Schedule', function () { App.paymentForm(null, { itemId: r.item.id, amount: r.fig.unscheduled }); }, '', 'sch-' + r.item.id));
        }))) : null,
        paid.length ? h('section', { class: 'block' }, h('details', { class: 'more', open: !!App.ui.open.paid, ontoggle: function (e) { App.ui.open.paid = e.target.open; } }, h('summary', null, 'Paid (' + paid.length + ')'), h('ul', { class: 'rows' }, paid.map(function (p) { return h('li', null, paymentRow(p)); })))) : null,
        S.payments.length ? h('div', { class: 'actions' }, btn('Export payments to CSV', function () { App.exportCSV('payments'); })) : null
      ]
    };
  };

  App.paymentTitle = function (p) {
    var it = Calc.find(App.S.items, p.itemId), v = it && Calc.nameOf(App.S.vendors, it.vendorId);
    return v || (it ? it.name : 'Payment');
  };
  App.markPaid = function (id) {
    App.change(function (S) {
      var p = Calc.find(S.payments, id), it = Calc.find(S.items, p.itemId);
      p.paidOn = App.today();
      if (!p.payerId && it && it.split.length === 1) p.payerId = it.split[0].payerId;
    }, 'Marked paid today', true);
  };

  // A tip's payment belongs to the tip calculator, so it is opened and undone there.
  function notPaid(p) {
    App.change(function (S) {
      var t = p.tipId && Calc.find(S.tips, p.tipId);
      if (t) { t.givenOn = null; t.given = null; } else Calc.find(S.payments, p.id).paidOn = null;
    }, 'Marked not paid', true);
  }
  function openPayment(p) { var t = p.tipId && Calc.find(App.S.tips, p.tipId); if (t) App.tipForm(t); else App.paymentForm(p); }

  function paymentRow(p, inSheet) {
    var S = App.S, it = Calc.find(S.items, p.itemId), st = Calc.paymentStatus(p, App.today()), title = App.paymentTitle(p), kind = Calc.KIND_LABEL[p.kind];
    var sub = [kind, !inSheet && it && it.name !== title ? it.name : ''].filter(Boolean).join(' · ');
    var when = st === 'paid' ? 'Paid ' + App.date(p.paidOn) + (p.payerId ? ' by ' + Calc.nameOf(S.payers, p.payerId) : '') : p.due ? 'Due ' + App.date(p.due) : 'No due date';
    return h('div', { class: 'row' },
      h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': st === 'paid' ? 'true' : 'false', 'aria-label': 'Paid: ' + title + ', ' + kind, 'data-key': 'pt-' + p.id,
        onclick: function () { if (st === 'paid') notPaid(p); else App.markPaid(p.id); } }),
      h('button', { type: 'button', class: 'row', 'data-key': 'p-' + p.id, onclick: function () { openPayment(p); } },
        h('span', { class: 'main' }, h('b', null, p.tipId ? p.notes : inSheet ? kind : title), inSheet ? null : h('span', null, sub), h('span', { class: st === 'overdue' ? 'over' : '' }, when),
          st === 'overdue' || st === 'today' || st === 'soon' ? h('span', null, h('span', { class: 'tag' + (st === 'overdue' ? ' late' : '') }, App.when(Calc.daysBetween(App.today(), p.due)))) : null),
        h('span', { class: 'end num' }, money(Calc.signed(p)), p.kind === 'refund' ? h('span', null, 'back to you') : null)));
  }
  App.paymentRow = paymentRow;

  App.paymentForm = function (pay, preset) {
    var S = App.S, p = pay || Object.assign({ itemId: '', kind: 'deposit', amount: null, due: null, paidOn: null, payerId: null, method: '', notes: '' }, preset || {});
    var options = [{ value: '', label: 'Choose a budget item' }];
    S.categories.forEach(function (c) {
      options.push({ group: c.name, options: S.items.filter(function (i) { return i.categoryId === c.id && (!isTips(i) || i.id === p.itemId); }).map(function (i) { return { value: i.id, label: i.name }; }).concat([{ value: '+new:' + c.id, label: 'New item in ' + c.name }]) });
    });
    var first = Calc.find(S.items, p.itemId);
    UI.form({
      title: pay ? 'Edit payment' : 'Add a payment',
      fields: [
        { key: 'itemId', label: 'Budget item', type: 'select', value: p.itemId, options: options, help: 'Paid amounts count toward this item in the budget.' },
        { key: 'vendorId', label: 'Vendor', type: 'select', value: first && first.vendorId || '', options: App.vendorOptions() },
        { key: 'newVendor', label: 'New vendor name', caps: 'words', show: function (v) { return v.vendorId === '+new'; } },
        { key: 'kind', label: 'Type', type: 'select', value: p.kind, options: Object.keys(Calc.KIND_LABEL).map(function (k) { return { value: k, label: Calc.KIND_LABEL[k] }; }) },
        { key: 'amount', label: 'Amount', type: 'money', value: p.amount, required: true },
        { key: 'due', label: 'Due date', type: 'date', value: p.due },
        { type: 'live' },
        { key: 'paid', label: 'This has been paid', type: 'check', value: !!p.paidOn },
        { key: 'paidOn', label: 'Paid on', type: 'date', value: p.paidOn || App.today(), show: function (v) { return v.paid; } },
        { key: 'payerId', label: 'Paid by', type: 'select', value: p.payerId || (!pay && first && first.split.length === 1 ? first.split[0].payerId : ''), options: [{ value: '', label: 'Not recorded' }].concat(S.payers.map(function (x) { return { value: x.id, label: x.name }; })), show: function () { return S.payers.length > 0; } },
        { key: 'method', label: 'How it is paid', value: p.method, placeholder: 'Card, check, transfer' },
        { key: 'notes', label: 'Notes', type: 'textarea', value: p.notes, rows: 2 }
      ],
      live: function (v) {
        var it = Calc.find(S.items, v.itemId);
        if (!it) return [];
        var f = Calc.itemFigures(it, S), others = Calc.sum(S.payments.filter(function (x) { return x.itemId === it.id && x.id !== p.id; }), Calc.signed);
        if (f.basis === 'none') return ['This item has no planned or quoted cost yet. Add one in Budget so the balance is right.'];
        var left = f.expected - others - Calc.signed({ kind: v.kind, amount: v.amount || 0 });
        return ['Expected cost ' + money(f.expected) + '. Other payments ' + money(others) + '.', left < 0 ? 'With this one, payments are ' + money(-left) + ' more than the cost.' : left === 0 ? 'With this one, the whole cost is covered.' : 'After this one, ' + money(left) + ' still needs a payment.'];
      },
      onChange: function (key, v, set) {
        if (key !== 'itemId') return;
        var it = Calc.find(S.items, v.itemId);
        set('vendorId', it && it.vendorId || '');
        if (it && it.split.length === 1 && !v.payerId) set('payerId', it.split[0].payerId);
      },
      check: function (v) {
        var e = {};
        if (!v.itemId) e.itemId = 'Choose the budget item this pays for.';
        if (!v.amount) e.amount = 'Enter an amount above zero.';
        if (v.vendorId === '+new' && !v.newVendor) e.newVendor = 'Enter the vendor’s name.';
        if (v.paid && !v.paidOn) e.paidOn = 'Enter the date it was paid.';
        return e;
      },
      onSubmit: function (v) {
        App.change(function (S) {
          var vendor = App.vendorFrom(S, v), it = Calc.find(S.items, v.itemId);
          if (!it) {
            var cat = v.itemId.slice(5);
            it = { id: Store.uid(), name: Calc.nameOf(S.vendors, vendor) || Calc.nameOf(S.categories, cat), categoryId: cat, vendorId: vendor, basis: 'fixed', planned: null, quoted: null, actual: null, split: [], notes: '' };
            S.items.push(it);
          }
          it.vendorId = vendor;
          var next = { itemId: it.id, kind: v.kind, amount: v.amount, due: v.due, paidOn: v.paid ? v.paidOn : null, payerId: v.payerId || null, method: v.method, notes: v.notes };
          if (pay) Object.assign(Calc.find(S.payments, p.id), next); else S.payments.push(Object.assign({ id: Store.uid() }, next));
        }, 'Payment saved');
      },
      remove: pay ? { run: function (close) { close(); App.change(function (S) { App.remove(S.payments, p.id); }, 'Payment deleted', true); } } : null
    });
  };

  /* ================= Vendors ================= */

  var STATUS = { considering: 'Considering', contacted: 'Contacted', quoted: 'Quote received', booked: 'Booked', done: 'All done', passed: 'Not using' };
  var ORDER = ['booked', 'quoted', 'contacted', 'considering', 'done', 'passed'];

  App.views.vendors = function () {
    var S = App.S;
    return {
      title: 'Vendors', action: btn('Add vendor', function () { vendorForm(null); }, 'primary', 'add-vendor'),
      body: S.vendors.length ? ORDER.map(function (st) {
        var list = S.vendors.filter(function (v) { return v.status === st; });
        return list.length ? h('section', { class: 'block' }, h('h2', null, STATUS[st]), h('ul', { class: 'rows' }, list.map(function (v) {
          var owed = Calc.sum(S.items.filter(function (i) { return i.vendorId === v.id; }), function (i) { return Calc.itemFigures(i, S).owed; });
          return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'v-' + v.id, onclick: function () { App.vendorSheet(v.id); } },
            h('span', { class: 'main' }, h('b', null, v.name), h('span', null, [v.service, v.signed ? 'contract signed' : ''].filter(Boolean).join(' · ') || 'No details yet')), h('span', { class: 'end num' }, owed ? [money(owed), h('span', null, owed < 0 ? 'overpaid' : 'owed')] : '')));
        }))) : null;
      }) : h('div', { class: 'notice' }, h('h2', null, 'No vendors yet'), h('p', null, 'Keep each vendor’s contact details, what is included, contract notes and status here. Costs and payments link to them from the budget.'))
    };
  };

  App.vendorSheet = function (id) {
    UI.sheet(function () { var v = Calc.find(App.S.vendors, id); return v ? v.name : ''; }, function () {
      var S = App.S, v = Calc.find(S.vendors, id);
      if (!v) return null;
      var items = S.items.filter(function (i) { return i.vendorId === id; }), pays = Calc.sortPayments(S.payments.filter(function (p) { return items.some(function (i) { return i.id === p.itemId; }); }));
      var web = v.website && App.webLink(v.website);
      function text(label, t) { return t ? [h('h3', { class: 'section-title' }, label), h('p', { class: 'pre' }, t)] : null; }
      return h('div', null,
        h('p', null, h('span', { class: 'tag' }, STATUS[v.status]), ' ', v.signed ? h('span', { class: 'tag' }, 'Contract signed') : null),
        h('p', { class: 'muted' }, [v.service, v.contact].filter(Boolean).join(' · ')),
        h('div', { class: 'actions' }, v.phone ? h('a', { class: 'btn', href: 'tel:' + v.phone.replace(/[^\d+*#,]/g, '') }, 'Call') : null, v.email ? h('a', { class: 'btn', href: 'mailto:' + encodeURIComponent(v.email).replace('%40', '@') }, 'Email') : null, web ? h('a', { class: 'btn', href: web, target: '_blank', rel: 'noopener noreferrer' }, 'Website') : null, btn('Edit vendor', function () { vendorForm(v); }, 'primary', 'edit-vendor')),
        text('What is included', v.included), text('Contract notes', v.contract),
        h('h3', { class: 'section-title' }, 'Costs'),
        items.length ? h('ul', { class: 'rows' }, items.map(function (i) { return h('li', null, itemRow({ item: i, fig: Calc.itemFigures(i, S) })); })) : h('p', { class: 'empty' }, 'Choose this vendor on a budget item to see its costs here.'),
        pays.length ? [h('h3', { class: 'section-title' }, 'Payments'), h('ul', { class: 'rows' }, pays.map(function (p) { return h('li', null, paymentRow(p, true)); }))] : null);
    });
  };

  function vendorForm(v) {
    var x = v || { name: '', service: '', status: 'considering', contact: '', phone: '', email: '', website: '', included: '', contract: '', signed: false };
    UI.form({
      title: v ? 'Edit vendor' : 'Add a vendor', focus: v ? null : 'name',
      fields: [
        { key: 'name', label: 'Business name', value: x.name, required: true, caps: 'words' }, { key: 'service', label: 'What they do', value: x.service, caps: 'sentences', placeholder: 'Photography, music, flowers' },
        { key: 'status', label: 'Status', type: 'select', value: x.status, options: Object.keys(STATUS).map(function (k) { return { value: k, label: STATUS[k] }; }) },
        { key: 'contact', label: 'Contact person', value: x.contact, caps: 'words' }, { key: 'phone', label: 'Phone', type: 'tel', value: x.phone }, { key: 'email', label: 'Email', type: 'email', value: x.email }, { key: 'website', label: 'Website', type: 'url', value: x.website },
        { key: 'included', label: 'What is included', type: 'textarea', value: x.included, rows: 4 }, { key: 'contract', label: 'Contract notes', type: 'textarea', value: x.contract, rows: 4, help: 'Cancellation terms, overtime, arrival time, what is not covered.' },
        { key: 'signed', label: 'Contract signed', type: 'check', value: x.signed }
      ],
      onSubmit: function (n) { App.change(function (S) { if (v) Object.assign(Calc.find(S.vendors, v.id), n); else S.vendors.push(Object.assign({ id: Store.uid() }, n)); }, 'Vendor saved'); },
      remove: v ? { run: function (close) { close(); App.change(function (S) { S.tips.forEach(function (t) { if (t.vendorId === v.id) { if (t.baseMode === 'vendor') t.base = Calc.tipBase(t, S); t.baseMode = 'custom'; t.vendorId = null; } }); App.remove(S.vendors, v.id); S.items.forEach(function (i) { if (i.vendorId === v.id) i.vendorId = null; }); }, v.name + ' deleted. Its costs and payments stay in the budget.', true); } } : null
    });
  }
  App.vendorForm = vendorForm;
})(window);
