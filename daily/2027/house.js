/* The forecast for 2027 (peterxing.com/2027), after look.js and page.js. Until the film plays, its house is the menu: every window starts it at that month, and so do the
   rooms and the words further down. The marks beside the forecasts, any odds that have moved since the film was made and Peter's score come from the site's own data
   (daily/data), which the daily runs keep, so this page gets marked as the year goes on; what's in the page is how things stood on 27 December 2026. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var v = $('v'), doors = $('doors'), film = $('film'), note = $('filmNote');
  var all = function (q) { return Array.prototype.slice.call(document.querySelectorAll(q)); };

  // ---------------------------------------------------------------- the film
  function menu(on) { doors.hidden = !on; v.controls = !on; }
  function play(t) {
    menu(false);
    var p = v.play(); // in the tap itself, or a phone won't allow the sound
    if (p) p.catch(function () { /* its own controls are there */ });
    if (t == null) return;
    if (v.readyState >= 1) v.currentTime = t;
    else v.addEventListener('loadedmetadata', function () { v.currentTime = t; }, { once: true });
  }
  if (!/(^|\.)(peterxing\.com|github\.io)$/.test(location.hostname)) v.src = 'daily/2027/video.mp4'; // a copy of the site on somebody's desk
  menu(true);
  doors.addEventListener('click', function (e) {
    var b = e.target.closest('[data-t]');
    play(b ? Number(b.dataset.t) : null);
    v.focus({ preventScroll: true });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.rp, .tr button');
    if (!b) return;
    play(Number(b.dataset.t));
    film.scrollIntoView({ block: 'center' });
    v.focus({ preventScroll: true });
  });
  v.addEventListener('ended', function () {
    if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
    v.load(); menu(true); show(-1);
  });
  v.addEventListener('playing', function () { note.hidden = true; });
  v.addEventListener('error', function () { note.hidden = false; doors.hidden = true; }); // no film, so nothing to press: the note takes the button's place

  // the room that's on
  var rooms = all('.room, .eve').map(function (r) { return { el: r, t: Number(r.querySelector('.rp').dataset.t) }; }), last = -1;
  function show(i) {
    if (i === last) return;
    if (rooms[last]) rooms[last].el.classList.remove('on');
    if (rooms[i]) rooms[i].el.classList.add('on');
    last = i;
  }
  v.addEventListener('timeupdate', function () {
    var i = -1;
    rooms.forEach(function (r, k) { if (v.currentTime >= r.t) i = k; });
    show(v.currentTime > 144 && v.currentTime < 153 ? -1 : i); // the whole house is on then
  });

  // ---------------------------------------------------------------- the marks
  var WORDS = { right: 'Judged right', partly: 'Partly right', wrong: 'Judged wrong', open: 'Not settled yet', pending: 'Awaiting a verdict' };
  var NUMBERS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  var data = function (name) {
    return fetch('daily/data/' + name + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  };
  var month = function () { // in Sydney, where the forecasts fall due
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Sydney', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7);
  };
  function mark(li, verdict, due) {
    var box = li.querySelector('div'), m = box.querySelector('.mk');
    if (!WORDS[verdict]) return;
    if (!m) { m = document.createElement('span'); box.append(m); }
    m.className = 'mk ' + verdict;
    m.textContent = verdict === 'right' && due && due >= month() ? 'Came true early' : WORDS[verdict];
  }
  function odds(li, now) {
    var od = li.querySelector('.od'), then = Number(li.dataset.odds);
    if (!od || !then || !(now > 0) || Math.abs(now - then) < 3) return;
    var n = document.createElement('span');
    n.className = 'now'; n.textContent = 'now ' + Math.round(now) + '%';
    od.append(n);
  }
  var by = function (list, id) { return (list || []).filter(function (x) { return x.id === id; })[0]; };

  Promise.all([data('scorecard'), data('predictions'), data('forecasters'), data('markets')]).then(function (d) {
    var due = (d[0] || {}).due, count = { right: 0, partly: 0, wrong: 0 };
    all('[data-f]').forEach(function (li) {
      var f = by((d[1] || {}).items, li.dataset.f), j = by(due, li.dataset.f), when = f && f.m ? (f.mYear || f.year) + '-' + ('0' + f.m).slice(-2) : null;
      if (j) mark(li, j.verdict || 'pending', when);
      else if (f) odds(li, f.prob);
    });
    all('[data-p]').forEach(function (li) {
      var x = by((d[2] || {}).items, li.dataset.p);
      if (x && (x.verdict || x.state === 'due')) mark(li, x.verdict || 'pending', x.until || x.by);
    });
    all('[data-m]').forEach(function (li) {
      var x = by((d[3] || {}).items, li.dataset.m);
      if (!x) return;
      if (x.result === 'yes' || x.result === 'no') mark(li, x.result === 'yes' ? 'right' : 'wrong', x.by);
      else odds(li, x.prob * 100);
    });
    (due || []).forEach(function (j) { if (j.verdict in count) count[j.verdict]++; });
    var say = function (k) { return NUMBERS[count[k]] || String(count[k]); };
    if (count.right) $('score').textContent = say('right') + ' right, ' + say('partly') + ' partly right, ' + say('wrong') + ' wrong';
  });
})();
