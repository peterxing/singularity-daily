/* The standalone pages' small jobs, after look.js. On a lab's page (body[data-lab]: "light", "chiral-lattice", "de-sitter-lab",
   "ruliad-lab", "shape-of-now", "afterlight", "gravity-lab" or "hypothesis-atlas") it fills in the lab's words, its paper (or what it rests on instead)
   and the "Solved" section's numbers from daily/data/problems.json, which the daily site sync refreshes (engine\build\problems.py in the
   production project); the words in the page are the fallback. Light Geometry also opens at one of its sections with ?view=<section>, the
   others at #<view> (The Shape of Now has no such addresses; the Hypothesis Atlas's are its studies' numbers, #01 and on). Singularity:
   Navigate the Future's page quotes the game's own words from daily/data/game.json, which the show's daily game check
   (engine\build\game.py) refreshes from the live game. The games that run at an address of their own (that one, the three of the arcade
   and Lifelong Loop: a .stage with data-app) are framed by arcade() below, which on a phone gives them the whole window, and the arcade's pages list
   the people in them who have really said when (cast). The share button opens the browser's share sheet, or copies the page's address. */
(function () {
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var NUMBERS = 'None One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty'.split(' ');
  var $ = function (id) { return document.getElementById(id); };
  var n = function (x) { return Number(x || 0).toLocaleString('en-AU'); };
  var day = function (iso) { return /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? Number(iso.slice(8)) + '\u00a0' + MONTHS[Number(iso.slice(5, 7)) - 1] + ' ' + iso.slice(0, 4) : ''; };
  var link = function (href, text) {
    var a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    return a;
  };
  /** An element with its attributes and what's in it: words or other elements. */
  var el = function (tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    Array.prototype.slice.call(arguments, 2).forEach(function (x) { if (x) e.append(typeof x === 'string' ? window.sdCurl(x) : x); });
    return e;
  };
  var data = function (name) {
    return fetch('daily/data/' + name + '.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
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

  /* A game that runs at an address of its own. On a big screen it's framed in the stage at once. A phone has too little room for that between
     the bars, an iPhone can't put a framed game in full screen, and a page that two busy thumbs have zoomed can't be zoomed back with the
     game's buttons under every finger (Peter's iPhone Duo, 24 Dec 2026). So there it waits behind its picture until Play, then has the whole
     window, drawn to fit what can be seen of it (as main.js's fit does for Clash of Futures); Close, or going back, ends it. ?room= (a friend's
     code), ?hero= and ?mode= go along to the game, and so does a "Play as" link's hero. */
  function arcade() {
    var stage = $('stage'), app = stage && stage.dataset.app;
    if (!app) return;
    var root = document.documentElement, about = new URLSearchParams(location.search), asked = {}, frame = null, bar = null, play = null;
    var KNOWN = { room: /^[a-z0-9]{6}$/i, hero: /^[a-z0-9-]{2,40}$/, mode: /^online$/ };
    Object.keys(KNOWN).forEach(function (k) { if (KNOWN[k].test(about.get(k) || '')) asked[k] = about.get(k); });
    var pocket = matchMedia('(any-pointer: coarse) and (max-width: 760px), (any-pointer: coarse) and (max-height: 600px)').matches;
    var around = document.querySelectorAll('.skip, .top, .strip, .pg, .foot');

    function open(hero) {
      var url = new URL(app), want = Object.assign({}, asked, hero ? { hero: hero } : {});
      Object.keys(want).forEach(function (k) { url.searchParams.set(k, want[k]); });
      if (frame) frame.remove();
      frame = el('iframe', { title: stage.dataset.title, allow: 'fullscreen; autoplay; gamepad; clipboard-write', allowfullscreen: '', src: url.href });
      stage.append(frame);
    }
    function fit() {
      var v = window.visualViewport, s = stage.style;
      s.transform = s.width = s.height = '';
      if (!bar || !v || v.scale < 1.01) return;
      s.width = v.width * v.scale + 'px'; s.height = v.height * v.scale + 'px';
      var at = stage.getBoundingClientRect();
      s.transform = 'translate(' + (v.offsetLeft - at.left) + 'px, ' + (v.offsetTop - at.top) + 'px) scale(' + 1 / v.scale + ')';
    }
    function take(hero) {
      if (!bar) {
        var out = el('button', { type: 'button', 'aria-label': 'Close ' + stage.dataset.name });
        out.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg><span>Close</span>';
        out.addEventListener('click', close);
        bar = el('div', { class: 'g-bar' }, el('span', { 'aria-hidden': 'true' }, stage.dataset.name), out);
        history.pushState({ game: 1 }, '');              // so that going back closes the game, and doesn't leave the page
        stage.append(bar);
        stage.classList.add('is-taking'); root.classList.add('has-taken');
        around.forEach(function (x) { x.inert = true; });
        if (/Android/.test(navigator.userAgent) && stage.requestFullscreen) stage.requestFullscreen({ navigationUI: 'hide' }).catch(function () {}); // without the browser's own bars, where that's allowed; swiping out of it leaves the game up
      }
      open(hero); fit(); frame.focus();
    }
    function leave() {
      if (!bar) return;
      frame.remove(); bar.remove(); frame = bar = null;
      stage.classList.remove('is-taking'); root.classList.remove('has-taken');
      around.forEach(function (x) { x.inert = false; });
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      fit(); play.focus({ preventScroll: true });
    }
    function close() { leave(); if (history.state && history.state.game) history.back(); }

    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-hero]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (pocket) { take(a.dataset.hero); return; }
      open(a.dataset.hero);
      scrollTo({ top: 0 }); frame.focus({ preventScroll: true });
    });
    if (!pocket) { open(); return; }
    if (history.state && history.state.game) history.replaceState(null, ''); // the page was opened afresh while its game was up
    play = el('button', { type: 'button', class: 'g-play' }, el('b', null, asked.room ? 'Join' : 'Play'), el('span', null, asked.room ? 'your friend\'s room, ' + asked.room.toUpperCase() : stage.dataset.who));
    play.addEventListener('click', function () { take(); });
    stage.append(el('div', { class: 'g-cover' }, el('p', { class: 'g-name' }, stage.dataset.over ? el('small', null, stage.dataset.over) : '', stage.dataset.short || stage.dataset.name), play));
    window.addEventListener('popstate', leave);
    if (window.visualViewport) ['resize', 'scroll'].forEach(function (t) { window.visualViewport.addEventListener(t, fit); });
  }

  /** Who in the arcade's games has really said when AI gets there: the next date each has given that isn't judged yet, soonest first, from the site's forecasters. Who's in them comes
   *  from the daily game check (game.json's "arcade"); the names in the page are the fallback. */
  function cast() {
    var list = $('who');
    if (!list) return;
    Promise.all([data('forecasters'), data('game')]).then(function (got) {
      var f = got[0], ids = ((got[1] || {}).arcade || {}).cast || list.dataset.cast.split(' ');
      if (!f || !f.items) return;
      var rows = f.people.filter(function (p) { return ids.indexOf(p.id) >= 0; }).map(function (p) {
        var said = f.items.filter(function (x) { return x.who === p.id; }), open = said.filter(function (x) { return !x.verdict && x.topic === 'ai'; });
        return { p: p, count: said.length, next: open.sort(function (a, b) { return a.by < b.by ? -1 : 1; })[0] };
      }).filter(function (r) { return r.next; }).sort(function (a, b) { return a.next.by < b.next.by ? -1 : 1; });
      if (rows.length < 3) return;
      list.replaceChildren.apply(list, rows.map(function (r) {
        var x = r.next, last = r.p.name.split(' ').pop();
        return el('li', null, el('span', { class: 'd' }, MONTHS[Number(x.by.slice(5, 7)) - 1].slice(0, 3) + ' ' + x.by.slice(0, 4)),
          el('div', null, el('b', null, r.p.name), el('p', { class: 'c' }, x.claim),
            el('p', { class: 'l' }, el('a', { href: r.count > 1 ? './#/people/' + r.p.id : './#/predictions/' + x.id }, r.count > 2 ? 'All ' + r.count + ' predictions' : r.count > 1 ? 'Both predictions' : 'The prediction and its test'),
              list.dataset.play ? el('a', { class: 'as', href: list.dataset.play + '?hero=' + r.p.id, 'data-hero': r.p.id }, 'Play as ' + last) : '')));
      }));
      document.querySelectorAll('[data-fact="cast"]').forEach(function (x) { x.textContent = NUMBERS[rows.length] || String(rows.length); });
    });
  }

  /** On a phone the row of games scrolls: keep the one that's open in sight. */
  function tabs() {
    var on = document.querySelector('.subnav a[aria-current]'), row = on && on.parentNode;
    if (row) row.scrollLeft = on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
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
    tabs();
    arcade();
    cast();
    gameWords();
    share();
    if ($('clash')) setTimeout(noGame, 15000);
  });
})();
