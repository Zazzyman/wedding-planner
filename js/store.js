/* store.js — the data, and how it is kept on this device.
   Nothing here talks to a network. */
(function (root) {
  'use strict';
  var Calc = root.Calc;

  // The prefix matters: every GitHub Pages site under one account shares the same browser storage.
  var KEY = 'wedding-planner:data';
  var KEY_BEFORE = 'wedding-planner:before-restore';
  var APP = 'wedding-planner';
  var VERSION = 2; // 2 added the honeymoon, registry, tips, mood board, music, wedding party, vows, weather and split costs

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
        contingency: { mode: 'percent', value: null }, meals: [], welcomeDone: false,
        tipItemId: null, tipRound: 0, coverDress: false, coverVows: false
      },
      categories: CATEGORIES.map(function (n) { return { id: uid(), name: n }; }),
      payers: [], items: [], vendors: [], payments: [], households: [], guests: [], tables: [], tasks: tasks, events: [],
      honeymoon: { place: '', start: null, end: null, limit: null, notes: '', items: [], todos: [] },
      stores: [], registry: [], tips: [], colors: [], ideas: [], songs: [], party: [], vows: { text: '', ideas: '' },
      weather: { place: null, unit: null, forecast: null, past: null }, friends: [], shared: [], repayments: []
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

  var TRIP_KINDS = ['Flights', 'Lodging', 'Getting around', 'Food', 'Activities', 'Insurance and documents', 'Spending money', 'Other'];

  function real(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function weather(w) {
    w = w && typeof w === 'object' ? w : {};
    var p = w.place && real(w.place.lat) !== null && real(w.place.lon) !== null ? { name: str(w.place.name, 200), region: str(w.place.region, 300), lat: w.place.lat, lon: w.place.lon } : null;
    function days(list) {
      return (Array.isArray(list) ? list : []).filter(function (d) { return d && date(d.date); }).slice(0, 20).map(function (d) {
        return { date: d.date, code: real(d.code), high: real(d.high), low: real(d.low), rain: real(d.rain), chance: real(d.chance), sunset: time(d.sunset) };
      });
    }
    var f = p && w.forecast && stamp(w.forecast.at) ? { at: w.forecast.at, days: days(w.forecast.days) } : null;
    var h = p && w.past && stamp(w.past.at) && Array.isArray(w.past.years) ? { at: w.past.at, years: w.past.years.filter(function (y) { return y && date(y.date); }).slice(0, 10).map(function (y) { return { date: y.date, days: days(y.days) }; }) } : null;
    return { place: p, unit: oneOf(w.unit, ['F', 'C'], null), forecast: f, past: h };
  }

  function normalize(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    var ct = st.contingency && typeof st.contingency === 'object' ? st.contingency : {};
    var ctMode = oneOf(ct.mode, ['percent', 'amount'], 'percent');
    var ctValue = cents(ct.value);
    if (ctMode === 'percent' && ctValue !== null && ctValue > 10000) ctValue = null;

    function rows(key, make, from) {
      var seen = {}, src = (from || raw)[key];
      return (Array.isArray(src) ? src : []).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) {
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
        welcomeDone: bool(st.welcomeDone),
        tipItemId: null, tipRound: oneOf(st.tipRound, [0, 100, 500, 1000, 2000], 0), coverDress: bool(st.coverDress), coverVows: bool(st.coverVows)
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
    s.tips = rows('tips', function (x) {
      var v = ref(s.vendors, x.vendorId), given = date(x.givenOn);
      return { name: str(x.name, 200) || 'Unnamed', vendorId: v, guide: str(x.guide, 40), method: oneOf(x.method, ['percent', 'each', 'flat'], 'flat'), bps: count(x.bps) === null ? null : Math.min(count(x.bps), 10000), amount: cents(x.amount), people: count(x.people),
        baseMode: v ? oneOf(x.baseMode, ['vendor', 'custom'], 'custom') : 'custom', base: cents(x.base), included: bool(x.included), handler: str(x.handler, 200), ready: bool(x.ready), givenOn: given, given: given ? cents(x.given) || 0 : null, notes: str(x.notes) };
    });
    s.payments = rows('payments', function (x) {
      return { itemId: ref(s.items, x.itemId), kind: oneOf(x.kind, ['deposit', 'installment', 'balance', 'full', 'refund'], 'installment'), amount: cents(x.amount) || 0,
        due: date(x.due), paidOn: date(x.paidOn), payerId: ref(s.payers, x.payerId), method: str(x.method, 200), notes: str(x.notes), tipId: ref(s.tips, x.tipId) };
    });
    s.settings.tipItemId = ref(s.items, st.tipItemId);
    // Without its budget item, a payment made by the tip calculator is kept as an ordinary payment.
    if (!s.settings.tipItemId) s.payments.forEach(function (p) { p.tipId = null; });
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

    s.stores = rows('stores', function (x) { return { name: str(x.name, 200) || 'Unnamed store', link: str(x.link, 1000) }; });
    s.registry = rows('registry', function (x) { return { name: str(x.name, 300) || 'Unnamed gift', storeId: ref(s.stores, x.storeId), link: str(x.link, 1000), price: cents(x.price), wanted: count(x.wanted) || 1, notes: str(x.notes) }; });
    s.tables = rows('tables', function (x) { return { name: str(x.name, 200) || 'Table', seats: count(x.seats) }; });
    s.households = rows('households', function (x) {
      return { name: str(x.name, 200) || 'Unnamed household', address: str(x.address, 1000), inviteSent: bool(x.inviteSent), notes: str(x.notes),
        gifts: (Array.isArray(x.gifts) ? x.gifts : []).filter(function (g) { return g && typeof g === 'object'; }).map(function (g) { return { id: uid(), what: str(g.what, 500), thanked: bool(g.thanked), registryId: ref(s.registry, g.registryId), qty: count(g.qty) || 1 }; }) };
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

    var hm = raw.honeymoon && typeof raw.honeymoon === 'object' ? raw.honeymoon : {};
    s.honeymoon = { place: str(hm.place, 300), start: date(hm.start), end: date(hm.end), limit: cents(hm.limit), notes: str(hm.notes),
      items: rows('items', function (x) { return { name: str(x.name, 200) || 'Unnamed item', kind: oneOf(x.kind, TRIP_KINDS, 'Other'), planned: cents(x.planned), actual: cents(x.actual), paid: cents(x.paid), due: date(x.due), date: date(x.date), confirmation: str(x.confirmation, 200), notes: str(x.notes) }; }, hm),
      todos: rows('todos', function (x) { return { title: str(x.title, 500) || 'Untitled', done: bool(x.done) }; }, hm) };
    s.colors = rows('colors', function (x) { return { name: str(x.name, 100), hex: /^#[0-9a-f]{6}$/i.test(x.hex) ? x.hex : '#888888' }; });
    s.ideas = rows('ideas', function (x) { return { group: oneOf(x.group, ['flowers', 'dress', 'other'], 'other'), title: str(x.title, 300), note: str(x.note), link: str(x.link, 1000), photoId: typeof x.photoId === 'string' && /^[\w-]{1,64}$/.test(x.photoId) ? x.photoId : null, top: bool(x.top) }; });
    s.songs = rows('songs', function (x) { return { title: str(x.title, 300) || 'Untitled', artist: str(x.artist, 300), list: oneOf(x.list, ['must', 'maybe', 'never'], 'maybe'), moment: str(x.moment, 100), link: str(x.link, 1000), notes: str(x.notes) }; });
    s.party = rows('party', function (x) { return { name: str(x.name, 200) || 'Unnamed', role: str(x.role, 200), outfit: str(x.outfit, 1000), fit: oneOf(x.fit, ['choose', 'ordered', 'altering', 'ready'], 'choose'), sizes: str(x.sizes, 500), phone: str(x.phone, 60), notes: str(x.notes),
      jobs: rows('jobs', function (j) { return { title: str(j.title, 500) || 'Untitled', done: bool(j.done) }; }, x) }; });
    var vw = raw.vows && typeof raw.vows === 'object' ? raw.vows : {};
    s.vows = { text: str(vw.text, 50000), ideas: str(vw.ideas, 50000) };
    s.weather = weather(raw.weather);
    s.friends = rows('friends', function (x) { return { name: str(x.name, 200) || 'Unnamed' }; });
    s.shared = rows('shared', function (x) {
      var total = cents(x.total) || 0, left = total, seen = {};
      var shares = (Array.isArray(x.shares) ? x.shares : []).map(function (p) { return { friendId: p && ref(s.friends, p.friendId), amount: p ? cents(p.amount) || 0 : 0 }; }).filter(function (p) {
        if (!p.friendId || seen[p.friendId]) return false;
        seen[p.friendId] = true; p.amount = Math.min(p.amount, left); left -= p.amount; return true;
      });
      return { what: str(x.what, 300) || 'Untitled', date: date(x.date), total: total, shares: shares, notes: str(x.notes) };
    });
    s.repayments = rows('repayments', function (x) { return { friendId: ref(s.friends, x.friendId), amount: cents(x.amount) || 0, date: date(x.date), method: str(x.method, 200) }; });
    if (s.repayments.some(function (r) { return !r.friendId; })) {
      var someone = { id: uid(), name: 'Repayments without a name' };
      s.friends.push(someone);
      s.repayments.forEach(function (r) { if (!r.friendId) r.friendId = someone.id; });
    }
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

  // Photos travel inside the backup file, so one file is enough to bring everything back.
  function backupText(state, now, photos) {
    var copy = JSON.parse(JSON.stringify(state));
    copy.exportedAt = (now || new Date()).toISOString();
    copy.photos = {};
    state.ideas.forEach(function (i) { if (i.photoId && photos && photos[i.photoId]) copy.photos[i.photoId] = photos[i.photoId]; });
    return JSON.stringify(copy, null, 1);
  }
  function readBackup(text) {
    var raw;
    try { raw = JSON.parse(String(text).replace(/^\ufeff/, '')); } catch (e) { return { ok: false, error: 'That file is not a planner backup, or it is damaged. Nothing was changed.' }; }
    if (!raw || raw.app !== APP || !Array.isArray(raw.items) || !Array.isArray(raw.payments) || !Array.isArray(raw.guests)) {
      return { ok: false, error: 'That file did not come from this planner. Nothing was changed.' };
    }
    if (!(raw.version <= VERSION)) return { ok: false, error: 'That backup came from a newer version of this planner. Reload the app to update it, then try again.' };
    var state = normalize(raw), photos = {}, src = raw.photos && typeof raw.photos === 'object' ? raw.photos : {};
    state.ideas.forEach(function (i) {
      var p = i.photoId && Object.prototype.hasOwnProperty.call(src, i.photoId) ? src[i.photoId] : null;
      if (typeof p === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p)) photos[i.photoId] = p;
    });
    return { ok: true, state: state, photos: photos, exportedAt: stamp(raw.exportedAt) };
  }

  root.Store = { KEY: KEY, TRIP_KINDS: TRIP_KINDS, uid: uid, blank: blank, normalize: normalize, load: load, save: save, erase: erase,
    keepBeforeRestore: keepBeforeRestore, beforeRestore: beforeRestore, backupText: backupText, readBackup: readBackup };
})(typeof window !== 'undefined' ? window : globalThis);
