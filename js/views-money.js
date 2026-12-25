/* views-money.js — Budget, Payments and Vendors. All sums come from calc.js. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money;

  /* ================= Budget ================= */

  App.views.budget = function (part) {
    var S = App.S, b = Calc.budget(S);
    if (part !== 'table' && part !== 'payers' && part !== 'history') part = '';
    // With nothing entered there is only one thing to do here, so the other views wait.
    var body = [part || S.items.length || S.payers.length ? App.seg('budget', part, [['', 'Categories'], ['table', 'Table'], ['payers', 'Who pays'], ['history', 'History']]) : null];
    if (part === 'payers') body = body.concat(payersView(b));
    else if (part === 'table') body = body.concat(tableView(b));
    else if (part === 'history') body = body.concat(historyView());
    else body = body.concat(categoriesView(b));
    return { title: 'Budget', body: body, action: btn('Add item', function () { App.itemForm(null); }, 'primary', 'add-item') };
  };

  function contingencyName() {
    var c = App.S.settings.contingency;
    return 'Contingency' + (c.mode === 'percent' && c.value ? ' (' + Calc.formatPercent(c.value) + ' of planned)' : '');
  }

  function totalsBlock(b) {
    var t = b.total, ct = b.contingency, lim = b.limit;
    return h('section', { class: 'block' }, h('h2', { class: 'sr' }, 'Totals'), App.totals(b, true), App.fold('budget-details', 'Details', [
      App.ledger([
        ['Planned items', money(b.items.planned)],
        [contingencyName(), money(ct.amount)],
        ['Total budget', money(t.planned), 'total'],
        lim.amount === null ? null : ['Most you want to spend', money(lim.amount), 'gap'],
        lim.amount === null ? null : [lim.left < 0 ? 'Planned past your limit' : 'Room under your limit', money(lim.left), '', lim.left < 0 ? 'over' : ''],
        ['Expected cost', money(t.expected), 'gap'],
        t.planned ? [t.difference < 0 ? 'Over budget' : 'Under budget', money(t.difference), '', t.difference < 0 ? 'over' : ''] : null,
        ['Paid so far', money(t.paid), 'gap'], ['Still owed', money(t.owed), '', t.owed < 0 ? 'over' : '']
      ]),
      ct.overrun > 0 ? h('p', { class: 'small' }, 'Items are ' + money(ct.overrun) + ' over plan in total. ' +
        (ct.overrun <= ct.amount ? 'The contingency covers it, with ' + money(ct.left) + ' left.' : ct.amount ? 'That uses all of the contingency and goes ' + money(ct.overrun - ct.amount) + ' past it.' : 'There is no contingency set to cover it.')) : null,
      h('div', { class: 'actions' }, btn('Limit and contingency', App.limitForm, '', 'contingency'))]));
  }

  function warnings(b) {
    var list = [], price = b.gaps.price;
    if (b.gaps.count || price.length) {
      list.push(h('div', { class: 'notice' }, h('p', null, App.missing(b)), h('div', { class: 'actions' }, b.gaps.count ? btn('Set the guest count', App.headcountForm, 'primary', 'gap-count') : btn('Add the price' + (price.length > 1 ? ' for ' + price[0].name : ''), function () { App.itemForm(price[0]); }, 'primary', 'gap-price'))));
    }
    var over = b.rows.filter(function (r) { return r.fig.unscheduled < 0 && r.fig.basis !== 'none'; });
    if (over.length) {
      list.push(h('div', { class: 'notice strong' }, h('p', null, 'Payments add up to more than the expected cost for: ' + over.map(function (r) { return r.item.name + ' (by ' + money(-r.fig.unscheduled) + ')'; }).join(', ') + '. Check the quote or the final bill.')));
    }
    return list;
  }

  function categoriesView(b) {
    var used = b.categories.filter(function (c) { return c.rows.length; }), unused = b.categories.filter(function (c) { return !c.rows.length; });
    var chips = h('div', { class: 'chips' }, unused.map(function (c) { return h('button', { type: 'button', class: 'chip', 'data-key': 'cat-' + c.category.id, onclick: function () { App.itemForm(null, c.category.id); } }, c.category.name); }));
    var edit = btn('Edit categories', editCategories, '', 'edit-cats');
    if (!used.length) return [
      h('section', { class: 'block' }, h('h2', null, 'Start with a category'), h('p', { class: 'muted' }, 'Tap one to add its first item. Every amount starts blank.'), chips),
      b.total.planned || b.limit.amount !== null ? totalsBlock(b) : null, h('div', { class: 'actions' }, edit)];
    return warnings(b).concat([
      totalsBlock(b),
      h('h2', { class: 'section-title' }, 'Categories'),
      used.map(categoryBlock),
      h('section', { class: 'block folds' },
        unused.length ? App.fold('budget-unused', 'Add to another category', chips, unused.length + ' not used yet') : null,
        App.fold('budget-files', 'Edit categories or export', h('div', { class: 'actions' }, edit, exportBtn())),
        checksFold(b), termsFold())
    ]);
  }

  function exportBtn() { return btn('Export budget to CSV', function () { App.exportCSV('budget'); }, '', 'csv-budget'); }
  App.exportCSV = function (kind) {
    var make = { budget: Calc.budgetCSV, payments: Calc.paymentsCSV, months: Calc.monthsCSV, history: Calc.historyCSV, addresses: Calc.addressesCSV, guests: Calc.guestsCSV, honeymoon: Calc.honeymoonCSV, tips: Calc.tipsCSV, 'paid-back': Calc.sharedCSV };
    var text = make[kind](App.S, App.today());
    UI.saveFile('wedding-' + kind + '-' + App.today() + '.csv', 'text/csv', text).then(function (r) { if (r === 'downloaded') UI.toast('CSV file created. It opens in Excel.'); });
  };

  // What it costs, what is paid and what is owed. The rest of the figures wait under Details.
  function mainFigures(f) {
    if (f.basis === 'none') return h('dl', { class: 'figs' }, App.fig('Expected cost', '–', 'no price yet'), App.fig('Paid', money(f.paid)), App.fig('Still owed', '–'));
    return h('dl', { class: 'figs' }, App.fig('Expected cost', money(f.expected)), App.fig('Paid', money(f.paid)), App.fig('Still owed', money(f.owed), f.owed < 0 ? 'overpaid' : null, f.owed < 0 ? 'over' : ''));
  }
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
        h('span', { class: 'main' }, h('b', null, c.category.name), h('span', null, App.plural(t.items, 'item') + (t.expected > 0 ? ' · ' + (t.paid >= t.expected ? 'paid' : Math.max(0, Math.floor(t.paid / t.expected * 100)) + '% paid') : t.paid > 0 ? ' · ' + money(t.paid) + ' paid' : ''))),
        h('span', { class: 'end num' }, c.rows.every(function (r) { return r.fig.basis === 'none'; }) ? 'No price yet' : money(t.expected), t.difference === 0 || !t.planned ? null : h('span', { class: t.difference < 0 ? 'over' : '' }, money(Math.abs(t.difference)) + (t.difference < 0 ? ' over' : ' under'))), UI.icon('chevron', 'chev')),
      open ? h('div', { class: 'inside' },
        h('ul', { class: 'rows' }, c.rows.map(function (r) { return h('li', null, itemRow(r)); })),
        btn('Add item to ' + c.category.name, function () { App.itemForm(null, id); }, 'quiet', 'add-' + id),
        c.rows.length > 1 ? App.fold('cat-details-' + id, 'Details', figures(shown, true)) : null) : null);
  }

  function itemRow(r) {
    var S = App.S, f = r.fig, v = Calc.nameOf(S.vendors, r.item.vendorId);
    var note = [v, r.item.basis === 'guest' ? 'per guest' : '', f.basis === 'none' ? 'no price yet' : f.basis === 'actual' ? 'final bill' : f.basis === 'quoted' ? 'quoted' : 'planned only'].filter(Boolean).join(' · ');
    return h('button', { type: 'button', class: 'row', 'data-key': 'item-' + r.item.id, onclick: function () { App.itemSheet(r.item.id); } },
      h('span', { class: 'main' }, h('b', null, r.item.name), h('span', null, note)),
      f.basis === 'none' ? h('span', { class: 'end num' }, '–', f.paid ? h('span', null, money(f.paid) + ' paid') : null) :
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
        h('div', { class: 'actions' }, exportBtn(), btn('Print a report', function () { App.print('budget'); }, '', 'print-budget'), btn('Save as a page', function () { App.savePaper('budget'); }, '', 'page-budget'))),
      h('section', { class: 'block' }, h('h2', null, 'How firm the expected cost is'), App.ledger([
        ['From final bills', money(b.basis.actual)], ['From quotes', money(b.basis.quoted)], ['From your plan only', money(b.basis.planned)], ['Expected cost', money(t.expected), 'total']])),
      h('section', { class: 'block folds' }, checksFold(b), termsFold())
    ]);
  }

  // A report on paper: the summary, every item, and what is still to be paid.
  App.papers.budget = function () {
    var S = App.S, b = Calc.budget(S), t = b.total, today = App.today(), open = Calc.sortPayments(S.payments).filter(function (p) { return !p.paidOn; }), due = Calc.sum(open, Calc.signed);
    var rows = [];
    b.categories.forEach(function (c) { c.rows.forEach(function (r) { var f = r.fig; rows.push([c.category.name, r.item.name, money(f.planned), money(f.expected), money(f.paid), money(f.owed), money(f.difference)]); }); });
    if (b.contingency.amount) rows.push(['Contingency', '', money(b.contingency.amount), money(0), money(0), money(0), money(b.contingency.amount)]);
    rows.push({ sum: ['Total', '', money(t.planned), money(t.expected), money(t.paid), money(t.owed), money(t.difference)] });
    return { title: 'Wedding budget', file: 'wedding-budget-report', nodes: [
      h('h1', null, 'Wedding budget'), h('p', null, [S.settings.names, 'As of ' + App.date(today)].filter(Boolean).join(' · ')),
      App.paperTable(['Summary', ''], [b.limit.amount === null ? null : ['Most you want to spend', money(b.limit.amount)], ['Total budget', money(t.planned)], ['Expected cost', money(t.expected)], [t.difference < 0 ? 'Over budget' : 'Under budget', money(t.difference)], ['Paid so far', money(t.paid)], ['Still owed', money(t.owed)]].filter(Boolean), [1]),
      h('h2', null, 'By item'), App.paperTable(['Category', 'Item', 'Planned', 'Expected', 'Paid', 'Owed', 'Difference'], rows, [2, 3, 4, 5, 6], 'wide'),
      open.length ? [h('h2', null, 'Payments still to make'), App.paperTable(['Due', 'To', 'Type', 'Amount'], open.map(function (p) { return [p.due ? App.date(p.due) : 'No date', App.paymentTitle(p), Calc.KIND_LABEL[p.kind], money(Calc.signed(p))]; }).concat({ sum: ['Total', '', '', money(due)] }), [3])] : null
    ] };
  };

  function checksFold(b) {
    var good = b.checks.filter(function (c) { return c.ok; }).length, all = good === b.checks.length;
    return App.fold('budget-checks' + (all ? '' : '-wrong'), all ? 'All ' + good + ' cross-checks agree' : (b.checks.length - good) + ' cross-checks do not agree', [
      h('p', { class: 'muted small' }, 'Each line works out one number two separate ways. They should always match.'),
      h('ul', { class: 'rows' }, b.checks.map(function (c) {
        return h('li', { class: 'row' }, h('span', { class: 'main' }, h('b', null, c.name), h('span', { class: 'num' }, money(c.left) + (c.ok ? ' = ' : ' is not ') + money(c.right))), h('span', { class: 'tag' + (c.ok ? '' : ' late') }, c.ok ? 'Agrees' : 'Check'));
      }))], null, !all);
  }

  function termsFold() {
    var T = [
      ['Planned', 'What you mean to spend. Per-guest items use your planned guest count, so the plan does not move by itself.'],
      ['Quoted', 'What the vendor quoted. Per-guest quotes use today’s headcount.'],
      ['Actual', 'The final bill, as a total. Once it is in, it replaces the quote and no longer moves with the headcount.'],
      ['Expected cost', 'The best number so far: the actual, or else the quote, or else the plan.'],
      ['Paid, or spent', 'Payments marked paid, less refunds.'],
      ['Left', 'Total budget minus what is spent so far. Some of it may already be owed, and the line below the bar says how much.'],
      ['Still owed', 'Expected cost minus paid. Items with only a plan are included, because you still expect to pay them.'],
      ['Difference', 'Planned minus expected cost. In parentheses, it is over plan.'],
      ['Most you want to spend', 'Your ceiling. It is compared with the total budget, so you can see how much room is left.'],
      ['Contingency', 'Money set aside for surprises. It is part of the total budget but is never counted as a cost.']
    ];
    return App.fold('budget-terms', 'How the numbers work', h('dl', { class: 'terms small' }, T.map(function (t) { return [h('dt', null, t[0]), h('dd', null, t[1])]; })));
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

  App.limitForm = function () {
    var c = App.S.settings.contingency;
    UI.form({
      title: 'Limit and contingency', fields: [
        { key: 'limit', label: 'Most you want to spend in total', type: 'money', value: App.S.settings.limit, help: 'Your ceiling for the whole wedding. The honeymoon has its own.' },
        { type: 'live' },
        { key: 'about', type: 'note', label: 'Contingency is money you set aside for surprises. It is part of the total budget.' },
        { key: 'mode', label: 'Set the contingency as', type: 'select', value: c.mode, options: [{ value: 'percent', label: 'A percentage of planned items' }, { value: 'amount', label: 'A fixed amount' }] },
        { key: 'percent', label: 'Percentage', type: 'percent', value: c.mode === 'percent' ? c.value : null, show: function (v) { return v.mode === 'percent'; } },
        { key: 'amount', label: 'Amount', type: 'money', value: c.mode === 'amount' ? c.value : null, show: function (v) { return v.mode === 'amount'; } }
      ],
      live: function (v) {
        var planned = Calc.budget(App.S).items.planned, r = v.mode === 'percent' ? Calc.percentOf(planned, v.percent || 0) : v.amount || 0;
        var left = v.limit === null ? null : v.limit - planned - r;
        return [money(planned) + ' planned + ' + money(r) + ' contingency = ' + money(planned + r) + ' total budget'].concat(left === null ? [] : left < 0 ? money(-left) + ' past your limit' : money(left) + ' of room under your limit');
      },
      onSubmit: function (v) { App.change(function (S) { S.settings.limit = v.limit; S.settings.contingency = { mode: v.mode, value: v.mode === 'percent' ? v.percent : v.amount }; }, 'Saved'); }
    });
  };

  /* ---------- history ---------- */

  function logValue(l, v) { return v === null ? '' : l.unit === 'money' ? money(v) : l.unit === 'date' ? App.date(v) : String(v); }
  function historyView() {
    var log = App.S.log, all = App.ui.allHistory, list = log.slice(all ? 0 : -60).reverse(), days = [];
    if (!log.length) return [h('div', { class: 'notice' }, h('h2', null, 'Nothing has changed yet'), h('p', null, 'Every change to a price, a payment, your limit or your headcount is listed here with its date, so you can see when a number moved and why the total is what it is.'))];
    list.forEach(function (l) {
      var d = Calc.todayISO(new Date(l.at));
      if (!days.length || days[days.length - 1].day !== d) days.push({ day: d, list: [] });
      days[days.length - 1].list.push(l);
    });
    return [h('p', { class: 'muted' }, 'Every change to the money, newest first. The amount on the right is the expected cost after that change.')].concat(days.map(function (d) {
      return h('section', { class: 'block' }, h('h2', null, App.longDate(d.day)), h('ul', { class: 'rows' }, d.list.map(function (l) {
        var from = logValue(l, l.from), to = logValue(l, l.to);
        return h('li', { class: 'row' }, h('span', { class: 'main' }, h('b', null, l.name), h('span', { class: 'num' }, l.what + (from && to ? ': ' + from + ' to ' + to : to ? ': ' + to : from ? ': was ' + from : ''))), h('span', { class: 'end num' }, money(l.total)));
      })));
    }), [h('div', { class: 'actions' }, !all && log.length > 60 ? btn('Show all ' + log.length, function () { App.ui.allHistory = true; App.render(); }) : null, btn('Export history to CSV', function () { App.exportCSV('history'); }))]);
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
      remove: c && !used && App.S.categories.length > 1 ? { run: function (close) { close(); App.change(function (S) { App.remove(S.categories, c.id); }, c.name + ' deleted', true); } } : null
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
        mainFigures(f), it.notes ? h('p', { class: 'small pre' }, it.notes) : null,
        h('div', { class: 'actions' }, btn('Edit item', function () { App.itemForm(it); }, 'primary', 'edit-item'), isTips(it) ? h('a', { class: 'btn', href: '#/tips', onclick: function () { api.close(); } }, 'Open vendor tips') : btn('Add payment', function () { App.paymentForm(null, { itemId: id }); }, '', 'item-pay'), vendor ? btn('Open vendor', function () { App.vendorSheet(vendor.id); }) : null),
        h('h3', { class: 'section-title' }, 'Payments'),
        pays.length ? h('ul', { class: 'rows' }, pays.map(function (p) { return h('li', null, paymentRow(p, true)); })) : h('p', { class: 'empty' }, 'None yet.'),
        f.basis === 'none' ? (pays.length ? h('p', { class: 'small muted' }, 'Add the price under Edit item to see what is still owed.') : null) : f.unscheduled !== 0 && (pays.length || f.basis === 'quoted' || f.basis === 'actual') ? h('p', { class: 'small ' + (f.unscheduled < 0 ? 'over' : 'muted') }, f.unscheduled > 0 ? money(f.unscheduled) + ' has no payment scheduled yet.' : 'Payments are ' + money(-f.unscheduled) + ' more than the expected cost.') : null,
        App.fold('item-details', 'Details', [figures(f), perGuestLine(it, f) ? h('p', { class: 'small muted' }, perGuestLine(it, f)) : null], 'Planned, quoted, actual'));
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
      { key: 'planned', label: 'Planned amount', relabel: function (v) { return guest(v) ? 'Planned amount for each guest' : 'Planned amount'; }, type: 'money', value: it.planned },
      { type: 'live' },
      { key: 'basis', more: true, label: 'Priced', type: 'select', show: own, value: it.basis, options: [{ value: 'fixed', label: 'Fixed price' }, { value: 'guest', label: 'Per guest' }], help: 'For per-guest items, the planned amount is the price for one guest.' },
      { key: 'plannedGuests', more: true, label: 'Planned guest count', type: 'count', value: S.settings.plannedGuests, show: guest, help: 'Used for every per-guest plan in the budget.' },
      { key: 'quoted', more: true, label: 'Quoted', type: 'money', show: own, value: it.quoted, help: 'Include tax, service and tips if the vendor charges them.' },
      { key: 'actual', more: true, label: 'Actual (final bill)', type: 'money', show: own, value: it.actual, help: 'Always the full total. Leave blank until the final bill arrives.' },
      { key: 'vendorId', more: true, label: 'Vendor', type: 'select', show: own, value: it.vendorId || '', options: App.vendorOptions() },
      { key: 'newVendor', more: true, label: 'New vendor name', caps: 'words', show: function (v) { return v.vendorId === '+new'; } },
      { key: 'who', more: true, label: 'Who is paying', type: 'select', value: who, options: whoOptions },
      { key: 'newPayer', more: true, label: 'New person’s name', caps: 'words', show: function (v) { return v.who === '+new'; } }
    ];
    S.payers.forEach(function (p) {
      var s = it.split.filter(function (x) { return x.payerId === p.id; })[0];
      fields.push({ key: 'pct-' + p.id, more: true, label: p.name + ' (%)', type: 'percent', value: s ? s.bps : null, show: split });
    });
    fields.push({ key: 'notes', more: true, label: 'Notes', type: 'textarea', value: it.notes });

    function shares(v) {
      if (v.who === 'split') return S.payers.map(function (p) { return { payerId: p.id, bps: v['pct-' + p.id] || 0 }; }).filter(function (x) { return x.bps > 0; });
      return v.who && v.who !== '+new' ? [{ payerId: v.who, bps: 10000 }] : [];
    }
    function draft(v) {
      return { id: it.id || 'draft', name: v.name, categoryId: v.categoryId, basis: v.basis, planned: v.planned, quoted: v.quoted, actual: v.actual, split: [], vendorId: null, notes: '' };
    }
    UI.form({
      title: item ? 'Edit item' : 'Add an item', fields: fields, more: tips ? 'Who pays, notes' : 'Quote, final bill, price per guest, vendor, who pays, notes',
      live: function (v) {
        var copy = Object.assign({}, S, { settings: Object.assign({}, S.settings, { plannedGuests: v.plannedGuests }) }), d = draft(v), f = Calc.itemFigures(d, copy), lines = [];
        if (f.basis === 'none') return [];
        if (d.basis === 'guest') {
          var n = Calc.headcount(copy).count;
          if (d.planned !== null) lines.push('Planned: ' + money(d.planned) + ' × ' + (v.plannedGuests || 0) + ' = ' + money(f.planned));
          if (d.quoted !== null) lines.push('Quoted: ' + money(d.quoted) + ' × ' + n + ' guests today = ' + money(f.quoted));
        }
        // A plain plan already says what it costs.
        if (d.basis === 'guest' || d.quoted !== null || d.actual !== null) lines.push('Expected cost ' + money(f.expected) + ', ' + (f.difference === 0 ? 'on plan' : money(Math.abs(f.difference)) + (f.difference < 0 ? ' over plan' : ' under plan')));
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
          if (v.who === '+new') { var p = Calc.named(S.payers, v.newPayer); if (!p) S.payers.push(p = { id: Store.uid(), name: v.newPayer, contribution: null }); parts = [{ payerId: p.id, bps: 10000 }]; }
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

  App.views.payments = function (part) {
    if (part !== 'months') part = '';
    var seg = App.S.payments.length ? App.seg('payments', part, [['', 'What is due'], ['months', 'Month by month']]) : null, view = part && seg ? monthsView() : dueView();
    return { title: 'Payments', action: btn('Add payment', function () { App.paymentForm(null); }, 'primary', 'add-payment'), body: [seg].concat(view) };
  };

  function monthsView() {
    var S = App.S, c = Calc.cashByMonth(S), b = Calc.budget(S), now = App.today().slice(0, 7);
    function row(name, paid, due, run, late) { return h('tr', null, h('th', { scope: 'row' }, name), h('td', null, paid ? money(paid) : '–'), h('td', { class: late ? 'over' : '' }, due ? money(due) : '–'), h('td', null, money(run))); }
    return [h('section', { class: 'block' }, h('p', { class: 'muted small' }, 'When the money leaves. Paid amounts sit in the month they were paid, the rest in the month they are due.'),
      h('div', { class: 'scroller', tabindex: '0', role: 'region', 'aria-label': 'Money by month' }, h('table', { class: 'fit' },
        h('thead', null, h('tr', null, ['Month', 'Paid', 'Due', 'So far'].map(function (x) { return h('th', { scope: 'col' }, x); }))),
        h('tbody', null, c.rows.map(function (r) { return row(App.shortMonth(r.month), r.paid, r.due, r.running, r.due && r.month < now); }),
          c.undated ? row('No due date', 0, c.undated, c.dated + c.undated) : null, b.items.unscheduled ? row('Not scheduled', 0, b.items.unscheduled, b.total.expected) : null),
        h('tfoot', null, row('Expected', c.paid, c.due + c.undated + b.items.unscheduled, b.total.expected))))),
      S.payers.length && c.rows.some(function (r) { return r.who.length; }) ? h('section', { class: 'block' }, h('h2', null, 'Who needs it, and when'), h('p', { class: 'muted small' }, 'Unpaid payments only, shared out by who pays for each item.'), c.rows.filter(function (r) { return r.who.length; }).map(function (r) {
        return [h('h3', { class: 'section-title' }, App.month(r.month)), App.ledger(r.who.map(function (w) { return [w.name, money(w.amount)]; }))];
      })) : null,
      h('div', { class: 'actions' }, btn('Export months to CSV', function () { App.exportCSV('months'); }))];
  }

  function dueView() {
    var S = App.S, today = App.today(), t = Calc.paymentTotals(S, today), sorted = Calc.sortPayments(S.payments), b = Calc.budget(S);
    var open = sorted.filter(function (p) { return !p.paidOn; }), paid = sorted.filter(function (p) { return p.paidOn; });
    var groups = [];
    open.forEach(function (p) {
      var st = Calc.paymentStatus(p, today), name = st === 'overdue' ? 'Overdue' : st === 'nodate' ? 'No due date' : App.month(p.due.slice(0, 7));
      if (!groups.length || groups[groups.length - 1].name !== name) groups.push({ name: name, list: [] });
      groups[groups.length - 1].list.push(p);
    });
    var loose = b.rows.filter(function (r) { return r.fig.unscheduled > 0 && (r.fig.basis === 'quoted' || r.fig.basis === 'actual'); });
    return [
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
      ];
  }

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
    var when = (st === 'paid' ? 'Paid ' + App.date(p.paidOn) + (p.payerId ? ' by ' + Calc.nameOf(S.payers, p.payerId) : '') : p.due ? 'Due ' + App.date(p.due) : 'No due date') + (p.photos && p.photos.length ? ' · ' + App.plural(p.photos.length, 'photo') : '');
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
    // A payment for something with no price yet can bring the price with it. A full payment is the price.
    function priceless(v) { var it = Calc.find(S.items, v.itemId); return !!v.itemId && (!it || (!isTips(it) && it.basis === 'fixed' && it.planned === null && it.quoted === null && it.actual === null)); }
    function others(v) { return Calc.sum(S.payments.filter(function (x) { return x.itemId === v.itemId && x.id !== p.id; }), Calc.signed); }
    function price(v) { return !priceless(v) ? null : v.kind === 'full' ? v.amount && v.amount + others(v) : v.cost; }
    UI.form({
      title: pay ? 'Edit payment' : 'Add a payment', more: 'Vendor, how it is paid, notes, receipt photos',
      fields: [
        { key: 'itemId', label: 'Budget item', type: 'select', value: p.itemId, options: options },
        { key: 'kind', label: 'Type', type: 'select', value: p.kind, options: Object.keys(Calc.KIND_LABEL).map(function (k) { return { value: k, label: Calc.KIND_LABEL[k] }; }) },
        { key: 'amount', label: 'Amount', type: 'money', value: p.amount, required: true },
        { key: 'cost', label: 'Full price, if you know it', type: 'money', value: null, help: 'So the budget can show what is still to pay.', show: function (v) { return priceless(v) && v.kind !== 'full'; } },
        { key: 'due', label: 'Due date', type: 'date', value: p.due },
        { type: 'live' },
        { key: 'paid', label: 'This has been paid', type: 'check', value: !!p.paidOn },
        { key: 'paidOn', label: 'Paid on', type: 'date', value: p.paidOn || App.today(), show: function (v) { return v.paid; } },
        { key: 'vendorId', more: true, label: 'Vendor', type: 'select', value: first && first.vendorId || '', options: App.vendorOptions() },
        { key: 'newVendor', more: true, label: 'New vendor name', caps: 'words', show: function (v) { return v.vendorId === '+new'; } },
        { key: 'payerId', more: true, label: 'Paid by', type: 'select', value: p.payerId || (!pay && first && first.split.length === 1 ? first.split[0].payerId : ''), options: [{ value: '', label: 'Not recorded' }].concat(S.payers.map(function (x) { return { value: x.id, label: x.name }; })), show: function () { return S.payers.length > 0; } },
        { key: 'method', more: true, label: 'How it is paid', value: p.method, placeholder: 'Card, check, transfer' },
        { key: 'notes', more: true, label: 'Notes', type: 'textarea', value: p.notes, rows: 2 },
        { key: 'kept', more: true, type: 'node', make: function () { return p.photos && p.photos.length ? [h('p', { class: 'label' }, 'Receipts and invoices'), App.thumbs('payments', p.id)] : null; }, show: function () { return !!(p.photos && p.photos.length); } },
        { key: 'files', more: true, label: p.photos && p.photos.length ? 'Add more photos' : 'Photo of the receipt or invoice', type: 'file', accept: 'image/*', multiple: true, help: 'Kept on this device and in your backups.', show: function () { return !App.noPhotos; } }
      ],
      live: function (v) {
        var it = Calc.find(S.items, v.itemId), cost = price(v), rest = others(v), f = it && Calc.itemFigures(it, S);
        if (priceless(v)) { if (!cost) return []; if (v.kind === 'full') return ['The price goes into the budget as ' + money(cost) + '.']; }
        else if (!it) return [];
        else if (f.basis === 'none') return ['This item has no planned or quoted cost yet. Add one in Budget so the balance is right.'];
        else cost = f.expected;
        var left = cost - rest - Calc.signed({ kind: v.kind, amount: v.amount || 0 });
        return ['Expected cost ' + money(cost) + '.' + (rest ? ' Other payments ' + money(rest) + '.' : ''), left < 0 ? 'With this one, payments are ' + money(-left) + ' more than the cost.' : left === 0 ? 'With this one, the whole cost is covered.' : 'After this one, ' + money(left) + ' still needs a payment.'];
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
        var id = pay ? p.id : Store.uid(), cost = price(v);
        App.change(function (S) {
          var vendor = App.vendorFrom(S, v), it = Calc.find(S.items, v.itemId);
          if (!it) {
            var cat = v.itemId.slice(5);
            it = { id: Store.uid(), name: Calc.nameOf(S.vendors, vendor) || Calc.nameOf(S.categories, cat), categoryId: cat, vendorId: vendor, basis: 'fixed', planned: null, quoted: null, actual: null, split: [], notes: '' };
            S.items.push(it);
          }
          it.vendorId = vendor;
          if (cost) it.planned = cost;
          var next = { itemId: it.id, kind: v.kind, amount: v.amount, due: v.due, paidOn: v.paid ? v.paidOn : null, payerId: v.payerId || null, method: v.method, notes: v.notes };
          if (pay) Object.assign(Calc.find(S.payments, p.id), next); else S.payments.push(Object.assign({ id: id, tipId: null, photos: [] }, next));
        }, 'Payment saved');
        App.attach('payments', id, v.files);
      },
      remove: pay ? { run: function (close) { close(); App.change(function (S) { App.remove(S.payments, p.id); }, 'Payment deleted', true); } } : null
    });
  };

  /* ================= Vendors ================= */

  var STATUS = { considering: 'Considering', contacted: 'Contacted', quoted: 'Quote received', booked: 'Booked', done: 'All done', passed: 'Not using' };
  var ORDER = ['booked', 'quoted', 'contacted', 'considering', 'done', 'passed'];

  App.views.vendors = function (part) {
    var S = App.S, action = btn('Add vendor', function () { vendorForm(null); }, 'primary', 'add-vendor');
    if (part !== 'compare') part = '';
    var seg = S.vendors.length > 1 ? App.seg('vendors', part, [['', 'All vendors'], ['compare', 'Compare quotes']]) : null;
    if (part && seg) return { title: 'Vendors', action: action, body: [seg].concat(compareView()) };
    return {
      title: 'Vendors', action: action,
      body: S.vendors.length ? [seg].concat(ORDER.map(function (st) {
        var list = S.vendors.filter(function (v) { return v.status === st; });
        return list.length ? h('section', { class: 'block' }, h('h2', null, STATUS[st]), h('ul', { class: 'rows' }, list.map(function (v) {
          var owed = Calc.sum(S.items.filter(function (i) { return i.vendorId === v.id; }), function (i) { var f = Calc.itemFigures(i, S); return f.basis === 'none' ? 0 : f.owed; });
          var quote = owed ? null : Calc.quoteTotal(v, S), each = !owed && quote === null && v.quote !== null;
          return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'v-' + v.id, onclick: function () { App.vendorSheet(v.id); } },
            h('span', { class: 'main' }, h('b', null, v.name), h('span', null, [v.service, v.signed ? 'contract signed' : ''].filter(Boolean).join(' · ') || 'No details yet')), h('span', { class: 'end num' }, owed ? [money(owed), h('span', null, owed < 0 ? 'overpaid' : 'owed')] : st !== 'done' && (quote !== null || each) ? [money(each ? v.quote : quote), h('span', null, each ? 'per guest' : 'quote')] : '')));
        }))) : null;
      })) : h('div', { class: 'notice' }, h('h2', null, 'No vendors yet'), h('p', null, 'Keep each vendor’s contact details, what is included, contract notes and status here. Costs and payments link to them from the budget.'))
    };
  };

  function compareView() {
    var S = App.S, groups = Calc.compareVendors(S), n = Calc.headcount(S).count;
    if (!groups.length) return [h('div', { class: 'notice' }, h('h2', null, 'Nothing to compare yet'), h('p', null, 'Add two or more vendors with the same words under “What they do”, such as Photography, and put in what each one quoted. They line up here with the difference in price.'))];
    var each = groups.some(function (g) { return g.list.some(function (x) { return x.vendor.quoteBasis === 'guest' && x.vendor.quote !== null; }); });
    return [!each ? null : n ? h('p', { class: 'muted' }, 'Quotes for each guest are worked out for today’s headcount of ' + n + '.') : h('div', { class: 'notice' }, h('p', null, 'Some quotes are for each guest. Add the number of guests you expect to compare them.'), h('div', { class: 'actions' }, btn('Set the guest count', App.headcountForm, 'primary', 'cq-count')))].concat(groups.map(function (g) {
      return h('section', { class: 'block' }, h('h2', null, g.service), h('ul', { class: 'rows' }, g.list.map(function (x) {
        var v = x.vendor;
        return h('li', { class: 'compare' }, h('button', { type: 'button', class: 'row', 'data-key': 'cq-' + v.id, onclick: function () { App.vendorSheet(v.id); } },
          h('span', { class: 'main' }, h('b', null, v.name), h('span', null, STATUS[v.status]), v.included ? h('span', { class: 'pre' }, v.included) : null),
          h('span', { class: 'end num' }, x.total === null ? v.quote === null ? h('span', null, 'no quote yet') : [money(v.quote), h('span', null, 'per guest')] : [money(x.total), v.quoteBasis === 'guest' ? h('span', null, money(v.quote) + ' each') : null, h('span', null, x.above === 0 ? 'lowest' : money(x.above) + ' more')])),
          x.total === null || v.status === 'booked' || v.status === 'done' ? null : h('button', { type: 'button', class: 'btn', 'data-key': 'uq-' + v.id, 'aria-label': 'Choose ' + v.name, onclick: function () { useQuote(v, g); } }, 'Choose'));
      })));
    }), [h('p', { class: 'muted small' }, 'The lowest price is not always the best one. Check what each quote includes, and whether tax, service and travel are in it.')]);
  }

  // Books a vendor and puts their quote into the budget in one step.
  function useQuote(v, g) {
    var S = App.S, n = Calc.headcount(S).count, options = [{ value: '', label: 'Leave the budget as it is' }], word = g.service.toLowerCase();
    function free(i) { return !i.vendorId && !isTips(i) && (i.name.toLowerCase() === word || Calc.nameOf(S.categories, i.categoryId).toLowerCase() === word); }
    var near = S.items.filter(function (i) { return i.vendorId === v.id && !isTips(i); })[0] || S.items.filter(free)[0];
    var cat = S.categories.filter(function (c) { var k = c.name.toLowerCase(); return k.indexOf(word) >= 0 || word.indexOf(k) >= 0; })[0];
    S.categories.forEach(function (c) { options.push({ group: c.name, options: S.items.filter(function (i) { return i.categoryId === c.id && !isTips(i); }).map(function (i) { return { value: i.id, label: i.name }; }).concat([{ value: '+new:' + c.id, label: 'New item in ' + c.name }]) }); });
    var others = g.list.map(function (x) { return x.vendor; }).filter(function (o) { return o.id !== v.id && o.status !== 'passed'; });
    // A plan made as one total cannot turn into a price for each guest, or the other way round, so those become plain totals.
    function blank(it) { return it.planned === null && it.quoted === null && it.actual === null; }
    function fits(it) { return !it || it.basis === v.quoteBasis || blank(it); }
    UI.form({
      title: 'Choose ' + v.name, submit: 'Choose', fields: [
        { key: 'itemId', label: 'Put the quote on this budget item', type: 'select', value: near ? near.id : cat ? '+new:' + cat.id : '', options: options }, { type: 'live' },
        { key: 'others', label: others.length === 1 ? 'Mark ' + others[0].name + ' as not using' : 'Mark the other ' + others.length + ' as not using', type: 'check', value: true, show: function () { return others.length > 0; } }],
      live: function (x) {
        if (!x.itemId) return ['They will be marked as booked. The budget does not change.'];
        var it = Calc.find(S.items, x.itemId), total = money(Calc.quoteTotal(v, S)), out = [];
        if (v.quoteBasis === 'guest') out.push(fits(it) ? 'Quoted: ' + money(v.quote) + ' for each guest, ' + total + ' for ' + n + ' guests today.' : 'This item has one fixed plan, so the quote goes in as ' + total + ' for ' + n + ' guests. It will not move with the headcount.');
        else { out.push('Quoted: ' + total + '.'); if (!fits(it) && it.planned !== null) out.push('This item’s plan for each guest becomes one total, ' + money(Calc.itemFigures(it, S).planned) + '.'); }
        if (!it || blank(it)) out.push('Your plan is set to the same amount.');
        if (it && it.actual !== null) out.push('This item already has a final bill, which stays the expected cost.');
        else if (it && it.quoted !== null) out.push('This replaces the quote already there.');
        return out;
      },
      onSubmit: function (x) {
        App.change(function (S) {
          var it = Calc.find(S.items, x.itemId);
          Calc.find(S.vendors, v.id).status = 'booked';
          if (x.others) others.forEach(function (o) { Calc.find(S.vendors, o.id).status = 'passed'; });
          if (!x.itemId) return;
          if (!it) { it = { id: Store.uid(), name: g.service, categoryId: x.itemId.slice(5), vendorId: null, basis: v.quoteBasis, planned: null, quoted: null, actual: null, split: [], notes: '' }; S.items.push(it); }
          it.vendorId = v.id;
          // With no plan to compare it with, the quote chosen is the plan.
          if (blank(it)) it.planned = v.quote;
          if (fits(it)) { it.basis = v.quoteBasis; it.quoted = v.quote; }
          else if (v.quoteBasis === 'guest') it.quoted = Calc.quoteTotal(v, S);
          else { if (it.planned !== null) it.planned = Calc.itemFigures(it, S).planned; it.basis = 'fixed'; it.quoted = v.quote; }
        }, v.name + ' is booked', true);
      }
    });
  }

  App.vendorSheet = function (id) {
    UI.sheet(function () { var v = Calc.find(App.S.vendors, id); return v ? v.name : ''; }, function () {
      var S = App.S, v = Calc.find(S.vendors, id);
      if (!v) return null;
      var items = S.items.filter(function (i) { return i.vendorId === id; }), pays = Calc.sortPayments(S.payments.filter(function (p) { return items.some(function (i) { return i.id === p.itemId; }); }));
      var web = v.website && App.webLink(v.website), soon = S.appointments.filter(function (a) { return a.vendorId === id; }).sort(function (a, b) { return a.date + a.time < b.date + b.time ? -1 : 1; });
      function text(label, t) { return t ? [h('h3', { class: 'section-title' }, label), h('p', { class: 'pre' }, t)] : null; }
      return h('div', null,
        h('p', null, h('span', { class: 'tag' }, STATUS[v.status]), ' ', v.signed ? h('span', { class: 'tag' }, 'Contract signed') : null),
        h('p', { class: 'muted' }, [v.service, v.contact].filter(Boolean).join(' · ')),
        h('div', { class: 'actions' }, v.phone ? h('a', { class: 'btn', href: App.tel(v.phone) }, 'Call') : null, v.email ? h('a', { class: 'btn', href: 'mailto:' + encodeURIComponent(v.email).replace('%40', '@') }, 'Email') : null, web ? h('a', { class: 'btn', href: web, target: '_blank', rel: 'noopener noreferrer' }, 'Website') : null, btn('Edit vendor', function () { vendorForm(v); }, 'primary', 'edit-vendor')),
        v.quote === null ? null : h('p', null, 'Quoted ' + (v.quoteBasis !== 'guest' ? money(v.quote) : money(v.quote) + ' for each guest' + (Calc.quoteTotal(v, S) === null ? '' : ', or ' + money(Calc.quoteTotal(v, S)) + ' for ' + Calc.headcount(S).count)) + '.'),
        text('What is included', v.included), text('Contract notes', v.contract),
        h('h3', { class: 'section-title' }, 'Contract and other papers'), App.thumbs('vendors', id) || h('p', { class: 'empty' }, 'No photos yet.'), App.noPhotos ? null : h('div', { class: 'actions' }, btn('Add photos', function () { photosForm(id); }, '', 'v-photos')),
        h('h3', { class: 'section-title' }, 'Appointments'), soon.length ? h('ul', { class: 'rows' }, soon.map(function (a) { return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'va-' + a.id, onclick: function () { App.appointmentForm(a); } }, h('span', { class: 'main' }, h('b', null, a.title), h('span', null, [App.date(a.date), App.time(a.time), a.where].filter(Boolean).join(' · '))))); })) : h('p', { class: 'empty' }, 'None yet.'),
        h('div', { class: 'actions' }, btn('Add appointment', function () { App.appointmentForm(null, { vendorId: id }); }, '', 'v-appt')),
        h('h3', { class: 'section-title' }, 'Costs'),
        items.length ? h('ul', { class: 'rows' }, items.map(function (i) { return h('li', null, itemRow({ item: i, fig: Calc.itemFigures(i, S) })); })) : h('p', { class: 'empty' }, 'Choose this vendor on a budget item to see its costs here.'),
        pays.length ? [h('h3', { class: 'section-title' }, 'Payments'), h('ul', { class: 'rows' }, pays.map(function (p) { return h('li', null, paymentRow(p, true)); }))] : null);
    });
  };

  function photosForm(id) {
    UI.form({ title: 'Add photos', fields: [{ key: 'files', label: 'Photos of a contract, quote or menu', type: 'file', accept: 'image/*', multiple: true, help: 'Kept on this device and in your backups. A PDF cannot be added, but a screenshot of one can.' }],
      check: function (v) { return v.files.length ? {} : { files: 'Choose at least one photo.' }; }, onSubmit: function (v) { App.attach('vendors', id, v.files); } });
  }

  function vendorForm(v) {
    var x = v || { name: '', service: '', status: 'considering', contact: '', phone: '', email: '', website: '', included: '', contract: '', signed: false, quote: null, quoteBasis: 'fixed' }, jobs = [];
    App.S.vendors.map(function (y) { return y.service; }).concat(['Venue', 'Catering', 'Photography', 'Video', 'Music', 'Flowers', 'Cake', 'Hair and makeup', 'Officiant', 'Transport', 'Rentals', 'Invitations']).forEach(function (n) { if (n && jobs.indexOf(n) < 0) jobs.push(n); });
    UI.form({
      title: v ? 'Edit vendor' : 'Add a vendor', focus: v ? null : 'name', more: 'Quote, contact, email, website, contract',
      fields: [
        { key: 'name', label: 'Business name', value: x.name, required: true, caps: 'words' }, { key: 'service', label: 'What they do', value: x.service, caps: 'sentences', placeholder: 'Photography, music, flowers', suggest: jobs },
        { key: 'status', label: 'Status', type: 'select', value: x.status, options: Object.keys(STATUS).map(function (k) { return { value: k, label: STATUS[k] }; }) },
        { key: 'phone', label: 'Phone', type: 'tel', value: x.phone },
        { key: 'quote', more: true, label: 'Their quote', type: 'money', value: x.quote, help: 'Include tax and service. It stays out of the budget until you choose them. Vendors with the same words under “What they do” line up under Compare quotes.' }, { key: 'quoteBasis', more: true, label: 'The quote is', type: 'select', value: x.quoteBasis, options: [{ value: 'fixed', label: 'One total' }, { value: 'guest', label: 'For each guest' }], show: function (n) { return n.quote !== null; } },
        { key: 'contact', more: true, label: 'Contact person', value: x.contact, caps: 'words' }, { key: 'email', more: true, label: 'Email', type: 'email', value: x.email }, { key: 'website', more: true, label: 'Website', type: 'url', value: x.website },
        { key: 'included', more: true, label: 'What is included', type: 'textarea', value: x.included, rows: 4 }, { key: 'contract', more: true, label: 'Contract notes', type: 'textarea', value: x.contract, rows: 4, help: 'Cancellation terms, overtime, arrival time, what is not covered.' },
        { key: 'signed', more: true, label: 'Contract signed', type: 'check', value: x.signed }
      ],
      onSubmit: function (n) { App.change(function (S) { if (v) Object.assign(Calc.find(S.vendors, v.id), n); else S.vendors.push(Object.assign({ id: Store.uid(), photos: [] }, n)); }, 'Vendor saved'); },
      remove: v ? { run: function (close) { close(); App.change(function (S) { S.tips.forEach(function (t) { if (t.vendorId === v.id) { if (t.baseMode === 'vendor') t.base = Calc.tipBase(t, S); t.baseMode = 'custom'; t.vendorId = null; } }); App.remove(S.vendors, v.id); S.appointments.forEach(function (a) { if (a.vendorId === v.id) a.vendorId = null; }); S.items.forEach(function (i) { if (i.vendorId === v.id) i.vendorId = null; }); }, v.name + ' deleted. Its costs and payments stay in the budget.', true); } } : null
    });
  }
  App.vendorForm = vendorForm;
})(window);
