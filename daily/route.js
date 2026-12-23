/* Runs before the page renders.
   1. The show's address is peterxing.com. The GitHub Pages copy only hosts its files (peterxing.com proxies them), so a
      visitor who lands on peterxing.github.io is sent to the real address. Add ?stay to the URL to look at the copy itself.
   2. The Guide lives on this page (#/guide), and its timeline lives in Predictions vs reality (#/forecasts). Links made
      for its old homepage (peterxing.com/#chapter-3, /#event-2027-1, /#year-2030, /#post-superintelligence, /?fd=economic …)
      open the same place here, on load and when the hash changes.
   3. Each part of the site is a view of its own (since 22 Dec 2026; before, they were one very long page): html[data-view] says
      which, html[data-group] says which tab it's under, and the style sheet shows only the sections that belong to it. They're
      set here, before anything is drawn, so a link to one part never flashes the others; app.js keeps them in step after that. */
(function () {
  var host = location.hostname, root = document.documentElement;
  if (host === 'peterxing.github.io' && !/[?&]stay(=|&|$)/.test(location.search || '')) {
    location.replace('https://peterxing.com/' + (location.search || '') + (location.hash || ''));
    return;
  }
  var GROUPS = {
    today: ['front', 'today', 'week'], forecasts: ['forecasts', 'scorecard', 'paths', 'members'], frontier: ['benchmarks', 'solved'],
    guide: ['guide'], shows: ['episodes', 'transhuman', 'education', 'about']
  };
  var ALIAS = { ep: 'today', stories: 'today', weekly: 'week', musk: 'forecasts', forecasters: 'forecasts', people: 'forecasts', predictions: 'forecasts', markets: 'forecasts' };
  window.sdGroup = function (view) {
    for (var g in GROUPS) if (GROUPS[g].indexOf(view) >= 0) return g;
    return 'today';
  };
  window.sdView = function (hash) {
    var p = String(hash || '').replace(/^#\/?/, '').split('/')[0], v = ALIAS[p] || p;
    for (var g in GROUPS) if (v !== 'front' && GROUPS[g].indexOf(v) >= 0) return v;
    return 'front';
  };
  function legacy(h, q) {
    var m;
    if (/^#\//.test(h)) return null;
    if ((m = /^#chapter-(\d+)$/.exec(h))) return '#/guide/chapter-' + m[1];
    if ((m = /^#event-(\d{4}-\d+)$/.exec(h))) return '#/forecasts/' + m[1];
    if ((m = /^#horizon-([\w-]+)$/.exec(h))) return '#/forecasts/horizon-' + m[1];
    if ((m = /^#(?:year|month)-(\d{4})/.exec(h))) return '#/forecasts/' + m[1];
    if (/^#(book|read|toc)$/.test(h)) return '#/guide/read';
    if (/^#post-superintelligence/.test(h)) return '#/forecasts/beyond';
    if (/^#(author|about)$/.test(h)) return '#/guide/author';
    if (/^#(timeline|news-timeline)$/.test(h)) return '#/forecasts';
    if (/^#(reality|scorecard|resolved)$/.test(h)) return '#/scorecard';
    if (/^#(explore|scenario-lab|mission-control|futures|moonshot|observations|engine|signals|article-|planner|watchlist|simulator|portfolio|field-notes|atlasSearch)/.test(h)) return '#/guide';
    if (/[?&](fd|fb|fp|ft|fc|fq)=/.test(q || '')) return '#/forecasts';
    return null;
  }
  window.sdLegacy = legacy;
  function forward() {
    var to = legacy(location.hash || '', location.search || '');
    if (to) location.replace(to);
  }
  forward();
  window.addEventListener('hashchange', forward);
  var view = window.sdView(legacy(location.hash || '', location.search || '') || location.hash);
  root.setAttribute('data-view', view);
  root.setAttribute('data-group', window.sdGroup(view));
})();
