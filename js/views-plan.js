/* views-plan.js — Home, Checklist, Day-of timeline, More and Settings. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money, doc = root.document;

  /* ================= Home ================= */

  App.views.home = function () {
    var S = App.S, today = App.today(), wd = S.settings.weddingDate, b = Calc.budget(S), t = b.total;
    return { title: 'Home', body: [
      countdown(wd, today), installNotice(), problems(), welcome(), backupReminder(), App.weatherNotice(today),
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Next three things due')), nextThree(today)),
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Budget at a glance'), h('a', { href: '#/budget' }, 'Open budget')),
        S.items.length ? [bar(b), App.ledger([
          ['Total budget', money(t.planned)], ['Expected cost', money(t.expected)],
          [t.difference < 0 ? 'Over budget' : 'Left in the budget', money(t.difference), 'total', t.difference < 0 ? 'over' : ''],
          ['Paid so far', money(t.paid), 'gap'], [t.owed < 0 ? 'Paid more than expected cost' : 'Still owed', money(t.owed), '', t.owed < 0 ? 'over' : '']]),
          b.contingency.amount ? h('p', { class: 'muted small' }, 'Total budget includes ' + money(b.contingency.amount) + ' of contingency.') : null] : h('p', { class: 'empty' }, 'Nothing in the budget yet. Add a first item to see totals here.'))
    ] };
  };

  function countdown(wd, today) {
    var S = App.S, names = S.settings.names ? h('p', { class: 'names' }, S.settings.names) : null;
    if (!wd) return h('section', { class: 'count' }, names, h('p', { class: 'big words display' }, 'August 2027'), h('p', { class: 'unit muted' }, 'Choose the exact day to start the countdown.'), btn('Set the date', dateForm, 'primary', 'set-date'));
    var d = Calc.daysBetween(today, wd);
    return h('section', { class: 'count' }, names,
      d === 0 ? h('p', { class: 'big words display' }, 'Today') : h('p', { class: 'big display' }, String(Math.abs(d))),
      h('p', { class: 'unit' }, d === 0 ? 'is the day' : (Math.abs(d) === 1 ? 'day' : 'days') + (d > 0 ? ' to go' : ' since the wedding')),
      h('p', { class: 'muted' }, App.longDate(wd)), btn('Change date', dateForm, 'quiet', 'set-date'));
  }
  function dateForm() {
    var s = App.S.settings;
    UI.form({
      title: 'Your wedding', fields: [{ key: 'weddingDate', label: 'Wedding date', type: 'date', value: s.weddingDate }, { key: 'names', label: 'Your names (optional)', value: s.names, caps: 'words', help: 'Shown on Home and on the day-of timeline.' }],
      check: function (v) { return v.weddingDate ? {} : { weddingDate: 'Choose a date.' }; },
      onSubmit: function (v) { App.change(function (S) { if (S.settings.weddingDate !== v.weddingDate) App.dateMoved(S); S.settings.weddingDate = v.weddingDate; S.settings.names = v.names; }, 'Date saved'); },
      remove: s.weddingDate ? { label: 'Clear date', run: function (close) { close(); App.change(function (S) { S.settings.weddingDate = null; App.dateMoved(S); }, 'Date cleared', true); } } : null
    });
  }

  function bar(b) {
    var t = b.total, scale = Math.max(t.planned, t.expected, t.paid, 1), paid = h('i', { class: 'paid' }), owed = h('i', { class: 'owed' });
    paid.style.width = Math.max(0, t.paid / scale * 100) + '%'; owed.style.width = Math.max(0, t.owed / scale * 100) + '%';
    return h('div', { class: 'bar', role: 'img', 'aria-label': 'Paid ' + money(t.paid) + ' and still owed ' + money(t.owed) + ' of a total budget of ' + money(t.planned) }, paid, owed);
  }

  function nextThree(today) {
    var next = Calc.nextDue(App.S, today, 3);
    if (!next.length) return h('p', { class: 'empty' }, 'Nothing is due. Add payments or checklist dates to see them here.');
    return h('ul', { class: 'rows' }, next.map(function (x) {
      var pay = x.type === 'payment', trip = x.type === 'trip', title = pay ? App.paymentTitle(x.ref) : trip ? x.ref.name : x.ref.title;
      var sub = pay ? Calc.KIND_LABEL[x.ref.kind] + ' ' + money(Calc.signed(x.ref)) : trip ? 'Honeymoon ' + money(Calc.tripFigures(x.ref).owed) : 'Checklist';
      return h('li', { class: 'row' },
        h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': 'false', 'aria-label': (pay || trip ? 'Mark paid: ' : 'Mark done: ') + title, 'data-key': 'n-' + x.id, onclick: function () { if (pay) App.markPaid(x.id); else if (trip) App.tripPaid(x.id); else setDone(x.id, true); } }),
        h('button', { type: 'button', class: 'main', 'data-key': 'no-' + x.id, onclick: function () { if (pay) App.paymentForm(x.ref); else if (trip) App.tripForm(x.ref); else taskForm(x.ref); } }, h('b', null, title), h('span', { class: 'num' }, sub + ' · ' + App.date(x.due))),
        h('span', { class: 'tag' + (x.days < 0 ? ' late' : '') }, App.when(x.days)));
    }));
  }

  function installNotice() {
    if (!App.isIOS || App.installed) return null;
    return h('div', { class: 'notice strong' }, h('h2', null, 'Put this on your Home Screen first'),
      h('p', null, 'On iPhone, the Home Screen app keeps its own data, separate from Safari. Anything you enter here in Safari will not move across by itself, and Safari can erase it after about a week without a visit.'),
      installSteps(), h('p', { class: 'small' }, 'Already entered things here? Make a backup in Settings, then restore it in the Home Screen app.'));
  }
  function installSteps() {
    return h('ol', null, h('li', null, 'In Safari, tap Share. On newer iPhones it is behind the ••• button.'), h('li', null, 'Choose Add to Home Screen, leave Open as Web App on, and tap Add.'), h('li', null, 'Open it from the new icon and plan from there.'));
  }

  function welcome() {
    if (App.S.settings.welcomeDone) return null;
    return h('div', { class: 'notice' }, h('h2', null, 'Good to know before you start'),
      h('p', null, 'Everything you enter stays on this device only. It does not sync, so two phones will not share one plan. Phones can erase saved website data, so make a backup now and then in Settings.'),
      h('div', { class: 'actions' }, btn('Got it', function () { App.S.settings.welcomeDone = true; App.store(); App.render(); }, 'primary')));
  }

  function problems() {
    var out = [];
    if (App.problem === 'full' || App.problem === 'blocked') out.push(h('div', { class: 'notice strong' }, h('h2', null, 'Changes are not being saved'), h('p', null, 'This browser is not letting the planner save. It may be in private mode or out of space. Make a backup in Settings before you close it.')));
    if (App.problem === 'unreadable') out.push(h('div', { class: 'notice strong' }, h('h2', null, 'The saved plan could not be read'), h('p', null, 'A blank plan is showing instead. Restore your latest backup in Settings.')));
    if (App.updateReady) out.push(h('div', { class: 'notice' }, h('p', null, 'A new version of the planner is ready. Your data stays as it is.'), h('div', { class: 'actions' }, btn('Update now', App.applyUpdate, 'primary'))));
    return out;
  }

  function backupAge() { var at = App.S.lastBackupAt; return at ? Calc.daysBetween(Calc.todayISO(new Date(at)), App.today()) : null; }
  function backupReminder() {
    var S = App.S, age = backupAge();
    if (S.changesSinceBackup < 10 || (age !== null && age < 14)) return null;
    return h('div', { class: 'notice' }, h('h2', null, 'Time for a backup'), h('p', null, (age === null ? 'You have not made one yet.' : 'The last one was ' + App.plural(age, 'day') + ' ago.') + ' ' + App.plural(S.changesSinceBackup, 'change') + ' would be lost if this device erased its data.'), h('div', { class: 'actions' }, btn('Back up now', backup, 'primary', 'home-backup')));
  }

  /* ================= Checklist ================= */

  function setDone(id, on) { App.change(function (S) { Calc.find(S.tasks, id).done = on; }, on ? 'Done' : null, true); }

  App.views.checklist = function () {
    var S = App.S, today = App.today(), nowMonth = today.slice(0, 7), months = [], done = S.tasks.filter(function (t) { return t.done; }).length;
    S.tasks.forEach(function (t) { if (months.indexOf(t.month) < 0) months.push(t.month); });
    months.sort();
    return {
      title: 'Checklist', action: btn('Add task', function () { taskForm(null, nowMonth); }, 'primary', 'add-task'),
      body: [
        h('p', { class: 'muted' }, done + ' of ' + S.tasks.length + ' done. This is a suggested plan. Change anything, or move it to another month.'),
        months.map(function (m) {
          var list = S.tasks.filter(function (t) { return t.month === m; }), left = list.filter(function (t) { return !t.done; }).length;
          var auto = left > 0 && m <= nextMonth(nowMonth), open = App.ui.months[m] === undefined ? auto : App.ui.months[m];
          var late = left > 0 && m < nowMonth;
          return h('section', { class: 'block cat' }, h('button', { type: 'button', class: 'row', 'aria-expanded': open ? 'true' : 'false', 'data-key': 'm-' + m, onclick: function () { App.ui.months[m] = !open; App.render(); } },
            UI.icon('chevron', 'chev'), h('span', { class: 'main' }, h('b', { class: 'display' }, App.month(m)), h('span', { class: late ? 'over' : '' }, left ? left + ' left' + (late ? ', overdue' : '') : 'All done')), h('span', { class: 'end num' }, (list.length - left) + ' of ' + list.length)),
            open ? h('div', { class: 'inside' }, h('ul', { class: 'rows' }, list.map(taskRow)), btn('Add to ' + App.month(m), function () { taskForm(null, m); }, 'quiet', 'at-' + m)) : null);
        })
      ]
    };
  };
  function nextMonth(ym) { var p = ym.split('-'), y = +p[0], m = +p[1] + 1; if (m > 12) { m = 1; y++; } return y + '-' + ('0' + m).slice(-2); }

  function taskRow(t) {
    var due = Calc.taskDue(t, App.S.settings.weddingDate), late = !t.done && due < App.today();
    var note = [t.due ? 'Due ' + App.date(t.due) : '', t.notes].filter(Boolean).join(' · ');
    return h('li', { class: 'row' + (t.done ? ' done' : '') },
      h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': t.done ? 'true' : 'false', 'aria-label': t.title, 'data-key': 'tk-' + t.id, onclick: function () { setDone(t.id, !t.done); } }),
      h('button', { type: 'button', class: 'main', 'data-key': 't-' + t.id, onclick: function () { taskForm(t); } }, h('b', null, t.title), note ? h('span', { class: late && t.due ? 'over' : '' }, note) : null));
  }

  function taskForm(t, month) {
    var x = t || { title: '', month: month, due: null, notes: '' }, list = [], m = App.today().slice(0, 7);
    App.S.tasks.forEach(function (k) { if (list.indexOf(k.month) < 0) list.push(k.month); });
    for (var i = 0; i < 14; i++) { if (list.indexOf(m) < 0) list.push(m); m = nextMonth(m); }
    if (list.indexOf(x.month) < 0) list.push(x.month);
    list.sort();
    UI.form({
      title: t ? 'Edit task' : 'Add a task', focus: t ? null : 'title',
      fields: [{ key: 'title', label: 'Task', value: x.title, required: true, caps: 'sentences' }, { key: 'month', label: 'Month', type: 'select', value: x.month, options: list.map(function (k) { return { value: k, label: App.month(k) }; }) },
        { key: 'due', label: 'Exact due date (optional)', type: 'date', value: x.due, help: 'Without one, it counts as due at the end of its month, or on the wedding day in that month.' }, { key: 'notes', label: 'Notes', type: 'textarea', value: x.notes }],
      onChange: function (key, v, set) { if (key === 'due' && v.due && list.indexOf(v.due.slice(0, 7)) >= 0) set('month', v.due.slice(0, 7)); },
      onSubmit: function (v) { if (v.due) v.month = v.due.slice(0, 7); App.ui.months[v.month] = true; App.change(function (S) { if (t) Object.assign(Calc.find(S.tasks, t.id), v); else S.tasks.push(Object.assign({ id: Store.uid(), done: false }, v)); }, 'Task saved'); },
      remove: t ? { run: function (close) { close(); App.change(function (S) { App.remove(S.tasks, t.id); }, 'Task deleted', true); } } : null
    });
  }

  /* ================= Day-of timeline ================= */

  var OUTLINE = ['Hair and makeup', 'Photographer arrives', 'Get dressed', 'Guests arrive', 'Ceremony', 'Family photos', 'Drinks', 'Dinner', 'Toasts', 'Cake', 'First dance', 'Send-off'];

  App.views.timeline = function () {
    var S = App.S, list = Calc.sortEvents(S.events);
    return {
      title: 'Day-of timeline', action: btn('Add', function () { eventForm(null); }, 'primary', 'add-event'),
      body: list.length ? [
        h('section', { class: 'block tl' }, h('ul', { class: 'rows' }, list.map(function (e) {
          return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'e-' + e.id, onclick: function () { eventForm(e); } },
            h('span', { class: 'time' }, e.time ? App.time(e.time) : 'No time', e.time && e.time < '04:00' ? h('small', null, 'after midnight') : null),
            h('span', { class: 'main' }, h('b', null, e.title), e.where ? h('span', null, e.where) : null, e.who ? h('span', null, e.who) : null, e.notes ? h('span', { class: 'pre' }, e.notes) : null)));
        }))),
        h('div', { class: 'actions' }, btn(App.canShareText() ? 'Share as text' : 'Copy as text', function () { App.shareText('Day-of timeline', App.timelineText(), 'Try Save as a page.'); }, 'primary', 'tl-share'), btn('Print', print, '', 'tl-print'), btn('Save as a page', savePage, '', 'tl-page')),
        h('p', { class: 'muted small' }, 'Sharing sends a copy. Later changes here will not reach people who already have it. If Print does nothing, use Save as a page, open the file, and print it from there.')
      ] : [h('div', { class: 'notice' }, h('h2', null, 'Plan the day itself'), h('p', null, 'Add each moment with a time, place and who is needed. You can start from a simple outline and fill in the times.'), h('div', { class: 'actions' }, btn('Start from an outline', function () {
        App.change(function (S) { OUTLINE.forEach(function (t) { S.events.push({ id: Store.uid(), time: '', title: t, where: '', who: '', notes: '' }); }); }, 'Outline added', true);
      }, 'primary')))]
    };
  };
  function eventForm(e) {
    var x = e || { time: '', title: '', where: '', who: '', notes: '' };
    UI.form({
      title: e ? 'Edit moment' : 'Add a moment', focus: e ? null : 'title',
      fields: [{ key: 'title', label: 'What', value: x.title, required: true, caps: 'sentences' }, { key: 'time', label: 'Time', type: 'time', value: x.time, help: 'Times before 4 AM are placed at the end of the night.' }, { key: 'where', label: 'Where', value: x.where, caps: 'sentences' }, { key: 'who', label: 'Who is needed', value: x.who, caps: 'words' }, { key: 'notes', label: 'Notes', type: 'textarea', value: x.notes }],
      onSubmit: function (v) { App.change(function (S) { if (e) Object.assign(Calc.find(S.events, e.id), v); else S.events.push(Object.assign({ id: Store.uid() }, v)); }, 'Saved'); },
      remove: e ? { run: function (close) { close(); App.change(function (S) { App.remove(S.events, e.id); }, e.title + ' deleted', true); } } : null
    });
  }

  function fullTime(e) { return e.time ? App.time(e.time) + (e.time < '04:00' ? ' (after midnight)' : '') : ''; }
  function heading() { var s = App.S.settings; return { title: 'Day-of timeline', sub: [s.names, s.weddingDate ? App.longDate(s.weddingDate) : ''].filter(Boolean).join(' · ') }; }
  App.timelineText = function () {
    var H = heading();
    return [H.title, H.sub].filter(Boolean).join('\n') + '\n\n' + Calc.sortEvents(App.S.events).map(function (e) {
      return [(fullTime(e) || 'Time to come') + '  ' + e.title, e.where ? '   Where: ' + e.where : '', e.who ? '   Who: ' + e.who : '', e.notes ? '   ' + e.notes.replace(/\n/g, '\n   ') : ''].filter(Boolean).join('\n');
    }).join('\n') + '\n';
  };
  function sheetNodes() {
    var H = heading();
    return [h('h1', null, H.title), h('p', null, H.sub), h('table', null, h('thead', null, h('tr', null, ['Time', 'What', 'Where', 'Who', 'Notes'].map(function (x) { return h('th', { scope: 'col' }, x); }))),
      h('tbody', null, Calc.sortEvents(App.S.events).map(function (e) { return h('tr', null, h('td', null, fullTime(e)), h('td', null, e.title), h('td', null, e.where), h('td', null, e.who), h('td', null, e.notes)); })))];
  }
  function fillPrint() { var p = doc.getElementById('print'); p.replaceChildren(); UI.add(p, sheetNodes()); }
  function print() { fillPrint(); root.print(); }
  root.addEventListener('beforeprint', fillPrint);
  App.timelinePage = function () {
    var box = h('div', null); UI.add(box, sheetNodes());
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Day-of timeline</title><style>body{font:16px/1.5 -apple-system,"Segoe UI",sans-serif;color:#1c2b26;max-width:760px;margin:0 auto;padding:24px 16px}h1{font:500 28px/1.2 Optima,Candara,sans-serif;margin:0 0 4px}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:8px 10px 8px 0;border-bottom:1px solid #c9d5cf}td:first-child{white-space:nowrap;font-weight:600}tr{break-inside:avoid}@media(max-width:560px){thead{display:none}tr{display:block;padding:8px 0;border-bottom:1px solid #c9d5cf}td{display:block;border:0;padding:0}td:empty{display:none}}</style></head><body>' + box.innerHTML + '</body></html>\n';
  };
  function savePage() { UI.saveFile('day-of-timeline.html', 'text/html', App.timelinePage()).then(function (r) { if (r === 'downloaded') UI.toast('Page saved. Open it to print or send it.'); }); }

  /* ================= More and Settings ================= */

  App.views.more = function () {
    var S = App.S, coming = S.guests.filter(function (g) { return g.rsvp !== 'no'; }), age = backupAge();
    var note = {
      vendors: S.vendors.length ? S.vendors.filter(function (v) { return v.status === 'booked' || v.status === 'done'; }).length + ' booked of ' + S.vendors.length : 'Contacts, contracts and status',
      checklist: S.tasks.filter(function (t) { return !t.done; }).length + ' left', seating: coming.length ? coming.filter(function (g) { return g.tableId; }).length + ' of ' + coming.length + ' seated' : 'Tables and who sits where',
      timeline: S.events.length ? App.plural(S.events.length, 'moment') : 'Share or print the plan for the day',
      party: S.party.length ? App.plural(S.party.length, 'person', 'people') : 'Who is wearing what and doing what', weather: S.weather.place ? S.weather.place.name : 'For the wedding week',
      tips: S.tips.length ? money(Calc.tipTotals(S).total) + ' in total' : 'What to hand out on the day', owed: S.friends.length ? money(Calc.sharedTotals(S).outstanding) + ' still to come back' : 'Costs you split with others',
      honeymoon: S.honeymoon.place || 'Its own plan and budget', registry: S.registry.length ? Calc.registryTotals(S).got + ' of ' + Calc.registryTotals(S).wanted + ' received' : 'What you asked for and what has arrived',
      mood: S.colors.length || S.ideas.length ? App.plural(S.colors.length, 'color') + ', ' + App.plural(S.ideas.length, 'idea') : 'Colors, flowers and dress ideas', music: S.songs.length ? App.plural(S.songs.length, 'song') : 'Must-plays and do-not-plays',
      vows: S.vows.text ? App.plural(Calc.wordCount(S.vows.text), 'word') : 'A quiet place to write', settings: 'Backup, theme and date' + (age === null ? '' : ' · last backup ' + (age === 0 ? 'today' : App.plural(age, 'day') + ' ago'))
    };
    var groups = [];
    App.NAV.forEach(function (n) { if (n[4] && groups.indexOf(n[4]) < 0) groups.push(n[4]); });
    return { title: 'More', body: groups.map(function (g) {
      return h('section', { class: 'block' }, h('h2', null, g), h('ul', { class: 'rows' }, App.NAV.filter(function (n) { return n[4] === g; }).map(function (n) {
        return h('li', null, h('a', { class: 'row', href: '#/' + n[0] }, UI.icon(n[2]), h('span', { class: 'main' }, h('b', null, n[1]), h('span', null, note[n[0]])), UI.icon('chevron', 'chev')));
      })));
    }) };
  };

  var THEMES = [['eucalyptus', 'Eucalyptus'], ['harbor', 'Harbor'], ['plum', 'Plum'], ['evening', 'Evening']];

  App.views.settings = function () {
    var S = App.S, s = S.settings;
    var file = h('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: true, 'data-key': 'restore-file', onchange: function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) f.text().then(offerRestore, function () { UI.toast('That file could not be opened. Nothing was changed.'); }); } });
    return { title: 'Settings', body: [
      h('section', { class: 'block' }, h('h2', null, 'Backup and restore'),
        h('p', null, 'Your plan is saved on this device only. Phones can erase saved website data, so keep a backup file somewhere else, such as Files, iCloud Drive or email.'),
        h('p', { class: 'muted small' }, S.lastBackupAt ? 'Last backup: ' + App.date(Calc.todayISO(new Date(S.lastBackupAt))) + '. ' + App.plural(S.changesSinceBackup, 'change') + ' since.' : 'No backup yet.'),
        h('div', { class: 'actions' }, btn('Back up now', backup, 'primary', 'backup'), btn('Restore a backup', function () { file.click(); }, '', 'restore'), Store.beforeRestore() ? btn('Undo last restore', undoRestore, '', 'undo-restore') : null), file),
      h('section', { class: 'block' }, h('h2', null, 'Two phones do not sync'),
        h('p', null, 'This planner has no account and no server. If two people use it, each phone has its own separate plan. You can send a backup file to another phone and restore it there, but that replaces everything on that phone, and later changes do not travel between them. Keep one phone as the main copy.')),
      h('section', { class: 'block' }, h('h2', null, 'What leaves this device'),
        h('p', null, 'Nothing, unless you ask for it. Weather is the only page that goes online, and only when you tap a button there. It sends the town you searched for and the dates to Open-Meteo.com. Like any website, that service can also see your internet address and the web address of this planner. Your names, guests, money, photos and vows are never sent.')),
      h('section', { class: 'block' }, h('h2', null, 'Color theme'), h('div', { class: 'themes', role: 'radiogroup', 'aria-label': 'Color theme' }, THEMES.map(function (t) {
        return h('button', { type: 'button', class: 'theme', role: 'radio', 'aria-checked': s.theme === t[0] ? 'true' : 'false', 'data-theme': t[0], 'data-key': 'th-' + t[0], onclick: function () { S.settings.theme = t[0]; App.store(); App.render(); } }, h('i', null), t[1]);
      }))),
      h('section', { class: 'block' }, h('h2', null, 'Details'), h('ul', { class: 'rows' },
        settingRow('Wedding date and names', s.weddingDate ? App.date(s.weddingDate) : 'Not set', dateForm, 'sd'),
        settingRow('Currency', s.currency, currencyForm, 'sc'),
        settingRow('Guest count for costs', String(Calc.headcount(S).count), App.headcountForm, 'sg'))),
      h('section', { class: 'block' }, h('h2', null, 'Spreadsheets'), h('p', { class: 'muted small' }, 'CSV files open in Excel. They are for reading and sums. Only a backup file can restore the planner.'),
        h('div', { class: 'actions' }, btn('Budget', function () { App.exportCSV('budget'); }), btn('Payments', function () { App.exportCSV('payments'); }), btn('Guests', function () { App.exportCSV('guests'); }), btn('Honeymoon', function () { App.exportCSV('honeymoon'); }), btn('Tips', function () { App.exportCSV('tips'); }), btn('Paying me back', function () { App.exportCSV('paid-back'); }))),
      App.installed ? null : h('section', { class: 'block' }, h('h2', null, 'Install on iPhone'), h('div', { class: 'notice' }, installSteps())),
      h('section', { class: 'block' }, h('h2', null, 'Start over'), h('p', { class: 'muted small' }, 'Erases the whole plan from this device. Make a backup first if you might want it.'), h('div', { class: 'actions' }, btn('Erase everything', eraseAll, 'danger', 'erase')))
    ] };
  };
  function settingRow(label, value, run, key) { return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': key, onclick: run }, h('span', { class: 'main' }, h('b', null, label)), h('span', { class: 'end muted' }, value))); }

  function currencyForm() {
    UI.form({ title: 'Currency', fields: [{ key: 'currency', label: 'Currency', type: 'select', value: App.S.settings.currency, help: 'Changes the symbol and date style. Amounts are not converted.', options: [['USD', 'US dollar'], ['CAD', 'Canadian dollar'], ['GBP', 'British pound'], ['EUR', 'Euro'], ['AUD', 'Australian dollar']].map(function (c) { return { value: c[0], label: c[1] }; }) }],
      onSubmit: function (v) { App.change(function (S) { S.settings.currency = v.currency; }); } });
  }

  function backup() {
    var now = new Date();
    UI.saveFile('wedding-planner-backup-' + App.today() + '.json', 'application/json', Store.backupText(App.S, now, root.Photos.all())).then(function (r) {
      if (r === 'cancelled') return UI.toast('Backup cancelled. Nothing was saved.');
      App.S.lastBackupAt = now.toISOString(); App.S.changesSinceBackup = 0; App.store(); App.render();
      UI.toast('Backup file created. Check that it is where you want it.');
    });
  }
  function counts(S) { return [App.plural(S.items.length, 'budget item'), App.plural(S.payments.length, 'payment'), App.plural(S.vendors.length, 'vendor'), App.plural(S.guests.length, 'guest')].concat(S.ideas.length ? App.plural(S.ideas.length, 'mood board idea') : [], S.songs.length ? App.plural(S.songs.length, 'song') : [], S.vows.text ? 'vows' : []).join(', '); }
  function offerRestore(text) {
    var r = Store.readBackup(text);
    if (!r.ok) return UI.ask({ title: 'This file cannot be restored', body: r.error, no: 'Close', yes: 'Choose another', run: function () { var f = doc.querySelector('[data-key="restore-file"]'); if (f) f.click(); } });
    UI.ask({
      title: 'Replace everything on this device?', yes: 'Replace', danger: true,
      body: ['Backup' + (r.exportedAt ? ' from ' + App.date(Calc.todayISO(new Date(r.exportedAt))) : '') + ': ' + counts(r.state) + '.', 'On this device now: ' + counts(App.S) + '.', 'The backup replaces the current plan. They are not merged.'],
      run: function () {
        var kept = Store.keepBeforeRestore(App.S);
        r.state.lastBackupAt = r.exportedAt; r.state.changesSinceBackup = 0; r.state.settings.welcomeDone = true;
        var saved = App.replace(r.state);
        if (Object.keys(r.photos).length) root.Photos.putAll(r.photos).then(App.render, function () { UI.toast('The plan was restored, but its photos could not be saved on this device.'); });
        if (saved) UI.toast(kept ? 'Backup restored. You can undo this in Settings.' : 'Backup restored.');
        else UI.toast('The backup is showing but could not be saved on this device.');
      }
    });
  }
  App.offerRestore = offerRestore;
  function undoRestore() {
    var old = Store.beforeRestore();
    if (!old) return;
    UI.ask({ title: 'Go back to the plan before the restore?', body: ['That plan has ' + counts(old) + '.', 'Anything you changed since the restore will be swapped out.'], yes: 'Go back', run: function () { Store.keepBeforeRestore(App.S); App.replace(old); UI.toast('Your earlier plan is back'); } });
  }
  function eraseAll() {
    UI.ask({ title: 'Erase the whole plan?', body: 'This deletes everything on this device: ' + counts(App.S) + ', the checklist and everything else you have added. It cannot be undone without a backup file.', yes: 'Erase everything', danger: true, run: function () {
      var theme = App.S.settings.theme; Store.erase(); root.Photos.clear().catch(function () { /* there was nothing to clear */ }); var fresh = Store.blank(); fresh.settings.theme = theme; App.replace(fresh); root.location.hash = '#/home'; UI.toast('Everything was erased');
    } });
  }
})(window);
