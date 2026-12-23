/* photos.js — mood board pictures, receipts and vendor papers. They are too big for the plan's own storage, so they get a small
   database on this device. Copies are also held in memory so a backup can be made in a single tap. */
(function (root) {
  'use strict';
  var NAME = 'wedding-planner-photos', cache = {}, db = null;

  function open() {
    if (db) return Promise.resolve(db);
    return new Promise(function (yes, no) {
      if (!root.indexedDB) return no(new Error('none'));
      var r = root.indexedDB.open(NAME, 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('photos'); };
      r.onsuccess = function () { db = r.result; db.onversionchange = function () { db.close(); db = null; }; yes(db); };
      r.onerror = function () { no(r.error); };
    });
  }
  function write(fn) {
    return open().then(function (d) {
      return new Promise(function (yes, no) {
        var t = d.transaction('photos', 'readwrite');
        fn(t.objectStore('photos')); t.oncomplete = function () { yes(); }; t.onerror = t.onabort = function () { no(t.error); };
      });
    });
  }
  function load() {
    return open().then(function (d) {
      return new Promise(function (yes, no) {
        var c = d.transaction('photos').objectStore('photos').openCursor();
        c.onsuccess = function () { var x = c.result; if (!x) return yes(); cache[x.key] = x.value; x.continue(); };
        c.onerror = function () { no(c.error); };
      });
    });
  }
  function putAll(map) { return write(function (s) { Object.keys(map).forEach(function (k) { s.put(map[k], k); }); }).then(function () { Object.assign(cache, map); }); }
  // Deleting an idea leaves its photo until the next start, so Undo can bring it back.
  function tidy(keep) {
    var gone = Object.keys(cache).filter(function (k) { return keep.indexOf(k) < 0; });
    if (!gone.length) return Promise.resolve();
    return write(function (s) { gone.forEach(function (k) { s.delete(k); }); }).then(function () { gone.forEach(function (k) { delete cache[k]; }); });
  }
  function clear() { return write(function (s) { s.clear(); }).then(function () { cache = {}; }); }

  // Shrinks a camera photo to about 1200 pixels, or a little larger for papers that have to stay readable.
  // Redrawing it also drops hidden details such as where it was taken.
  function shrink(file, longest) {
    return new Promise(function (yes, no) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, (longest || 1200) / Math.max(img.naturalWidth, img.naturalHeight)), c = root.document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        var out = c.toDataURL('image/jpeg', 0.8);
        if (/^data:image\/jpeg;base64,.{100}/.test(out)) yes(out); else no(new Error('unreadable'));
      };
      img.onerror = function () { URL.revokeObjectURL(url); no(new Error('unreadable')); };
      img.src = url;
    });
  }

  root.Photos = {
    load: load, putAll: putAll, tidy: tidy, clear: clear, shrink: shrink,
    get: function (id) { return cache[id] || null; }, all: function () { return cache; },
    bytes: function (ids) { return ids.reduce(function (n, id) { return n + (cache[id] ? Math.round(cache[id].length * 0.75) : 0); }, 0); }
  };
})(window);
