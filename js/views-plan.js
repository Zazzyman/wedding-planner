/* views-plan.js — Home, Checklist, Day-of timeline, More and Settings. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, h = UI.h, btn = UI.btn, money = App.money, doc = root.document, Scenes = root.Scenes;

  /* ================= Home ================= */

  App.views.home = function () {
    var S = App.S, today = App.today(), wd = S.settings.weddingDate;
    var inSafari = App.isIOS && !App.installed;
    // Nothing entered yet in Safari: say one thing only, because anything typed here would be left behind.
    if (inSafari && !S.updatedAt && !App.ui.look) return { title: 'Home', body: [h('section', { class: 'count hero' }, Scenes.rings('art'), h('p', { class: 'big words display' }, 'August 2027'), h('p', { class: 'unit' }, 'A quiet place to plan it.')), problems(), installNotice(), h('div', { class: 'actions center' }, btn('Look around first', function () { App.ui.look = true; App.render(); }, 'quiet', 'look'))] };
    // On the day itself only the plan, the phone numbers and anything still to pay belong here. The rest can wait.
    if (App.isTheDay()) {
      var pay = Calc.nextDue(S, today).filter(function (x) { return x.type === 'payment' && x.days <= 1; });
      return { title: 'Home', body: [countdown(wd, today), problems(), inSafari ? installNotice() : null, theDay(), App.weatherNotice(today), pay.length ? h('section', { class: 'block' }, h('h2', null, 'Still to pay'), dueRows(pay.slice(0, 5))) : null] };
    }
    return { title: 'Home', body: [
      countdown(wd, today), problems(), inSafari ? installNotice() : [guide(), welcome()], backupReminder(), App.weatherNotice(today), afterwards(today), progress(),
      h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Next three things due'), h('a', { href: '#/calendar' }, 'Calendar')), nextThree(today)),
      S.items.length ? h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Budget'), h('a', { href: '#/budget' }, 'Open budget')), App.totals(Calc.budget(S))) : null,
      inSafari ? null : colors()
    ] };
  };

  function countdown(wd, today) {
    var S = App.S, names = S.settings.names ? h('p', { class: 'names' }, S.settings.names) : null;
    if (!wd) return h('section', { class: 'count hero' }, Scenes.rings('art'), names, h('p', { class: 'big words display' }, 'August 2027'), h('p', { class: 'unit' }, 'Choose the exact day to start the countdown.'), btn('Set the date', dateForm, 'light', 'set-date'));
    var d = Calc.daysBetween(today, wd), n = String(Math.abs(d));
    return h('section', { class: 'count hero' }, Scenes.rings('art'), names,
      h('div', { class: 'tally' }, d === 0 ? h('p', { class: 'big words display' }, 'Today') : h('p', { class: 'big' }, h('span', { class: 'sr' }, n), Scenes.wire(n)),
        h('p', { class: 'unit' }, d === 0 ? 'is the day' : [(Math.abs(d) === 1 ? 'day' : 'days') + ' ', h('span', null, d > 0 ? 'to go' : 'since the wedding')])),
      h('div', { class: 'when' }, h('p', null, App.longDate(wd)), btn('Change date', dateForm, 'glass', 'set-date')));
  }
  // What the cutscenes need to know, and nothing more.
  App.plan = function () {
    var s = App.S.settings, wd = s.weddingDate;
    return { days: wd ? Calc.daysBetween(App.today(), wd) : null, iso: wd, date: wd ? App.longDate(wd) : '', names: s.names, month: wd ? App.month(wd.slice(0, 7)) : 'August 2027' };
  };

  // Three rings that fill up on their own as things get done. They wait until there is something to show.
  function progress() {
    var S = App.S, c = Calc.guestCounts(S), done = S.tasks.filter(function (t) { return t.done; }).length, booked = S.vendors.filter(function (v) { return v.status === 'booked' || v.status === 'done'; }).length;
    if (!done && !c.invited && !S.vendors.length) return null;
    function one(page, name, n, total, some, none) { return h('li', null, h('a', { href: '#/' + page }, Scenes.meter(n, total, n), h('b', null, name), h('span', null, total ? some : none))); }
    return h('section', { class: 'block' }, h('h2', { class: 'sr' }, 'Progress'), h('ul', { class: 'progress' },
      one('checklist', 'Checklist', done, S.tasks.length, 'of ' + S.tasks.length + ' done', 'no tasks'),
      one('guests', 'Replies', c.yes + c.no, c.invited, 'of ' + c.invited + ' in', 'no guests yet'),
      one('vendors', 'Vendors', booked, S.vendors.length, 'of ' + S.vendors.length + ' booked', 'none yet')));
  }

  /* ---------- the first few steps ---------- */

  // The steps, or nothing once they are done, hidden or the day has come.
  function firstSteps() {
    var S = App.S, s = S.settings, wd = s.weddingDate;
    var steps = [
      [!!wd, 'Set the date and your names', 'Starts the countdown', dateForm],
      [s.plannedGuests !== null, 'Say how many guests you expect', 'A rough number is fine. It prices anything charged per guest', App.headcountForm],
      [s.limit !== null, 'Set the most you want to spend', 'The budget then shows what is still free', App.limitForm],
      [S.payers.length > 0, 'Add who is contributing', 'Skip this if it is only the two of you', function () { root.location.hash = '#/budget/payers'; }],
      [!!S.lastBackupAt, 'Make a first backup', S.changesSinceBackup < 10 ? 'One file, saved somewhere safe' : App.plural(S.changesSinceBackup, 'change') + ' would be lost if this device erased its data', backup]
    ];
    if (s.guideDone || (wd && wd <= App.today()) || steps.every(function (x) { return x[0]; })) return null;
    return steps;
  }
  function guide() {
    var steps = firstSteps();
    if (!steps) return null;
    var done = steps.filter(function (x) { return x[0]; }).length;
    return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Start here'), btn('Hide', function () { App.change(function (S) { S.settings.guideDone = true; }, 'Hidden', true); }, 'quiet', 'guide-hide')),
      h('p', { class: 'muted' }, done ? done + ' of ' + steps.length + ' done. Still to do:' : 'Do these in any order. Nothing is filled in for you.'),
      h('ul', { class: 'rows' }, steps.map(function (x, i) {
        return x[0] ? null : h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'g-' + i, onclick: x[3] }, h('span', { class: 'tick', 'aria-checked': 'false', 'aria-hidden': 'true' }), h('span', { class: 'main' }, h('b', null, x[1]), h('span', null, x[2])), UI.icon('chevron', 'chev')));
      })));
  }

  // The colors come after the steps, and stay in Settings once the steps are gone.
  function colors() {
    return !firstSteps() ? null : h('section', { class: 'block' }, h('h2', null, 'Pick your colors'),
      h('div', { class: 'dots', role: 'radiogroup', 'aria-label': 'Color theme' }, THEMES.map(function (t) { return themeButton(t, 'gd-', 'dot'); })));
  }

  /* ---------- the wedding day, and afterwards ---------- */

  function contacts() {
    var S = App.S;
    return S.vendors.filter(function (v) { return v.phone && (v.status === 'booked' || v.status === 'done'); }).map(function (v) { return { name: v.name, note: [v.service, v.contact].filter(Boolean).join(' · '), phone: v.phone }; })
      .concat(S.party.filter(function (p) { return p.phone; }).map(function (p) { return { name: p.name, note: p.role, phone: p.phone }; }));
  }
  function callList(list) {
    return h('ul', { class: 'rows' }, list.map(function (c) { return h('li', { class: 'row' }, h('span', { class: 'main' }, h('b', null, c.name), c.note ? h('span', null, c.note) : null), h('a', { class: 'btn', href: App.tel(c.phone), 'aria-label': 'Call ' + c.name }, 'Call')); }));
  }
  function wait(m) { return m < 60 ? 'in ' + App.plural(m, 'minute') : 'in ' + App.plural(Math.floor(m / 60), 'hour') + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
  function theDay() {
    var clock = App.dayClock(), S = App.S;
    if (clock === null) return null;
    var x = Calc.nowNext(S.events, clock), people = contacts(), tips = Calc.tipTotals(S);
    function moment(label, e, extra) { return e ? h('div', null, h('p', { class: 'muted small' }, label + (extra ? ', ' + extra : '')), h('p', { class: 'moment display' }, e.title), h('p', null, [fullTime(e), e.where, e.who].filter(Boolean).join(' · ')), e.notes ? h('p', { class: 'pre small muted' }, e.notes) : null) : null; }
    return [h('section', { class: 'block stack' }, h('div', { class: 'block-head' }, h('h2', null, 'Today’s plan'), h('a', { href: '#/timeline' }, 'Open timeline')),
      x.now || x.next ? [moment('Now', x.now), moment('Next', x.next, x.next ? wait(x.wait) : '')] : h('p', { class: 'muted' }, 'Add times to the day-of timeline to see what is happening now and next.'),
      tips.left ? h('p', null, h('a', { href: '#/tips' }, money(tips.left) + ' in tips still to hand over')) : null),
      people.length ? h('section', { class: 'block' }, h('h2', null, 'Who to call'), callList(people)) : null];
  }
  function afterwards(today) {
    var S = App.S, wd = S.settings.weddingDate;
    if (!wd || wd >= today || App.isTheDay()) return null;
    var thanks = 0, b = Calc.budget(S).total.owed, back = Calc.sharedTotals(S).outstanding, tasks = S.tasks.filter(function (t) { return !t.done; }).length, rows = [];
    S.households.forEach(function (x) { x.gifts.forEach(function (g) { if (!g.thanked) thanks++; }); });
    function row(page, title, end, first) { rows.push(h('li', null, h('a', { class: 'row', href: '#/' + page, onclick: first || null }, h('span', { class: 'main' }, h('b', null, title)), h('span', { class: 'end num' }, end), UI.icon('chevron', 'chev')))); }
    if (thanks) row('guests', 'Thank-you notes to send', thanks, function () { App.ui.filter = 'thanks'; });
    if (b) row('payments', b < 0 ? 'Overpaid, to get back' : 'Still owed to vendors', money(Math.abs(b)));
    if (back > 0) row('owed', 'Still to come back from friends', money(back));
    if (tasks) row('checklist', 'Left on the checklist', tasks);
    return h('section', { class: 'block' }, h('h2', null, 'Wrapping up'), rows.length ? h('ul', { class: 'rows' }, rows) : h('p', null, 'Everything is done and paid. Make one last backup to keep it all.'));
  }

  function dateForm() {
    var s = App.S.settings;
    // The suggested checklist is laid out for August 2027, so another month can take it along.
    function shift(v) { var x = v.weddingDate && v.weddingDate >= App.today() ? Calc.checklistShift(App.S, v.weddingDate) : null; return x && x.months && x.tasks ? x : null; }
    UI.form({
      title: 'Your wedding', fields: [{ key: 'weddingDate', label: 'Wedding date', type: 'date', value: s.weddingDate }, { key: 'shift', label: 'Move the checklist to fit', type: 'check', value: false, show: function (v) { return !!shift(v); } }, { type: 'live' },
        { key: 'names', label: 'Your names (optional)', value: s.names, caps: 'words', help: 'Shown on Home and on the day-of timeline.' }],
      onChange: function (key, v, set) { if (key === 'weddingDate') set('shift', v.weddingDate !== s.weddingDate); },
      live: function (v) { var x = v.shift && shift(v), n = x && Math.abs(x.months); return x ? [App.plural(x.tasks, 'unfinished task') + ' will move ' + App.plural(n, 'month') + (x.months < 0 ? ' earlier.' : ' later.') + ' Tasks with an exact date stay where they are.'] : []; },
      check: function (v) { return v.weddingDate ? {} : { weddingDate: 'Choose a date.' }; },
      onSubmit: function (v) {
        var moved = App.S.settings.weddingDate !== v.weddingDate, by = v.shift && shift(v);
        App.change(function (S) { if (moved) App.dateMoved(S); if (by) Calc.shiftChecklist(S, by.months, App.today()); S.settings.weddingDate = v.weddingDate; S.settings.names = v.names; }, by ? 'Date saved, and the checklist moved' : 'Date saved', !!by);
        if (moved && App.S.settings.weddingDate) setTimeout(function () { Scenes.dated(App.plan()); }, 0);
      },
      remove: s.weddingDate ? { label: 'Clear date', run: function (close) { close(); App.change(function (S) { S.settings.weddingDate = null; App.dateMoved(S); }, 'Date cleared', true); } } : null
    });
  }

  function nextThree(today) {
    var next = Calc.nextUp(App.S, today, 3);
    if (!next.list.length) return h('p', { class: 'empty' }, 'Nothing is due. Add payments or checklist dates to see them here.');
    return [dueRows(next.list), next.late ? h('p', { class: 'small over' }, next.late + ' more overdue. The calendar lists everything.') : null];
  }
  function dueRows(next) {
    return h('ul', { class: 'rows' }, next.map(function (x) {
      var pay = x.type === 'payment', trip = x.type === 'trip', title = pay ? App.paymentTitle(x.ref) : trip ? x.ref.name : x.ref.title;
      if (x.type === 'appointment' || x.type === 'reply') {
        var go = x.type === 'reply' ? function () { App.ui.filter = 'awaiting'; root.location.hash = '#/guests'; } : function () { App.appointmentForm(x.ref); };
        return h('li', { class: 'row' }, h('span', { class: 'mark' }, UI.icon(x.type === 'reply' ? 'guests' : 'calendar')),
          h('button', { type: 'button', class: 'main', 'data-key': 'no-' + x.id, onclick: go }, h('b', null, x.type === 'reply' ? App.plural(x.ref.awaiting, 'reply', 'replies') + ' still to come' : title), h('span', { class: 'num' }, x.type === 'reply' ? 'Asked for by ' + App.date(x.due) : [App.date(x.due), App.time(x.ref.time), x.ref.where].filter(Boolean).join(' · '))),
          h('span', { class: 'tag' + (x.days < 0 ? ' late' : '') }, x.type === 'reply' || x.days > 1 ? App.when(x.days) : x.days ? 'Tomorrow' : 'Today'));
      }
      var sub = pay ? Calc.KIND_LABEL[x.ref.kind] + ' ' + money(Calc.signed(x.ref)) : trip ? 'Honeymoon ' + money(Calc.tripFigures(x.ref).owed) : 'Checklist';
      return h('li', { class: 'row' },
        h('button', { type: 'button', class: 'tick', role: 'checkbox', 'aria-checked': 'false', 'aria-label': (pay || trip ? 'Mark paid: ' : 'Mark done: ') + title, 'data-key': 'n-' + x.id, onclick: function () { if (pay) App.markPaid(x.id); else if (trip) App.tripPaid(x.id); else setDone(x.id, true); } }),
        h('button', { type: 'button', class: 'main', 'data-key': 'no-' + x.id, onclick: function () { if (pay) App.paymentForm(x.ref); else if (trip) App.tripForm(x.ref); else taskForm(x.ref); } }, h('b', null, title), h('span', { class: 'num' }, sub + ' · ' + App.date(x.due))),
        h('span', { class: 'tag' + (x.days < 0 ? ' late' : '') }, App.when(x.days)));
    }));
  }

  function installNotice() {
    return h('div', { class: 'notice steps' }, h('h2', null, 'First, put it on your Home Screen'),
      h('p', null, 'That gives you your own planner app, which opens full screen and works with no signal.'), installSteps(),
      h('p', { class: 'small' }, h('b', null, 'Please do this before you enter anything.'), ' The Home Screen app and Safari keep separate plans, and Safari can erase its copy after about a week without a visit.'),
      App.S.changesSinceBackup ? h('p', { class: 'small' }, 'Already entered things here? Make a backup in Settings, then restore it in the Home Screen app.') : null);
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
    if (age === null && firstSteps()) return null; // the steps already ask for it
    return h('div', { class: 'notice' }, h('h2', null, 'Time for a backup'), h('p', null, (age === null ? 'You have not made one yet.' : 'The last one was ' + App.plural(age, 'day') + ' ago.') + ' ' + App.plural(S.changesSinceBackup, 'change') + ' would be lost if this device erased its data.'), h('div', { class: 'actions' }, btn('Back up now', backup, 'primary', 'home-backup')));
  }

  /* ================= Checklist ================= */

  function setDone(id, on) { App.change(function (S) { Calc.find(S.tasks, id).done = on; }, on ? 'Done' : null, true); }

  App.views.checklist = function () {
    var S = App.S, today = App.today(), nowMonth = today.slice(0, 7), months = [], hide = S.settings.hideDone, done = S.tasks.filter(function (t) { return t.done; }).length;
    S.tasks.forEach(function (t) { if (months.indexOf(t.month) < 0) months.push(t.month); });
    months.sort();
    return {
      title: 'Checklist', action: btn('Add task', function () { taskForm(null, nowMonth); }, 'primary', 'add-task'),
      body: [
        h('section', { class: 'block lead' }, Scenes.meter(done, S.tasks.length, null), h('p', null, h('b', null, done + ' of ' + S.tasks.length + ' done'), ' This is a suggested plan. Change anything, or move it to another month.')),
        done ? h('div', { class: 'filters' }, h('button', { type: 'button', class: 'chip', 'aria-pressed': hide ? 'true' : 'false', 'data-key': 'hide-done', onclick: function () { S.settings.hideDone = !hide; App.store(); App.render(); } }, 'Hide finished')) : null,
        months.map(function (m) {
          var list = S.tasks.filter(function (t) { return t.month === m; }), left = list.filter(function (t) { return !t.done; }).length;
          var auto = left > 0 && m <= nextMonth(nowMonth), open = App.ui.months[m] === undefined ? auto : App.ui.months[m];
          var late = left > 0 && m < nowMonth;
          if (hide && !left) return null;
          return h('section', { class: 'block cat' }, h('button', { type: 'button', class: 'row', 'aria-expanded': open ? 'true' : 'false', 'data-key': 'm-' + m, onclick: function () { App.ui.months[m] = !open; App.render(); } },
            h('span', { class: 'main' }, h('b', { class: 'display' }, App.month(m))), h('span', { class: 'end num ' + (late ? 'over' : 'muted') }, left ? left + (late ? ' overdue' : ' left') : 'All done'), UI.icon('chevron', 'chev')),
            open ? h('div', { class: 'inside' }, h('ul', { class: 'rows' }, list.filter(function (t) { return !hide || !t.done; }).map(taskRow)), btn('Add to ' + App.month(m), function () { taskForm(null, m); }, 'quiet', 'at-' + m)) : null);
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

  App.taskForm = taskForm; App.taskRow = taskRow;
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
    var S = App.S, list = Calc.sortEvents(S.events), clock = App.dayClock(), now = clock === null ? null : Calc.nowNext(S.events, clock).now, people = contacts();
    return {
      title: 'Day-of timeline', action: btn('Add', function () { eventForm(null); }, 'primary', 'add-event'),
      body: list.length ? [
        h('section', { class: 'block tl' }, h('ul', { class: 'rows' }, list.map(function (e) {
          return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'e-' + e.id, onclick: function () { eventForm(e); } },
            h('span', { class: 'time' }, e.time ? App.time(e.time) : 'No time', e.time && e.time < '04:00' ? h('small', null, 'after midnight') : null),
            h('span', { class: 'main' }, h('b', null, e.title), e === now ? h('span', { class: 'tag' }, 'Now') : null, e.where ? h('span', null, e.where) : null, e.who ? h('span', null, e.who) : null, e.notes ? h('span', { class: 'pre' }, e.notes) : null)));
        }))),
        h('div', { class: 'actions' }, btn(App.canShareText() ? 'Share as text' : 'Copy as text', function () { App.shareText('Day-of timeline', App.timelineText(), 'Try Save as a page.'); }, 'primary', 'tl-share'), btn('Print', function () { App.print('timeline'); }, '', 'tl-print'), btn('Save as a page', function () { App.savePaper('timeline'); }, '', 'tl-page')),
        h('p', { class: 'muted small' }, 'Sharing sends a copy. Later changes here will not reach people who already have it. If Print does nothing, use Save as a page, open the file, and print it from there.'),
        h('section', { class: 'block' }, h('h2', null, 'Phone numbers for the day'), people.length ? [callList(people), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: S.settings.sheetPhones, 'data-key': 'tl-phones', onchange: function (e) { var on = e.target.checked; App.change(function (S) { S.settings.sheetPhones = on; }); } }), h('span', null, 'Include these numbers when I share or print'))] : h('p', { class: 'empty' }, 'Booked vendors and bridal party members with a phone number appear here, ready to call.'))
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
    }).join('\n') + '\n' + (numbers().length ? '\nPhone numbers\n' + numbers().map(function (c) { return c.name + (c.note ? ' (' + c.note + ')' : '') + ': ' + c.phone; }).join('\n') + '\n' : '');
  };
  function numbers() { return App.S.settings.sheetPhones ? contacts() : []; }
  App.papers.timeline = function () {
    var H = heading();
    return { title: H.title, file: 'day-of-timeline', nodes: [h('h1', null, H.title), h('p', null, H.sub),
      App.paperTable(['Time', 'What', 'Where', 'Who', 'Notes'], Calc.sortEvents(App.S.events).map(function (e) { return [fullTime(e), e.title, e.where, e.who, e.notes]; }), null, 'stack'),
      numbers().length ? [h('h2', null, 'Phone numbers'), App.paperTable(['Name', 'Role', 'Phone'], numbers().map(function (c) { return [c.name, c.note, c.phone]; }))] : null] };
  };
  App.timelinePage = function () { return App.paperPage('timeline'); };

  /* ================= More and Settings ================= */

  App.views.more = function () {
    var S = App.S, coming = S.guests.filter(function (g) { return g.rsvp !== 'no'; }), age = backupAge();
    var note = {
      vendors: S.vendors.length ? S.vendors.filter(function (v) { return v.status === 'booked' || v.status === 'done'; }).length + ' booked of ' + S.vendors.length : 'Contacts, contracts and status',
      checklist: S.tasks.filter(function (t) { return !t.done; }).length + ' left', nj: 'License, name change and sales tax', seating: coming.length ? coming.filter(function (g) { return g.tableId; }).length + ' of ' + coming.length + ' seated' : 'Tables and who sits where',
      calendar: S.appointments.length ? App.plural(S.appointments.filter(function (a) { return a.date >= App.today(); }).length, 'appointment') + ' ahead' : 'Appointments, payments and dates', lists: S.lists.length ? App.plural(S.lists.length, 'list') : 'Packing, photos, questions to ask',
      timeline: S.events.length ? App.plural(S.events.length, 'moment') : 'Share or print the plan for the day',
      party: S.party.length ? App.plural(S.party.length, 'person', 'people') : 'Who is wearing what and doing what', weather: S.weather.place ? S.weather.place.name : 'For the wedding week',
      tips: S.tips.length ? money(Calc.tipTotals(S).total) + ' in total' : 'What to hand out on the day', owed: S.friends.length ? money(Calc.sharedTotals(S).outstanding) + ' still to come back' : 'Costs you split with others',
      honeymoon: S.honeymoon.place || 'Its own plan and budget', registry: S.registry.length ? Calc.registryTotals(S).got + ' of ' + Calc.registryTotals(S).wanted + ' received' : 'What you asked for and what has arrived',
      mood: S.colors.length || S.ideas.length ? App.plural(S.colors.length, 'color') + ', ' + App.plural(S.ideas.length, 'idea') : 'Colors, flowers and dress ideas', music: S.songs.length ? App.plural(S.songs.length, 'song') : 'Must-plays and do-not-plays',
      vows: S.vows.text ? App.plural(Calc.wordCount(S.vows.text), 'word') : 'A quiet place to write', settings: 'Backup, theme and date' + (age === null ? '' : ' · last backup ' + (age === 0 ? 'today' : App.plural(age, 'day') + ' ago'))
    };
    var groups = [];
    App.NAV.forEach(function (n) { if (n[4] && groups.indexOf(n[4]) < 0) groups.push(n[4]); });
    function within(g) { return App.NAV.filter(function (n) { return n[4] === g; }); }
    function rows(g) {
      return h('ul', { class: 'rows' }, within(g).map(function (n) {
        return h('li', null, h('a', { class: 'row', href: '#/' + n[0] }, UI.icon(n[2]), h('span', { class: 'main' }, h('b', null, n[1]), h('span', null, note[n[0]])), UI.icon('chevron', 'chev')));
      }));
    }
    return { title: 'More', body: [h('a', { class: 'search link', href: '#/find' }, UI.icon('find'), 'Find anything'), h('section', { class: 'block' }, rows('')),
      h('section', { class: 'block folds' }, groups.map(function (g) { return App.fold('more-' + g, g, rows(g), within(g).map(function (n) { return n[1]; }).join(', ')); }))] };
  };

  var THEMES = [['eucalyptus', 'Eucalyptus'], ['harbor', 'Harbor'], ['plum', 'Plum'], ['pearl', 'Pearl'], ['evening', 'Evening'], ['midnight', 'Midnight']];

  function themeButton(t, key, cls) {
    return h('button', { type: 'button', class: cls, role: 'radio', 'aria-checked': App.S.settings.theme === t[0] ? 'true' : 'false', 'data-theme': t[0], 'data-key': key + t[0], onclick: function () { App.S.settings.theme = t[0]; App.store(); App.render(); } }, h('i', null, Scenes.rings()), h('span', null, t[1]));
  }
  function openingFold() {
    return App.fold('set-opening', 'Opening', [h('label', { class: 'check' }, h('input', { type: 'checkbox', class: 'switch', checked: Scenes.on(), 'data-key': 'opening', onchange: function (e) { Scenes.set(e.target.checked); App.render(); } }), h('span', null, 'Play the opening when the planner starts')),
      h('p', { class: 'muted small' }, 'It lasts about a second. The full one plays the first time, and as the day gets close the countdown takes a turn. Tap the screen to skip any of them.'),
      h('div', { class: 'actions' }, btn('Play it now', function () { if (!Scenes.play(App.plan())) UI.toast('This phone is set to reduce motion, so the opening is off.'); }, '', 'play-opening'))], Scenes.on() ? 'On' : 'Off');
  }

  App.views.settings = function () {
    var S = App.S, s = S.settings, photoSize = Math.round(root.Photos.bytes(Store.photoIds(S)) * 4 / 3);
    var file = h('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: true, 'data-key': 'restore-file', onchange: function (e) { var f = e.target.files[0]; e.target.value = ''; if (f) f.text().then(offerRestore, function () { UI.toast('That file could not be opened. Nothing was changed.'); }); } });
    return { title: 'Settings', body: [
      h('section', { class: 'block' }, h('h2', null, 'Backup and restore'),
        h('p', null, 'Your plan is saved on this device only. Phones can erase saved website data, so keep a backup file somewhere else, such as Files, iCloud Drive or email.'),
        h('p', { class: 'muted small' }, S.lastBackupAt ? 'Last backup: ' + App.date(Calc.todayISO(new Date(S.lastBackupAt))) + '. ' + App.plural(S.changesSinceBackup, 'change') + ' since.' : 'No backup yet.', photoSize ? ' Your photos make the file about ' + (photoSize < 1048576 ? 'one' : Math.ceil(photoSize / 1048576)) + ' MB.' : ''),
        h('div', { class: 'actions' }, btn('Back up now', backup, 'primary', 'backup'), btn('Restore a backup', function () { file.click(); }, '', 'restore'), Store.beforeRestore() ? btn('Undo last restore', undoRestore, '', 'undo-restore') : null), file),
      h('section', { class: 'block' }, h('h2', null, 'Your wedding'), h('ul', { class: 'rows' },
        settingRow('Wedding date and names', s.weddingDate ? App.date(s.weddingDate) : 'Not set', dateForm, 'sd'),
        settingRow('Currency', s.currency, currencyForm, 'sc'),
        settingRow('Guest count for costs', String(Calc.headcount(S).count), App.headcountForm, 'sg'))),
      h('section', { class: 'block folds' },
      App.fold('set-colors', 'Color theme', h('div', { class: 'themes', role: 'radiogroup', 'aria-label': 'Color theme' }, THEMES.map(function (t) {
        return themeButton(t, 'th-', 'theme');
      })), THEMES.filter(function (t) { return t[0] === s.theme; })[0][1]), openingFold(),
      App.fold('set-csv', 'Spreadsheets', [h('p', { class: 'muted small' }, 'CSV files open in Excel. They are for reading and sums. Only a backup file can restore the planner.'),
        h('div', { class: 'actions' }, btn('Budget', function () { App.exportCSV('budget'); }), btn('Payments', function () { App.exportCSV('payments'); }), btn('Month by month', function () { App.exportCSV('months'); }), btn('Money history', function () { App.exportCSV('history'); }), btn('Guests', function () { App.exportCSV('guests'); }), btn('Addresses', function () { App.exportCSV('addresses'); }), btn('Honeymoon', function () { App.exportCSV('honeymoon'); }), btn('Tips', function () { App.exportCSV('tips'); }), btn('Paying me back', function () { App.exportCSV('paid-back'); }))]),
      App.installed ? null : App.fold('set-install', 'Install on iPhone', h('div', { class: 'notice' }, installSteps())),
      App.fold('set-sync', 'Two phones do not sync',
        h('p', null, 'This planner has no account and no server. If two people use it, each phone has its own separate plan. You can send a backup file to another phone and restore it there, but that replaces everything on that phone, and later changes do not travel between them. Keep one phone as the main copy.')),
      App.fold('set-private', 'What leaves this device',
        h('p', null, 'Nothing, unless you ask for it. Weather is the only page that goes online, and only when you tap a button there. It sends the town you searched for and the dates to Open-Meteo.com. Like any website, that service can also see your internet address and the web address of this planner. Your names, guests, money, photos and vows are never sent.')),
      App.fold('set-erase', 'Start over', [h('p', { class: 'muted small' }, 'Erases the whole plan from this device. Make a backup first if you might want it.'), h('div', { class: 'actions' }, btn('Erase everything', eraseAll, 'danger', 'erase'))]))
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
  function counts(S) { return [App.plural(S.items.length, 'budget item'), App.plural(S.payments.length, 'payment'), App.plural(S.vendors.length, 'vendor'), App.plural(S.guests.length, 'guest')].concat(S.appointments.length ? App.plural(S.appointments.length, 'appointment') : [], S.lists.length ? App.plural(S.lists.length, 'list') : [], S.ideas.length ? App.plural(S.ideas.length, 'mood board idea') : [], S.songs.length ? App.plural(S.songs.length, 'song') : [], S.vows.text ? 'vows' : []).join(', '); }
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
      var theme = App.S.settings.theme; Store.erase(); Scenes.forget(); root.Photos.clear().catch(function () { /* there was nothing to clear */ }); var fresh = Store.blank(); fresh.settings.theme = theme; App.replace(fresh); root.location.hash = '#/home'; UI.toast('Everything was erased');
    } });
  }
})(window);
