/* What every page of peterxing.com does first (loaded in each page's head, before anything is drawn): it applies the reader's edition,
   night (the default) or day (a light page, for reading), and sets typographic quotes and apostrophes in the page's words. The data
   keeps plain ones, so searching still works; scripts that draw words from it use window.sdCurl. */
(function () {
  var root = document.documentElement, KEY = 'sd-edition';
  try { if (localStorage.getItem(KEY) === 'day') root.setAttribute('data-edition', 'day'); } catch (e) { /* private browsing: night */ }

  window.sdCurl = function (t) {
    if (!/['"]/.test(t) || /^https?:/.test(t)) return t;
    return t.replace(/'(?=\d\ds?\b)/g, '\u2019').replace(/(^|[\s([{\u2014\u2013/\u201c])'(?=\S)/g, '$1\u2018').replace(/'/g, '\u2019')
      .replace(/(^|[\s([{\u2014\u2013/\u2018])"(?=\S)/g, '$1\u201c').replace(/"/g, '\u201d');
  };

  document.addEventListener('DOMContentLoaded', function () {
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) if (/['"]/.test(n.data) && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName)) n.data = window.sdCurl(n.data);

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
