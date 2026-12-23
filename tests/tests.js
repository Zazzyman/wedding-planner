/* Worked examples. Every "expected" value was worked out by hand, not copied from the app.
   Open tests/index.html in a browser to run. Nothing here reads or changes a saved plan. */
(function () {
  'use strict';
  var C = window.Calc, St = window.Store, results = [], section = '';
  function group(n) { section = n; }
  function is(name, got, want) { results.push({ section: section, name: name, got: String(got), want: String(want), ok: got === want }); }
  function m(c) { return C.formatMoney(c, 'USD'); }

  /* ---------- the worked example ---------- */
  function example() {
    var s = St.blank(), cat = {};
    s.categories.forEach(function (c) { cat[c.name] = c.id; });
    s.settings.plannedGuests = 100; s.settings.headcountMode = 'notDeclined';
    s.settings.contingency = { mode: 'percent', value: 1000 };
    s.payers = [{ id: 'A', name: 'Payer A', contribution: 1200000 }, { id: 'B', name: 'Payer B', contribution: 300000 }, { id: 'C', name: 'Payer C', contribution: null }];
    s.vendors = [{ id: 'v1', name: 'Vendor, "One"', service: '', status: 'booked', contact: '', phone: '', email: '', website: '', included: '', contract: '', signed: true }];
    s.households = [{ id: 'h', name: 'Household', address: '', inviteSent: true, notes: '', gifts: [] }];
    function guests(n, rsvp) { for (var i = 0; i < n; i++) s.guests.push({ id: rsvp + i, householdId: 'h', name: 'Guest', plusOne: false, rsvp: rsvp, meal: '', allergies: '', tableId: null }); }
    guests(80, 'yes'); guests(12, 'awaiting'); guests(8, 'no');
    function item(id, name, c, basis, p, q, a, split, vendor) { s.items.push({ id: id, name: name, categoryId: cat[c], vendorId: vendor || null, basis: basis, planned: p, quoted: q, actual: a, split: split, notes: '' }); }
    item('hall', 'Hall', 'Venue', 'fixed', 500000, 540000, null, [{ payerId: 'A', bps: 6000 }, { payerId: 'B', bps: 4000 }], 'v1');
    item('dinner', 'Dinner', 'Catering', 'guest', 8500, 8850, null, [{ payerId: 'A', bps: 10000 }]);
    item('flowers', 'Flowers', 'Flowers and decor', 'fixed', 120000, 115000, 118743, [{ payerId: 'A', bps: 3333 }, { payerId: 'B', bps: 3333 }, { payerId: 'C', bps: 3334 }]);
    item('music', 'Music', 'Music', 'fixed', 90000, null, null, []);
    item('rings', 'Rings', 'Attire and rings', 'fixed', null, null, 64010, [{ payerId: 'B', bps: 10000 }]);
    function pay(id, it, kind, amt, due, paid, by) { s.payments.push({ id: id, itemId: it, kind: kind, amount: amt, due: due, paidOn: paid, payerId: by, method: '', notes: '' }); }
    pay('p1', 'hall', 'deposit', 135000, '2027-01-15', '2027-01-10', 'A');
    pay('p2', 'hall', 'balance', 405000, '2027-07-15', null, null);
    pay('p3', 'dinner', 'deposit', 200000, '2027-02-01', '2027-02-01', 'A');
    pay('p4', 'flowers', 'full', 118743, '2027-03-01', '2027-03-01', 'C');
    pay('p5', 'rings', 'full', 70000, null, '2027-03-05', 'B');
    pay('p6', 'rings', 'refund', 5990, null, '2027-03-09', 'B');
    return s;
  }
  window.exampleState = example;
  var s = example(), b = C.budget(s), f = {};
  b.rows.forEach(function (r) { f[r.item.id] = r.fig; });

  group('1. Each item');
  is('Hall: quoted 5,400.00, so expected is 5,400.00', m(f.hall.expected), '$5,400.00');
  is('Hall: owed = 5,400.00 − 1,350.00', m(f.hall.owed), '$4,050.00');
  is('Hall: difference = 5,000.00 − 5,400.00', m(f.hall.difference), '($400.00)');
  is('Dinner: planned = 85.00 × 100 planned guests', m(f.dinner.planned), '$8,500.00');
  is('Dinner: quoted = 88.50 × 92 (80 attending + 12 awaiting)', m(f.dinner.quoted), '$8,142.00');
  is('Dinner: owed = 8,142.00 − 2,000.00', m(f.dinner.owed), '$6,142.00');
  is('Flowers: final bill 1,187.43 replaces the 1,150.00 quote', m(f.flowers.expected), '$1,187.43');
  is('Flowers: owed after paying 1,187.43', m(f.flowers.owed), '$0.00');
  is('Music: only planned, so expected is the plan', m(f.music.expected), '$900.00');
  is('Rings: paid = 700.00 − 59.90 refund', m(f.rings.paid), '$640.10');
  is('Rings: not planned, so difference = 0 − 640.10', m(f.rings.difference), '($640.10)');

  group('2. Totals and contingency');
  is('Planned = 5,000 + 8,500 + 1,200 + 900 + 0', m(b.items.planned), '$15,600.00');
  is('Contingency = 10% of 15,600.00', m(b.contingency.amount), '$1,560.00');
  is('Total budget = 15,600.00 + 1,560.00', m(b.total.planned), '$17,160.00');
  is('Quoted = 5,400.00 + 8,142.00 + 1,150.00', m(b.total.quoted), '$14,692.00');
  is('Actual = 1,187.43 + 640.10', m(b.total.actual), '$1,827.53');
  is('Expected = 5,400 + 8,142 + 1,187.43 + 900 + 640.10', m(b.total.expected), '$16,269.53');
  is('Paid = 1,350 + 2,000 + 1,187.43 + 640.10', m(b.total.paid), '$5,177.53');
  is('Owed = 4,050 + 6,142 + 0 + 900 + 0', m(b.total.owed), '$11,092.00');
  is('Paid + owed = expected', m(b.total.paid + b.total.owed), '$16,269.53');
  is('Left in the budget = 17,160.00 − 16,269.53', m(b.total.difference), '$890.47');
  is('Contingency used = 16,269.53 − 15,600.00', m(b.contingency.used), '$669.53');
  is('Contingency left = 1,560.00 − 669.53', m(b.contingency.left), '$890.47');

  group('3. Who pays');
  var P = b.payers;
  is('Flowers split in thirds: A gets 395.77', m(P.list[0].items[2].amount), '$395.77');
  is('Flowers split in thirds: C gets the odd cents, 395.89', m(P.list[2].items[0].amount), '$395.89');
  is('A = 3,240.00 + 8,142.00 + 395.77', m(P.list[0].assigned), '$11,777.77');
  is('B = 2,160.00 + 395.77 + 640.10', m(P.list[1].assigned), '$3,195.87');
  is('Nobody yet = music', m(P.unassigned.assigned), '$900.00');
  is('All shares add back to expected', m(P.total.assigned), '$16,269.53');
  is('A has paid 1,350.00 + 2,000.00', m(P.list[0].paid), '$3,350.00');
  is('B offered 3,000.00 and is 195.87 past it', m(P.list[1].room), '($195.87)');

  group('4. Headcount');
  var g = C.guestCost(s);
  is('Cost of one more guest', m(g.perGuest), '$88.50');
  is('Fixed = 16,269.53 − 8,142.00', m(g.fixed), '$8,127.53');
  is('Today, 92 guests', m(C.costAt(s, 92)), '$16,269.53');
  is('112 guests = 8,127.53 + 88.50 × 112', m(C.costAt(s, 112)), '$18,039.53');
  is('20 more guests cost 20 × 88.50 more', m(C.costAt(s, 112) - C.costAt(s, 92)), '$1,770.00');
  is('72 guests = 8,127.53 + 88.50 × 72', m(C.costAt(s, 72)), '$14,499.53');
  is('Average = 16,269.53 ÷ 92 = 176.8427…', m(C.averagePerGuest(1626953, 92)), '$176.84');
  is('Average with no guests is blank, not an error', C.averagePerGuest(100, 0), null);
  s.settings.headcountMode = 'confirmed';
  is('Confirmed only: 88.50 × 80', m(C.itemFigures(s.items[1], s).quoted), '$7,080.00');
  is('The plan does not move when the headcount does', m(C.itemFigures(s.items[1], s).planned), '$8,500.00');
  s.settings.headcountMode = 'planned';
  is('Planned number: a half-typed guest list does not change costs', m(C.itemFigures(s.items[1], s).quoted), '$8,850.00');
  s.settings.plannedGuests = null;
  is('No planned number yet: the guest list is used, not zero', C.headcount(s).count, 92);
  s.settings.plannedGuests = 100; s.settings.headcountMode = 'notDeclined';

  group('5. Cents and rounding');
  is('0.10 + 0.20 = 0.30 exactly', C.parseMoney('0.10').value + C.parseMoney('0.20').value, 30);
  is('"1,234.56" reads as 123456 cents', C.parseMoney('1,234.56').value, 123456);
  is('"$1,234.5" reads as 1,234.50', C.parseMoney('$1,234.5').value, 123450);
  is('"12,50" reads as 12.50', C.parseMoney('12,50').value, 1250);
  is('".99" reads as 0.99', C.parseMoney('.99').value, 99);
  is('Blank stays blank, not zero', C.parseMoney('  ').value, null);
  is('"0" is zero, not blank', C.parseMoney('0').value, 0);
  ['12.345', '-5', 'abc', '1,23,4', '.', '1.2.3', '99999999999'].forEach(function (t) { is('"' + t + '" is refused', C.parseMoney(t).ok, false); });
  is('10.00 split three ways: 3.34 + 3.33 + 3.33', C.allocate(1000, [3334, 3333, 3333]).parts.join('+'), '334+333+333');
  is('0.01 split in half still totals 0.01', C.sum(C.allocate(1, [5000, 5000]).parts), 1);
  is('7.5% of 333.33 = 24.99975, rounds to 25.00', m(C.percentOf(33333, 750)), '$25.00');
  is('999,999,999.99 prints correctly', m(99999999999), '$999,999,999.99');

  group('6. Paying too much, and past the contingency');
  var o = example(); o.payments.push({ id: 'x', itemId: 'flowers', kind: 'installment', amount: 10000, due: null, paidOn: '2027-04-01', payerId: null, method: '', notes: '' });
  is('Overpaid by 100.00 shows as (100.00) owed', m(C.itemFigures(o.items[2], o).owed), '($100.00)');
  is('Paid + owed still equals expected', C.budget(o).total.paid + C.budget(o).total.owed, 1626953);
  o = example(); o.items[3].actual = 300000;
  var ob = C.budget(o);
  is('Music comes in at 3,000.00: over budget by 1,209.53', m(ob.total.difference), '($1,209.53)');
  is('Contingency is used up, not negative', m(ob.contingency.left), '$0.00');
  o = example(); o.settings.contingency = { mode: 'amount', value: 200000 };
  is('Fixed contingency of 2,000.00: total budget 17,600.00', m(C.budget(o).total.planned), '$17,600.00');
  var e = C.budget(St.blank());
  is('An empty budget is all zeros', [e.total.planned, e.total.expected, e.total.paid, e.total.owed].join(), '0,0,0,0');

  group('7. Dates, order and what is due next');
  is('Days from Dec 25, 2026 to Aug 14, 2027', C.daysBetween('2026-12-25', '2027-08-14'), 232);
  is('Daylight saving does not shift a day', C.daysBetween('2027-03-13', '2027-03-15'), 2);
  is('Feb 30 is refused', C.isDate('2027-02-30'), false);
  is('June ends on the 30th', C.monthEnd('2027-06'), '2027-06-30');
  function P2(id, due, paid) { return { id: id, itemId: 'music', kind: 'deposit', amount: 100, due: due, paidOn: paid || null, payerId: null, method: '', notes: '' }; }
  var list = [P2('later', '2027-05-01'), P2('none', null), P2('paid', '2027-01-01', '2027-01-01'), P2('late', '2027-02-01'), P2('soon', '2027-03-10')];
  is('Overdue first, then by date, undated, then paid', C.sortPayments(list).map(function (p) { return p.id; }).join(), 'late,soon,later,none,paid');
  is('Due yesterday is overdue', C.paymentStatus(P2('a', '2027-02-28'), '2027-03-01'), 'overdue');
  is('Due today is not overdue', C.paymentStatus(P2('a', '2027-03-01'), '2027-03-01'), 'today');
  is('Paid late is paid, not overdue', C.paymentStatus(P2('a', '2027-01-01', '2027-02-01'), '2027-03-01'), 'paid');
  var n = St.blank(); n.items = example().items; n.payments = list;
  n.tasks = [{ id: 'march', month: '2027-03', title: 'x', due: null, done: false }, { id: 'exact', month: '2027-03', title: 'x', due: '2027-03-05', done: false }, { id: 'done', month: '2027-01', title: 'x', due: null, done: true }];
  is('Next three mixes payments and tasks', C.nextDue(n, '2027-03-01', 3).map(function (x) { return x.id; }).join(), 'late,exact,soon');
  n.settings.weddingDate = '2027-08-14';
  is('A wedding-month task is due on the day', C.taskDue({ month: '2027-08', due: null }, '2027-08-14'), '2027-08-14');
  is('12:30 AM comes after 11 PM on the timeline', C.sortEvents([{ time: '00:30' }, { time: '23:00' }, { time: '' }, { time: '09:00' }]).map(function (x) { return x.time || '-'; }).join(), '09:00,23:00,00:30,-');

  group('8. CSV');
  var csv = C.budgetCSV(s), rows = parse(csv), head = rows[0], total = rows[rows.length - 1], bodyRows = rows.slice(1, -1);
  is('Starts with the mark Excel needs for accents', csv.charCodeAt(0), 0xfeff);
  is('Commas and quotes in names survive', bodyRows[0][2], 'Vendor, "One"');
  ['Planned', 'Quoted', 'Actual', 'Expected cost', 'Paid', 'Still owed', 'Difference (planned minus expected)'].forEach(function (h) {
    var i = head.indexOf(h), t = bodyRows.reduce(function (a, r) { return a + Math.round(Number(r[i] || 0) * 100); }, 0);
    is('Column "' + h + '" adds up to its TOTAL', C.decimal(t), total[i]);
  });
  is('TOTAL still owed matches the app', total[head.indexOf('Still owed')], '11092.00');
  is('A name that looks like a formula is made safe', C.csvText('=SUM(A1:A9)'), "'=SUM(A1:A9)");
  is('Every row has the same number of columns', rows.every(function (r) { return r.length === head.length; }), true);

  group('9. Backup and restore');
  var back = St.readBackup(St.backupText(s));
  is('A restored backup gives the same budget', JSON.stringify(C.budget(back.state).total), JSON.stringify(C.budget(s).total));
  is('Every section survives the round trip', ['items', 'payments', 'vendors', 'payers', 'guests', 'households', 'tasks', 'categories'].every(function (k) { return JSON.stringify(back.state[k]) === JSON.stringify(St.normalize(s)[k]); }), true);
  is('A damaged file is refused', St.readBackup('{"app":"wedd').ok, false);
  is('A file from something else is refused', St.readBackup('{"hello":1}').ok, false);
  var bad = JSON.parse(St.backupText(s)); bad.payments[0].itemId = 'gone'; bad.payments[1].amount = 12.5; bad.items[0].planned = 'lots';
  var fixed = St.readBackup(JSON.stringify(bad)).state;
  is('A payment that lost its item is kept, not dropped', C.sum(fixed.payments.filter(function (p) { return p.paidOn; }), C.signed), 517753);
  is('Cross-checks still agree after repair', C.budget(fixed).checks.every(function (c) { return c.ok; }), true);
  var blank = St.blank();
  is('A new plan has no prices, vendors, guests or payers', [blank.items, blank.payments, blank.vendors, blank.guests, blank.payers, blank.events].every(function (l) { return l.length === 0; }) && blank.settings.names === '' && blank.settings.contingency.value === null, true);

  group('10. Five thousand random budgets');
  var seed = 20270814; function rnd(n) { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 2147483648 * n); }
  var failed = 0, csvBad = 0, slopeBad = 0;
  for (var k = 0; k < 5000; k++) {
    var r = St.blank(), mny = function (blankOdds) { return rnd(10) < blankOdds ? null : rnd(2500000); };
    r.settings.plannedGuests = rnd(300); r.settings.headcountMode = 'planned';
    r.settings.contingency = rnd(2) ? { mode: 'percent', value: rnd(2500) } : { mode: 'amount', value: rnd(500000) };
    for (var a = 0; a < rnd(5); a++) r.payers.push({ id: 'p' + a, name: 'p' + a, contribution: mny(5) });
    for (var i = 0; i < 1 + rnd(12); i++) {
      var left = 10000, sp = r.payers.map(function (p) { var w = rnd(left + 1); left -= w; return { payerId: p.id, bps: w }; }).filter(function (x) { return x.bps; }), per = rnd(3) === 0;
      var amt = function (o) { var v = mny(o); return v === null ? null : per ? v % 30000 : v; };
      r.items.push({ id: 'i' + i, name: 'i' + i, categoryId: r.categories[rnd(15)].id, vendorId: null, basis: per ? 'guest' : 'fixed', planned: amt(2), quoted: amt(5), actual: mny(7), split: sp, notes: '' });
    }
    for (var q = 0; q < rnd(20); q++) r.payments.push({ id: 'y' + q, itemId: 'i' + rnd(r.items.length), kind: rnd(8) ? 'deposit' : 'refund', amount: 1 + rnd(900000), due: null, paidOn: rnd(2) ? '2027-01-01' : null, payerId: r.payers.length && rnd(3) ? r.payers[rnd(r.payers.length)].id : null, method: '', notes: '' });
    var rb = C.budget(r);
    if (!rb.checks.every(function (c) { return c.ok && Number.isSafeInteger(c.left); })) failed++;
    if (C.costAt(r, rb.headcount.count) !== rb.total.expected) slopeBad++;
    if (k % 10 === 0) {
      var x = parse(C.budgetCSV(r)), T = x[x.length - 1];
      for (var c = 7; c < 14; c++) if (x.slice(1, -1).reduce(function (t, w) { return t + Math.round(Number(w[c] || 0) * 100); }, 0) !== Math.round(Number(T[c]) * 100)) csvBad++;
    }
  }
  is('Budgets where any cross-check failed', failed, 0);
  is('Budgets where the headcount view disagreed with the budget', slopeBad, 0);
  is('CSV columns that did not add up (500 files)', csvBad, 0);

  // A small CSV reader, written separately from the writer it checks.
  function parse(t) {
    var out = [], row = [], cell = '', q = false; t = t.replace(/^\ufeff/, '');
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
      else if (ch === '"') q = true; else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\r') { /* part of the line end */ } else if (ch === '\n') { row.push(cell); out.push(row); row = []; cell = ''; } else cell += ch;
    }
    return out;
  }

  /* ---------- report ---------- */
  var bad2 = results.filter(function (r) { return !r.ok; }).length, out = document.getElementById('out'), now = '', table;
  document.getElementById('sum').textContent = bad2 ? bad2 + ' of ' + results.length + ' tests failed.' : 'All ' + results.length + ' tests passed.';
  if (bad2) document.getElementById('sum').className = 'bad';
  results.forEach(function (r) {
    if (r.section !== now) { now = r.section; var h2 = document.createElement('h2'); h2.textContent = now; out.appendChild(h2); table = document.createElement('table'); table.innerHTML = '<tr><th>Check</th><th>Worked by hand</th><th>App</th><th></th></tr>'; out.appendChild(table); }
    var tr = table.insertRow(); [r.name, r.want.slice(0, 80), r.got.slice(0, 80), r.ok ? 'Pass' : 'FAIL'].forEach(function (t, i) { var td = tr.insertCell(); td.textContent = t; if (i === 3 && !r.ok) td.className = 'bad'; });
  });
  document.title = bad2 ? 'FAILED' : 'Passed';
})();
