/* scenes.js — the two rings, the wire numerals, the small progress rings, and the cutscenes.
   Nothing here reads or changes the plan. If a scene fails or is skipped, the planner is already drawn underneath. */
(function (root) {
  'use strict';
  var UI = root.UI, h = UI.h, svg = UI.svg, doc = root.document, page = doc.documentElement;
  var LOOK = 'wedding-planner:look', count = 0;

  /* ---------- what this device remembers about the scenes ---------- */

  function look() { try { return JSON.parse(root.localStorage.getItem(LOOK)) || {}; } catch (e) { return {}; } }
  function keep(change) { var l = look(); change(l); try { root.localStorage.setItem(LOOK, JSON.stringify(l)); } catch (e) { /* only a preference */ } }
  function still() { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function on() { return look().opening !== 'off'; }

  /* ---------- drawings ---------- */

  function metal(box) {
    var id = 'metal' + (++count);
    var g = svg('linearGradient', { id: id, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: box[0], y2: box[1] },
      svg('stop', { offset: '0', class: 'm1' }), svg('stop', { offset: '.38', class: 'm2' }), svg('stop', { offset: '.62', class: 'm1' }), svg('stop', { offset: '1', class: 'm2' }));
    return { def: g, url: 'url(#' + id + ')' };
  }

  // Each numeral is one unbroken line, like a bent wire: [width, path] on a 100-unit height.
  var DIGIT = {
    0: [56, 'M28 4C43 4 53 23 53 50S43 96 28 96 3 77 3 50 13 4 28 4z'],
    1: [30, 'M4 20L24 4V96'],
    2: [57, 'M6 28A24 24 0 1 1 48.5 43.3L5 96H54'],
    3: [56, 'M7.500 17A21.800 21.800 0 1 1 28 47.500H24H28A24.300 24.300 0 1 1 4.500 78'],
    4: [60, 'M44 96V4L4 70H57'],
    5: [57, 'M49 4H15L10.500 46A27 27 0 1 1 4 80'],
    6: [58, 'M43 4C22 26 2 48 2 69A27 27 0 1 0 56 69A27 27 0 0 0 5.500 57'],
    7: [55, 'M4 4H52L20 96'],
    8: [56, 'M28 47A21.500 21.500 0 1 1 28.100 47A24.500 24.500 0 1 1 27.900 47'],
    9: [58, 'M15 96C36 74 56 52 56 31A27 27 0 1 0 2 31A27 27 0 0 0 52.500 43']
  };
  function wire(text) {
    var x = 3, m = metal([64, 100]), parts = String(text).split('').map(function (c) {
      var d = DIGIT[c], g = svg('g', { transform: 'translate(' + x + ' 0)' }, svg('path', { d: d[1], pathLength: 1, stroke: m.url })); x += d[0] + 13; return g;
    });
    return svg('svg', { class: 'wire', viewBox: '0 0 ' + (x - 10) + ' 100', 'aria-hidden': 'true' }, svg('defs', null, m.def), parts);
  }

  // Two rings, linked: at each crossing one passes behind the other.
  var A = 'M88 138A58 58 0 0 0 88 22A58 58 0 0 0 88 138', B = 'M152 138A58 58 0 0 0 152 22A58 58 0 0 0 152 138';
  function rings(cls) {
    var n = ++count, m = metal([240, 160]);
    function mask(id, d) { return svg('mask', { id: id, maskUnits: 'userSpaceOnUse', x: -20, y: -20, width: 280, height: 200 }, svg('rect', { x: -20, y: -20, width: 280, height: 200, fill: '#fff' }), svg('path', { d: d, fill: 'none', stroke: '#000', class: 'gap' })); }
    return svg('svg', { class: 'rings ' + (cls || ''), viewBox: '0 0 240 160', 'aria-hidden': 'true' },
      svg('defs', null, m.def, mask('ma' + n, 'M132.160 134.500A58 58 0 0 0 109.580 119.560'), mask('mb' + n, 'M107.840 25.500A58 58 0 0 1 130.420 40.440')),
      svg('g', { mask: 'url(#ma' + n + ')' }, svg('path', { class: 'ring a', d: A, pathLength: 1, stroke: m.url }), svg('path', { class: 'glint', d: A, pathLength: 1 })),
      svg('g', { mask: 'url(#mb' + n + ')' }, svg('path', { class: 'ring b', d: B, pathLength: 1, stroke: m.url }), svg('path', { class: 'glint late', d: B, pathLength: 1 })));
  }

  // A small ring that fills as something gets done. The number and words beside it carry the meaning.
  function meter(done, total, text) {
    var part = total > 0 ? Math.max(0, Math.min(1, done / total)) : 0;
    return h('span', { class: 'meter' + (part === 1 ? ' full' : ''), 'aria-hidden': 'true' },
      svg('svg', { viewBox: '0 0 72 72' }, svg('circle', { cx: 36, cy: 36, r: 32, class: 'track' }), part ? svg('circle', { cx: 36, cy: 36, r: 32, class: 'fill', pathLength: 100, 'stroke-dasharray': (part * 100).toFixed(2) + ' 101', transform: 'rotate(-90 36 36)' }) : null),
      text === null || text === undefined ? null : h('b', { class: 'display' }, String(text)));
  }

  // A round table from above, one dot for each seat.
  function table(taken, seats) {
    var n = Math.min(Math.max(seats || taken, 1), 24), dots = [];
    for (var i = 0; i < n; i++) { var t = i / n * Math.PI * 2 - Math.PI / 2; dots.push(svg('circle', { cx: (36 + 29 * Math.cos(t)).toFixed(2), cy: (36 + 29 * Math.sin(t)).toFixed(2), r: n > 14 ? 2.6 : 3.8, class: i < taken ? 'taken' : 'free' })); }
    return svg('svg', { class: 'roundtable', viewBox: '0 0 72 72', 'aria-hidden': 'true' }, svg('circle', { cx: 36, cy: 36, r: 19, class: 'top' }), dots);
  }

  /* ---------- the stage ---------- */

  var current = null;
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(v) { return v < .5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  function between(t, a, b) { return clamp((t - a) / (b - a)); }

  // Puts a full-screen scene over the planner. frame(ms) draws it; it leaves by itself after `length`, or as soon as it is tapped.
  function stage(cls, label, nodes, length, frame, skip) {
    if (current) current.end();
    var el = h('div', { class: 'scene ' + cls, role: 'group', 'aria-label': label }, nodes, skip === false ? null : h('button', { type: 'button', class: 'skip-scene' }, 'Skip'));
    var started = null, leaving = null, over = false, main = doc.getElementById('main'), nav = doc.getElementById('nav');
    var run = { el: el, leave: function () { if (leaving === null) leaving = -1; }, end: end };
    function end() {
      if (over) return; over = true; clearTimeout(guard);
      el.remove(); main.inert = nav.inert = false; page.classList.remove('scene-on', 'scene-open'); if (current === run) current = null;
      if (run.done) run.done();
    }
    function tick(now) {
      if (over) return;
      if (started === null) started = now;
      var t = now - started;
      try { if (frame) frame(t); } catch (e) { return end(); }
      if (leaving === null && length && t >= length) leaving = -1;
      if (leaving === -1) { leaving = now; page.classList.add('scene-open'); el.classList.add('leaving'); }
      if (leaving !== null) {
        // The way out: an opening that starts between the two rings and widens until the planner fills the screen.
        var p = clamp((now - leaving) / 850), r = ease(p) * Math.hypot(root.innerWidth, root.innerHeight), y = run.eye || .42;
        var hole = 'radial-gradient(circle at 50% ' + y * 100 + '%, transparent ' + r + 'px, #000 ' + (r + 1.5) + 'px)';
        el.style.webkitMaskImage = hole; el.style.maskImage = hole;
        if (p === 1) return end();
      }
      root.requestAnimationFrame(tick);
    }
    if (skip !== false) el.addEventListener('click', run.leave);
    // Animation frames stop in a hidden tab, so a timer makes sure the planner is never left covered.
    var guard = length ? setTimeout(end, length + 4000) : null;
    current = run; main.inert = nav.inert = true; page.classList.add('scene-on'); doc.body.appendChild(el); page.classList.remove('curtain');
    root.requestAnimationFrame(tick);
    return run;
  }
  doc.addEventListener('keydown', function (e) { if (current && current.el.querySelector('.skip-scene') && (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); current.leave(); } });

  function words(o) { return h('div', { class: 'scene-words' }, o.top ? h('p', { class: 'scene-title display' }, o.top) : null, o.sub ? h('p', { class: 'scene-sub' }, o.sub) : null); }

  // The full opening: one line crosses the screen, loops twice, and what is left is a pair of rings.
  function full(o) {
    var art = rings(), stroke = art.querySelector('.a').getAttribute('stroke');
    function line(x1, x2) { return svg('path', { class: 'ring', d: 'M' + x1 + ' 138H' + x2, stroke: stroke }); }
    var left = line(0, 0), mid = line(88, 152), right = line(0, 0); [left, mid, right].forEach(function (x) { art.appendChild(x); });
    var text = words(o), run = stage('opening', 'Opening', [art, text], 4700, frame);
    var tail = root.innerWidth / 2 / (art.getBoundingClientRect().width / 240 || 1) + 40, round = 2 * Math.PI * 58, parts = [tail, round, 64, round, tail], all = parts.reduce(function (x, y) { return x + y; }, 0);
    function frame(t) {
      var d = (1 - Math.cos(Math.PI * clamp(t / 2500))) / 2 * all, gone = ease(between(t, 1500, 2600)), s = [];
      parts.forEach(function (n) { s.push(clamp(d / n)); d = Math.max(0, d - n); });
      left.setAttribute('d', 'M' + (88 - tail * (1 - gone)) + ' 138H' + Math.max(88 - tail * (1 - gone), 88 - tail * (1 - s[0])));
      mid.setAttribute('d', 'M88 138H' + (88 + 64 * s[2])); mid.style.opacity = 1 - between(t, 2000, 2500);
      right.setAttribute('d', 'M' + (152 + tail * gone) + ' 138H' + Math.max(152 + tail * gone, 152 + tail * s[4]));
      left.style.opacity = s[0] > 0 && gone < 1 ? 1 : 0; right.style.opacity = s[4] > 0 && gone < 1 ? 1 : 0; if (!s[2]) mid.style.opacity = 0;
      both(art, s[1], s[3]);
      art.classList.toggle('lit', t > 2500); text.classList.toggle('show', t > 2450);
    }
    return run;
  }
  function draw(p, v) { p.style.strokeDasharray = v >= 1 ? 'none' : v + ' 2'; p.style.opacity = v > 0 ? 1 : 0; }
  // The first ring stays whole until the second one crosses over it.
  function both(art, a, b) { draw(art.querySelector('.a'), a); draw(art.querySelector('.b'), b); art.querySelector('mask .gap').style.opacity = clamp((b - .86) / .05); }

  // Every later start: the same rings, drawn in under a second.
  function short() {
    var art = rings();
    return stage('opening', 'Opening', art, 900, function (t) { both(art, ease(between(t, 0, 700)), ease(between(t, 120, 820))); art.classList.toggle('lit', t > 500); });
  }

  // The countdown takes the whole screen for a moment: when the date is first set, and as the day comes close.
  function counted(o) {
    var art = rings('small'), num = o.days ? wire(o.days) : h('p', { class: 'scene-today display' }, 'Today'), text = words({ sub: o.date }), unit = h('p', { class: 'scene-unit' }, o.days ? (o.days === 1 ? 'day to go' : 'days to go') : 'is the day');
    var run = stage('counted', o.days ? o.days + ' ' + unit.textContent : 'Today is the day', [o.names ? h('p', { class: 'scene-names display' }, o.names) : null, art, h('div', { class: 'scene-count' }, num, unit), text], 4200,
      function (t) { art.classList.toggle('lit', t > 600); text.classList.toggle('show', t > 1500); });
    run.eye = .5; return run;
  }

  /* ---------- the gift note ---------- */

  function envelope(to, done) {
    if (still() || !root.Element.prototype.animate) { page.classList.remove('curtain'); return done(); }
    var flap = h('i', { class: 'env-flap' }), seal = h('i', { class: 'env-seal' }, rings()), letter = h('i', { class: 'env-letter' }), env = h('div', { class: 'env', 'aria-hidden': 'true' }, h('i', { class: 'env-back' }), letter, h('i', { class: 'env-front' }), flap, seal);
    var open = h('button', { type: 'button', class: 'btn light', 'data-key': 'open-note' }, 'Open'), box = h('div', { class: 'env-box' }, env), name = h('p', { class: 'scene-title display' }, to ? 'For ' + to : 'A note for you'), busy = false;
    var run = stage('sealed', to ? 'A note for ' + to : 'A note for you', [name, box, open], 0, null, false);
    run.done = done;
    function move(el, frames, ms, wait, easing) { return el.animate(frames, { duration: ms, delay: wait || 0, easing: easing || 'cubic-bezier(.3,.7,.2,1)', fill: 'both' }).finished; }
    function go() {
      if (busy) return; busy = true;
      move(open, [{ opacity: 1 }, { opacity: 0 }], 250); move(name, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], 400, 200);
      move(seal, [{ opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.12)', offset: .4 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.7)' }], 520);
      move(flap, [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(180deg)' }], 900, 380, 'cubic-bezier(.45,0,.2,1)').then(function () { flap.classList.add('behind'); return move(letter, [{ transform: 'translateY(0)' }, { transform: 'translateY(-74%)' }], 950, 40); })
        .then(function () { letter.classList.add('front'); page.classList.add('scene-open'); move(env, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(60px) scale(1.5)', opacity: 0 }], 700); return move(run.el, [{ opacity: 1 }, { opacity: 0 }], 650, 150); })
        .then(run.end, run.end);
      setTimeout(run.end, 5000);
    }
    open.addEventListener('click', go); env.addEventListener('click', go); open.focus({ preventScroll: true });
    return run;
  }

  /* ---------- when each one plays ---------- */

  var BANDS = [0, 1, 7, 14, 30, 50, 100, 200];
  function band(days) { return days < 0 ? null : BANDS.filter(function (b) { return days <= b; })[0]; }
  function mark(plan) { var b = plan.days === null ? null : band(plan.days); if (b !== null && b !== undefined) keep(function (l) { l.band = plan.iso + '/' + b; }); }

  root.Scenes = {
    wire: wire, rings: rings, meter: meter, table: table, envelope: envelope, on: on, band: band,
    set: function (v) { keep(function (l) { l.opening = v ? 'on' : 'off'; }); },
    forget: function () { keep(function (l) { delete l.band; delete l.seen; }); },
    playing: function () { return !!current; },
    // plan: { days, iso, date, names, month }
    start: function (plan, quiet) {
      if (quiet) { page.classList.remove('curtain'); return null; } // a gift note is open: the opening waits for its button
      var first = !look().seen, b = plan.days === null ? null : band(plan.days), opened = false;
      try { opened = !!root.sessionStorage.getItem('wedding-planner:opened'); root.sessionStorage.setItem('wedding-planner:opened', '1'); } catch (e) { /* play it */ }
      if (opened || still() || !on()) { page.classList.remove('curtain'); return null; }
      keep(function (l) { l.seen = true; });
      if (first) { mark(plan); return full({ top: plan.names || plan.month, sub: plan.names ? plan.date || plan.month : 'A quiet place to plan it' }); }
      if (b !== null && b !== undefined && look().band !== plan.iso + '/' + b) { mark(plan); return counted(plan); }
      return short();
    },
    play: function (plan) { return still() ? null : full({ top: plan.names || plan.month, sub: plan.names ? plan.date || plan.month : 'A quiet place to plan it' }); },
    dated: function (plan) { mark(plan); return still() || !on() || plan.days === null || plan.days < 0 ? null : counted(plan); }
  };
})(window);
