/* peterxing.com/play: the share button beside the X, LinkedIn and Facebook links. Where the browser has a share sheet it
   opens it; otherwise it copies the page's address. It stays hidden where neither works. */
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
        text: 'Drive Sydney\u2019s nine paths to the future of AI in Singularity, a free 3D game from The Singularity Daily.',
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
