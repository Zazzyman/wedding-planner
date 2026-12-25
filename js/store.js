/* store.js — the data, and how it is kept on this device.
   Nothing here talks to a network. */
(function (root) {
  'use strict';
  var Calc = root.Calc;

  // The prefix matters: every GitHub Pages site under one account shares the same browser storage.
  var KEY = 'wedding-planner:data';
  var KEY_BEFORE = 'wedding-planner:before-restore';
  var APP = 'wedding-planner';
  var VERSION = 4; // 2 added the honeymoon, registry, tips, mood board, music, party, vows, weather and split costs.
                   // 3 added the spending limit, appointments, lists, quotes, receipt photos, the reply-by date and the money history.
                   // 4 changed only the suggested license and certificate tasks, to fit New Jersey.

  var LOG_MAX = 2000;
  var CATEGORIES = ['Venue', 'Catering', 'Drinks', 'Cake and desserts', 'Attire and rings', 'Hair and makeup', 'Flowers and decor',
    'Photography and video', 'Music', 'Officiant and license', 'Invitations and stationery', 'Rentals', 'Transport and lodging', 'Favors and gifts', 'Other'];

  // A starting plan for the eight months to August 2027. Every line can be edited, moved or deleted.
  // A line is a title, or a title with a note. The New Jersey rules behind the license lines are in views-nj.js.
  var CHECKLIST = {
    '2026-12': ['Pick two or three possible dates', 'Agree on an overall budget and who is contributing'],
    '2027-01': ['Settle the date with the ceremony and reception venues', 'Draft the guest list', 'Set a contingency in the budget', 'Shortlist photographers, caterers and music', 'Ask the people you want standing with you', 'Look into wedding insurance'],
    '2027-02': ['Book the caterer', 'Book the photographer', 'Book the music', 'Start looking for the dress, and ask how long orders and alterations take', 'Send save-the-dates', 'Reserve hotel rooms for out-of-town guests'],
    '2027-03': [['Book the officiant', 'The law lists who can perform a wedding. See New Jersey rules, under More.'], 'Book the florist', 'Choose outfits for the wedding party', 'Check passports if you are traveling for the honeymoon', 'Set up a gift registry'],
    '2027-04': ['Book hair and makeup, and ask about a trial', 'Order the cake', 'Order invitations', 'Reserve rentals such as chairs, linens and lighting', 'Arrange transport for the day'],
    '2027-05': ['Collect mailing addresses', 'Plan the ceremony with your officiant', 'Shop for rings', 'Schedule dress fittings', 'Plan the rehearsal and rehearsal dinner'],
    '2027-06': ['Mail the invitations', ['Call the town registrar about the marriage license', 'Apply in the New Jersey town where either of you lives. Ask about appointments and how to pay.'], 'Have a menu tasting', 'Write your vows', 'Choose readings and songs'],
    '2027-07': ['Follow up on missing RSVPs', 'Give the caterer the final headcount and allergies', 'Finish the seating plan', 'Draft the day-of timeline and share it with vendors', 'Have the final dress fitting', ['Apply for the marriage license', 'Go two to four weeks before the wedding, with a witness who is 18 or older. The license takes 72 hours and expires 30 days after it is issued.'], 'Ask two people to sign as witnesses at the ceremony', 'Confirm arrival times with every vendor'],
    '2027-08': ['Pay final balances', ['Collect the marriage license', 'Check that it will not expire before the wedding.'], 'Print the day-of timeline', 'Pack an emergency kit', 'Hand rings, license and vendor payments to someone you trust', 'Have the rehearsal', 'Get married'],
    '2027-09': ['Send thank-you notes', 'Return rentals and check deposits came back', ['Order certified copies of the marriage certificate', 'From the registrar in the town where you married, or the state office.'], ['If you are changing your name, tell Social Security, then update your driver’s license', 'New Jersey asks for the license change within two weeks of the name change. Bring a certified copy of the marriage certificate.'], 'Close out the budget and make a final backup']
  };

  // Starting points for the Lists page. Each is copied in only when asked for, and can then be edited.
  var STARTERS = [
    ['Emergency kit', ['Safety pins', 'Needle, thread and small scissors', 'Stain remover', 'Pain reliever and any medicine you need', 'Bandages and blister pads', 'Tissues', 'Hair pins and hair ties', 'Makeup for touch-ups', 'Deodorant', 'Mints', 'Phone charger and battery', 'Water and snacks', 'Flat shoes', 'Umbrella']],
    ['Applying for the license', ['Both of us, in person', 'A witness who is 18 or older', 'Photo ID for each of us, such as a driver’s license or passport', 'Proof of address for whoever lives in New Jersey', 'Both Social Security numbers', 'The application fee', 'Each parent’s full name at birth and birthplace', 'The officiant’s name and mailing address', 'The ceremony town and date', 'Dates and places of any earlier marriage or civil union', 'Certified English translation of any papers in another language', 'The application, not signed yet']],
    ['Bring to the venue', ['Rings', 'Marriage license', 'Vows', 'Tip envelopes', 'Guest book and pens', 'Box for cards', 'Place cards and seating list', 'Favors', 'Decorations', 'Cake knife and server', 'A change of clothes', 'Printed day-of timeline']],
    ['Photos to take', ['The two of you', 'Each of you with your parents', 'Each of you with brothers and sisters', 'Grandparents', 'Both families together', 'The whole bridal party', 'Rings, flowers and invitation', 'The room before guests come in', 'Everyone together']],
    ['Honeymoon packing', ['Passports or ID', 'Tickets and booking confirmations', 'Bank cards and some cash', 'Medicine', 'Chargers and plug adapters', 'Sunscreen', 'Comfortable shoes', 'Something warm', 'Copies of your documents']],
    ['Questions for a venue', ['What is included in the price?', 'What taxes, fees and service charges are added?', 'How many people fit seated, and with dancing?', 'When can we get in to set up, and when must we be out?', 'What does an extra hour cost?', 'Can we choose our own caterer and bring our own drinks?', 'Whose liquor license covers the drinks?', 'What is the plan if it rains?', 'What are the deposit, cancellation and refund terms?', 'Do we need insurance?', 'Who will be there to help on the day?']],
    ['Questions for a caterer', ['What is the price for each guest, and what does it include?', 'Are staff, rentals, service charge and tax extra?', 'Does all of the service charge go to the staff?', 'When is the final headcount due, and can it change after that?', 'How do you handle allergies?', 'Is there a tasting, and is it free?', 'What do meals for children and vendors cost?', 'What happens to leftovers?', 'What are the deposit and cancellation terms?']],
    ['Questions for a photographer', ['Who will actually take the photos?', 'How many hours are included, and what does an extra hour cost?', 'When will we get the photos, and how many?', 'Can we print and share them freely?', 'Can we see one full wedding, not only the best shots?', 'What happens if you are ill?', 'Are travel and tax included?', 'What are the deposit and cancellation terms?']]
  ];

  var counter = 0;
  function uid() {
    counter++;
    return Date.now().toString(36) + counter.toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function blank() {
    var tasks = [];
    Object.keys(CHECKLIST).forEach(function (m) {
      CHECKLIST[m].forEach(function (t) { tasks.push({ id: uid(), month: m, title: [].concat(t)[0], due: null, done: false, notes: [].concat(t)[1] || '' }); });
    });
    return {
      app: APP, version: VERSION, updatedAt: null, lastBackupAt: null, changesSinceBackup: 0,
      settings: {
        weddingDate: null, names: '', currency: 'USD', theme: 'eucalyptus', plannedGuests: null, headcountMode: 'planned',
        contingency: { mode: 'percent', value: null }, meals: [], welcomeDone: false,
        tipItemId: null, tipRound: 0, coverDress: false, coverVows: false,
        limit: null, replyBy: null, guideDone: false, hideDone: false, sheetPhones: false
      },
      categories: CATEGORIES.map(function (n) { return { id: uid(), name: n }; }),
      payers: [], items: [], vendors: [], payments: [], households: [], guests: [], tables: [], tasks: tasks, events: [],
      honeymoon: { place: '', start: null, end: null, limit: null, notes: '', items: [], todos: [] },
      stores: [], registry: [], tips: [], colors: [], ideas: [], songs: [], party: [], vows: { text: '', ideas: '' },
      weather: { place: null, unit: null, forecast: null, past: null }, friends: [], shared: [], repayments: [],
      appointments: [], lists: [], log: []
    };
  }

  /* ---------- cleaning up anything we read back ---------- */

  // Long enough for a whole contract. The forms stop at the same length, so nothing typed is ever cut short when it is read back.
  var LONGEST = 20000;
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max || LONGEST) : ''; }
  function bool(v) { return v === true; }
  function cents(v) { return Number.isSafeInteger(v) && v >= 0 && v <= 99999999999 ? v : null; }
  function count(v) { return Number.isSafeInteger(v) && v >= 0 && v <= 100000 ? v : null; }
  function date(v) { return Calc.isDate(v) ? v : null; }
  function month(v) { return typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : null; }
  function time(v) { return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : ''; }
  function stamp(v) { return typeof v === 'string' && !isNaN(Date.parse(v)) ? v : null; }
  function oneOf(v, list, other) { return list.indexOf(v) >= 0 ? v : other; }

  var TRIP_KINDS = ['Flights', 'Lodging', 'Getting around', 'Food', 'Activities', 'Insurance and documents', 'Spending money', 'Other'];

  // Names of photos kept in the photo store. Each appears once.
  function photos(v) { return (Array.isArray(v) ? v : []).filter(function (p, i, a) { return typeof p === 'string' && /^[\w-]{1,64}$/.test(p) && a.indexOf(p) === i; }).slice(0, 40); }
  function real(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function weather(w) {
    w = w && typeof w === 'object' ? w : {};
    var p = w.place && real(w.place.lat) !== null && real(w.place.lon) !== null ? { name: str(w.place.name), region: str(w.place.region), lat: w.place.lat, lon: w.place.lon } : null;
    function days(list) {
      return (Array.isArray(list) ? list : []).filter(function (d) { return d && date(d.date); }).slice(0, 20).map(function (d) {
        return { date: d.date, code: real(d.code), high: real(d.high), low: real(d.low), rain: real(d.rain), chance: real(d.chance), sunset: time(d.sunset) };
      });
    }
    var f = p && w.forecast && stamp(w.forecast.at) ? { at: w.forecast.at, days: days(w.forecast.days) } : null;
    var h = p && w.past && stamp(w.past.at) && Array.isArray(w.past.years) ? { at: w.past.at, years: w.past.years.filter(function (y) { return y && date(y.date); }).slice(0, 10).map(function (y) { return { date: y.date, days: days(y.days) }; }) } : null;
    return { place: p, unit: oneOf(w.unit, ['F', 'C'], null), forecast: f, past: h };
  }

  // Plans begun before version 4 carry the old license lines. Only lines nobody has ticked, dated or written on are changed.
  var OLD_TASKS = { 'Book the officiant': 'Book the officiant', 'Look up marriage license rules where you are marrying, including any waiting period and expiry': 'Call the town registrar about the marriage license',
    'Apply for the marriage license': 'Apply for the marriage license', 'Order copies of the marriage certificate': 'Order certified copies of the marriage certificate' };
  function newTasks(tasks) {
    var had = 0;
    function line(title) { var f = null; Object.keys(CHECKLIST).forEach(function (m) { CHECKLIST[m].forEach(function (t) { if ([].concat(t)[0].indexOf(title) === 0) f = { month: m, title: [].concat(t)[0], notes: [].concat(t)[1] || '' }; }); }); return f; }
    tasks.forEach(function (t) {
      if (t.done || t.due || t.notes || !Object.prototype.hasOwnProperty.call(OLD_TASKS, t.title)) return;
      var f = line(OLD_TASKS[t.title]); t.title = f.title; t.notes = f.notes; had++;
    });
    if (had === 4) ['Ask two people to sign', 'Collect the marriage license', 'If you are changing your name'].forEach(function (k) { var f = line(k); tasks.push({ id: uid(), month: f.month, title: f.title, due: null, done: false, notes: f.notes }); });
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
        weddingDate: date(st.weddingDate), names: str(st.names), currency: oneOf(st.currency, ['USD', 'CAD', 'GBP', 'EUR', 'AUD'], 'USD'),
        theme: oneOf(st.theme, ['eucalyptus', 'harbor', 'plum', 'pearl', 'evening', 'midnight'], 'eucalyptus'), plannedGuests: count(st.plannedGuests),
        headcountMode: oneOf(st.headcountMode, ['notDeclined', 'confirmed', 'planned'], 'planned'),
        contingency: { mode: ctMode, value: ctValue },
        meals: (Array.isArray(st.meals) ? st.meals : []).map(function (m) { return str(m).trim(); }).filter(function (m, i, a) { return m && a.indexOf(m) === i; }),
        welcomeDone: bool(st.welcomeDone),
        tipItemId: null, tipRound: oneOf(st.tipRound, [0, 100, 500, 1000, 2000], 0), coverDress: bool(st.coverDress), coverVows: bool(st.coverVows),
        limit: cents(st.limit), replyBy: date(st.replyBy), guideDone: bool(st.guideDone), hideDone: bool(st.hideDone), sheetPhones: bool(st.sheetPhones)
      }
    };
    s.categories = rows('categories', function (x) { return { name: str(x.name) || 'Unnamed category' }; });
    s.payers = rows('payers', function (x) { return { name: str(x.name) || 'Unnamed', contribution: cents(x.contribution) }; });
    s.vendors = rows('vendors', function (x) {
      return { name: str(x.name) || 'Unnamed vendor', service: str(x.service), status: oneOf(x.status, ['considering', 'contacted', 'quoted', 'booked', 'done', 'passed'], 'considering'),
        contact: str(x.contact), phone: str(x.phone), email: str(x.email), website: str(x.website), included: str(x.included), contract: str(x.contract), signed: bool(x.signed),
        quote: cents(x.quote), quoteBasis: oneOf(x.quoteBasis, ['fixed', 'guest'], 'fixed'), photos: photos(x.photos) };
    });
    s.items = rows('items', function (x) {
      var left = 10000, split = [];
      (Array.isArray(x.split) ? x.split : []).forEach(function (p) {
        var id = p && ref(s.payers, p.payerId), bps = p ? count(p.bps) : null;
        if (!id || !bps || split.some(function (q) { return q.payerId === id; })) return;
        bps = Math.min(bps, left);
        if (bps > 0) { split.push({ payerId: id, bps: bps }); left -= bps; }
      });
      return { name: str(x.name) || 'Unnamed item', categoryId: ref(s.categories, x.categoryId), vendorId: ref(s.vendors, x.vendorId), basis: oneOf(x.basis, ['fixed', 'guest'], 'fixed'),
        planned: cents(x.planned), quoted: cents(x.quoted), actual: cents(x.actual), split: split, notes: str(x.notes) };
    });
    s.tips = rows('tips', function (x) {
      var v = ref(s.vendors, x.vendorId), given = date(x.givenOn);
      return { name: str(x.name) || 'Unnamed', vendorId: v, guide: str(x.guide), method: oneOf(x.method, ['percent', 'each', 'flat'], 'flat'), bps: count(x.bps) === null ? null : Math.min(count(x.bps), 10000), amount: cents(x.amount), people: count(x.people),
        baseMode: v ? oneOf(x.baseMode, ['vendor', 'custom'], 'custom') : 'custom', base: cents(x.base), included: bool(x.included), handler: str(x.handler), ready: bool(x.ready), givenOn: given, given: given ? cents(x.given) || 0 : null, notes: str(x.notes) };
    });
    s.payments = rows('payments', function (x) {
      return { itemId: ref(s.items, x.itemId), kind: oneOf(x.kind, ['deposit', 'installment', 'balance', 'full', 'refund'], 'installment'), amount: cents(x.amount) || 0,
        due: date(x.due), paidOn: date(x.paidOn), payerId: ref(s.payers, x.payerId), method: str(x.method), notes: str(x.notes), tipId: ref(s.tips, x.tipId), photos: photos(x.photos) };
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

    s.stores = rows('stores', function (x) { return { name: str(x.name) || 'Unnamed store', link: str(x.link) }; });
    s.registry = rows('registry', function (x) { return { name: str(x.name) || 'Unnamed gift', storeId: ref(s.stores, x.storeId), link: str(x.link), price: cents(x.price), wanted: count(x.wanted) || 1, notes: str(x.notes) }; });
    s.tables = rows('tables', function (x) { return { name: str(x.name) || 'Table', seats: count(x.seats) }; });
    s.households = rows('households', function (x) {
      return { name: str(x.name) || 'Unnamed household', address: str(x.address), inviteSent: bool(x.inviteSent), notes: str(x.notes),
        gifts: rows('gifts', function (g) { return { what: str(g.what), thanked: bool(g.thanked), registryId: ref(s.registry, g.registryId), qty: count(g.qty) || 1 }; }, x) };
    });
    s.guests = rows('guests', function (x) {
      return { householdId: ref(s.households, x.householdId), name: str(x.name), plusOne: bool(x.plusOne), rsvp: oneOf(x.rsvp, ['awaiting', 'yes', 'no'], 'awaiting'),
        meal: str(x.meal), allergies: str(x.allergies), tableId: ref(s.tables, x.tableId) };
    });
    if (s.guests.some(function (g) { return !g.householdId; })) {
      var lost = { id: uid(), name: 'Guests without a household', address: '', inviteSent: false, notes: '', gifts: [] };
      s.households.push(lost);
      s.guests.forEach(function (g) { if (!g.householdId) g.householdId = lost.id; });
    }
    s.tasks = rows('tasks', function (x) { return { month: month(x.month) || (date(x.due) || '2027-08').slice(0, 7), title: str(x.title) || 'Untitled', due: date(x.due), done: bool(x.done), notes: str(x.notes) }; });
    if (!(raw.version >= 4)) newTasks(s.tasks);
    s.events = rows('events', function (x) { return { time: time(x.time), title: str(x.title) || 'Untitled', where: str(x.where), who: str(x.who), notes: str(x.notes) }; });

    s.appointments = rows('appointments', function (x) { return { title: str(x.title) || 'Untitled', date: date(x.date), time: time(x.time), where: str(x.where), vendorId: ref(s.vendors, x.vendorId), notes: str(x.notes) }; }).filter(function (a) { return a.date; });
    s.lists = rows('lists', function (x) { return { name: str(x.name) || 'Untitled list', items: rows('items', function (i) { return { title: str(i.title) || 'Untitled', done: bool(i.done) }; }, x) }; });
    var hm = raw.honeymoon && typeof raw.honeymoon === 'object' ? raw.honeymoon : {};
    s.honeymoon = { place: str(hm.place), start: date(hm.start), end: date(hm.end), limit: cents(hm.limit), notes: str(hm.notes),
      items: rows('items', function (x) { return { name: str(x.name) || 'Unnamed item', kind: oneOf(x.kind, TRIP_KINDS, 'Other'), planned: cents(x.planned), actual: cents(x.actual), paid: cents(x.paid), due: date(x.due), date: date(x.date), confirmation: str(x.confirmation), notes: str(x.notes) }; }, hm),
      todos: rows('todos', function (x) { return { title: str(x.title) || 'Untitled', done: bool(x.done) }; }, hm) };
    s.colors = rows('colors', function (x) { return { name: str(x.name), hex: /^#[0-9a-f]{6}$/i.test(x.hex) ? x.hex : '#888888' }; });
    s.ideas = rows('ideas', function (x) { return { group: oneOf(x.group, ['flowers', 'dress', 'other'], 'other'), title: str(x.title), note: str(x.note), link: str(x.link), photoId: typeof x.photoId === 'string' && /^[\w-]{1,64}$/.test(x.photoId) ? x.photoId : null, top: bool(x.top) }; });
    s.songs = rows('songs', function (x) { return { title: str(x.title) || 'Untitled', artist: str(x.artist), list: oneOf(x.list, ['must', 'maybe', 'never'], 'maybe'), moment: str(x.moment), link: str(x.link), notes: str(x.notes) }; });
    s.party = rows('party', function (x) { return { name: str(x.name) || 'Unnamed', role: str(x.role), outfit: str(x.outfit), fit: oneOf(x.fit, ['choose', 'ordered', 'altering', 'ready'], 'choose'), sizes: str(x.sizes), phone: str(x.phone), notes: str(x.notes),
      jobs: rows('jobs', function (j) { return { title: str(j.title) || 'Untitled', done: bool(j.done) }; }, x) }; });
    var vw = raw.vows && typeof raw.vows === 'object' ? raw.vows : {};
    s.vows = { text: str(vw.text, 50000), ideas: str(vw.ideas, 50000) };
    s.weather = weather(raw.weather);
    s.friends = rows('friends', function (x) { return { name: str(x.name) || 'Unnamed' }; });
    s.shared = rows('shared', function (x) {
      var total = cents(x.total) || 0, left = total, seen = {};
      var shares = (Array.isArray(x.shares) ? x.shares : []).map(function (p) { return { friendId: p && ref(s.friends, p.friendId), amount: p ? cents(p.amount) || 0 : 0 }; }).filter(function (p) {
        if (!p.friendId || seen[p.friendId]) return false;
        seen[p.friendId] = true; p.amount = Math.min(p.amount, left); left -= p.amount; return true;
      });
      return { what: str(x.what) || 'Untitled', date: date(x.date), total: total, shares: shares, notes: str(x.notes) };
    });
    s.repayments = rows('repayments', function (x) { return { friendId: ref(s.friends, x.friendId), amount: cents(x.amount) || 0, date: date(x.date), method: str(x.method) }; });
    if (s.repayments.some(function (r) { return !r.friendId; })) {
      var someone = { id: uid(), name: 'Repayments without a name' };
      s.friends.push(someone);
      s.repayments.forEach(function (r) { if (!r.friendId) r.friendId = someone.id; });
    }
    // The money history is a record, so a line that cannot be read is left out, never guessed at.
    s.log = (Array.isArray(raw.log) ? raw.log : []).filter(function (l) { return l && stamp(l.at) && Number.isSafeInteger(l.total); }).slice(-LOG_MAX).map(function (l) {
      var unit = oneOf(l.unit, ['money', 'count', 'date', 'text'], 'text');
      function value(v) { return unit === 'money' || unit === 'count' ? (Number.isSafeInteger(v) ? v : null) : unit === 'date' ? date(v) : typeof v === 'string' ? str(v) : null; }
      return { at: l.at, name: str(l.name), what: str(l.what), unit: unit, from: value(l.from), to: value(l.to), total: l.total };
    });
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
  // When the copy on this device was last changed, without reading all of it. Null if there is none.
  function savedAt() {
    try { var m = /"updatedAt":"([^"]+)"/.exec(root.localStorage.getItem(KEY) || ''); return m ? m[1] : null; } catch (e) { return null; }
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

  // Every photo the plan still uses: mood board ideas, payment receipts and vendor papers.
  function photoIds(state) {
    var out = [];
    function take(list) { (list || []).forEach(function (id) { if (id && out.indexOf(id) < 0) out.push(id); }); }
    take(state.ideas.map(function (i) { return i.photoId; }));
    state.payments.concat(state.vendors).forEach(function (x) { take(x.photos); });
    return out;
  }

  // Photos travel inside the backup file, so one file is enough to bring everything back.
  function backupText(state, now, photos) {
    var copy = JSON.parse(JSON.stringify(state));
    copy.exportedAt = (now || new Date()).toISOString();
    copy.photos = {};
    photoIds(state).forEach(function (id) { if (photos && photos[id]) copy.photos[id] = photos[id]; });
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
    photoIds(state).forEach(function (id) {
      var p = Object.prototype.hasOwnProperty.call(src, id) ? src[id] : null;
      if (typeof p === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p)) photos[id] = p;
    });
    return { ok: true, state: state, photos: photos, exportedAt: stamp(raw.exportedAt) };
  }

  root.Store = { KEY: KEY, TRIP_KINDS: TRIP_KINDS, STARTERS: STARTERS, LOG_MAX: LOG_MAX, LONGEST: LONGEST, photoIds: photoIds, uid: uid, blank: blank, normalize: normalize, load: load, save: save, savedAt: savedAt, erase: erase,
    keepBeforeRestore: keepBeforeRestore, beforeRestore: beforeRestore, backupText: backupText, readBackup: readBackup };
})(typeof window !== 'undefined' ? window : globalThis);
