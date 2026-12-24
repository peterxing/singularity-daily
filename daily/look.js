/* What every page of peterxing.com does first (loaded in each page's head, before anything is drawn): it applies the reader's edition,
   night (the default) or day (a light page, for reading), and sets the page's words: typographic quotes and apostrophes, and no line
   that ends between a day and its month, an initial and its name, or the two sides of a short sum. The data keeps plain quotes and
   spaces, so searching still works; scripts that draw words from it use window.sdCurl. */
(function () {
  var root = document.documentElement, KEY = 'sd-edition';
  try { if (localStorage.getItem(KEY) === 'day') root.setAttribute('data-edition', 'day'); } catch (e) { /* private browsing: night */ }

  var keep = function (t) {
    return t.replace(/\b(\d\d?) (?=(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\b)/g, '$1\u00a0')
      .replace(/\b([A-Z]\.) (?=[A-Z])/g, '$1\u00a0')
      .replace(/([\w\u00b2\u00b3\u0370-\u03ff]) ([+=\u00d7\u2260\u2264\u2265]) (?=[\w\u0370-\u03ff]{1,4}(?:\W|$))/g, '$1\u00a0$2\u00a0');
  };
  window.sdCurl = function (t) {
    if (/^https?:/.test(t)) return t;
    if (/\d [A-S]|[A-Z]\. [A-Z]| [+=\u00d7\u2260\u2264\u2265] /.test(t)) t = keep(t);
    if (!/['"]/.test(t)) return t;
    return t.replace(/'(?=\d\ds?\b)/g, '\u2019').replace(/(^|[\s([{\u2014\u2013/\u201c])'(?=\S)/g, '$1\u2018').replace(/'/g, '\u2019')
      .replace(/(^|[\s([{\u2014\u2013/\u2018])"(?=\S)/g, '$1\u201c').replace(/"/g, '\u201d');
  };

  document.addEventListener('DOMContentLoaded', function () {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, set;
    while ((n = w.nextNode())) if (!/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName) && (set = window.sdCurl(n.data)) !== n.data) n.data = set;

    var btn = document.getElementById('editionBtn'), theme = document.querySelector('meta[name="theme-color"]');
    var show = function () {
      if (btn) btn.setAttribute('aria-pressed', String(root.getAttribute('data-edition') === 'day'));
      if (theme) theme.content = getComputedStyle(document.body).backgroundColor;
    };
    show();
    if (btn) btn.addEventListener('click', function () {
      var day = root.getAttribute('data-edition') !== 'day';
      if (day) root.setAttribute('data-edition', 'day'); else root.removeAttribute('data-edition');
      try { localStorage.setItem(KEY, day ? 'day' : 'night'); } catch (e) { /* it lasts for this visit */ }
      show();
    });
  });
})();
