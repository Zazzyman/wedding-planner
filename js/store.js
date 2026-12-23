/* store.js — the data, and how it is kept on this device.
   Nothing here talks to a network. */
(function (root) {
  'use strict';
  var Calc = root.Calc;

  // The prefix matters: every GitHub Pages site under one account shares the same browser storage.
  var KEY = 'wedding-planner:data';
  var KEY_BEFORE = 'wedding-planner:before-restore';
  var APP = 'wedding-planner';
  var VERSION = 1;

  var CATEGORIES = ['Venue', 'Catering', 'Drinks', 'Cake and desserts', 'Attire and rings', 'Hair and makeup', 'Flowers and decor',
    'Photography and video', 'Music', 'Officiant and license', 'Invitations and stationery', 'Rentals', 'Transport and lodging', 'Favors and gifts', 'Other'];

  // A starting plan for the eight months to August 2027. Every line can be edited, moved or deleted.
  var CHECKLIST = {
    '2026-12': ['Pick two or three possible dates', 'Agree on an overall budget and who is contributing'],
    '2027-01': ['Settle the date with the ceremony and reception venues', 'Draft the guest list', 'Set a contingency in the budget', 'Shortlist photographers, caterers and music', 'Ask the people you want standing with you', 'Look into wedding insurance'],
    '2027-02': ['Book the caterer', 'Book the photographer', 'Book the music', 'Start looking for the dress, and ask how long orders and alterations take', 'Send save-the-dates', 'Reserve hotel rooms for out-of-town guests'],
    '2027-03': ['Book the officiant', 'Book the florist', 'Choose outfits for the wedding party', 'Check passports if you are traveling for the honeymoon', 'Set up a gift registry'],
    '2027-04': ['Book hair and makeup, and ask about a trial', 'Order the cake', 'Order invitations', 'Reserve rentals such as chairs, linens and lighting', 'Arrange transport for the day'],
    '2027-05': ['Collect mailing addresses', 'Plan the ceremony with your officiant', 'Shop for rings', 'Schedule dress fittings', 'Plan the rehearsal and rehearsal dinner'],
    '2027-06': ['Mail the invitations', 'Look up marriage license rules where you are marrying, including any waiting period and expiry', 'Have a menu tasting', 'Write your vows', 'Choose readings and songs'],
    '2027-07': ['Follow up on missing RSVPs', 'Give the caterer the final headcount and allergies', 'Finish the seating plan', 'Draft the day-of timeline and share it with vendors', 'Have the final dress fitting', 'Apply for the marriage license', 'Confirm arrival times with every vendor'],
    '2027-08': ['Pay final balances', 'Print the day-of timeline', 'Pack an emergency kit', 'Hand rings, license and vendor payments to someone you trust', 'Have the rehearsal', 'Get married'],
    '2027-09': ['Send thank-you notes', 'Return rentals and check deposits came back', 'Order copies of the marriage certificate', 'Close out the budget and make a final backup']
  };

  var counter = 0;
  function uid() {
    counter++;
    return Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function blank() {
    var tasks = [];
    Object.keys(CHECKLIST).forEach(function (m) {
      CHECKLIST[m].forEach(function (t) { tasks.push({ id: uid(), month: m, title: t, due: null, done: false, notes: '' }); });
    });
    return {
      app: APP, version: VERSION, updatedAt: null, lastBackupAt: null, changesSinceBackup: 0,
      settings: {
        weddingDate: null, names: '', currency: 'USD', theme: 'eucalyptus', plannedGuests: null, headcountMode: 'planned',
        contingency: { mode: 'percent', value: null }, meals: [], welcomeDone: false
      },
      categories: CATEGORIES.map(function (n) { return { id: uid(), name: n }; }),
      payers: [], items: [], vendors: [], payments: [], households: [], guests: [], tables: [], tasks: tasks, events: []
    };
  }

  /* ---------- cleaning up anything we read back ---------- */

  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || 5000) : ''; }
  function bool(v) { return v === true; }
  function cents(v) { return Number.isSafeInteger(v) && v >= 0 && v <= 99999999999 ? v : null; }
  function count(v) { return Number.isSafeInteger(v) && v >= 0 && v <= 100000 ? v : null; }
  function date(v) { return Calc.isDate(v) ? v : null; }
  function month(v) { return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : null; }
  function time(v) { return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''; }
  function stamp(v) { return typeof v === 'string' && !isNaN(Date.parse(v)) ? v : null; }
  function oneOf(v, list, other) { return list.indexOf(v) >= 0 ? v : other; }

  function normalize(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    var ct = st.contingency && typeof st.contingency === 'object' ? st.contingency : {};
    var ctMode = oneOf(ct.mode, ['percent', 'amount'], 'percent');
    var ctValue = cents(ct.value);
    if (ctMode === 'percent' && ctValue !== null && ctValue > 10000) ctValue = null;

    function rows(key, make) {
      var seen = {};
      return (Array.isArray(raw[key]) ? raw[key] : []).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) {
        var out = make(x);
        out.id = typeof x.id === 'string' && /^[\w-]{1,64}$/.test(x.id) && !seen['_' + x.id] ? x.id : uid();
        seen['_' + out.id] = true;
        return out;
      });
    }
    function ref(list, id) { return typeof id === 'string' && Calc.find(list, id) ? id : null; }

    var s = {
      app: APP, version: VERSION, updatedAt: stamp(raw.updatedAt), lastBackupAt: stamp(raw.lastBackupAt), changesSinceBackup: count(raw.changesSinceBackup) || 0,
      settings: {
        weddingDate: date(st.weddingDate), names: str(st.names, 200), currency: oneOf(st.currency, ['USD', 'CAD', 'GBP', 'EUR', 'AUD'], 'USD'),
        theme: oneOf(st.theme, ['eucalyptus', 'harbor', 'plum', 'evening'], 'eucalyptus'), plannedGuests: count(st.plannedGuests),
        headcountMode: oneOf(st.headcountMode, ['notDeclined', 'confirmed', 'planned'], 'planned'),
        contingency: { mode: ctMode, value: ctValue },
        meals: (Array.isArray(st.meals) ? st.meals : []).map(function (m) { return str(m, 100).trim(); }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }),
        welcomeDone: bool(st.welcomeDone)
      }
    };
    s.categories = rows('categories', function (x) { return { name: str(x.name, 200) || 'Unnamed category' }; });
    s.payers = rows('payers', function (x) { return { name: str(x.name, 200) || 'Unnamed', contribution: cents(x.contribution) }; });
    s.vendors = rows('vendors', function (x) {
      return { name: str(x.name, 200) || 'Unnamed vendor', service: str(x.service, 200), status: oneOf(x.status, ['considering', 'contacted', 'quoted', 'booked', 'done', 'passed'], 'considering'),
        contact: str(x.contact, 200), phone: str(x.phone, 60), email: str(x.email, 200), website: str(x.website, 500), included: str(x.included), contract: str(x.contract), signed: bool(x.signed) };
    });
    s.items = rows('items', function (x) {
      var left = 10000, split = [];
      (Array.isArray(x.split) ? x.split : []).forEach(function (p) {
        var id = p && ref(s.payers, p.payerId), bps = p ? count(p.bps) : null;
        if (!id || !bps || split.some(function (q) { return q.payerId === id; })) return;
        bps = Math.min(bps, left);
        if (bps > 0) { split.push({ payerId: id, bps: bps }); left -= bps; }
      });
      return { name: str(x.name, 200) || 'Unnamed item', categoryId: ref(s.categories, x.categoryId), vendorId: ref(s.vendors, x.vendorId), basis: oneOf(x.basis, ['fixed', 'guest'], 'fixed'),
        planned: cents(x.planned), quoted: cents(x.quoted), actual: cents(x.actual), split: split, notes: str(x.notes) };
    });
    s.payments = rows('payments', function (x) {
      return { itemId: ref(s.items, x.itemId), kind: oneOf(x.kind, ['deposit', 'installment', 'balance', 'full', 'refund'], 'installment'), amount: cents(x.amount) || 0,
        due: date(x.due), paidOn: date(x.paidOn), payerId: ref(s.payers, x.payerId), method: str(x.method, 200), notes: str(x.notes) };
    });
    // Money is never dropped: anything that lost its place is gathered where it can be seen.
    function home(name) {
      var c = s.categories.filter(function (k) { return k.name === name; })[0];
      if (!c) { c = { id: uid(), name: name }; s.categories.push(c); }
      return c.id;
    }
    s.items.forEach(function (it) { if (!it.categoryId) it.categoryId = home('Other'); });
    if (s.payments.some(function (p) { return !p.itemId; })) {
      var rescue = { id: uid(), name: 'Payments without a budget item', categoryId: home('Other'), vendorId: null, basis: 'fixed', planned: null, quoted: null, actual: null, split: [], notes: '' };
      s.items.push(rescue);
      s.payments.forEach(function (p) { if (!p.itemId) p.itemId = rescue.id; });
    }

    s.tables = rows('tables', function (x) { return { name: str(x.name, 200) || 'Table', seats: count(x.seats) }; });
    s.households = rows('households', function (x) {
      return { name: str(x.name, 200) || 'Unnamed household', address: str(x.address, 1000), inviteSent: bool(x.inviteSent), notes: str(x.notes),
        gifts: (Array.isArray(x.gifts) ? x.gifts : []).filter(function (g) { return g && typeof g === 'object'; }).map(function (g) { return { id: uid(), what: str(g.what, 500), thanked: bool(g.thanked) }; }) };
    });
    s.guests = rows('guests', function (x) {
      return { householdId: ref(s.households, x.householdId), name: str(x.name, 200), plusOne: bool(x.plusOne), rsvp: oneOf(x.rsvp, ['awaiting', 'yes', 'no'], 'awaiting'),
        meal: str(x.meal, 100), allergies: str(x.allergies, 1000), tableId: ref(s.tables, x.tableId) };
    });
    if (s.guests.some(function (g) { return !g.householdId; })) {
      var lost = { id: uid(), name: 'Guests without a household', address: '', inviteSent: false, notes: '', gifts: [] };
      s.households.push(lost);
      s.guests.forEach(function (g) { if (!g.householdId) g.householdId = lost.id; });
    }
    s.tasks = rows('tasks', function (x) { return { month: month(x.month) || (date(x.due) || '2027-08').slice(0, 7), title: str(x.title, 500) || 'Untitled', due: date(x.due), done: bool(x.done), notes: str(x.notes) }; });
    s.events = rows('events', function (x) { return { time: time(x.time), title: str(x.title, 300) || 'Untitled', where: str(x.where, 300), who: str(x.who, 300), notes: str(x.notes) }; });
    return s;
  }

  /* ---------- device storage ---------- */

  function load() {
    var text = null;
    try { text = root.localStorage.getItem(KEY); } catch (e) { return { state: blank(), problem: 'blocked' }; }
    if (!text) return { state: blank(), problem: null };
    try { return { state: normalize(JSON.parse(text)), problem: null }; }
    catch (e) {
      // Keep the unreadable copy rather than writing over it.
      try { root.localStorage.setItem(KEY + ':unreadable', text); } catch (e2) { /* full */ }
      return { state: blank(), problem: 'unreadable' };
    }
  }
  function save(state) {
    try { root.localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
  }
  function keepBeforeRestore(state) {
    try { root.localStorage.setItem(KEY_BEFORE, JSON.stringify(state)); return true; } catch (e) { return false; }
  }
  function beforeRestore() {
    try { var t = root.localStorage.getItem(KEY_BEFORE); return t ? normalize(JSON.parse(t)) : null; } catch (e) { return null; }
  }
  function erase() {
    try { [KEY, KEY_BEFORE, KEY + ':unreadable'].forEach(function (k) { root.localStorage.removeItem(k); }); return true; } catch (e) { return false; }
  }

  /* ---------- backup files ---------- */

  function backupText(state, now) {
    var copy = JSON.parse(JSON.stringify(state));
    copy.exportedAt = (now || new Date()).toISOString();
    return JSON.stringify(copy, null, 1);
  }
  function readBackup(text) {
    var raw;
    try { raw = JSON.parse(String(text).replace(/^\ufeff/, '')); } catch (e) { return { ok: false, error: 'That file is not a planner backup, or it is damaged. Nothing was changed.' }; }
    if (!raw || raw.app !== APP || !Array.isArray(raw.items) || !Array.isArray(raw.payments) || !Array.isArray(raw.guests)) {
      return { ok: false, error: 'That file did not come from this planner. Nothing was changed.' };
    }
    if (!(raw.version <= VERSION)) return { ok: false, error: 'That backup came from a newer version of this planner. Reload the app to update it, then try again.' };
    return { ok: true, state: normalize(raw), exportedAt: stamp(raw.exportedAt) };
  }

  root.Store = { KEY: KEY, uid: uid, blank: blank, normalize: normalize, load: load, save: save, erase: erase,
    keepBeforeRestore: keepBeforeRestore, beforeRestore: beforeRestore, backupText: backupText, readBackup: readBackup };
})(typeof window !== 'undefined' ? window : globalThis);
