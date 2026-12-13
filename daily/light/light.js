/* peterxing.com/light-geometry: Light Geometry full screen, with its own words, its preprint and the "Solved" section's numbers.
   ?view=<section> opens the app at one of its sections (elements, particles, gravity, matter, energy). The words and numbers come
   from daily/data/problems.json, which the daily site sync refreshes (engine\build\problems.py in the production project); the
   page's own copy is the fallback. The share button opens the browser's share sheet, or copies the page's address. */
(function () {
  var APP = 'https://light-geometry.peterxing.chatgpt.site/';
  var frame = document.getElementById('lgFrame');
  var view = new URLSearchParams(location.search).get('view');
  if (frame && view && /^[a-z]{3,20}$/.test(view) && view !== 'elements') frame.src = APP + '?view=' + view;
  var $ = function (id) { return document.getElementById(id); };
  var set = function (id, text) { var el = $(id); if (el && text) el.textContent = text; };
  var n = function (x) { return Number(x || 0).toLocaleString('en-AU'); };
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  if (!window.fetch) return;
  fetch('daily/data/problems.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d) return;
    var L = d.light || {};
    set('lgLede', L.lede);
    set('lgCaveat', L.caveat);
    if (L.description) set('lgWordsText', L.description);
    if (L.frameable === false && frame) {
      var open = document.createElement('a');
      open.href = APP; open.target = '_blank'; open.rel = 'noopener';
      open.textContent = 'Open Light Geometry in its own tab \u2197';
      open.setAttribute('style', 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);padding:1rem 1.4rem;border-radius:999px;background:#ff5a1f;color:#0b0b0c;font-weight:700;text-decoration:none');
      frame.parentNode.replaceChild(open, frame);
    }
    var p = L.paper;
    if (p && p.url && p.title) {
      var box = $('lgPaper');
      var date = /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? Number(p.date.slice(8)) + ' ' + MONTHS[Number(p.date.slice(5, 7)) - 1] + ' ' + p.date.slice(0, 4) : '';
      var a = document.createElement('a');
      a.href = p.url; a.target = '_blank'; a.rel = 'noopener';
      var b = document.createElement('b'); b.textContent = p.title; a.append(b, ' \u2197');
      box.replaceChildren('The preprint: ', a, ', ' + ((p.creators || []).join(', ') || 'Anonymous') + ', on Zenodo' + (date ? ', ' + date : '') +
        (p.license === 'cc-by-4.0' ? ' (CC BY 4.0)' : '') + (p.latest && p.latest.url ? '. A newer version is out: ' : '.'));
      if (p.latest && p.latest.url) {
        var l = document.createElement('a'); l.href = p.latest.url; l.target = '_blank'; l.rel = 'noopener'; l.textContent = 'read it \u2197';
        box.append(l, '.');
      }
    }
    var t = d.totals || {};
    if (t.problems) {
      set('lgSolvedT', n(t.solved) + ' of ' + n(t.problems) + ' solved');
      set('lgSolvedS', 'On the famous lists of maths and physics, with ' + n(t.claimed) + ' more claimed and being checked. See every problem and its status.');
    }
    var mil = (d.lists || []).filter(function (x) { return x.id === 'millennium'; })[0];
    if (mil && mil.problems) {
      var ai = mil.problems.filter(function (x) { return x.status === 'claimed' && x.ai; });
      set('lgMilT', ai.length + ' of ' + mil.count + ' with AI proofs');
      set('lgMilS', 'Millennium Prize Problems with AI-made proofs being checked' + (ai.length ? ': ' + ai.map(function (x) { return x.name.replace(/^The /, 'the '); }).join(' and ') : '') + '.');
    }
    if (d.ai && d.ai.count) {
      set('lgAiT', n(d.ai.count) + ' since July');
      set('lgAiS', 'Mathematical discoveries made with AI since July 2026, month by month, as Wikipedia lists them.');
    }
  }).catch(function () {});
})();
(function () {
  var url = 'https://peterxing.com/light-geometry';
  var b = document.getElementById('shareBtn'), msg = document.getElementById('shareMsg');
  var canShare = !!navigator.share, canCopy = !!(navigator.clipboard && window.isSecureContext);
  if (!b || !(canShare || canCopy)) return;
  b.textContent = canShare ? 'Share\u2026' : 'Copy link';
  b.hidden = false;
  b.addEventListener('click', function () {
    if (canShare) {
      navigator.share({
        title: 'Light Geometry',
        text: 'Explore Light Geometry, a periodic table of Hopf fields, beside the great problems of maths and physics AI is solving now.',
        url: url
      }).catch(function () {});
      return;
    }
    navigator.clipboard.writeText(url).then(function () {
      msg.textContent = 'Link copied: ' + url;
      setTimeout(function () { msg.textContent = ''; }, 4000);
    }, function () {
      msg.textContent = 'Couldn\u2019t copy. The link is ' + url;
    });
  });
})();
