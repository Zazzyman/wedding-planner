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

  /* ---------- honeymoon ---------- */
  group('Honeymoon budget');
  var hs = example(), before = JSON.stringify(C.budget(hs).total);
  function trip(id, kind, p, a, paid, due) { hs.honeymoon.items.push({ id: id, name: id, kind: kind, planned: p, actual: a, paid: paid, due: due, date: null, confirmation: '', notes: '' }); }
  hs.honeymoon.limit = 600000;
  trip('Flights', 'Flights', 140000, 138640, 138640, '2027-02-01'); trip('Hotel', 'Lodging', 200000, null, 50000, '2027-01-20'); trip('Car', 'Getting around', null, 31025, 40000, '2027-01-05');
  var ht = C.tripTotals(hs);
  is('Planned = 1,400 + 2,000 + 0', m(ht.planned), '$3,400.00');
  is('Expected = 1,386.40 + 2,000 + 310.25', m(ht.expected), '$3,696.65');
  is('Paid = 1,386.40 + 500 + 400', m(ht.paid), '$2,286.40');
  is('Owed = 0 + 1,500 − 89.75 overpaid', m(ht.owed), '$1,410.25');
  is('Left of 6,000.00 = 6,000 − 3,696.65', m(ht.left), '$2,303.35');
  is('The wedding budget does not change', JSON.stringify(C.budget(hs).total) === before, true);
  is('Next due lists the hotel, not the paid flights or overpaid car', C.nextDue(hs, '2026-12-23').filter(function (x) { return x.type === 'trip'; }).map(function (x) { return x.id; }).join(), 'Hotel');

  /* ---------- tips ---------- */
  group('Vendor tips');
  var ts = example();
  function tip(id, o) { ts.tips.push(Object.assign({ id: id, name: id, vendorId: null, guide: '', method: 'flat', bps: null, amount: null, people: null, baseMode: 'custom', base: null, included: false, handler: '', ready: false, givenOn: null, given: null, notes: '' }, o)); }
  tip('hall', { method: 'percent', bps: 1800, vendorId: 'v1', baseMode: 'vendor' }); tip('hair', { method: 'percent', bps: 1750, base: 123456 }); tip('crew', { method: 'each', amount: 2500, people: 4 }); tip('officiant', { amount: 7500 }); tip('caterer', { method: 'percent', bps: 2000, base: 800000, included: true });
  function tipOf(id) { return m(C.tipAmount(C.find(ts.tips, id), ts)); }
  is('18% of the hall’s 5,400.00 quote', tipOf('hall'), '$972.00');
  is('17.5% of 1,234.56 = 216.048', tipOf('hair'), '$216.05');
  is('4 people at 25.00', tipOf('crew'), '$100.00');
  is('Already in the bill, so nothing extra', tipOf('caterer'), '$0.00');
  is('Total = 972 + 216.05 + 100 + 75', m(C.tipTotals(ts).total), '$1,363.05');
  ts.settings.tipRound = 500;
  is('Rounded up to the next 5.00: 975 + 220 + 100 + 75', m(C.tipTotals(ts).total), '$1,370.00');
  ts.settings.tipRound = 0;
  C.syncTips(ts);
  is('Not in the budget unless asked', m(C.budget(ts).total.expected), '$16,269.53');
  ts.items.push({ id: 'tips', name: 'Vendor tips', categoryId: ts.categories[14].id, vendorId: null, basis: 'fixed', planned: null, quoted: 0, actual: null, split: [{ payerId: 'A', bps: 10000 }], notes: '' }); ts.settings.tipItemId = 'tips'; C.syncTips(ts);
  is('Counted: expected = 16,269.53 + 1,363.05', m(C.budget(ts).total.expected), '$17,632.58');
  var crew = C.find(ts.tips, 'crew'); crew.givenOn = '2027-08-14'; crew.given = 10000; C.syncTips(ts); C.syncTips(ts);
  is('Handing over 100.00: paid = 5,177.53 + 100', m(C.budget(ts).total.paid), '$5,277.53');
  is('Owed = 17,632.58 − 5,277.53', m(C.budget(ts).total.owed), '$12,355.05');
  is('One payment only, credited to whoever pays for tips', ts.payments.filter(function (p) { return p.tipId; }).map(function (p) { return p.payerId; }).join(), 'A');
  is('All eight cross-checks still agree', C.budget(ts).checks.every(function (c) { return c.ok; }), true);
  C.find(ts.items, 'hall').quoted = 600000; crew.amount = 9900; C.syncTips(ts);
  is('Hall quote goes to 6,000.00: its tip follows, 18% of it', tipOf('hall'), '$1,080.00');
  is('A tip already handed over does not move', tipOf('crew'), '$100.00');
  crew.givenOn = null; crew.given = null; C.syncTips(ts);
  is('Undoing it removes its payment', ts.payments.filter(function (p) { return p.tipId; }).length, 0);
  crew.givenOn = '2027-08-14'; crew.given = 10000; C.syncTips(ts);
  ts.items = ts.items.filter(function (i) { return i.id !== 'tips'; }); C.syncTips(ts);
  is('Deleting the budget item takes its payments too, and keeps the tips', ts.payments.filter(function (p) { return p.tipId; }).length + ' payments, ' + ts.tips.length + ' tips', '0 payments, 5 tips');

  /* ---------- shared costs ---------- */
  group('Paying me back');
  function even(t, n, me) { var r = C.splitEvenly(t, n, me); return r.parts.map(C.decimal).join(' ') + ' | ' + C.decimal(r.mine); }
  is('100.00 with 2 others and me: the odd cent is mine', even(10000, 2, true), '33.33 33.33 | 33.34');
  is('100.00 with 3 others, not me: the odd cent goes to the first', even(10000, 3, false), '33.34 33.33 33.33 | 0.00');
  var fs = St.blank();
  ['A', 'B', 'C'].forEach(function (n) { fs.friends.push({ id: n, name: n }); });
  function cost(id, total, shares) { fs.shared.push({ id: id, what: id, date: '2027-05-01', total: total, notes: '', shares: Object.keys(shares).map(function (k) { return { friendId: k, amount: shares[k] }; }) }); }
  cost('House', 100000, { A: 25000, B: 25000, C: 25000 }); cost('Robes', 10000, { A: 5000, B: 5000 }); cost('Lunch', 9000, { A: 6000 });
  [['A', 20000], ['B', 30000], ['C', 26000]].forEach(function (r, i) { fs.repayments.push({ id: 'r' + i, friendId: r[0], amount: r[1], date: '2027-06-01', method: '' }); });
  var ft = C.sharedTotals(fs), fo = {}; ft.list.forEach(function (x) { fo[x.friend.id] = m(x.owes); });
  is('Paid up front = 1,000 + 100 + 90', m(ft.total), '$1,190.00');
  is('My share = 250 + 0 + 30', m(ft.mine), '$280.00');
  is('Others’ shares = 360 + 300 + 250', m(ft.shared), '$910.00');
  is('Paid back = 200 + 300 + 260', m(ft.repaid), '$760.00');
  is('Still to come back = 910 − 760', m(ft.outstanding), '$150.00');
  is('A owes 360 − 200', fo.A, '$160.00'); is('B is settled', fo.B, '$0.00'); is('C paid 10.00 too much', fo.C, '($10.00)');
  var splitBad = 0;
  for (var z = 0; z < 5000; z++) { var tt = rnd(5000000), nn = 1 + rnd(12), mm = rnd(2) === 1, sr = C.splitEvenly(tt, nn, mm), lo = Math.min.apply(0, sr.parts), hi = Math.max.apply(0, sr.parts); if (C.sum(sr.parts) + sr.mine !== tt || hi - lo > 1 || lo < 0 || (!mm && sr.mine !== 0) || (mm && (sr.mine < hi || sr.mine - hi > nn))) splitBad++; }
  is('5,000 random splits that did not add back to the total', splitBad, 0);

  group('Registry');
  var gs = St.blank();
  gs.registry = [{ id: 'plate', name: 'Plate', storeId: null, link: '', price: 2450, wanted: 8, notes: '' }, { id: 'towel', name: 'Towel', storeId: null, link: '', price: 1800, wanted: 2, notes: '' }, { id: 'lamp', name: 'Lamp', storeId: null, link: '', price: null, wanted: 1, notes: '' }];
  gs.households = [{ id: 'h1', name: 'H1', address: '', inviteSent: true, notes: '', gifts: [{ id: 'g1', what: 'Plate', thanked: false, registryId: 'plate', qty: 3 }, { id: 'g2', what: 'Card', thanked: true, registryId: null, qty: 1 }] }, { id: 'h2', name: 'H2', address: '', inviteSent: true, notes: '', gifts: [{ id: 'g3', what: 'Plate', thanked: false, registryId: 'plate', qty: 2 }, { id: 'g4', what: 'Towel', thanked: false, registryId: 'towel', qty: 3 }] }];
  var rt = C.registryTotals(gs);
  is('Asked for 8 + 2 + 1, received 5 + 3', rt.wanted + ' / ' + rt.got, '11 / 8');
  is('Still open = 3 plates and 1 lamp, never below zero for towels', rt.left, 4);
  is('Asked for − received + extras = still open', rt.wanted - rt.got + rt.extra, rt.left);
  is('Price still open = 3 × 24.50, with the lamp left out', m(rt.value) + ', ' + rt.unpriced + ' unpriced', '$73.50, 1 unpriced');

  group('Weather dates and averages');
  is('Week around 8/14/2027', [C.weddingWeek('2027-08-14')[0], C.weddingWeek('2027-08-14')[6]].join(' to '), '2027-08-11 to 2027-08-17');
  is('A 16-day forecast first includes 8/14 on 7/30', C.forecastOpens('2027-08-14'), '2027-07-30');
  is('Past years from today', C.pastDates('2027-08-14', '2026-12-23', 3).join(), '2026-08-14,2025-08-14,2024-08-14');
  is('This year’s week is skipped until its records are in', C.pastDates('2027-08-14', '2026-08-20', 1)[0], '2025-08-14');
  is('February 29 falls back to the 28th', C.pastDates('2028-02-29', '2027-12-01', 1)[0], '2027-02-28');
  var ps = C.pastSummary([{ date: '2025-08-14', days: [{ date: '2025-08-13', high: 24, low: 14, rain: 9 }, { date: '2025-08-14', high: 26, low: 16, rain: 0.4 }] }, { date: '2024-08-14', days: [{ date: '2024-08-14', high: 28, low: 18, rain: 5 }] }]);
  is('Average high (24 + 26 + 28) ÷ 3 and low (14 + 16 + 18) ÷ 3', ps.high + ' / ' + ps.low, '26 / 16');
  is('Rain on the date itself, 1 mm or more', ps.wet + ' of ' + ps.years, '1 of 2');
  is('25 °C is 77 °F, and 25.4 mm is 1 inch', C.temperature(25, 'F') + ' ' + C.rainfall(25.4, 'F'), '77° 1.00 in');

  var sun = window.Weather.toDays({ utc_offset_seconds: -18000, timezone: 'America/New_York', daily: { time: ['2026-08-14', '2026-12-23'], sunset: ['2026-08-14T19:19', '2026-12-23T16:45'] } });
  is('An August sunset sent on winter time: 7:19 PM at UTC−5 is 8:19 PM in New York', sun[0].sunset, '20:19');
  is('A December sunset is already right', sun[1].sunset, '16:45');

  group('Spending limit');
  var ls = example(); ls.settings.limit = 2000000;
  is('20,000.00 limit − 17,160.00 total budget', m(C.budget(ls).limit.left), '$2,840.00');
  ls.settings.limit = 1500000;
  is('15,000.00 limit is passed by 2,160.00', m(C.budget(ls).limit.left), '($2,160.00)');
  is('With no limit there is nothing to compare', C.budget(example()).limit.left, null);

  group('What a half-entered budget is missing');
  function gap(s) { var g = C.budget(s).gaps; return g.count + ' ' + g.price.map(function (i) { return i.name; }).join('|'); }
  is('Nothing is missing from the worked example', gap(example()), 'false ');
  var g1 = example(); g1.settings.plannedGuests = null;
  is('A price per guest needs a planned guest count', gap(g1), 'true ');
  var g2 = example(); g2.items[3].planned = null; g2.payments.push({ id: 'p7', itemId: 'music', kind: 'deposit', amount: 20000, due: null, paidOn: '2027-02-02', payerId: null, method: '', notes: '' });
  is('An item with a payment and no price is named', gap(g2), 'false Music');
  g2.payments[6].paidOn = null;
  is('So is one whose payment is still to come', gap(g2), 'false Music');
  g2.payments.pop();
  is('An item with no price and no payment is not', gap(g2), 'false ');

  group('Moving the checklist with the date');
  is('August to June is two months earlier', C.monthsBetween('2027-08', '2027-06-19'), -2);
  is('November to February crosses the year', C.monthsBetween('2027-11', '2028-02') + ' ' + C.addMonths('2027-11', 3) + ' ' + C.addMonths('2028-02', -3) + ' ' + C.addMonths('2027-12', 0), '3 2028-02 2027-11 2027-12');
  var ck = St.blank(), many = ck.tasks.length;
  function monthOf(s, title) { return s.tasks.filter(function (t) { return t.title.indexOf(title) === 0; })[0].month; }
  is('A new checklist is laid out for August 2027', C.checklistShift(ck, '2027-08-14').months, 0);
  is('For June 19, 2027 every task could move two months earlier', C.checklistShift(ck, '2027-06-19').months + ' ' + (C.checklistShift(ck, '2027-06-19').tasks === many), '-2 true');
  ck.tasks[0].done = true; ck.tasks[3].due = '2027-01-20';
  C.shiftChecklist(ck, -2, '2026-12-24');
  is('The wedding month and the thank-you notes move', monthOf(ck, 'Get married') + ' ' + monthOf(ck, 'Send thank-you notes') + ' ' + monthOf(ck, 'Mail the invitations'), '2027-06 2027-07 2027-04');
  is('Nothing lands in a month that has gone', monthOf(ck, 'Settle the date') + ' ' + monthOf(ck, 'Agree on an overall budget'), '2026-12 2026-12');
  is('Finished tasks and exact dates stay', ck.tasks[0].month + ' ' + ck.tasks[3].month + ' ' + ck.tasks[3].due, '2026-12 2027-01 2027-01-20');
  is('Once moved, it fits, and no task is lost', C.checklistShift(ck, '2027-06-19').months + ' ' + (ck.tasks.length === many), '0 true');
  var lateList = St.blank(); C.shiftChecklist(lateList, 1, '2027-02-10');
  is('A task that is already late stays late, and the rest move on', monthOf(lateList, 'Pick two or three') + ' ' + monthOf(lateList, 'Draft the guest list'), '2026-12 2027-02');

  group('Names');
  is('A vendor typed again in other letters is the same one', C.named([{ id: 'a', name: 'Café Lumière' }, { id: 'b', name: 'Oak Hall' }], ' cafe LUMIERE ').id + ' ' + C.named([{ id: 'b', name: 'Oak Hall' }], 'Oak'), 'a null');
  is('Three tables from Table 4, with 5 taken', C.tableNames('Table 4', 3, ['Table 5']).join(), 'Table 4,Table 6,Table 7');
  is('Tables with no number start at 1, and one table keeps its name', C.tableNames('Round', 2, []).join() + '|' + C.tableNames('Head table', 1, []).join(), 'Round 1,Round 2|Head table');

  group('Phone numbers');
  is('Marks and spaces are dropped', C.dial('+1 (555) 123-4567'), '+15551234567');
  is('An extension waits for the call to connect', ['555-123-4567 ext. 12', '555-123-4567 x12', '(555) 123-4567, extension 12'].map(C.dial).join(' '), '5551234567,12 5551234567,12 5551234567,12');
  is('Two numbers in one box dial the first', ['555-123-4567 or 555-987-6543', '555-123-4567 / 555-987-6543', '555-123-4567, 555-987-6543'].map(C.dial).join(' '), '5551234567 5551234567 5551234567');
  is('A short number still works', C.dial('911'), '911');

  group('What Home shows next');
  var up1 = St.blank(); up1.tasks = ['2027-01', '2027-02', '2027-03', '2027-04'].map(function (x, i) { return { id: 't' + (i + 1), month: x, title: x, due: null, done: false, notes: '' }; });
  function due(id, d) { return { id: id, itemId: null, kind: 'balance', amount: 100, due: d, paidOn: null, payerId: null, method: '', notes: '' }; }
  up1.payments = [due('july', '2027-07-01'), due('soon', '2027-05-20'), due('late', '2027-05-08')];
  // Today is 5/10. Both payments near today come first, then the oldest task. Three older tasks did not fit.
  is('Payments near today are not hidden by old tasks', C.nextUp(up1, '2027-05-10', 3).list.map(function (x) { return x.id; }).join() + ' ' + C.nextUp(up1, '2027-05-10', 3).late, 't1,late,soon 3');
  up1.payments = [due('july', '2027-07-01')];
  is('A payment two months away waits its turn', C.nextUp(up1, '2027-05-10', 3).list.map(function (x) { return x.id; }).join() + ' ' + C.nextUp(up1, '2027-05-10', 3).late, 't1,t2,t3 1');
  is('Nothing due gives an empty list', C.nextUp(St.normalize({ version: 4 }), '2027-05-10', 3).list.length, 0);

  group('Searching');
  is('Accents, capitals and curly apostrophes make no difference', C.plain('José O’Brien') + '|' + C.plain(null), "jose o'brien|");

  group('Money by month');
  var ms = example(); ms.payments.push({ id: 'p7', itemId: 'dinner', kind: 'installment', amount: 100000, due: null, paidOn: null, payerId: null, method: '', notes: '' });
  var mc = C.cashByMonth(ms), mb = C.budget(ms);
  is('Months in order', mc.rows.map(function (r) { return r.month; }).join(), '2027-01,2027-02,2027-03,2027-07');
  is('March paid = 1,187.43 + 700.00 − 59.90', m(mc.rows[2].paid), '$1,827.53');
  is('Running total by March = 1,350.00 + 2,000.00 + 1,827.53', m(mc.rows[2].running), '$5,177.53');
  is('July due = the hall balance', m(mc.rows[3].due), '$4,050.00');
  is('July split 60/40: A 2,430.00 and B 1,620.00', mc.rows[3].who.map(function (w) { return w.name + ' ' + m(w.amount); }).join(', '), 'Payer A $2,430.00, Payer B $1,620.00');
  is('No due date = 1,000.00', m(mc.undated), '$1,000.00');
  is('Not scheduled = 5,142.00 of dinner + 900.00 of music', m(mb.items.unscheduled), '$6,042.00');
  is('9,227.53 + 1,000.00 + 6,042.00 = expected', m(mc.dated + mc.undated + mb.items.unscheduled), '$16,269.53');
  is('All eight cross-checks agree', mb.checks.length + ' ' + mb.checks.every(function (c) { return c.ok; }), '8 true');

  group('Money history');
  function edit(fn) { var a = example(), z = example(); fn(z); return C.moneyLog(a, z).map(function (l) { function v(x) { return x === null ? '-' : l.unit === 'money' ? m(x) : x; } return l.name + ' | ' + l.what + ' | ' + v(l.from) + ' > ' + v(l.to) + ' | ' + m(l.total); }).join(' ; '); }
  is('Hall quote up by 200.00', edit(function (s) { C.find(s.items, 'hall').quoted = 560000; }), 'Hall | Quoted | $5,400.00 > $5,600.00 | $16,469.53');
  is('One awaited guest declines: 91 × 88.50, which is 88.50 less', edit(function (s) { C.find(s.guests, 'awaiting0').rsvp = 'no'; }), 'Guests | Headcount | 92 > 91 | $16,181.03');
  is('Hall balance paid: the expected cost stays the same', edit(function (s) { C.find(s.payments, 'p2').paidOn = '2027-07-14'; }), 'Hall, balance | Marked paid | - > $4,050.00 | $16,269.53');
  is('Music deleted: 16,269.53 − 900.00', edit(function (s) { s.items = s.items.filter(function (i) { return i.id !== 'music'; }); }), 'Music | Item deleted | $900.00 > - | $15,369.53');
  is('Renaming or a note is not a money change', edit(function (s) { C.find(s.items, 'hall').notes = 'Ask about parking'; s.settings.names = 'X'; }), '');

  group('Comparing quotes');
  var qs = example();
  function vend(id, job, q, basis) { qs.vendors.push({ id: id, name: id, service: job, status: 'considering', quote: q, quoteBasis: basis || 'fixed', photos: [] }); }
  vend('Q1', 'Photography', 320000); vend('Q2', 'photography ', null); vend('Q3', ' PHOTOGRAPHY', 295000); vend('Q4', 'Catering', 600000); vend('Q5', 'catering', 6250, 'guest'); vend('Q6', 'Cake', 40000);
  var qg = C.compareVendors(qs);
  is('Only jobs with two or more vendors, however they were typed', qg.map(function (g) { return g.service + ' ' + g.list.length; }).join(), 'Photography 3,Catering 2');
  is('Lowest first, no quote last', qg[0].list.map(function (x) { return x.vendor.id; }).join(), 'Q3,Q1,Q2');
  is('3,200.00 − 2,950.00', m(qg[0].list[1].above), '$250.00');
  is('62.50 × 92 guests = 5,750.00, which beats 6,000.00', qg[1].list[0].vendor.id + ' ' + m(qg[1].list[0].total) + ', then ' + m(qg[1].list[1].above) + ' more', 'Q5 $5,750.00, then $250.00 more');

  var zero = example(); zero.settings.headcountMode = 'planned'; zero.settings.plannedGuests = null; zero.guests = [];
  is('With no guest count, a per-guest quote has no total and is never the “lowest”', C.quoteTotal({ quote: 6250, quoteBasis: 'guest' }, zero), null);

  group('Calendar and the day itself');
  var cs = example(); cs.settings.weddingDate = '2027-08-14'; cs.settings.replyBy = '2027-07-10'; cs.tasks = [];
  cs.appointments = [{ id: 'a1', title: 'Tasting', date: '2027-07-15', time: '15:00', where: 'Kitchen', vendorId: null, notes: '' }, { id: 'a2', title: 'Fitting', date: '2027-07-15', time: '09:30', where: '', vendorId: null, notes: '' }];
  is('By date, then time, and paid payments are left out', C.calendar(cs).map(function (x) { return x.date.slice(5) + ' ' + x.type + (x.time ? ' ' + x.time : ''); }).join(', '), '07-10 reply, 07-15 payment, 07-15 appointment 09:30, 07-15 appointment 15:00, 08-14 wedding');
  // 2027-02 ends on the 28th, 2027-08 is the wedding month, and one of the three tasks for February is done.
  cs.tasks = [{ id: 't1', month: '2027-02', title: 'One', due: null, done: false, notes: '' }, { id: 't2', month: '2027-02', title: 'Two', due: null, done: false, notes: '' }, { id: 't3', month: '2027-02', title: 'Three', due: null, done: true, notes: '' }, { id: 't4', month: '2027-03', title: 'Four', due: '2027-03-05', done: false, notes: '' }, { id: 't5', month: '2027-08', title: 'Five', due: null, done: false, notes: '' }];
  is('Checklist tasks with only a month share one line at its end, or on the wedding day', C.calendar(cs).filter(function (x) { return x.type === 'task' || x.type === 'tasks'; }).map(function (x) { return x.date + ' ' + x.title; }).join(', '), '2027-02-28 2 checklist tasks, 2027-03-05 Four, 2027-08-14 1 checklist task');
  is('Every open task that Home counts is on the calendar too', C.calendar(cs).reduce(function (n, x) { return n + (x.type === 'task' ? 1 : x.type === 'tasks' ? x.ref.length : 0); }, 0), C.nextDue(cs, '2027-01-01').filter(function (x) { return x.type === 'task'; }).length);
  is('A first visit has checklist dates on the calendar', C.calendar(St.blank()).length > 0, true);
  cs.tasks = [];
  is('Next due on 7/12: the late replies first, then appointments', C.nextDue(cs, '2027-07-12', 3).map(function (x) { return x.type + ' ' + x.days; }).join(), 'reply -2,appointment 3,appointment 3');
  is('After the wedding nobody is chased for a reply', C.nextDue(cs, '2027-08-20', 3).map(function (x) { return x.type; }).join(), 'payment');
  is('2:30 PM on the day is 870 minutes in', C.dayClock('2027-08-14', '2027-08-14', '14:30'), 870);
  is('1:15 AM the next morning still counts as the day', C.dayClock('2027-08-14', '2027-08-15', '01:15'), 1515);
  is('4 AM the next morning does not', C.dayClock('2027-08-14', '2027-08-15', '04:00'), null);
  var ev = [{ id: 'e1', title: 'Send-off', time: '00:30' }, { id: 'e2', title: 'Ceremony', time: '14:00' }, { id: 'e3', title: 'Dinner', time: '16:30' }, { id: 'e4', title: 'No time', time: '' }];
  function moment(c) { var x = C.nowNext(ev, c); return (x.now ? x.now.title : '-') + ' > ' + (x.next ? x.next.title + ' in ' + x.wait : '-'); }
  is('At 3 PM', moment(900), 'Ceremony > Dinner in 90');
  is('At 12:15 AM', moment(1455), 'Dinner > Send-off in 15');
  is('Before anything starts', moment(800), '- > Ceremony in 40');

  group('Calendar file');
  var file = C.ics([{ type: 'payment', id: 'p2', date: '2027-07-31', time: '', title: 'Pay Hall, $4,050.00', note: 'Balance; final\nBring a check', alarm: true }, { type: 'appointment', id: 'a1', date: '2027-07-15', time: '15:00', title: 'Tasting with a very long name that has to run on past the end of one line é é é é é é', where: 'Kitchen', note: '', alarm: true }], new Date('2027-01-01T12:00:00.000Z'));
  var flat = file.replace(/\r\n /g, '');
  is('A whole-day date ends the next day, also at the end of a month', /DTSTART;VALUE=DATE:20270731\r\nDTEND;VALUE=DATE:20270801\r\n/.test(flat), true);
  is('Commas, semicolons and new lines are protected', flat.indexOf('SUMMARY:Pay Hall\\, $4\\,050.00\r\n') > 0 && flat.indexOf('DESCRIPTION:Balance\\; final\\nBring a check\r\n') > 0, true);
  is('3 PM stays 3 PM', /DTSTART:20270715T150000\r\n/.test(flat), true);
  is('No line is over 75 bytes', Math.max.apply(null, file.split('\r\n').map(function (l) { return new TextEncoder().encode(l).length; })) <= 75, true);
  is('Every part that opens also closes', (file.match(/BEGIN:/g).length === file.match(/END:/g).length) + ' ' + file.match(/BEGIN:VEVENT/g).length, 'true 2');

  group('Pasting a guest list');
  function rh(t) { return C.readHouseholds(t).map(function (x) { return x.name + ' = ' + x.people.join(' / ') + (x.plus ? ' +' + x.plus : ''); }).join(' ; '); }
  is('Named household with a plus-one', rh('The Lees: Ana Lee, Ben Lee, +1'), 'The Lees = Ana Lee / Ben Lee +1');
  is('A shared last name is filled in', rh('Ana and Ben Lee'), 'Ana Lee and Ben Lee = Ana Lee / Ben Lee');
  is('Plus-one written after a name', rh('Cy Park +1\nDee Park and guest'), 'Cy Park = Cy Park +1 ; Dee Park = Dee Park +1');
  is('Names that contain “and” letters are left alone', rh('Andy Sanders, Brandy Guestman'), 'Andy Sanders and Brandy Guestman = Andy Sanders / Brandy Guestman');
  is('Two or more guests without names', rh('Ana Lee +2\nThe Parks: Cy Park and 2 guests\nDee Fox plus three'), 'Ana Lee = Ana Lee +2 ; The Parks = Cy Park +2 ; Dee Fox = Dee Fox +3');
  is('A number that is part of a name is left alone', rh('Table 9 friends: Ana, Studio 54'), 'Table 9 friends = Ana / Studio 54');
  // The Lees already have Ana and Ben. The Parks have an Ana too, and she is a different person.
  var listed = St.blank(); listed.households = [{ id: 'h1', name: 'The Lees', gifts: [] }]; listed.guests = [{ id: 'g1', householdId: 'h1', name: 'Ana' }, { id: 'g2', householdId: 'h1', name: 'Ben' }, { id: 'g3', householdId: 'h1', name: 'Zoë Lee' }];
  function leftOut(t) { var r = C.leaveOut(C.readHouseholds(t), listed); return r.known + ' known: ' + r.list.map(function (x) { return x.name + (x.into ? ' (there)' : '') + ' = ' + x.people.join(' / ') + (x.plus ? ' +' + x.plus : ''); }).join(' ; '); }
  is('The same first name in another family is another person', leftOut('The Lees: Ana, Ben\nThe Parks: Ana, Tom'), '2 known: The Parks = Ana / Tom');
  is('Someone new in a household already there joins it', leftOut('the lees: Ana, Ben, Carl, +1'), '2 known: the lees (there) = Carl');
  is('A full name is the same person anywhere, whatever the accents', leftOut('Zoe Lee\nTom Roe +1'), '1 known: Tom Roe = Tom Roe +1');
  is('Two families with the same name stay apart', leftOut('The Lees: Mia, Noah'), '0 known: The Lees = Mia / Noah');
  is('Blank lines and spreadsheet columns', rh('\n\nEm Fox\tGil Fox\tHal Fox\r\n  \n'), 'Em Fox and 2 others = Em Fox / Gil Fox / Hal Fox');

  group('New CSV files and backups');
  function adds(csv, cols) { var x = parse(csv), T = x[x.length - 1]; return cols.every(function (c) { return x.slice(1, -1).reduce(function (t, w) { return t + Math.round(Number(w[c] || 0) * 100); }, 0) === Math.round(Number(T[c]) * 100); }); }
  is('Honeymoon CSV columns add up to its total row', adds(C.honeymoonCSV(hs), [3, 4, 5, 6, 7, 8]), true);
  is('Tips CSV adds up', adds(C.tipsCSV(ts), [3]), true);
  is('Paying-me-back CSV adds up', adds(C.sharedCSV(fs), [3, 4, 5]), true);
  is('Months CSV adds up', adds(C.monthsCSV(ms), [1, 2, 3]), true);
  var as = example(); as.households[0].address = '1 First St\nApt 2\n\nTown, ST 00000'; as.guests = as.guests.slice(0, 1);
  is('Addresses are split into columns for labels', parse(C.addressesCSV(as))[1].join('|'), 'Household|Guest|1 First St|Apt 2|Town, ST 00000||Yes');
  var full = St.normalize(Object.assign({}, fs, { honeymoon: hs.honeymoon, registry: gs.registry, households: gs.households, tips: ts.tips.map(function (t) { return Object.assign({}, t, { vendorId: null, baseMode: 'custom' }); }) }));
  full.colors.push({ id: 'c1', name: 'Sage', hex: '#b7c9bd' }); full.songs.push({ id: 's1', title: 'Song', artist: 'Artist', list: 'never', moment: 'Dinner', link: '', notes: '' });
  full.party.push({ id: 'w1', name: 'Person', role: 'Usher', outfit: 'Suit', fit: 'ordered', sizes: '', phone: '', notes: '', jobs: [{ id: 'j1', title: 'Rings', done: true }] });
  full.vows = { text: 'Two words', ideas: 'Scraps' }; full.ideas.push({ id: 'i1', group: 'dress', title: 'Lace', note: '', link: '', photoId: 'p1', top: true }, { id: 'i2', group: 'flowers', title: 'Bad', note: '', link: '', photoId: 'p2', top: false });
  full.weather = { place: { name: 'Town', region: 'State', lat: 43.1, lon: -79.07 }, unit: 'F', forecast: { at: '2027-08-01T10:00:00.000Z', days: [{ date: '2027-08-14', code: 1, high: 25.5, low: 15, rain: 0, chance: 10, sunset: '20:20' }] }, past: null };
  // Everything version 3 added.
  Object.assign(full.settings, { limit: 2000000, replyBy: '2027-07-10', guideDone: true, hideDone: true, sheetPhones: true });
  full.vendors.push({ id: 'vq', name: 'V', service: 'Video', status: 'considering', contact: '', phone: '', email: '', website: '', included: '', contract: '', signed: false, quote: 6250, quoteBasis: 'guest', photos: ['p3'] });
  full.categories = full.categories.length ? full.categories : St.blank().categories;
  full.items.push({ id: 'ix', name: 'Item', categoryId: full.categories[0].id, vendorId: 'vq', basis: 'fixed', planned: 100, quoted: null, actual: null, split: [], notes: '' });
  full.payments.push({ id: 'px', itemId: 'ix', kind: 'deposit', amount: 100, due: null, paidOn: null, payerId: null, method: '', notes: '', tipId: null, photos: ['p4'] });
  full.appointments.push({ id: 'a1', title: 'Tasting', date: '2027-07-15', time: '15:00', where: 'Kitchen', vendorId: 'vq', notes: '' });
  full.lists.push({ id: 'l1', name: 'Kit', items: [{ id: 'k1', title: 'Pins', done: true }] });
  full.log.push({ at: '2027-01-01T12:00:00.000Z', name: 'Item', what: 'Planned', unit: 'money', from: null, to: 100, total: 100 });
  var pic = 'data:image/jpeg;base64,' + new Array(40).join('QUJD'), back = St.readBackup(St.backupText(full, new Date(), { p1: pic, p2: 'data:text/html;base64,PHNjcmlwdD4=', p3: pic, p4: pic, stray: pic }));
  // Compares values only: field order may differ, and gifts are given new ids when read back.
  function plain(x) {
    x = JSON.parse(JSON.stringify(x)); x.households.forEach(function (h) { h.gifts.forEach(function (g) { delete g.id; }); });
    return JSON.stringify(x, function (k, v) { if (!v || typeof v !== 'object' || Array.isArray(v)) return v; var o = {}; Object.keys(v).sort().forEach(function (q) { o[q] = v[q]; }); return o; });
  }
  is('Everything new comes back from a backup unchanged', back.ok && plain(back.state) === plain(full), true);
  is('Mood board, vendor and receipt photos come back, and a file that is not a picture is refused', Object.keys(back.photos).sort().join() + (back.photos.p1 === pic && back.photos.p4 === pic ? ' intact' : ''), 'p1,p3,p4 intact');
  var v1 = JSON.parse(JSON.stringify(example())); v1.version = 1; ['honeymoon', 'stores', 'registry', 'tips', 'colors', 'ideas', 'songs', 'party', 'vows', 'weather', 'friends', 'shared', 'repayments'].forEach(function (k) { delete v1[k]; });
  is('A backup from the first version still opens with the same totals', m(C.budget(St.readBackup(JSON.stringify(v1)).state).total.expected), '$16,269.53');
  var v2 = JSON.parse(JSON.stringify(example())); v2.version = 2; ['appointments', 'lists', 'log'].forEach(function (k) { delete v2[k]; }); ['limit', 'replyBy', 'guideDone', 'hideDone', 'sheetPhones'].forEach(function (k) { delete v2.settings[k]; });
  var o2 = St.readBackup(JSON.stringify(v2)).state;
  is('So does one from the second version, with the new parts empty', m(C.budget(o2).total.expected) + ' ' + o2.appointments.length + o2.lists.length + o2.log.length + ' ' + o2.settings.limit, '$16,269.53 000 null');
  is('A backup from a newer version is refused, not half read', St.readBackup(JSON.stringify(Object.assign({}, v2, { version: 99 }))).ok, false);
  is('Damaged history lines and dates are dropped', (function (x) { return x.log.length + ' ' + x.appointments.length + ' ' + x.payments.length; })(St.normalize({ log: [{ at: 'x', total: 5 }, { at: '2027-01-01T12:00:00.000Z', total: 1.5 }, 7], appointments: [{ title: 'No date' }, { title: 'Bad', date: '2027-02-31' }] })), '0 0 0');
  var odd = St.normalize({ tips: 'x', honeymoon: 7, shared: [{ total: 1000, shares: [{ friendId: 'q', amount: 5 }] }], friends: [{ id: 'q' }], repayments: [{ friendId: 'gone', amount: 700 }], weather: { place: { lat: 'a' } }, colors: [{ hex: 'red;}' }] });
  is('Damaged data is cleaned, and a repayment with no name is kept', m(C.sharedTotals(odd).repaid) + ' ' + odd.colors[0].hex + ' ' + odd.weather.place, '$7.00 #888888 null');

  group('The New Jersey marriage license');
  function lic(d) { var x = C.licenseDates(d); return [x.firstIssue, x.from, x.to, x.last].join(' '); }
  // Saturday 14 August: 30 days back is 15 July. 28 back is Saturday 17 July, so Monday 19. 14 back is Saturday 31 July, so Friday 30. Friday 13 less 3 days is Tuesday 10.
  is('Wedding on Saturday, August 14, 2027', lic('2027-08-14'), '2027-07-15 2027-07-19 2027-07-30 2027-08-10');
  // Sunday 29: Friday 27 is the last weekday, less 3 is Tuesday 24.
  is('Wedding on a Sunday', lic('2027-08-29'), '2027-07-30 2027-08-02 2027-08-13 2027-08-24');
  // Wednesday 18: Tuesday 17 less 3 is Saturday 14, so back to Friday 13.
  is('Wedding midweek, when three days back is a weekend', lic('2027-08-18'), '2027-07-19 2027-07-21 2027-08-04 2027-08-13');
  is('A license issued on the first date is on its 30th day at the wedding, never past it', C.daysBetween(C.licenseDates('2027-08-14').firstIssue, '2027-08-14'), 30);
  var every = true; for (var dd = 0; dd < 400; dd++) { var w = C.addDays('2027-01-01', dd), q = C.licenseDates(w); if (!(q.firstIssue <= q.from && q.from <= q.to && q.to <= q.last && C.daysBetween(q.last, w) >= 4 && C.daysBetween(q.from, w) <= 28)) every = false; }
  is('On 400 dates in a row, the suggested dates never lead to an expired license or miss the wait', every, true);
  function titles(s) { return s.tasks.map(function (t) { return t.title; }).join('|'); }
  var fresh = St.blank(), lines = fresh.tasks.filter(function (t) { return t.notes; }).length;
  is('A new checklist has the license lines with notes', lines + ' ' + /Call the town registrar/.test(titles(fresh)) + ' ' + /where you are marrying/.test(titles(fresh)), '6 true false');
  function oldPlan() { return { version: 3, tasks: [{ id: 'a', month: '2027-03', title: 'Book the officiant' }, { id: 'b', month: '2027-06', title: 'Look up marriage license rules where you are marrying, including any waiting period and expiry' }, { id: 'c', month: '2027-07', title: 'Apply for the marriage license' }, { id: 'd', month: '2027-09', title: 'Order copies of the marriage certificate' }, { id: 'e', month: '2027-09', title: 'Send thank-you notes' }] }; }
  var up = St.normalize(oldPlan());
  is('An older untouched plan gets the new lines once', up.tasks.length + ' ' + St.normalize(JSON.parse(JSON.stringify(up))).tasks.length, '8 8');
  var mine = oldPlan(); mine.tasks[2].notes = 'My note'; mine.tasks[3].done = true; mine = St.normalize(mine);
  is('Lines someone has written on or ticked are left alone', mine.tasks[2].notes + ' ' + mine.tasks[3].title + ' ' + mine.tasks.length, 'My note Order copies of the marriage certificate 5');

  is('Every color theme is kept in a backup, and an unknown one falls back to the first', ['eucalyptus', 'harbor', 'plum', 'pearl', 'evening', 'midnight', 'other'].map(function (t) { return St.normalize({ settings: { theme: t } }).settings.theme; }).join(' '), 'eucalyptus harbor plum pearl evening midnight eucalyptus');
  function sorted(x) { return Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.keys(x).sort().map(function (k) { return [k, sorted(x[k])]; }) : x; }
  function same(x) { return JSON.stringify(sorted(x)); }
  var kept = St.normalize(oldPlan());
  is('Opening a saved plan again changes no value in it', same(St.normalize(JSON.parse(JSON.stringify(kept)))) === same(kept), true);

  // A whole contract pasted into a note, and the longest line a form accepts, come back complete.
  var wordy = St.blank(), essay = new Array(St.LONGEST + 1).join('n'), line = new Array(501).join('x');
  wordy.vendors.push({ id: 'w', name: line, service: line, contact: line, phone: line, email: line, website: line, contract: essay, included: essay });
  wordy.settings.meals = [line]; wordy.households.push({ id: 'wh', name: line, address: essay }); wordy.guests.push({ id: 'wg', householdId: 'wh', name: line, meal: line, allergies: essay });
  wordy.party.push({ id: 'wp', name: line, role: line, outfit: essay, sizes: line, phone: line }); wordy.tasks[0].notes = essay;
  var back = St.normalize(JSON.parse(JSON.stringify(wordy))), wv = back.vendors[0], wg = back.guests[0], wp = back.party[0];
  is('Long text is never cut short when the plan is opened again', [wv.name, wv.service, wv.contact, wv.phone, wv.email, wv.website, wg.name, wg.meal, back.settings.meals[0], back.households[0].name, wp.role, wp.sizes, wp.phone].every(function (t) { return t === line; }) && [wv.contract, wv.included, back.households[0].address, wg.allergies, wp.outfit, back.tasks[0].notes].every(function (t) { return t === essay; }), true);

  // Every entry must keep its id. A form left open while the plan is read again still has to find what it is editing.
  function ids(x) {
    var out = [];
    (function walk(y) { if (!y || typeof y !== 'object') return; if (typeof y.id === 'string') out.push(y.id); Object.keys(y).forEach(function (k) { walk(y[k]); }); })(x);
    return out;
  }
  var giver = St.blank(); giver.registry.push({ id: 'rg', name: 'Bowls' });
  giver.households.push({ id: 'hg', name: 'Lee', gifts: [{ id: 'gf-1', what: 'Bowl', thanked: true, registryId: 'rg', qty: 2 }, { what: 'Vase' }, null, 'x'] }); giver.party.push({ id: 'pg', name: 'Kim', jobs: [{ id: 'jg', title: 'Rings' }] });
  var once = St.normalize(JSON.parse(JSON.stringify(giver))), twice = St.normalize(JSON.parse(JSON.stringify(once)));
  is('A gift keeps its id and details when the plan is read again', JSON.stringify(twice.households[0].gifts[0]), JSON.stringify({ what: 'Bowl', thanked: true, registryId: 'rg', qty: 2, id: 'gf-1' }));
  is('No entry changes its id when the plan is read again', ids(once).join() === ids(twice).join() && ids(once).indexOf('jg') >= 0 && once.households[0].gifts.length === 2, true);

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
