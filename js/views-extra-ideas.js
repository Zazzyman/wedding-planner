/* views-extra-ideas.js — Gift registry, Mood board, Music, Bridal party, Vows and Weather. */
(function (root) {
  'use strict';
  var Calc = root.Calc, Store = root.Store, UI = root.UI, App = root.App, Photos = root.Photos, Weather = root.Weather, h = UI.h, btn = UI.btn, money = App.money;

  // Adds, edits or deletes one row of a list, which is what most forms here do.
  function saver(list, x, message, tidy) {
    return {
      onSubmit: function (v) { if (tidy) tidy(v); App.change(function (S) { if (x) Object.assign(Calc.find(S[list], x.id), v); else S[list].push(Object.assign({ id: Store.uid() }, v)); }, message); },
      remove: x ? { run: function (close) { close(); App.change(function (S) { App.remove(S[list], x.id); }, (x.name || x.title || 'Item') + ' deleted', true); } } : null
    };
  }

  /* ================= Gift registry ================= */

  App.views.registry = function () {
    var S = App.S, t = Calc.registryTotals(S), groups = S.stores.concat([{ id: null, name: S.stores.length ? 'No store chosen' : 'Gifts' }]);
    return { title: 'Gift registry', action: btn('Add gift', function () { giftIdeaForm(null); }, 'primary', 'add-reg'), body: [
      S.registry.length ? h('section', { class: 'block' }, App.ledger([['Gifts you asked for', t.wanted], ['Received', t.got], t.extra ? ['Of those, more than you asked for', t.extra] : null, ['Still open', t.left, 'total'], ['Price of what is still open', money(t.value), 'gap']]),
        t.unpriced ? h('p', { class: 'muted small' }, 'Leaves out ' + App.plural(t.unpriced, 'gift') + ' with no price.') : null) :
        h('div', { class: 'notice' }, h('h2', null, 'Nothing on the list yet'), h('p', null, 'List what you asked for and at which store. When something arrives, record who gave it. It goes on that household’s thank-you list in Guests.'), h('p', { class: 'small' }, 'This is your own record. Stores do not update it, so check their registry too.')),
      groups.map(function (st) {
        var list = S.registry.filter(function (r) { return r.storeId === st.id; }), url = st.link && App.webLink(st.link);
        if (!list.length && !st.id) return null;
        return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, st.name), st.id ? btn('Edit store', function () { storeForm(st); }, 'quiet', 'st-' + st.id) : null),
          url ? h('p', null, App.outLink(url, 'Open this registry', 'tap')) : null,
          list.length ? h('ul', { class: 'rows' }, list.map(function (r) {
            var f = Calc.registryFigures(r, S);
            return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'reg-' + r.id, onclick: function () { registrySheet(r.id); } },
              h('span', { class: 'main' }, h('b', null, r.name), h('span', null, f.got + ' of ' + f.wanted + ' received' + (f.extra ? ', ' + f.extra + ' extra' : ''))), h('span', { class: 'end num' }, r.price === null ? '' : money(r.price), f.left ? null : h('span', null, 'complete'))));
          })) : h('p', { class: 'empty' }, 'No gifts listed here yet.'));
      }),
      h('div', { class: 'actions' }, btn('Add a store', function () { storeForm(null); }, '', 'add-store'))
    ] };
  };

  function givers(S, id) {
    var out = [];
    S.households.forEach(function (x) { x.gifts.forEach(function (g) { if (g.registryId === id) out.push({ house: x, gift: g }); }); });
    return out;
  }
  function registrySheet(id) {
    UI.sheet(function () { return Calc.nameOf(App.S.registry, id); }, function () {
      var S = App.S, r = Calc.find(S.registry, id);
      if (!r) return null;
      var f = Calc.registryFigures(r, S), url = r.link && App.webLink(r.link), from = givers(S, id);
      return h('div', null, App.ledger([['Asked for', f.wanted], ['Received', f.got], f.extra ? ['Extra', f.extra] : ['Still open', f.left], r.price === null ? null : ['Price each', money(r.price)]]), r.notes ? h('p', { class: 'pre small' }, r.notes) : null,
        h('div', { class: 'actions' }, btn('Record a gift', function () { receiveForm(r); }, 'primary', 'reg-got'), url ? App.outLink(url, 'Open in store', 'btn') : null, btn('Edit', function () { giftIdeaForm(r); }, '', 'reg-edit')),
        h('h3', { class: 'section-title' }, 'Given by'), from.length ? h('ul', { class: 'rows' }, from.map(function (x) {
          return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'gv-' + x.gift.id, onclick: function () { App.giftForm(x.house.id, x.gift); } }, h('span', { class: 'main' }, h('b', null, x.house.name), h('span', null, x.gift.thanked ? 'Thanked' : 'Thank-you note to send')), h('span', { class: 'end num' }, '× ' + x.gift.qty)));
        })) : h('p', { class: 'empty' }, 'No one yet.'));
    });
  }
  function giftIdeaForm(r) {
    var x = r || { name: '', storeId: null, link: '', price: null, wanted: 1, notes: '' };
    UI.form(Object.assign({ title: r ? 'Edit gift' : 'Add a gift to the list', focus: r ? null : 'name',
      fields: [{ key: 'name', label: 'Gift', value: x.name, required: true, caps: 'sentences' }, { key: 'storeId', label: 'Store', type: 'select', value: x.storeId || '', options: [{ value: '', label: 'No store chosen' }].concat(App.S.stores.map(function (s) { return { value: s.id, label: s.name }; }), [{ value: '+new', label: 'Add a new store' }]) },
        { key: 'newStore', label: 'New store name', caps: 'words', show: function (v) { return v.storeId === '+new'; } }, { key: 'wanted', label: 'How many', type: 'count', value: x.wanted }, { key: 'price', label: 'Price each (optional)', type: 'money', value: x.price }, { key: 'link', label: 'Web link', type: 'url', value: x.link }, { key: 'notes', label: 'Notes', type: 'textarea', rows: 2, value: x.notes, placeholder: 'Color, size' }],
      check: function (v) { var e = {}; if (v.storeId === '+new' && !v.newStore) e.newStore = 'Enter the store’s name.'; if (!v.wanted) e.wanted = 'Enter 1 or more.'; return e; }
    }, { onSubmit: function (v) {
      App.change(function (S) {
        var store = v.storeId || null;
        if (store === '+new') { store = Store.uid(); S.stores.push({ id: store, name: v.newStore, link: '' }); }
        var next = { name: v.name, storeId: store, link: v.link, price: v.price, wanted: v.wanted, notes: v.notes };
        if (r) Object.assign(Calc.find(S.registry, r.id), next); else S.registry.push(Object.assign({ id: Store.uid() }, next));
      }, 'Saved');
    }, remove: r ? { run: function (close) { close(); App.change(function (S) { App.remove(S.registry, r.id); S.households.forEach(function (x) { x.gifts.forEach(function (g) { if (g.registryId === r.id) { g.registryId = null; g.qty = 1; } }); }); }, r.name + ' deleted. Gifts already received stay in Guests.', true); } } : null }));
  }
  function receiveForm(r) {
    var S = App.S, left = Calc.registryFigures(r, S).left;
    UI.form({ title: 'Record a gift: ' + r.name, fields: [
      { key: 'house', label: 'Given by', type: 'select', value: '', options: [{ value: '', label: 'Choose a household' }].concat(S.households.map(function (x) { return { value: x.id, label: x.name }; }), [{ value: '+new', label: 'Add a new household' }]) },
      { key: 'newHouse', label: 'New household name', caps: 'words', show: function (v) { return v.house === '+new'; } }, { key: 'qty', label: 'How many', type: 'count', value: left || 1 }, { key: 'thanked', label: 'Thank-you note sent', type: 'check', value: false }],
      check: function (v) { var e = {}; if (!v.house) e.house = 'Choose who gave it.'; if (v.house === '+new' && !v.newHouse) e.newHouse = 'Enter a name.'; if (!v.qty) e.qty = 'Enter 1 or more.'; return e; },
      onSubmit: function (v) {
        App.change(function (S) {
          var x = Calc.find(S.households, v.house);
          if (!x) { x = { id: Store.uid(), name: v.newHouse, address: '', inviteSent: false, notes: '', gifts: [] }; S.households.push(x); }
          x.gifts.push({ id: Store.uid(), what: r.name, thanked: v.thanked, registryId: r.id, qty: v.qty });
        }, 'Gift recorded. It is on their thank-you list too.');
      } });
  }
  function storeForm(s) {
    var x = s || { name: '', link: '' };
    UI.form(Object.assign({ title: s ? 'Edit store' : 'Add a store', focus: s ? null : 'name', fields: [{ key: 'name', label: 'Store', value: x.name, required: true, caps: 'words' }, { key: 'link', label: 'Link to your registry there', type: 'url', value: x.link }] },
      saver('stores', s, 'Store saved'), s ? { remove: { run: function (close) { close(); App.change(function (S) { App.remove(S.stores, s.id); S.registry.forEach(function (r) { if (r.storeId === s.id) r.storeId = null; }); }, s.name + ' deleted. Its gifts stay on the list.', true); } } } : {}));
  }

  /* ================= Mood board ================= */

  var GROUPS = [['flowers', 'Flowers', 'flower'], ['dress', 'Dress', 'dress'], ['other', 'Everything else', '']];

  App.views.mood = function (part) {
    if (part !== 'flowers' && part !== 'dress' && part !== 'other') part = '';
    var S = App.S, body = [App.seg('mood', part, [['', 'Colors'], ['flowers', 'Flowers'], ['dress', 'Dress'], ['other', 'Other']])];
    if (App.noPhotos) body.push(h('div', { class: 'notice strong' }, h('p', null, 'This browser is not letting the planner keep photos. It may be in private mode. Colors, notes and links still work.')));
    if (!part) return { title: 'Mood board', body: body.concat(colorsView()), action: btn('Add color', function () { colorForm(null); }, 'primary', 'add-color') };
    if (part === 'dress' && S.settings.coverDress && !App.ui.shown.dress) return { title: 'Mood board', body: body.concat(cover('Dress ideas are covered', 'dress')) };
    var list = S.ideas.filter(function (i) { return i.group === part; }).sort(function (a, b) { return (b.top ? 1 : 0) - (a.top ? 1 : 0); });
    return { title: 'Mood board', action: btn('Add idea', function () { ideaForm(null, part); }, 'primary', 'add-idea'), body: body.concat([
      list.length ? h('ul', { class: 'board' }, list.map(card)) : h('div', { class: 'notice' }, h('h2', null, part === 'flowers' ? 'No flowers yet' : part === 'dress' ? 'No dress ideas yet' : 'No other ideas yet'), h('p', null, 'Add photos from your phone, notes, or a link to something you saw. Photos stay on this device and go into your backup file.')),
      part === 'dress' ? coverSwitch('coverDress', 'dress', 'Keep dress ideas covered') : null]) };
  };

  // A cover keeps something from being seen at a glance. It is not a lock, and says so.
  function cover(title, key) { return [h('div', { class: 'notice' }, h('h2', null, title), h('p', null, 'This only keeps them from a passing glance. Anyone using this phone can uncover them.'), h('div', { class: 'actions' }, btn('Uncover', function () { App.ui.shown[key] = true; App.render(); }, 'primary', 'uncover')))]; }
  function coverSwitch(setting, key, label) {
    return h('section', { class: 'block' }, h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: App.S.settings[setting], 'data-key': 'cv-' + key, onchange: function (e) { var on = e.target.checked; App.ui.shown[key] = true; App.change(function (S) { S.settings[setting] = on; }, on ? 'Covered the next time you open the planner' : null); } }), h('span', null, label)),
      h('p', { class: 'muted small' }, 'Hides this page behind a button when the planner is opened. It is not a password.'), App.S.settings[setting] ? h('div', { class: 'actions' }, btn('Cover now', function () { App.ui.shown[key] = false; App.render(); }, '', 'cover-now')) : null);
  }

  function colorsView() {
    var S = App.S;
    return [S.colors.length ? h('ul', { class: 'swatches' }, S.colors.map(function (c) {
      var chip = h('i', null); chip.style.background = c.hex;
      return h('li', null, h('button', { type: 'button', 'data-key': 'co-' + c.id, onclick: function () { colorForm(c); } }, chip, h('b', null, c.name || 'Unnamed'), h('span', { class: 'num' }, c.hex.toUpperCase())));
    })) : h('div', { class: 'notice' }, h('h2', null, 'Start with a color'), h('p', null, 'Pick the shades you are drawn to. Each keeps a color code that florists and printers can match.')),
      S.colors.length ? h('div', { class: 'actions' }, App.shareBtn('the colors', 'Wedding colors', function () { return 'Wedding colors\n\n' + App.S.colors.map(function (c) { return (c.name || 'Unnamed') + ': ' + c.hex.toUpperCase(); }).join('\n') + '\n'; }, 'co-share')) : null];
  }
  function colorForm(c) {
    UI.form(Object.assign({ title: c ? 'Edit color' : 'Add a color', fields: [{ key: 'hex', label: 'Color', type: 'color', value: c ? c.hex : '#b7c9bd', help: 'Tap the box to choose.' }, { key: 'name', label: 'Name', value: c ? c.name : '', caps: 'words', placeholder: 'Sage, ivory, navy' }] }, saver('colors', c, 'Color saved')));
  }

  function photo(i, cls) { var p = i.photoId && Photos.get(i.photoId); return p ? h('img', { src: p, alt: i.title || 'Idea photo', class: cls || null }) : null; }
  function card(i) {
    return h('li', null, h('button', { type: 'button', 'data-key': 'id-' + i.id, onclick: function () { ideaSheet(i.id); } }, photo(i) || h('span', { class: 'blank' }, i.photoId ? 'Photo not on this device' : i.note || i.link || 'No photo'), h('b', null, i.title || 'Untitled'), i.top ? h('span', { class: 'tag' }, 'Favorite') : null));
  }
  function ideaSheet(id) {
    UI.sheet(function () { var i = Calc.find(App.S.ideas, id); return i ? i.title || 'Idea' : ''; }, function () {
      var i = Calc.find(App.S.ideas, id), url = i && i.link && App.webLink(i.link);
      if (!i) return null;
      return h('div', { class: 'stack' }, photo(i, 'full'), i.note ? h('p', { class: 'pre' }, i.note) : null, h('div', { class: 'actions' }, btn(i.top ? 'Remove from favorites' : 'Make a favorite', function () { App.change(function (S) { Calc.find(S.ideas, id).top = !i.top; }); }, '', 'id-top'), url ? App.outLink(url, 'Open link', 'btn') : null, btn('Edit', function () { ideaForm(i); }, 'primary', 'id-edit')));
    });
  }
  function ideaForm(i, group) {
    var x = i || { group: group, title: '', note: '', link: '', top: false, photoId: null };
    UI.form({
      title: i ? 'Edit idea' : 'Add an idea', fields: [
        { key: 'files', label: x.photoId ? 'Replace the photo' : i ? 'Photo' : 'Photos', type: 'file', accept: 'image/*', multiple: !i, help: i ? null : 'Choose several to make one idea from each.', show: function () { return !App.noPhotos; } },
        { key: 'title', label: 'Title', value: x.title, caps: 'sentences' }, { key: 'group', label: 'Page', type: 'select', value: x.group, options: GROUPS.map(function (g) { return { value: g[0], label: g[1] }; }) },
        { key: 'note', label: 'Notes', type: 'textarea', value: x.note }, { key: 'link', label: 'Web link', type: 'url', value: x.link }, { key: 'top', label: 'Favorite', type: 'check', value: x.top }],
      check: function (v) { return !i && !v.files.length && !v.title && !v.note && !v.link ? { title: 'Add a photo, a title, a note or a link.' } : {}; },
      onSubmit: function (v) {
        var files = v.files; delete v.files;
        if (!files.length) return save([null], 0);
        UI.toast(files.length > 1 ? 'Preparing ' + files.length + ' photos' : 'Preparing the photo');
        var made = {}, ids = [], bad = 0;
        // One at a time, so a large batch does not run a phone out of memory.
        files.reduce(function (p, f) { return p.then(function () { return Photos.shrink(f); }).then(function (data) { var id = Store.uid(); made[id] = data; ids.push(id); }, function () { bad++; }); }, Promise.resolve())
          .then(function () { return ids.length ? Photos.putAll(made) : null; })
          .then(function () { save(ids, bad); }, function () { save([], files.length, true); });

        function save(photoIds, failed, full) {
          var keep = v.title || v.note || v.link || i, list = photoIds.length ? photoIds : keep ? [null] : [];
          var message = !failed ? 'Saved' : full ? 'This device could not keep the photo. It may be out of space.' : App.plural(failed, 'photo') + ' could not be opened.' + (list.length ? ' The rest was saved.' : '');
          if (!list.length) return UI.toast(message);
          App.change(function (S) {
            list.forEach(function (p) {
              var now = i && Calc.find(S.ideas, i.id);
              if (now) Object.assign(now, v, p ? { photoId: p } : {}); else S.ideas.push(Object.assign({ id: Store.uid(), photoId: p }, v));
            });
          }, message);
        }
      },
      remove: i ? { run: function (close) { close(); App.change(function (S) { App.remove(S.ideas, i.id); }, 'Idea deleted', true); } } : null
    });
  }

  /* ================= Music ================= */

  var LISTS = [['must', 'Must play'], ['maybe', 'If there is time'], ['never', 'Do not play']];
  var MOMENTS = ['Before the ceremony', 'Walking in', 'Walking out', 'Dinner', 'First dance', 'Parent dances', 'Cake', 'Dancing', 'Last song'];

  App.views.music = function () {
    var S = App.S;
    return { title: 'Music', action: btn('Add songs', function () { songsForm(); }, 'primary', 'add-songs'), body: S.songs.length ? LISTS.map(function (l) {
      var list = byMoment(S.songs.filter(function (s) { return s.list === l[0]; }));
      return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, l[1]), h('span', { class: 'muted num' }, App.plural(list.length, 'song'))), list.length ? h('ul', { class: 'rows' }, list.map(function (s) {
        return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'so-' + s.id, onclick: function () { songForm(s); } }, h('span', { class: 'main' }, h('b', null, s.title), h('span', null, [s.artist, s.notes].filter(Boolean).join(' · ') || 'No artist')), s.moment ? h('span', { class: 'end' }, h('span', { class: 'tag' }, s.moment)) : null));
      })) : h('p', { class: 'empty' }, 'None yet.'));
    }).concat([h('div', { class: 'actions' }, App.shareBtn('the list', 'Wedding music', musicText, 'so-share'))]) : [h('div', { class: 'notice' }, h('h2', null, 'What should they play, and never play?'), h('p', null, 'Add songs one per line, then send the finished list to your band or DJ.'))] };
  };
  function byMoment(list) { function at(s) { var i = MOMENTS.indexOf(s.moment); return s.moment ? (i < 0 ? 50 : i) : 99; } return list.map(function (s, i) { return { s: s, i: i }; }).sort(function (a, b) { return at(a.s) - at(b.s) || a.i - b.i; }).map(function (x) { return x.s; }); }
  function momentField(v) {
    var list = MOMENTS.slice();
    App.S.songs.forEach(function (s) { if (s.moment && list.indexOf(s.moment) < 0) list.push(s.moment); });
    return [{ key: 'moment', label: 'Moment', type: 'select', value: v, options: [{ value: '', label: 'Any time' }].concat(list.map(function (m) { return { value: m, label: m }; }), [{ value: '+new', label: 'Add another moment' }]) }, { key: 'newMoment', label: 'New moment', caps: 'sentences', show: function (x) { return x.moment === '+new'; } }];
  }
  function listField(v) { return { key: 'list', label: 'List', type: 'select', value: v, options: LISTS.map(function (l) { return { value: l[0], label: l[1] }; }) }; }
  function momentCheck(v) { return v.moment === '+new' && !v.newMoment ? { newMoment: 'Enter the moment.' } : {}; }
  function momentOf(v) { return v.moment === '+new' ? v.newMoment : v.moment; }
  // "Title - Artist", with a space on each side of the dash so hyphenated words stay whole.
  App.readSong = function (line) { var m = line.trim().match(/^(.*?)\s+[-–—]\s+(.*)$/); return m ? { title: m[1].trim(), artist: m[2].trim() } : { title: line.trim(), artist: '' }; };
  function songsForm() {
    UI.form({ title: 'Add songs', focus: 'lines', fields: [{ key: 'lines', label: 'Songs, one per line', type: 'textarea', rows: 5, caps: 'words', required: 'Enter at least one song.', placeholder: 'Title - Artist' }, listField('must')].concat(momentField('')),
      check: momentCheck, onSubmit: function (v) {
        var list = v.lines.split('\n').map(App.readSong).filter(function (s) { return s.title; });
        App.change(function (S) { list.forEach(function (s) { S.songs.push({ id: Store.uid(), title: s.title, artist: s.artist, list: v.list, moment: momentOf(v), link: '', notes: '' }); }); }, App.plural(list.length, 'song') + ' added', true);
      } });
  }
  function songForm(s) {
    var url = s.link && App.webLink(s.link), sv = saver('songs', s, 'Song saved', function (v) { v.moment = momentOf(v); delete v.newMoment; });
    UI.form(Object.assign({ title: 'Edit song', fields: [{ key: 'title', label: 'Title', value: s.title, required: true, caps: 'words' }, { key: 'artist', label: 'Artist', value: s.artist, caps: 'words' }, listField(s.list)].concat(momentField(s.moment), [{ key: 'notes', label: 'Notes', type: 'textarea', rows: 2, value: s.notes, placeholder: 'Clean version, start at the chorus' }, { key: 'link', label: 'Web link', type: 'url', value: s.link, help: url ? null : 'Optional.' }]), check: momentCheck }, sv));
  }
  function musicText() {
    return 'Wedding music\n' + LISTS.map(function (l) {
      var list = byMoment(App.S.songs.filter(function (s) { return s.list === l[0]; }));
      return list.length ? '\n' + l[1].toUpperCase() + '\n' + list.map(function (s) { return '- ' + s.title + (s.artist ? ' - ' + s.artist : '') + (s.moment ? ' [' + s.moment + ']' : '') + (s.notes ? ' (' + s.notes + ')' : ''); }).join('\n') + '\n' : '';
    }).join('');
  }
  App.musicText = musicText;

  /* ================= Bridal party ================= */

  var FIT = { choose: 'To choose', ordered: 'Ordered', altering: 'Being altered', ready: 'Ready' };

  App.views.party = function (part) {
    if (part !== 'jobs') part = '';
    var S = App.S, body = [App.seg('party', part, [['', 'Who wears what'], ['jobs', 'Who does what']])];
    if (!S.party.length) body.push(h('div', { class: 'notice' }, h('h2', null, 'Who is standing with you?'), h('p', null, 'Add each person, what they are wearing and what they are looking after. You can send the whole list to everyone.')));
    else if (part) body.push(S.party.map(function (p) {
      return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, p.name), btn('Add job', function () { jobForm(p.id, null); }, 'quiet', 'aj-' + p.id)), p.jobs.length ? jobList(p) : h('p', { class: 'empty' }, 'No jobs yet.'));
    }));
    else body.push(h('section', { class: 'block' }, h('p', { class: 'muted' }, S.party.filter(function (p) { return p.fit === 'ready'; }).length + ' of ' + S.party.length + ' outfits ready.'), h('ul', { class: 'rows' }, S.party.map(function (p) {
      return h('li', null, h('button', { type: 'button', class: 'row', 'data-key': 'pp-' + p.id, onclick: function () { personSheet(p.id); } }, h('span', { class: 'main' }, h('b', null, p.name), p.role ? h('span', null, p.role) : null, h('span', { class: 'pre' }, p.outfit || 'No outfit yet')), h('span', { class: 'end' }, h('span', { class: 'tag' }, FIT[p.fit]))));
    }))));
    if (S.party.length) body.push(h('div', { class: 'actions' }, App.shareBtn('the list', 'Bridal party', partyText, 'pp-share')), h('p', { class: 'muted small' }, 'The shared list leaves out sizes, phone numbers and notes.'));
    return { title: 'Bridal party', body: body, action: btn('Add person', function () { memberForm(null); }, 'primary', 'add-member') };
  };
  function jobList(p) { return h('ul', { class: 'rows' }, p.jobs.map(function (j) { return App.tickRow(j, j.title, 'jb-' + j.id, function (S) { return Calc.find(S.party, p.id).jobs; }, function () { jobForm(p.id, j); }); })); }
  function personSheet(id) {
    UI.sheet(function () { return Calc.nameOf(App.S.party, id); }, function () {
      var p = Calc.find(App.S.party, id);
      if (!p) return null;
      function text(label, t) { return t ? [h('h3', { class: 'section-title' }, label), h('p', { class: 'pre' }, t)] : null; }
      return h('div', null, h('p', null, p.role ? p.role + ' ' : '', h('span', { class: 'tag' }, 'Outfit: ' + FIT[p.fit].toLowerCase())), h('div', { class: 'actions' }, p.phone ? h('a', { class: 'btn', href: 'tel:' + p.phone.replace(/[^\d+*#,]/g, '') }, 'Call') : null, btn('Edit', function () { memberForm(p); }, 'primary', 'pp-edit')),
        text('Wearing', p.outfit), text('Sizes', p.sizes), text('Notes', p.notes), h('h3', { class: 'section-title' }, 'Jobs'), p.jobs.length ? jobList(p) : h('p', { class: 'empty' }, 'None yet.'), btn('Add job', function () { jobForm(id, null); }, '', 'pp-job'));
    });
  }
  function memberForm(p) {
    var x = p || { name: '', role: '', outfit: '', fit: 'choose', sizes: '', phone: '', notes: '' }, sv = saver('party', p, 'Saved', p ? null : function (v) { v.jobs = []; });
    UI.form(Object.assign({ title: p ? 'Edit person' : 'Add a person', focus: p ? null : 'name', fields: [{ key: 'name', label: 'Name', value: x.name, required: true, caps: 'words' }, { key: 'role', label: 'Role', value: x.role, caps: 'sentences', placeholder: 'Maid of honor, best man, usher' }, { key: 'outfit', label: 'What they are wearing', type: 'textarea', rows: 2, value: x.outfit },
      { key: 'fit', label: 'Outfit status', type: 'select', value: x.fit, options: Object.keys(FIT).map(function (k) { return { value: k, label: FIT[k] }; }) }, { key: 'sizes', label: 'Sizes', value: x.sizes }, { key: 'phone', label: 'Phone', type: 'tel', value: x.phone }, { key: 'notes', label: 'Notes', type: 'textarea', rows: 2, value: x.notes }] }, sv));
  }
  function jobForm(personId, j) {
    UI.form({ title: j ? 'Edit job' : 'Add a job for ' + Calc.nameOf(App.S.party, personId), focus: j ? null : 'title', fields: [{ key: 'title', label: 'Job', value: j ? j.title : '', required: true, caps: 'sentences', placeholder: 'Hold the rings' }],
      onSubmit: function (v) { App.change(function (S) { var l = Calc.find(S.party, personId).jobs; if (j) Calc.find(l, j.id).title = v.title; else l.push({ id: Store.uid(), title: v.title, done: false }); }); },
      remove: j ? { run: function (close) { close(); App.change(function (S) { App.remove(Calc.find(S.party, personId).jobs, j.id); }, 'Job deleted', true); } } : null });
  }
  function partyText() {
    return 'Bridal party\n' + App.S.party.map(function (p) { return '\n' + p.name + (p.role ? ' (' + p.role + ')' : '') + '\n' + (p.outfit ? 'Wearing: ' + p.outfit + '\n' : '') + (p.jobs.length ? 'Doing: ' + p.jobs.map(function (j) { return j.title; }).join('; ') + '\n' : ''); }).join('');
  }
  App.partyText = partyText;

  /* ================= Vows ================= */

  var PROMPTS = ['When did you know?', 'What do they do that no one else notices?', 'What have they helped you through?', 'What makes you laugh together?', 'What do you promise, on good days and hard ones?', 'What are you looking forward to?'];
  var pending = null;
  // Typing is kept at once and written to the device a moment later. Leaving the page writes it straight away.
  function saveSoon() { clearTimeout(pending); pending = setTimeout(flush, 400); }
  function flush() {
    if (!pending) return;
    clearTimeout(pending); pending = null;
    App.S.updatedAt = new Date().toISOString();
    if (!App.store()) UI.toast('This could not be saved on this device. Copy your words somewhere safe.');
  }
  root.addEventListener('pagehide', flush);
  root.document.addEventListener('visibilitychange', function () { if (root.document.hidden) flush(); });

  App.views.vows = function () {
    var S = App.S, counted = false;
    if (S.settings.coverVows && !App.ui.shown.vows) return { title: 'Vows', body: cover('Your vows are covered', 'vows') };
    var count = h('p', { class: 'muted small', 'aria-live': 'off' });
    function tell() { var n = Calc.wordCount(App.S.vows.text), s = Math.round(n / 130 * 60); count.textContent = App.plural(n, 'word') + (n ? '. About ' + (s < 60 ? App.plural(Math.max(5, Math.round(s / 5) * 5), 'second') : (Math.round(s / 30) / 2) + (s < 75 ? ' minute' : ' minutes')) + ' at a calm speaking pace.' : ''); }
    function area(key, label, rows, hint) {
      return h('textarea', { rows: String(rows), 'aria-label': label, placeholder: hint, value: S.vows[key], 'data-key': 'vw-' + key, autocapitalize: 'sentences', maxlength: '50000', oninput: function (e) {
        // An Undo offered before this typing would take the typing away too.
        UI.hideToast(); App.S.vows[key] = e.target.value; if (!counted) { counted = true; App.S.changesSinceBackup++; } if (key === 'text') tell(); saveSoon();
      }, onblur: flush });
    }
    tell();
    return { title: 'Vows', action: btn('Read', readVows, '', 'vw-read'), body: [
      h('section', { class: 'block paper' }, area('text', 'Your vows', 12, 'Start anywhere.'), count),
      h('section', { class: 'block paper' }, h('h2', null, 'Notes and scraps'), area('ideas', 'Notes', 5, 'Lines, memories, things to say')),
      h('section', { class: 'block' }, h('details', { class: 'more' }, h('summary', null, 'If you are stuck'), h('ul', { class: 'rows' }, PROMPTS.map(function (p) { return h('li', { class: 'prompt' }, p); })))),
      h('div', { class: 'actions' }, btn('Save as a text file', function () { flush(); UI.saveFile('my-vows.txt', 'text/plain', App.S.vows.text + '\n').then(function (r) { if (r === 'downloaded') UI.toast('Text file saved.'); }); }, '', 'vw-file')),
      h('p', { class: 'muted small' }, 'Saved on this device as you type. Your vows are also inside any backup file you make, so take care who you send one to.'),
      coverSwitch('coverVows', 'vows', 'Keep my vows covered')] };
  };
  function readVows() { flush(); UI.sheet('Vows', function () { return h('p', { class: 'pre reading' }, App.S.vows.text || 'Nothing written yet.'); }); }

  /* ================= Weather ================= */

  var busy = false, trouble = '';
  function unit() { return App.S.weather.unit || (App.S.settings.currency === 'USD' ? 'F' : 'C'); }
  function stampText(at) { var d = new Date(at); return App.date(Calc.todayISO(d)) + ' at ' + App.time(('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)); }
  function keep(fn) { fn(App.S.weather); App.store(); App.render(); }

  App.weatherNotice = function (today) {
    var S = App.S, wd = S.settings.weddingDate, w = S.weather, d = wd ? Calc.daysBetween(today, wd) : -1;
    if (!w.place || d < 0 || d > 15) return null;
    var day = w.forecast && w.forecast.days.filter(function (x) { return x.date === wd; })[0];
    return h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, 'Weather for the day'), h('a', { href: '#/weather' }, 'Open weather')),
      h('p', null, day ? Weather.words(day.code) + ', ' + Calc.temperature(day.high, unit()) + ' and ' + Calc.temperature(day.low, unit()) + ' at night. Checked ' + stampText(w.forecast.at) + '.' : 'The forecast now reaches your wedding day. Open Weather to check it.'));
  };

  App.views.weather = function () {
    var S = App.S, w = S.weather, wd = S.settings.weddingDate, today = App.today();
    if (!wd) return { title: 'Weather', body: h('div', { class: 'notice' }, h('h2', null, 'Set the date first'), h('p', null, 'The weather page looks at the week around your wedding day. Choose the date on Home, then come back.'), h('div', { class: 'actions' }, h('a', { class: 'btn primary', href: '#/home' }, 'Go to Home'))) };
    var opens = Calc.forecastOpens(wd), left = Calc.daysBetween(today, opens), over = Calc.daysBetween(today, wd) < -3;
    var body = [trouble ? h('div', { class: 'notice strong', role: 'alert' }, h('p', null, trouble)) : null];
    if (!w.place) return { title: 'Weather', body: body.concat([h('div', { class: 'notice' }, h('h2', null, 'Where is the wedding?'), h('p', null, 'Search for the town. You will see what this week was like in past years, and the forecast once it is close enough.'), h('p', { class: 'small' }, 'This page uses the internet. The town and dates go to Open-Meteo.com. Nothing else does.'), h('div', { class: 'actions' }, btn('Choose the town', placeForm, 'primary', 'wx-place')))]) };

    body.push(h('section', { class: 'block' }, h('div', { class: 'block-head' }, h('h2', null, w.place.name), btn('Change', placeForm, 'quiet', 'wx-place')), h('p', { class: 'muted' }, [w.place.region, App.longDate(wd)].filter(Boolean).join(' · ')),
      h('div', { class: 'actions' }, btn(busy ? 'Checking' : 'Check the weather', check, 'primary', 'wx-check'), btn(unit() === 'F' ? 'Show °C' : 'Show °F', function () { var u = unit() === 'F' ? 'C' : 'F'; keep(function (x) { x.unit = u; }); }, '', 'wx-unit'))));

    var f = w.forecast && w.forecast.days.length ? w.forecast : null;
    body.push(h('section', { class: 'block' }, h('h2', null, 'Forecast for the week'),
      f ? [h('ul', { class: 'rows' }, f.days.map(function (d) { return dayRow(d, d.date === wd); })), h('p', { class: 'muted small' }, 'Checked ' + stampText(f.at) + '. Forecasts change, and more than about a week ahead they are often wrong. Check again closer to the day.')] :
        h('p', null, over ? 'The wedding week has passed.' : left > 0 ? 'Too early. Forecasts reach 16 days, so your day first appears on ' + App.longDate(opens) + ', in ' + App.plural(left, 'day') + '.' : 'The forecast reaches your day now. Tap Check the weather.')));

    if (w.past && w.past.years.length) {
      var s = Calc.pastSummary(w.past.years), u = unit();
      body.push(h('section', { class: 'block' }, h('h2', null, 'This week in past years'), App.ledger([['Usual high', Calc.temperature(s.high, u)], ['Usual low', Calc.temperature(s.low, u)], ['Rain on this date', s.wet + ' of ' + s.years + ' years', 'total']]),
        h('p', { class: 'muted small' }, 'High and low are averages for the seven days around the date. Rain means ' + (u === 'F' ? '0.04 inches' : '1 mm') + ' or more on the date itself. This is history, not a forecast.'),
        h('details', { class: 'more' }, h('summary', null, 'Year by year'), h('ul', { class: 'rows' }, w.past.years.map(function (y) { var d = y.days.filter(function (x) { return x.date === y.date; })[0]; return d ? dayRow(d, false, true) : null; })))));
    }
    if (f || w.past) body.push(h('p', { class: 'muted small' }, App.outLink('https://open-meteo.com/', 'Weather data by Open-Meteo.com'), ', used under ', App.outLink('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0'), '. Averages and rain counts are worked out by this planner.'));
    return { title: 'Weather', body: body };
  };
  function dayRow(d, big, year) {
    var u = unit(), wet = [d.chance !== null ? d.chance + '% chance of rain' : '', d.rain !== null ? Calc.rainfall(d.rain, u) : ''].filter(Boolean).join(', ');
    return h('li', { class: 'row' }, h('span', { class: 'main' }, h('b', null, year ? App.date(d.date) : App.longDate(d.date).replace(/,? \d{4}$/, '')), h('span', null, Weather.words(d.code) + (wet ? ' · ' + wet : '')), d.sunset ? h('span', null, 'Sunset ' + App.time(d.sunset)) : null, big ? h('span', { class: 'tag' }, 'Your day') : null),
      h('span', { class: 'end num' }, Calc.temperature(d.high, u), h('span', null, Calc.temperature(d.low, u))));
  }

  function check() {
    var w = App.S.weather, wd = App.S.settings.weddingDate, today = App.today(), place = w.place, jobs = [];
    if (busy) return;
    busy = true; trouble = ''; App.render();
    if (Calc.daysBetween(today, Calc.forecastOpens(wd)) <= 0 && Calc.daysBetween(today, wd) >= -3) jobs.push(Weather.forecast(place, wd).then(function (f) { return { forecast: f }; }));
    var have = w.past && w.past.years[0] && w.past.years[0].date === Calc.pastDates(wd, today, 1)[0];
    if (!have) jobs.push(Weather.past(place, wd, today).then(function (p) { return { past: p }; }));
    if (!jobs.length) { busy = false; App.render(); return UI.toast('Nothing new yet. The forecast opens on ' + App.date(Calc.forecastOpens(wd)) + '.'); }
    var failed = 0;
    Promise.all(jobs.map(function (j) { return j.catch(function () { failed++; return {}; }); })).then(function (got) {
      busy = false;
      trouble = failed ? 'The weather service could not be reached. Check your connection and try again.' + (App.S.weather.forecast || App.S.weather.past ? ' Anything below is from the last check.' : '') : '';
      // She may have changed the town or date while this was loading.
      if (App.S.weather.place && App.S.weather.place.lat === place.lat && App.S.weather.place.lon === place.lon && App.S.settings.weddingDate === wd) keep(function (x) { got.forEach(function (g) { Object.assign(x, g); }); });
      else App.render();
    });
  }

  function placeForm() {
    var w = App.S.weather;
    UI.form({ title: 'Where is the wedding?', submit: 'Search', focus: 'q', fields: [{ key: 'q', label: 'Town or city', value: w.place ? w.place.name : '', required: 'Enter a town.', caps: 'words', help: 'Use the town name only, not the full address. The search goes to Open-Meteo.com.' }],
      onSubmit: function (v) {
        UI.toast('Searching');
        Weather.findPlaces(v.q).then(function (list) {
          UI.hideToast();
          if (!list.length) return UI.ask({ title: 'No town found', body: 'Nothing matched “' + v.q + '”. Try the nearest larger town, without the state.', yes: 'Search again', run: placeForm });
          var s = UI.sheet('Which one?', function () {
            return h('ul', { class: 'rows' }, list.map(function (p) { return h('li', null, h('button', { type: 'button', class: 'row', onclick: function () { s.close(); trouble = ''; keep(function (x) { x.place = p; x.forecast = null; x.past = null; }); root.location.hash = '#/weather'; check(); } }, h('span', { class: 'main' }, h('b', null, p.name), h('span', null, p.region)))); }));
          });
        }, function () { UI.toast('The search could not reach the internet. Try again when you are connected.'); });
      } });
  }

  // Weather belongs to one date, so moving the wedding clears what was looked up.
  App.dateMoved = function (S) { S.weather.forecast = null; S.weather.past = null; };
})(window);
