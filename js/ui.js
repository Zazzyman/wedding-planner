/* ui.js — small building blocks: elements, sheets, forms, messages, files.
   Text is always set as text, never as HTML, so nothing typed or restored can run as code. */
(function (root) {
  'use strict';
  var Calc = root.Calc, doc = root.document;

  function h(tag, props) {
    var el = doc.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'key') el.dataset.key = v;
      else if (k === 'value' || k === 'checked') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    kids.forEach(function (k) {
      if (k === null || k === undefined || k === false) return;
      if (Array.isArray(k)) add(el, k);
      else el.appendChild(typeof k === 'object' ? k : doc.createTextNode(String(k)));
    });
    return el;
  }

  var PATHS = {
    home: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
    budget: 'M5 4h14v16H5zM8 8h8M8 12h4M8 16h4M15 12h1M15 16h1',
    payments: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
    guests: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 4.500a3.5 3.5 0 0 1 0 6M18 14.500c2 .8 3 2.8 3 5.5',
    more: 'M5 7h14M5 12h14M5 17h14',
    vendors: 'M4 9l1.5-5h13L20 9M5 9v11h14V9M4 9h16M10 20v-6h4v6',
    checklist: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
    seating: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 3v1.500M12 19.500V21M3 12h1.500M19.5 12H21',
    timeline: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
    settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
    honeymoon: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16M12 12v2',
    registry: 'M4 9h16v4H4zM6 13v7h12v-7M12 9v11M12 9c-1-3-3-4.500-4.500-4.500a2 2 0 0 0-2 2C5.500 8 7 9 12 9zM12 9c1-3 3-4.500 4.500-4.500a2 2 0 0 1 2 2C18.500 8 17 9 12 9z',
    tips: 'M4 6h16v12H4zM4 7l8 6 8-6',
    mood: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M9 9.500a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
    music: 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z',
    party: 'M12 9.500V8a2 2 0 1 0-2-2M12 9.500L3 17h18z',
    vows: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3M13 20h7',
    weather: 'M8 18h9a3.500 3.500 0 0 0 .500-6.960A5.500 5.500 0 0 0 7 10.500 3.800 3.800 0 0 0 8 18z',
    owed: 'M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3',
    calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2M8 17h2',
    lists: 'M6 4h12v16H6zM9 9h6M9 12h6M9 15h4',
    rules: 'M6 3h8l4 4v14H6zM14 3v4h4M9.500 14l2 2 3.500-4',
    find: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4 4',
    chevron: 'M9 5l7 7-7 7'
  };
  function icon(name, cls) {
    var ns = 'http://www.w3.org/2000/svg', s = doc.createElementNS(ns, 'svg'), p = doc.createElementNS(ns, 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'icon' + (cls ? ' ' + cls : '')); s.setAttribute('aria-hidden', 'true');
    p.setAttribute('d', PATHS[name]); s.appendChild(p); return s;
  }

  // The same as h(), for drawings.
  function svg(tag, props) {
    var el = doc.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(props || {}).forEach(function (k) { if (props[k] !== null && props[k] !== undefined) el.setAttribute(k, props[k]); });
    return add(el, Array.prototype.slice.call(arguments, 2));
  }

  function btn(label, onclick, cls, key) { return h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), onclick: onclick, key: key }, label); }

  /* ---------- messages ---------- */
  var toastEl = null, toastTimer = null;
  function toast(message, action) {
    if (toastEl) toastEl.remove();
    clearTimeout(toastTimer);
    toastEl = h('div', { class: 'toast', role: 'status' }, h('span', null, message),
      action ? h('button', { type: 'button', onclick: function () { hideToast(); action.run(); } }, action.label) : null);
    place();
    toastTimer = setTimeout(hideToast, action ? 9000 : 4500);
  }
  // Sheets sit in the browser's top layer, so a message has to live inside the one on top to be seen.
  function place() { var open = doc.querySelectorAll('dialog[open]'); (open.length ? open[open.length - 1] : doc.body).appendChild(toastEl); }
  // A form that saves and closes hands its message on, so “Saved”, Undo and any warning are not lost with it.
  function closed(d) { if (toastEl && d.contains(toastEl)) place(); leave(d); d.remove(); }
  function hideToast() { if (!toastEl) return; var t = toastEl; toastEl = null; t.classList.add('going'); t.inert = true; t.removeAttribute('role'); setTimeout(function () { t.remove(); }, 180); }
  // The sheet itself is gone at once. Only a picture of it slides away, so nothing has to wait for the movement.
  function leave(d) {
    if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var ghost = h('div', { class: 'ghost ' + d.className, 'aria-hidden': 'true' }), top = d.scrollTop;
    while (d.firstChild) ghost.appendChild(d.firstChild);
    ghost.querySelectorAll('[data-key],[id]').forEach(function (e) { e.removeAttribute('data-key'); e.removeAttribute('id'); });
    if (d.style.transform) ghost.style.setProperty('--from', d.style.transform);
    ghost.inert = true; doc.body.appendChild(ghost); ghost.scrollTop = top;
    setTimeout(function () { ghost.remove(); }, 260);
  }

  /* ---------- sheets ---------- */
  var live = []; // open sheets that redraw when the data changes

  function sheet(title, build, onclose) {
    var body = h('div', { class: 'sheet-body' }), head = h('h2', { id: 'sheet-' + Date.now() + live.length });
    var bar = h('div', { class: 'sheet-head' }, head, btn('Close', function () { d.close(); }, 'quiet'));
    var d = h('dialog', { class: 'pull', 'aria-labelledby': head.id }, bar, body);
    pullDown(d, bar);
    var entry = { draw: function () {
      var top = d.scrollTop, content = build(api);
      if (!content) { d.close(); return; }
      head.textContent = typeof title === 'function' ? title() : title;
      body.replaceChildren(); add(body, [content]); d.scrollTop = top;
    } };
    var api = { close: function () { d.close(); }, redraw: entry.draw };
    entry.close = api.close;
    d.addEventListener('close', function () { live = live.filter(function (x) { return x !== entry; }); closed(d); if (onclose) onclose(); refocus(); });
    doc.body.appendChild(d); live.push(entry); remember(); d.showModal(); entry.draw();
    return api;
  }
  // On a phone, a sheet can be pulled down by its top edge to close it. Forms cannot, so typing is never lost to a slip.
  function pullDown(d, bar) {
    var from = null, by = 0;
    bar.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' || e.target.closest('button')) return; from = e.clientY; by = 0; bar.setPointerCapture(e.pointerId); });
    bar.addEventListener('pointermove', function (e) { if (from === null) return; by = Math.max(0, e.clientY - from); d.classList.add('pulling'); d.style.transform = by ? 'translateY(' + by + 'px)' : ''; });
    function end(e) { if (from === null) return; from = null; d.classList.remove('pulling'); if (e.type === 'pointerup' && by > 90) d.close(); else d.style.transform = ''; }
    bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  }
  // Going to another page, or back, leaves an open sheet behind. A form stays, so what was typed is not lost.
  function closeSheets() { live.slice().reverse().forEach(function (x) { x.close(); }); }
  function redrawSheets() { live.slice().forEach(function (x) { x.draw(); }); }

  // Buttons are rebuilt on every change, so focus is handed back by name.
  var focusStack = [];
  function remember() { var a = doc.activeElement; focusStack.push(a && a.dataset ? a.dataset.key : null); }
  function refocus() {
    var key = focusStack.pop();
    if (!key) return;
    var el = doc.querySelector('[data-key="' + key + '"]');
    if (el) el.focus({ preventScroll: true });
  }

  function ask(o) {
    var d = h('dialog', { class: 'ask', 'aria-label': o.title },
      h('div', { class: 'sheet-body stack' }, h('h2', null, o.title), (Array.isArray(o.body) ? o.body : [o.body]).map(function (t) { return typeof t === 'string' ? h('p', null, t) : t; })),
      h('div', { class: 'sheet-foot' }, btn(o.no || 'Cancel', function () { d.close(); }), btn(o.yes, function () { d.close(); o.run(); }, o.danger ? 'danger' : 'primary')));
    d.addEventListener('close', function () { closed(d); refocus(); });
    doc.body.appendChild(d); remember(); d.showModal();
  }

  /* ---------- forms ---------- */
  var formCount = 0;

  /* spec: title, fields, submit label, check(values) → { fieldKey: 'message' } for anything wrong, onSubmit(values) once all is well,
     live(values) → text lines, onChange(key, values, set), remove: { label, run }.
     A field marked `more` waits under “More details”, so a form opens with only what it needs first. `more` on the spec names what is in there. */
  function form(spec) {
    var n = ++formCount, controls = {}, liveBox = spec.live ? h('div', { class: 'live', 'aria-live': 'polite' }) : null;
    var d, body = h('div', { class: 'sheet-body' }), rest = h('div', { class: 'rest' }), extra = null;

    spec.fields.forEach(function (f) {
      var into = f.more ? rest : body;
      if (f.type === 'live') { into.appendChild(liveBox); return; }
      if (f.type === 'node') { var box = h('div', { class: 'field' }, f.make()); controls[f.key] = { wrap: box, get: function () { return undefined; } }; into.appendChild(box); return; }
      if (f.type === 'note') { var note = h('p', { class: 'muted small field' }, f.label); controls[f.key] = { wrap: note, get: function () { return undefined; } }; into.appendChild(note); return; }
      into.appendChild(control(f).wrap);
    });
    if (liveBox && !liveBox.parentNode) body.appendChild(liveBox);
    if (rest.firstChild) { extra = h('details', { class: 'more extra' }, h('summary', null, h('span', null, 'More details', spec.more ? h('small', null, spec.more) : null)), rest); body.appendChild(extra); }

    function control(f) {
      var id = 'f' + n + '-' + f.key, helpId = id + '-help', errId = id + '-err', input, wrap;
      var err = h('p', { class: 'err', id: errId, hidden: true });
      var common = { id: id, name: f.key, 'aria-describedby': (f.help ? helpId + ' ' : '') + errId, placeholder: f.placeholder, autocomplete: 'off' };
      if (f.type === 'check') {
        input = h('input', { type: 'checkbox', id: id, checked: !!f.value });
        wrap = h('div', null, h('label', { class: 'check', for: id }, input, h('span', null, f.label)), f.help ? h('p', { class: 'help muted small', id: helpId }, f.help) : null);
      } else {
        if (f.type === 'textarea') input = h('textarea', Object.assign(common, { rows: f.rows || 3, maxlength: root.Store.LONGEST }));
        else if (f.type === 'select') {
          input = h('select', common);
          f.options.forEach(function (o) {
            if (o.options) input.appendChild(h('optgroup', { label: o.group }, o.options.map(function (p) { return h('option', { value: p.value }, p.label); })));
            else input.appendChild(h('option', { value: o.value }, o.label));
          });
        } else {
          var t = { money: 'text', percent: 'text', count: 'text' }[f.type] || f.type || 'text';
          input = h('input', Object.assign(common, { type: t, accept: f.accept, multiple: f.multiple, inputmode: { money: 'decimal', percent: 'decimal', count: 'numeric' }[f.type],
            autocapitalize: f.type === 'email' || f.type === 'url' ? 'none' : f.caps || null, maxlength: f.type === 'money' ? 18 : f.type === 'url' ? 2000 : /^(text|email|tel|search)$/.test(t) ? 500 : null }));
        }
        input.value = shown(f, f.value);
        wrap = h('div', { class: 'field' + (f.type === 'money' ? ' money' : '') }, h('label', { for: id }, f.label), input, f.help ? h('p', { class: 'help', id: helpId }, f.help) : null, err);
      }
      if (f.suggest) { input.setAttribute('list', id + '-list'); wrap.appendChild(h('datalist', { id: id + '-list' }, f.suggest.map(function (x) { return h('option', { value: x }); }))); }
      input.addEventListener('input', function () { setError(c, null); if (spec.onChange) spec.onChange(f.key, read().values, set); refresh(); });
      var c = controls[f.key] = { field: f, input: input, wrap: wrap, err: err, get: function () { return parse(f, input); } };
      return c;
    }
    function shown(f, v) {
      if (v === null || v === undefined) return '';
      if (f.type === 'money') return Calc.decimal(v);
      if (f.type === 'percent') return Calc.formatPercent(v).replace('%', '');
      return String(v);
    }
    function parse(f, input) {
      if (f.type === 'check') return { value: input.checked };
      if (f.type === 'file') return { value: Array.prototype.slice.call(input.files) };
      var v = input.value;
      if (f.type === 'money' || f.type === 'percent') {
        var r = f.type === 'money' ? Calc.parseMoney(v) : Calc.parsePercent(v);
        if (!r.ok) return { value: null, error: r.error };
        return f.required && r.value === null ? { value: null, error: 'Enter an amount.' } : { value: r.value };
      }
      if (f.type === 'count') {
        v = v.trim();
        if (v === '') return { value: null };
        return /^\d{1,5}$/.test(v) ? { value: Number(v) } : { value: null, error: 'Enter a whole number.' };
      }
      if (f.type === 'date') {
        if (input.validity && input.validity.badInput) return { value: null, error: 'Enter a full date.' };
        // On a computer, typing 27 for the year makes it the year 27.
        return v && (v < '2000' || v >= '2100') ? { value: null, error: 'Check the year. It needs four digits, like 2027.' } : { value: Calc.isDate(v) ? v : null };
      }
      if (f.type === 'select') return { value: v };
      v = v.trim();
      return f.required && !v ? { value: v, error: f.required === true ? 'This is needed.' : f.required } : { value: v };
    }
    function read() {
      var values = {}, errors = {};
      Object.keys(controls).forEach(function (k) {
        var r = controls[k].get();
        if (!r) return;
        values[k] = r.value;
        if (r.error && !controls[k].wrap.hidden) errors[k] = r.error;
      });
      return { values: values, errors: errors };
    }
    function set(key, value) { var c = controls[key]; if (c.field.type === 'check') c.input.checked = value; else c.input.value = shown(c.field, value); }
    function setError(c, text) { if (!c.err) return; c.err.textContent = text || ''; c.err.hidden = !text; if (text) c.input.setAttribute('aria-invalid', 'true'); else c.input.removeAttribute('aria-invalid'); }
    function refresh() {
      var values = read().values;
      spec.fields.forEach(function (f) { if (f.show && controls[f.key]) controls[f.key].wrap.hidden = !f.show(values); if (f.relabel) controls[f.key].wrap.querySelector('label').textContent = f.relabel(values); });
      if (liveBox) {
        var lines = spec.live(values) || [];
        liveBox.replaceChildren(); add(liveBox, lines.map(function (t) { return h('p', null, t); })); liveBox.hidden = !lines.length;
      }
    }
    function submit(ev) {
      ev.preventDefault();
      var r = read(), errors = r.errors;
      if (spec.check) errors = Object.assign({}, spec.check(r.values), errors);
      if (!Object.keys(errors).length) spec.onSubmit(r.values);
      var first = null;
      Object.keys(controls).forEach(function (k) { if (controls[k].input) { setError(controls[k], errors[k]); if (errors[k] && !first) first = controls[k]; } });
      // Nothing can be wrong out of sight.
      if (first) { if (extra && extra.contains(first.wrap)) extra.open = true; first.input.focus(); first.wrap.scrollIntoView({ block: 'center' }); return; }
      d.close();
    }

    var title = h('h2', { id: 'form-' + n }, spec.title);
    d = h('dialog', { 'aria-labelledby': 'form-' + n }, h('form', { novalidate: true, onsubmit: submit }, h('div', { class: 'sheet-head' }, title, btn('Cancel', function () { d.close(); }, 'quiet')), body,
      h('div', { class: 'sheet-foot' }, spec.remove ? btn(spec.remove.label || 'Delete', function () { spec.remove.run(function () { d.close(); }); }, 'danger') : null, h('button', { type: 'submit', class: 'btn primary' }, spec.submit || 'Save'))));
    d.addEventListener('close', function () { closed(d); refocus(); });
    // The Escape key and the back gesture are easy to hit by accident, so they ask before typing is thrown away. Cancel does not.
    d.addEventListener('cancel', function (e) {
      if (e.target !== d || JSON.stringify(read().values) === before) return;
      e.preventDefault(); ask({ title: 'Leave without saving?', body: 'What you changed here has not been saved.', no: 'Keep editing', yes: 'Leave', run: function () { d.close(); } });
    });
    doc.body.appendChild(d); refresh(); var before = JSON.stringify(read().values); remember(); d.showModal();
    // Leave the keyboard down when editing; bring it up when there is something new to type.
    if (spec.focus && controls[spec.focus]) controls[spec.focus].input.focus(); else { title.tabIndex = -1; title.focus(); title.style.outline = 'none'; }
  }

  /* ---------- files ---------- */
  function isTouch() { return root.matchMedia('(pointer: coarse)').matches; }

  // On phones the share sheet is the dependable way to save a file. Elsewhere it is an ordinary download.
  function saveFile(name, type, text) {
    var file = null;
    try { file = new File([text], name, { type: type }); } catch (e) { /* very old browser */ }
    if (file && isTouch() && root.navigator.canShare && root.navigator.canShare({ files: [file] })) {
      return root.navigator.share({ files: [file] }).then(function () { return 'shared'; }, function (e) {
        if (e && e.name === 'AbortError') return 'cancelled';
        return download();
      });
    }
    return Promise.resolve(download());
    function download() {
      var url = URL.createObjectURL(new Blob([text], { type: type }));
      var a = h('a', { href: url, download: name, hidden: true });
      doc.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      return 'downloaded';
    }
  }

  root.UI = { h: h, add: add, svg: svg, icon: icon, btn: btn, toast: toast, hideToast: hideToast, sheet: sheet, closeSheets: closeSheets, redrawSheets: redrawSheets, ask: ask, form: form, saveFile: saveFile, isTouch: isTouch };
})(window);
