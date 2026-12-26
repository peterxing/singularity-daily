/* The standalone pages' small jobs, after look.js. On a lab's page (body[data-lab]: "light", "chiral-lattice", "de-sitter-lab",
   "ruliad-lab", "shape-of-now", "afterlight" or "hypothesis-atlas") it fills in the lab's words, its paper (or what it rests on instead)
   and the "Solved" section's numbers from daily/data/problems.json, which the daily site sync refreshes (engine\build\problems.py in the
   production project); the words in the page are the fallback. Light Geometry also opens at one of its sections with ?view=<section>, the
   others at #<view> (The Shape of Now has no such addresses; the Hypothesis Atlas's are its studies' numbers, #01 and on). Singularity:
   Navigate the Future's page quotes the game's own words from daily/data/game.json, which the show's daily game check
   (engine\build\game.py) refreshes from the live game. The share button opens the browser's share sheet, or copies the page's address. */
(function () {
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var $ = function (id) { return document.getElementById(id); };
  var n = function (x) { return Number(x || 0).toLocaleString('en-AU'); };
  var day = function (iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? Number(iso.slice(8)) + '\u00a0' + MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4) : ''; };
  var link = function (href, text) {
    var a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    return a;
  };

  function lab(id) {
    var frame = $('labFrame'), app = frame && frame.src;
    if (frame) {
      var view = new URLSearchParams(location.search).get('view') || '', hash = location.hash.slice(1);
      if (id === 'light' && /^[a-z]{3,20}$/.test(view) && view !== 'elements') frame.src = app + '?view=' + view;
      else if (id !== 'light' && /^([a-z]{3,20}|\d{2,4})$/.test(hash) && !$(hash)) frame.src = app + '#' + hash;
    }
    var set = function (el, text) { if ($(el) && text) $(el).textContent = window.sdCurl(text); };
    fetch('daily/data/problems.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      if (!d) return;
      var L = id === 'light' ? d.light : (d.labs || []).filter(function (x) { return x.id === id; })[0];
      if (L) {
        set('labLede', L.lede);
        set('labCaveat', L.caveat);
        set('labWords', L.description);
        if (L.frameable === false && frame) {
          var open = link(app, 'Open ' + (/ Lab$/.test(L.name) ? 'the ' : '') + L.name + ' in its own tab \u2197');
          open.className = 'btn btn-primary open';
          frame.parentNode.replaceChild(open, frame);
        }
        var p = L.paper, box = $('labPaper');
        if (p && p.url && p.title && box) {
          box.replaceChildren('The ' + (p.kind || 'paper') + ': ', link(p.url, p.title + ' \u2197'),
            ', ' + (L.atlas ? '' : (p.by || (p.creators || []).join(', ') || 'Anonymous') + ', ') + (p.where || 'Zenodo') + ', ' + (day(p.date) || p.date) + (p.license === 'cc-by-4.0' ? ' (CC BY 4.0)' : '') + '.');
          if (p.latest && p.latest.url) box.append(' A newer version is out: ', link(p.latest.url, 'read it \u2197'), '.');
          else if (p.version > 1) box.append(' Revised ' + day(p.revised) + ' (version ' + p.version + ').');
          (L.also || []).forEach(function (c) {
            box.append(document.createElement('br'), 'The ' + (c.kind || 'paper') + ': ', link(c.url, c.title + ' \u2197'), ', ' + c.by + ', ' + c.where + ', ' + (day(c.date) || c.date) + '.');
          });
        }
        if (L.atlas) {
          set('atlasT', 'All ' + n(L.atlas.count) + ' on one map');
          set('atlasS', 'Each one as the curves its model draws. Today it opens on: ' + L.atlas.today.question);
        }
      }
      var t = d.totals || {}, mil = (d.lists || []).filter(function (x) { return x.id === 'millennium'; })[0];
      if (t.problems) {
        set('solvedT', n(t.solved) + ' of ' + n(t.problems) + ' solved');
        set('solvedS', 'On the famous lists of maths and physics, with ' + n(t.claimed) + ' more claimed and being checked. See every problem and its status.');
      }
      if (mil && mil.problems) {
        var ai = mil.problems.filter(function (x) { return x.status === 'claimed' && x.ai; }).map(function (x) { return x.name.replace(/^The /, 'the '); });
        set('milT', ai.length + ' of ' + mil.count + ' with AI proofs');
        if (ai.length) set('milS', 'Millennium Prize Problems with AI-made proofs being checked: ' + (ai.length > 1 ? ai.slice(0, -1).join(', ') + ' and ' + ai[ai.length - 1] : ai[0]) + '.');
      }
      if (d.ai && d.ai.count) {
        set('aiT', n(d.ai.count) + ' since July');
        set('aiS', 'Mathematical discoveries made with AI since July 2026, month by month, as Wikipedia lists them.');
      }
    }).catch(function () {});
  }

  function gameWords() {
    var said = $('gameWordsText'), tag = $('gameTagline');
    if (!said) return;
    fetch('daily/data/game.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (g) {
      if (!g || !(g.premise || g.tagline)) return;
      said.textContent = window.sdCurl(g.premise || g.tagline);
      tag.textContent = g.premise && g.tagline && g.tagline !== g.premise ? window.sdCurl(g.tagline) : '';
      tag.hidden = !tag.textContent;
    }).catch(function () {});
  }

  // The game (clash/boot.js calls this when it has given up; the timer is for when even that didn't arrive, or can't run here): say so, rather than
  // leave a black box. If the game turns up after all, it takes this away.
  function noGame() {
    var box = $('clash'), p = document.createElement('p'), b = document.createElement('button'), a = document.createElement('a');
    if (!box || box.querySelector('.clash, .no-game')) return;
    p.className = 'no-game';
    b.type = 'button'; b.className = 'btn solid'; b.textContent = 'Try again';
    b.addEventListener('click', function () { location.reload(); });
    a.href = 'navigate'; a.textContent = 'Or play the first game';
    p.append('The game didn\u2019t load. It needs a recent browser and a steady connection.', b, a);
    box.append(p);
  }
  window.sdNoGame = noGame;
  /** The game's first file is the one nothing in the game can ask for again. */
  function gameStart(tries) {
    var first = document.querySelector('script[src*="clash/boot.js"]');
    if (!first) return;
    first.addEventListener('error', function () {
      if (tries > 2) { noGame(); return; }
      setTimeout(function () {
        var s = document.createElement('script');
        s.type = 'module'; s.src = first.src.replace(/&again=\d/, '') + '&again=' + tries;
        first.replaceWith(s);
        gameStart(tries + 1);
      }, 500 * tries);
    });
  }
  gameStart(1);

  function share() {
    var b = $('shareBtn'), msg = $('shareMsg');
    var canShare = Boolean(navigator.share), canCopy = Boolean(navigator.clipboard && window.isSecureContext);
    if (!b || !(canShare || canCopy)) return;
    var url = document.querySelector('link[rel="canonical"]').href;
    b.textContent = canShare ? 'Share\u2026' : 'Copy link';
    b.hidden = false;
    b.addEventListener('click', function () {
      if (canShare) { navigator.share({ title: b.dataset.title, text: b.dataset.text, url: url }).catch(function () {}); return; }
      navigator.clipboard.writeText(url).then(function () {
        msg.textContent = 'Link copied: ' + url;
        setTimeout(function () { msg.textContent = ''; }, 4000);
      }, function () { msg.textContent = 'Couldn\u2019t copy. The link is ' + url; });
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (document.body.dataset.lab) lab(document.body.dataset.lab);
    gameWords();
    share();
    if ($('clash')) setTimeout(noGame, 15000);
  });
})();
