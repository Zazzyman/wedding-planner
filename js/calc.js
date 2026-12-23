/* calc.js — every number in the app comes from here.
   No screen code, no storage, no floating-point money.
   Amounts are whole cents. Percentages are basis points (1% = 100). Blank is null, which is not the same as 0. */
(function (root) {
  'use strict';

  var MAX_CENTS = 99999999999; // 999,999,999.99

  /* ---------- money in and out ---------- */

  // Text to cents, read digit by digit so 0.1 + 0.2 style errors cannot happen.
  function parseMoney(text) {
    var s = String(text === null || text === undefined ? '' : text).trim();
    if (s === '') return { ok: true, value: null };
    s = s.replace(/[\s\u00a0$£€]/g, '').replace(/^(US|CA|AU|A|C)(?=\d)/i, '');
    if (/^[-(\u2212]/.test(s)) return { ok: false, error: 'Enter an amount without a minus sign.' };
    if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');           // 12,50
    else if (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(s)) s = s.replace(/,/g, ''); // 1,234.56
    if (/^\d*\.\d{3,}$/.test(s)) return { ok: false, error: 'Use at most two digits for cents.' };
    var m = /^(\d*)(?:\.(\d{0,2}))?$/.exec(s);
    if (!m || (m[1] === '' && !m[2])) return { ok: false, error: 'Enter an amount like 1,250.00.' };
    var cents = Number(m[1] || '0') * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    if (cents > MAX_CENTS) return { ok: false, error: 'That amount is too large.' };
    return { ok: true, value: cents };
  }

  // Percent text to basis points: "7.5" -> 750
  function parsePercent(text) {
    var s = String(text === null || text === undefined ? '' : text).trim().replace(/%$/, '').trim();
    if (s === '') return { ok: true, value: null };
    var m = /^(\d{1,3})(?:\.(\d{0,2}))?$/.exec(s);
    if (!m) return { ok: false, error: 'Enter a percentage like 10 or 7.5.' };
    var bps = Number(m[1]) * 100 + Number(((m[2] || '') + '00').slice(0, 2));
    if (bps > 10000) return { ok: false, error: 'A percentage cannot be more than 100.' };
    return { ok: true, value: bps };
  }

  function digits(cents) {
    var a = Math.abs(cents);
    var rest = String(a % 100);
    return { whole: String(Math.floor(a / 100)), cents: rest.length < 2 ? '0' + rest : rest };
  }

  var SYMBOL = { USD: '$', CAD: '$', AUD: '$', GBP: '£', EUR: '€' };

  // Negatives use accounting parentheses: (450.00)
  function formatMoney(cents, currency) {
    if (cents === null || cents === undefined) return '–';
    var d = digits(cents);
    var out = (SYMBOL[currency] || '$') + d.whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + d.cents;
    return cents < 0 ? '(' + out + ')' : out;
  }

  // Plain number for spreadsheets: -450.00
  function decimal(cents) {
    if (cents === null || cents === undefined) return '';
    var d = digits(cents);
    return (cents < 0 ? '-' : '') + d.whole + '.' + d.cents;
  }

  function formatPercent(bps) {
    var s = (bps / 100).toFixed(2).replace(/\.?0+$/, '');
    return s + '%';
  }

  function sum(list, pick) {
    var t = 0;
    for (var i = 0; i < list.length; i++) t += pick ? pick(list[i]) : list[i];
    return t;
  }

  // amount × basis points, rounded half up to a whole cent
  function percentOf(cents, bps) { return Math.floor((cents * bps + 5000) / 10000); }

  /* Split an amount by basis points so the parts always add back to the whole.
     Any share not handed out comes back as `unassigned`. Leftover cents go to the largest remainders. */
  function allocate(total, shares) {
    var used = sum(shares);
    var weights = shares.concat([Math.max(0, 10000 - used)]);
    var base = weights.map(function (w) { return Math.floor(total * w / 10000); });
    var rem = weights.map(function (w, i) { return { i: i, r: total * w - base[i] * 10000 }; });
    var left = total - sum(base);
    rem.sort(function (a, b) { return b.r - a.r || a.i - b.i; });
    for (var k = 0; k < left; k++) base[rem[k % rem.length].i] += 1;
    return { parts: base.slice(0, shares.length), unassigned: base[shares.length] };
  }

  /* ---------- dates (calendar days as YYYY-MM-DD, never time zones) ---------- */

  function isDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return false;
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
  }
  function dayNumber(iso) {
    var p = iso.split('-');
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  function daysBetween(from, to) { return dayNumber(to) - dayNumber(from); }
  function isoFromParts(y, m, d) {
    return String(y) + '-' + ('0' + m).slice(-2) + '-' + ('0' + d).slice(-2);
  }
  function todayISO(now) {
    var d = now || new Date();
    return isoFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function monthEnd(ym) {
    var p = ym.split('-');
    return isoFromParts(+p[0], +p[1], new Date(Date.UTC(+p[0], +p[1], 0)).getUTCDate());
  }

  /* ---------- guests and headcount ---------- */

  function guestCounts(state) {
    var c = { invited: 0, yes: 0, no: 0, awaiting: 0, plusOnes: 0 };
    state.guests.forEach(function (g) {
      c.invited++;
      if (g.rsvp === 'yes') c.yes++;
      else if (g.rsvp === 'no') c.no++;
      else c.awaiting++;
      if (g.plusOne) c.plusOnes++;
    });
    return c;
  }

  /* The number of guests that per-guest costs are multiplied by today.
     Starts as the planned number, so costs do not collapse while the guest list is half typed in. */
  function headcount(state) {
    var c = guestCounts(state);
    var planned = state.settings.plannedGuests;
    var mode = state.settings.headcountMode;
    if (mode === 'planned' && (planned !== null || c.invited === 0)) return { count: planned || 0, source: 'planned' };
    if (mode === 'confirmed') return { count: c.yes, source: 'confirmed' };
    if (c.invited === 0) return { count: planned || 0, source: 'planned-empty' };
    return { count: c.yes + c.awaiting, source: 'notDeclined' };
  }

  /* ---------- payments ---------- */

  function signed(p) { return (p.kind === 'refund' ? -1 : 1) * (p.amount || 0); }

  function paymentStatus(p, today) {
    if (p.paidOn) return 'paid';
    if (!p.due) return 'nodate';
    var d = daysBetween(today, p.due);
    if (d < 0) return 'overdue';
    if (d === 0) return 'today';
    if (d <= 14) return 'soon';
    return 'later';
  }

  // Unpaid first by due date (so overdue comes first), undated after, then paid with the newest first.
  function sortPayments(list) {
    return list.slice().sort(function (a, b) {
      var pa = a.paidOn ? 1 : 0, pb = b.paidOn ? 1 : 0;
      if (pa !== pb) return pa - pb;
      if (pa) return a.paidOn < b.paidOn ? 1 : a.paidOn > b.paidOn ? -1 : 0;
      if (!a.due || !b.due) return (a.due ? 0 : 1) - (b.due ? 0 : 1);
      return a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
    });
  }

  function paymentTotals(state, today) {
    var t = { paid: 0, unpaid: 0, overdue: 0, overdueCount: 0, next30: 0, undated: 0 };
    state.payments.forEach(function (p) {
      var v = signed(p), st = paymentStatus(p, today);
      if (st === 'paid') { t.paid += v; return; }
      t.unpaid += v;
      if (st === 'overdue') { t.overdue += v; t.overdueCount++; }
      else if (st === 'nodate') t.undated += v;
      else if (daysBetween(today, p.due) <= 30) t.next30 += v;
    });
    return t;
  }

  /* ---------- budget ---------- */

  /* One budget item.
     Planned   = the plan. Per-guest items use the planned guest count, so the plan never moves by itself.
     Quoted    = the vendor's quote. Per-guest items use today's headcount.
     Actual    = the final bill, always a total.
     Expected  = actual, or else quoted, or else planned.
     Owed      = expected − paid.   Difference = planned − expected (negative means over plan). */
  function itemFigures(item, state, count) {
    var per = item.basis === 'guest';
    var plannedCount = state.settings.plannedGuests || 0;
    var n = count === undefined ? headcount(state).count : count;
    var planned = item.planned === null ? 0 : per ? item.planned * plannedCount : item.planned;
    var quoted = item.quoted === null ? null : per ? item.quoted * n : item.quoted;
    var actual = item.actual;
    var expected, basis;
    if (actual !== null) { expected = actual; basis = 'actual'; }
    else if (quoted !== null) { expected = quoted; basis = 'quoted'; }
    else if (item.planned !== null) { expected = per ? item.planned * n : item.planned; basis = 'planned'; }
    else { expected = 0; basis = 'none'; }
    var paid = 0, scheduled = 0;
    state.payments.forEach(function (p) {
      if (p.itemId !== item.id) return;
      if (p.paidOn) paid += signed(p); else scheduled += signed(p);
    });
    var owed = expected - paid;
    return {
      planned: planned, quoted: quoted, actual: actual, expected: expected, basis: basis,
      paid: paid, owed: owed, scheduled: scheduled, unscheduled: owed - scheduled,
      difference: planned - expected
    };
  }

  function emptyTotals() {
    return { planned: 0, quoted: 0, actual: 0, expected: 0, paid: 0, owed: 0, scheduled: 0, unscheduled: 0, difference: 0, items: 0, quotedItems: 0, actualItems: 0 };
  }
  function addFigures(t, f) {
    t.planned += f.planned; t.quoted += f.quoted || 0; t.actual += f.actual || 0;
    t.expected += f.expected; t.paid += f.paid; t.owed += f.owed;
    t.scheduled += f.scheduled; t.unscheduled += f.unscheduled; t.difference += f.difference;
    t.items++; if (f.quoted !== null) t.quotedItems++; if (f.actual !== null) t.actualItems++;
    return t;
  }

  function budget(state) {
    var hc = headcount(state);
    var rows = state.items.map(function (it) { return { item: it, fig: itemFigures(it, state, hc.count) }; });

    var categories = state.categories.map(function (c) {
      var mine = rows.filter(function (r) { return r.item.categoryId === c.id; });
      return { category: c, rows: mine, totals: mine.reduce(function (t, r) { return addFigures(t, r.fig); }, emptyTotals()) };
    });

    var items = emptyTotals();
    categories.forEach(function (c) {
      Object.keys(items).forEach(function (k) { items[k] += c.totals[k]; });
    });

    var cs = state.settings.contingency;
    var reserve = cs.value === null ? 0 : cs.mode === 'percent' ? percentOf(items.planned, cs.value) : cs.value;
    var overrun = Math.max(0, items.expected - items.planned);
    var contingency = { amount: reserve, used: Math.min(reserve, overrun), left: reserve - Math.min(reserve, overrun), overrun: overrun };

    var total = {
      planned: items.planned + reserve, quoted: items.quoted, actual: items.actual, expected: items.expected,
      paid: items.paid, owed: items.owed, difference: items.difference + reserve
    };

    var basis = { actual: 0, quoted: 0, planned: 0 };
    rows.forEach(function (r) { if (r.fig.basis !== 'none') basis[r.fig.basis] += r.fig.expected; });

    var payers = payerTotals(state, rows);
    var out = { headcount: hc, rows: rows, categories: categories, items: items, contingency: contingency, total: total, basis: basis, payers: payers };
    out.checks = reconcile(state, out);
    return out;
  }

  function payerTotals(state, rows) {
    var by = {};
    state.payers.forEach(function (p) { by[p.id] = { payer: p, assigned: 0, paid: 0, items: [] }; });
    var none = { assigned: 0, paid: 0, items: [] };
    rows.forEach(function (r) {
      var split = r.item.split.filter(function (s) { return by[s.payerId]; });
      var a = allocate(r.fig.expected, split.map(function (s) { return s.bps; }));
      split.forEach(function (s, i) {
        by[s.payerId].assigned += a.parts[i];
        by[s.payerId].items.push({ item: r.item, amount: a.parts[i], bps: s.bps });
      });
      none.assigned += a.unassigned;
      if (a.unassigned) none.items.push({ item: r.item, amount: a.unassigned, bps: 10000 - sum(split, function (s) { return s.bps; }) });
    });
    state.payments.forEach(function (p) {
      if (!p.paidOn) return;
      (by[p.payerId] || none).paid += signed(p);
    });
    var list = state.payers.map(function (p) {
      var x = by[p.id];
      x.toPay = x.assigned - x.paid;
      x.room = p.contribution === null ? null : p.contribution - x.assigned;
      return x;
    });
    none.toPay = none.assigned - none.paid;
    return {
      list: list, unassigned: none,
      total: {
        contribution: sum(state.payers, function (p) { return p.contribution || 0; }),
        assigned: sum(list, function (x) { return x.assigned; }) + none.assigned,
        paid: sum(list, function (x) { return x.paid; }) + none.paid,
        toPay: sum(list, function (x) { return x.toPay; }) + none.toPay
      }
    };
  }

  /* Each check reaches the same number by two different routes. */
  function reconcile(state, b) {
    var ledgerPaid = sum(state.payments.filter(function (p) { return p.paidOn; }), signed);
    var ledgerDue = sum(state.payments.filter(function (p) { return !p.paidOn; }), signed);
    var direct = sum(b.rows, function (r) { return r.fig.expected; });
    function check(name, left, right) { return { name: name, left: left, right: right, ok: left === right }; }
    return [
      check('Paid + still owed = expected cost', b.total.paid + b.total.owed, b.total.expected),
      check('Category totals = every item added up', b.items.expected, direct),
      check('Budget − expected cost = difference', b.total.planned - b.total.expected, b.total.difference),
      check('Paid in the budget = paid in Payments', b.total.paid, ledgerPaid),
      check('Payments due + not yet scheduled = still owed', ledgerDue + b.items.unscheduled, b.total.owed),
      check('Shares by payer = expected cost', b.payers.total.assigned, b.total.expected),
      check('Actual + quoted + planned basis = expected cost', b.basis.actual + b.basis.quoted + b.basis.planned, b.total.expected)
    ];
  }

  /* ---------- how the total moves with the headcount ---------- */

  function guestCost(state) {
    var perGuest = 0, fixed = 0;
    state.items.forEach(function (it) {
      if (it.basis === 'guest' && it.actual === null) {
        perGuest += it.quoted !== null ? it.quoted : it.planned !== null ? it.planned : 0;
      } else {
        fixed += itemFigures(it, state, 0).expected;
      }
    });
    return { perGuest: perGuest, fixed: fixed };
  }
  function costAt(state, count) { var g = guestCost(state); return g.fixed + g.perGuest * count; }
  function averagePerGuest(total, count) { return count > 0 ? Math.floor((2 * total + count) / (2 * count)) : null; }

  /* ---------- what is due next ---------- */

  function taskDue(task, weddingDate) {
    if (task.due) return task.due;
    if (!task.month) return null;
    if (weddingDate && weddingDate.slice(0, 7) === task.month) return weddingDate;
    return monthEnd(task.month);
  }

  function nextDue(state, today, limit) {
    var all = [];
    state.payments.forEach(function (p) {
      if (!p.paidOn && p.due) all.push({ type: 'payment', id: p.id, due: p.due, ref: p });
    });
    state.tasks.forEach(function (t) {
      var due = t.done ? null : taskDue(t, state.settings.weddingDate);
      if (due) all.push({ type: 'task', id: t.id, due: due, ref: t });
    });
    state.honeymoon.items.forEach(function (i) {
      if (i.due && tripFigures(i).owed > 0) all.push({ type: 'trip', id: i.id, due: i.due, ref: i });
    });
    var rank = { payment: 0, trip: 1, task: 2 };
    all.sort(function (a, b) {
      if (a.due !== b.due) return a.due < b.due ? -1 : 1;
      return rank[a.type] - rank[b.type];
    });
    all.forEach(function (x) { x.days = daysBetween(today, x.due); });
    return limit ? all.slice(0, limit) : all;
  }

  /* ---------- honeymoon: its own budget, never mixed into the wedding's ---------- */

  function tripFigures(i) {
    var expected = i.actual !== null ? i.actual : i.planned !== null ? i.planned : 0, paid = i.paid || 0;
    return { planned: i.planned || 0, expected: expected, paid: paid, owed: expected - paid, difference: (i.planned || 0) - expected };
  }
  function tripTotals(state) {
    var h = state.honeymoon, t = { planned: 0, expected: 0, paid: 0, owed: 0, difference: 0 };
    h.items.forEach(function (i) { var f = tripFigures(i); Object.keys(t).forEach(function (k) { t[k] += f[k]; }); });
    t.limit = h.limit; t.left = h.limit === null ? null : h.limit - t.expected;
    return t;
  }

  /* ---------- tips ---------- */

  // What a percentage tip is worked out on: this vendor's expected cost in the budget, or an amount typed in.
  function tipBase(t, state) {
    if (t.baseMode !== 'vendor') return t.base || 0;
    return sum(state.items.filter(function (i) { return i.vendorId && i.vendorId === t.vendorId && i.id !== state.settings.tipItemId; }), function (i) { return itemFigures(i, state).expected; });
  }
  // Once a tip has been handed over, its amount is fixed and no longer follows the vendor's cost.
  function tipAmount(t, state) {
    if (t.givenOn) return t.given || 0;
    if (t.included) return 0;
    var raw = t.method === 'percent' ? percentOf(tipBase(t, state), t.bps || 0) : t.method === 'each' ? (t.amount || 0) * (t.people || 0) : t.amount || 0;
    var step = state.settings.tipRound;
    return step ? Math.ceil(raw / step) * step : raw;
  }
  function tipTotals(state) {
    var t = { total: 0, given: 0, left: 0, ready: 0, count: 0 };
    state.tips.forEach(function (x) {
      var a = tipAmount(x, state);
      t.total += a; if (x.givenOn) t.given += a; else t.left += a;
      if (!x.included) { t.count++; if (x.ready || x.givenOn) t.ready++; }
    });
    return t;
  }
  /* When tips are counted in the budget they live in one ordinary budget item. This keeps that item and its
     payments in step with the calculator. It runs after every change, so the two can never drift apart. */
  function syncTips(state) {
    var id = state.settings.tipItemId, item = id && find(state.items, id);
    if (!item) { state.settings.tipItemId = null; state.payments = state.payments.filter(function (p) { return !p.tipId; }); return; }
    item.basis = 'fixed'; item.actual = null; item.quoted = tipTotals(state).total;
    var given = state.tips.filter(function (t) { return t.givenOn && t.given > 0; });
    state.payments = state.payments.filter(function (p) { return !p.tipId || given.some(function (t) { return t.id === p.tipId; }); });
    given.forEach(function (t) {
      var p = state.payments.filter(function (x) { return x.tipId === t.id; })[0];
      if (!p) { p = { id: 'tp-' + t.id, tipId: t.id, kind: 'full', due: null, payerId: null, method: '' }; state.payments.push(p); }
      if (item.split.length === 1) p.payerId = item.split[0].payerId;
      p.itemId = item.id; p.amount = t.given; p.paidOn = t.givenOn; p.notes = 'Tip: ' + t.name;
    });
  }

  /* ---------- costs split with friends ---------- */

  // Everyone gets the same whole cents. Odd cents fall to you if you are sharing, or else to the first names.
  function splitEvenly(total, others, withMe) {
    var n = others + (withMe ? 1 : 0), each = n ? Math.floor(total / n) : 0, left = total - each * n, parts = [];
    for (var i = 0; i < others; i++) parts.push(each + (!withMe && i < left ? 1 : 0));
    return { parts: parts, mine: total - sum(parts) };
  }
  function sharedTotals(state) {
    var by = {}, t = { total: 0, mine: 0, shared: 0, repaid: 0, outstanding: 0 };
    state.friends.forEach(function (f) { by[f.id] = { friend: f, shares: 0, repaid: 0, owes: 0 }; });
    state.shared.forEach(function (c) {
      var others = sum(c.shares, function (s) { return s.amount; });
      t.total += c.total; t.shared += others; t.mine += c.total - others;
      c.shares.forEach(function (s) { by[s.friendId].shares += s.amount; });
    });
    state.repayments.forEach(function (r) { t.repaid += r.amount; by[r.friendId].repaid += r.amount; });
    var list = state.friends.map(function (f) { var x = by[f.id]; x.owes = x.shares - x.repaid; return x; });
    t.outstanding = sum(list, function (x) { return x.owes; });
    t.list = list;
    return t;
  }

  /* ---------- registry ---------- */

  function registryFigures(r, state) {
    var got = 0;
    state.households.forEach(function (h) { h.gifts.forEach(function (g) { if (g.registryId === r.id) got += g.qty; }); });
    return { wanted: r.wanted, got: got, left: Math.max(0, r.wanted - got), extra: Math.max(0, got - r.wanted) };
  }
  function registryTotals(state) {
    var t = { wanted: 0, got: 0, left: 0, extra: 0, value: 0, unpriced: 0 };
    state.registry.forEach(function (r) {
      var f = registryFigures(r, state);
      t.wanted += f.wanted; t.got += f.got; t.left += f.left; t.extra += f.extra;
      if (r.price === null) t.unpriced += f.left; else t.value += r.price * f.left;
    });
    return t;
  }

  /* ---------- weather (stored in metric, shown either way) ---------- */

  function addDays(iso, n) { var d = new Date((dayNumber(iso) + n) * 86400000); return isoFromParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); }
  // The wedding day with three days either side.
  function weddingWeek(wd) { return [-3, -2, -1, 0, 1, 2, 3].map(function (n) { return addDays(wd, n); }); }
  function forecastOpens(wd) { return addDays(wd, -15); }
  function inYear(iso, y) { var out = y + iso.slice(4); return isDate(out) ? out : y + '-02-28'; }
  // The same date in earlier years, newest first, once the records for that whole week have been published.
  function pastDates(wd, today, n) {
    var out = [], y = +wd.slice(0, 4) - 1;
    while (out.length < n) { var d = inYear(wd, y); if (daysBetween(addDays(d, 3), today) >= 7) out.push(d); y--; }
    return out;
  }
  function average(list) { return list.length ? sum(list) / list.length : null; }
  function pastSummary(years) {
    var days = [], onDate = [];
    years.forEach(function (y) { y.days.forEach(function (d) { if (d.high === null || d.low === null) return; days.push(d); if (d.date === y.date) onDate.push(d); }); });
    return {
      years: onDate.length, high: average(days.map(function (d) { return d.high; })), low: average(days.map(function (d) { return d.low; })),
      wet: onDate.filter(function (d) { return d.rain >= 1; }).length
    };
  }
  function temperature(c, unit) { return c === null || c === undefined ? '–' : Math.round(unit === 'F' ? c * 9 / 5 + 32 : c) + '°'; }
  function rainfall(mm, unit) { return mm === null || mm === undefined ? '–' : unit === 'F' ? (mm / 25.4).toFixed(2) + ' in' : mm.toFixed(1) + ' mm'; }

  function wordCount(text) { var m = String(text || '').trim().match(/\S+/g); return m ? m.length : 0; }

  /* ---------- CSV ---------- */

  // Text that starts like a formula gets a leading apostrophe so Excel shows it instead of running it.
  function csvText(v) {
    var s = String(v === null || v === undefined ? '' : v).replace(/\r\n?/g, '\n');
    if (/^\s*[=+\-@\t]/.test(s)) s = "'" + s;
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function num(cents) { return { n: decimal(cents) }; }
  // Starts with a byte-order mark so Excel reads accents correctly. Rows end in CRLF.
  function toCSV(rows) {
    return '\ufeff' + rows.map(function (r) {
      return r.map(function (c) { return c && typeof c === 'object' ? c.n : csvText(c); }).join(',');
    }).join('\r\n') + '\r\n';
  }

  var BASIS_LABEL = { actual: 'Actual', quoted: 'Quoted', planned: 'Planned', none: '' };
  var KIND_LABEL = { deposit: 'Deposit', installment: 'Installment', balance: 'Balance', full: 'Full payment', refund: 'Refund' };

  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function nameOf(list, id) { var x = find(list, id); return x ? x.name : ''; }

  function budgetCSV(state) {
    var b = budget(state);
    var rows = [['Category', 'Item', 'Vendor', 'Who is paying', 'Priced', 'Rate per guest', 'Guests', 'Planned', 'Quoted', 'Actual', 'Expected cost', 'Paid', 'Still owed', 'Difference (planned minus expected)', 'Expected cost based on', 'Notes']];
    b.categories.forEach(function (c) {
      c.rows.forEach(function (r) {
        var it = r.item, f = r.fig, per = it.basis === 'guest';
        var assigned = sum(it.split, function (s) { return s.bps; });
        var who = it.split.map(function (s) { return nameOf(state.payers, s.payerId) + ' ' + formatPercent(s.bps); });
        if (assigned < 10000) who.push(assigned ? 'Unassigned ' + formatPercent(10000 - assigned) : 'Unassigned');
        rows.push([c.category.name, it.name, nameOf(state.vendors, it.vendorId), who.join('; '),
          per ? 'Per guest' : 'Fixed', per ? num(it.quoted !== null ? it.quoted : it.planned) : '', per ? { n: String(b.headcount.count) } : '',
          num(it.planned === null ? null : f.planned), num(f.quoted), num(f.actual), num(f.expected), num(f.paid), num(f.owed), num(f.difference), BASIS_LABEL[f.basis], it.notes]);
      });
    });
    var ct = b.contingency.amount;
    rows.push(['Contingency', 'Set aside for surprises', '', '', '', '', '', num(ct), '', '', num(0), num(0), num(0), num(ct), '', '']);
    rows.push(['TOTAL', '', '', '', '', '', '', num(b.total.planned), num(b.total.quoted), num(b.total.actual), num(b.total.expected), num(b.total.paid), num(b.total.owed), num(b.total.difference), '', '']);
    return toCSV(rows);
  }

  function paymentsCSV(state, today) {
    var label = { paid: 'Paid', overdue: 'Overdue', today: 'Due today', soon: 'Due', later: 'Due', nodate: 'No due date' };
    var rows = [['Due date', 'Status', 'Vendor', 'Category', 'Budget item', 'Type', 'Amount', 'Paid on', 'Paid by', 'Method', 'Notes']];
    sortPayments(state.payments).forEach(function (p) {
      var it = find(state.items, p.itemId) || {};
      rows.push([p.due || '', label[paymentStatus(p, today)], nameOf(state.vendors, it.vendorId), nameOf(state.categories, it.categoryId), it.name || '',
        KIND_LABEL[p.kind], num(signed(p)), p.paidOn || '', nameOf(state.payers, p.payerId), p.method, p.notes]);
    });
    return toCSV(rows);
  }

  function guestsCSV(state) {
    var rsvp = { yes: 'Attending', no: 'Declined', awaiting: 'Awaiting reply' };
    var rows = [['Household', 'Guest', 'Plus-one', 'Invitation sent', 'RSVP', 'Meal', 'Allergies and diet', 'Table', 'Gifts (household)', 'Thank-you notes (household)', 'Address']];
    state.households.forEach(function (h) {
      state.guests.filter(function (g) { return g.householdId === h.id; }).forEach(function (g) {
        var sent = h.gifts.filter(function (x) { return x.thanked; }).length;
        rows.push([h.name, g.name || (g.plusOne ? 'Plus-one' : 'Name to come'), g.plusOne ? 'Yes' : 'No', h.inviteSent ? 'Yes' : 'No', rsvp[g.rsvp], g.meal, g.allergies,
          g.rsvp === 'no' ? '' : nameOf(state.tables, g.tableId), h.gifts.map(function (x) { return x.what; }).join('; '),
          h.gifts.length ? sent + ' of ' + h.gifts.length + ' sent' : '', h.address]);
      });
    });
    return toCSV(rows);
  }

  function honeymoonCSV(state) {
    var rows = [['Type', 'Item', 'Date', 'Planned', 'Booked price', 'Expected cost', 'Paid', 'Still owed', 'Difference (planned minus expected)', 'Balance due', 'Confirmation', 'Notes']], t = tripTotals(state);
    state.honeymoon.items.forEach(function (i) {
      var f = tripFigures(i);
      rows.push([i.kind, i.name, i.date || '', num(i.planned), num(i.actual), num(f.expected), num(f.paid), num(f.owed), num(f.difference), i.due || '', i.confirmation, i.notes]);
    });
    rows.push(['TOTAL', '', '', num(t.planned), num(sum(state.honeymoon.items, function (i) { return i.actual || 0; })), num(t.expected), num(t.paid), num(t.owed), num(t.difference), '', '', '']);
    return toCSV(rows);
  }
  function tipsCSV(state) {
    var rows = [['Who', 'Vendor', 'Worked out as', 'Tip', 'Handed over by', 'Envelope ready', 'Given on', 'Notes']];
    state.tips.forEach(function (t) {
      var how = t.included ? 'Already included' : t.method === 'percent' ? formatPercent(t.bps || 0) + ' of ' + decimal(tipBase(t, state)) : t.method === 'each' ? (t.people || 0) + ' people at ' + decimal(t.amount || 0) : 'Set amount';
      rows.push([t.name, nameOf(state.vendors, t.vendorId), how, num(tipAmount(t, state)), t.handler, t.ready || t.givenOn ? 'Yes' : 'No', t.givenOn || '', t.notes]);
    });
    rows.push(['TOTAL', '', '', num(tipTotals(state).total), '', '', '', '']);
    return toCSV(rows);
  }
  function sharedCSV(state) {
    var rows = [['Person', 'Date', 'What', 'Their share', 'Paid back', 'Balance', 'Notes']], t = sharedTotals(state);
    state.friends.forEach(function (f) {
      state.shared.forEach(function (c) { c.shares.forEach(function (s) { if (s.friendId === f.id) rows.push([f.name, c.date || '', c.what, num(s.amount), num(0), num(s.amount), c.notes]); }); });
      state.repayments.forEach(function (r) { if (r.friendId === f.id) rows.push([f.name, r.date || '', 'Repayment' + (r.method ? ' (' + r.method + ')' : ''), num(0), num(r.amount), num(-r.amount), '']); });
    });
    rows.push(['TOTAL', '', '', num(t.shared), num(t.repaid), num(t.outstanding), '']);
    return toCSV(rows);
  }

  /* ---------- day-of timeline ---------- */

  // Times before 4 AM belong to the end of the night, not the start of the day.
  function timeKey(t) {
    if (!t) return 99999;
    var p = t.split(':'), m = +p[0] * 60 + +p[1];
    return m < 240 ? m + 1440 : m;
  }
  function sortEvents(list) {
    return list.map(function (e, i) { return { e: e, i: i }; })
      .sort(function (a, b) { return timeKey(a.e.time) - timeKey(b.e.time) || a.i - b.i; })
      .map(function (x) { return x.e; });
  }

  root.Calc = {
    parseMoney: parseMoney, parsePercent: parsePercent, formatMoney: formatMoney, formatPercent: formatPercent, decimal: decimal,
    sum: sum, percentOf: percentOf, allocate: allocate, find: find, nameOf: nameOf,
    isDate: isDate, daysBetween: daysBetween, todayISO: todayISO, monthEnd: monthEnd,
    guestCounts: guestCounts, headcount: headcount, signed: signed, paymentStatus: paymentStatus, sortPayments: sortPayments, paymentTotals: paymentTotals,
    itemFigures: itemFigures, budget: budget, guestCost: guestCost, costAt: costAt, averagePerGuest: averagePerGuest,
    taskDue: taskDue, nextDue: nextDue, budgetCSV: budgetCSV, paymentsCSV: paymentsCSV, guestsCSV: guestsCSV, csvText: csvText, toCSV: toCSV,
    tripFigures: tripFigures, tripTotals: tripTotals, tipBase: tipBase, tipAmount: tipAmount, tipTotals: tipTotals, syncTips: syncTips,
    splitEvenly: splitEvenly, sharedTotals: sharedTotals, registryFigures: registryFigures, registryTotals: registryTotals,
    addDays: addDays, weddingWeek: weddingWeek, forecastOpens: forecastOpens, pastDates: pastDates, pastSummary: pastSummary, temperature: temperature, rainfall: rainfall, wordCount: wordCount,
    honeymoonCSV: honeymoonCSV, tipsCSV: tipsCSV, sharedCSV: sharedCSV,
    sortEvents: sortEvents, KIND_LABEL: KIND_LABEL, BASIS_LABEL: BASIS_LABEL
  };
})(typeof window !== 'undefined' ? window : globalThis);
