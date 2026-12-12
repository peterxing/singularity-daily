/* peterxing.com/play: the game's own words, and the share button beside the X, LinkedIn and Facebook links.
   The game's words (its premise and tagline) come from daily/data/game.json, which the show's daily game check (engine\build\game.py
   in the production project) refreshes from the live game; the page's own copy is the fallback. Where the browser has a share sheet
   the button opens it; otherwise it copies the page's address. It stays hidden where neither works. */
(function () {
  var said = document.getElementById('gameWordsText'), tag = document.getElementById('gameTagline');
  if (said && window.fetch) {
    fetch('daily/data/game.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (g) {
      if (!g || !(g.premise || g.tagline)) return;
      said.textContent = g.premise || g.tagline;
      if (tag) { tag.textContent = g.premise && g.tagline && g.tagline !== g.premise ? g.tagline : ''; tag.hidden = !tag.textContent; }
    }).catch(function () {});
  }
})();
(function () {
  var url = 'https://peterxing.com/play';
  var b = document.getElementById('shareBtn'), msg = document.getElementById('shareMsg');
  var canShare = !!navigator.share, canCopy = !!(navigator.clipboard && window.isSecureContext);
  if (!b || !(canShare || canCopy)) return;
  b.textContent = canShare ? 'Share\u2026' : 'Copy link';
  b.hidden = false;
  b.addEventListener('click', function () {
    if (canShare) {
      navigator.share({
        title: 'Singularity: Navigate the Future',
        text: 'Play out the possible futures of AI in Singularity, a free 3D game from The Singularity Daily.',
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
