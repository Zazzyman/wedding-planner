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
  is('All seven cross-checks still agree', C.budget(ts).checks.every(function (c) { return c.ok; }), true);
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

  group('New CSV files and backups');
  function adds(csv, cols) { var x = parse(csv), T = x[x.length - 1]; return cols.every(function (c) { return x.slice(1, -1).reduce(function (t, w) { return t + Math.round(Number(w[c] || 0) * 100); }, 0) === Math.round(Number(T[c]) * 100); }); }
  is('Honeymoon CSV columns add up to its total row', adds(C.honeymoonCSV(hs), [3, 4, 5, 6, 7, 8]), true);
  is('Tips CSV adds up', adds(C.tipsCSV(ts), [3]), true);
  is('Paying-me-back CSV adds up', adds(C.sharedCSV(fs), [3, 4, 5]), true);
  var full = St.normalize(Object.assign({}, fs, { honeymoon: hs.honeymoon, registry: gs.registry, households: gs.households, tips: ts.tips.map(function (t) { return Object.assign({}, t, { vendorId: null, baseMode: 'custom' }); }) }));
  full.colors.push({ id: 'c1', name: 'Sage', hex: '#b7c9bd' }); full.songs.push({ id: 's1', title: 'Song', artist: 'Artist', list: 'never', moment: 'Dinner', link: '', notes: '' });
  full.party.push({ id: 'w1', name: 'Person', role: 'Usher', outfit: 'Suit', fit: 'ordered', sizes: '', phone: '', notes: '', jobs: [{ id: 'j1', title: 'Rings', done: true }] });
  full.vows = { text: 'Two words', ideas: 'Scraps' }; full.ideas.push({ id: 'i1', group: 'dress', title: 'Lace', note: '', link: '', photoId: 'p1', top: true }, { id: 'i2', group: 'flowers', title: 'Bad', note: '', link: '', photoId: 'p2', top: false });
  full.weather = { place: { name: 'Town', region: 'State', lat: 43.1, lon: -79.07 }, unit: 'F', forecast: { at: '2027-08-01T10:00:00.000Z', days: [{ date: '2027-08-14', code: 1, high: 25.5, low: 15, rain: 0, chance: 10, sunset: '20:20' }] }, past: null };
  var pic = 'data:image/jpeg;base64,' + new Array(40).join('QUJD'), back = St.readBackup(St.backupText(full, new Date(), { p1: pic, p2: 'data:text/html;base64,PHNjcmlwdD4=', stray: pic }));
  // Compares values only: field order may differ, and gifts are given new ids when read back.
  function plain(x) {
    x = JSON.parse(JSON.stringify(x)); x.households.forEach(function (h) { h.gifts.forEach(function (g) { delete g.id; }); });
    return JSON.stringify(x, function (k, v) { if (!v || typeof v !== 'object' || Array.isArray(v)) return v; var o = {}; Object.keys(v).sort().forEach(function (q) { o[q] = v[q]; }); return o; });
  }
  is('Everything new comes back from a backup unchanged', back.ok && plain(back.state) === plain(full), true);
  is('Its photo comes back, and a file that is not a picture is refused', Object.keys(back.photos).join() + (back.photos.p1 === pic ? ' intact' : ''), 'p1 intact');
  var v1 = JSON.parse(JSON.stringify(example())); v1.version = 1; ['honeymoon', 'stores', 'registry', 'tips', 'colors', 'ideas', 'songs', 'party', 'vows', 'weather', 'friends', 'shared', 'repayments'].forEach(function (k) { delete v1[k]; });
  is('A backup from the first version still opens with the same totals', m(C.budget(St.readBackup(JSON.stringify(v1)).state).total.expected), '$16,269.53');
  var odd = St.normalize({ tips: 'x', honeymoon: 7, shared: [{ total: 1000, shares: [{ friendId: 'q', amount: 5 }] }], friends: [{ id: 'q' }], repayments: [{ friendId: 'gone', amount: 700 }], weather: { place: { lat: 'a' } }, colors: [{ hex: 'red;}' }] });
  is('Damaged data is cleaned, and a repayment with no name is kept', m(C.sharedTotals(odd).repaid) + ' ' + odd.colors[0].hex + ' ' + odd.weather.place, '$7.00 #888888 null');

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
