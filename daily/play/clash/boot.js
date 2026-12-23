// Starts the game on the page's #clash element. If something it needs doesn't arrive it asks again, then opens the page afresh (once), and
// if that's no good it says so.
const el = document.getElementById('clash'), pause = ms => new Promise(ok => setTimeout(ok, ms));

async function main() {
  for (const ms of [400, 1200]) {
    try {
      return await import('./main.js');
    } catch {
      await pause(ms);
    }
  }
  return import('./main.js');
}

/** Safari won't ask twice for a module that failed, but a fresh page will. Once a minute at most, and only where the browser can keep count. */
function afresh() {
  try {
    const was = Number(sessionStorage.getItem('clash.afresh'));
    sessionStorage.setItem('clash.afresh', Date.now());
    if (Date.now() - was < 60000 || navigator.onLine === false) return false;
  } catch {
    return false;
  }
  location.reload();
  return true;
}

if (el) {
  import('./load.js').then(({ have }) => have('view/view.js')).catch(() => {});      // the big files can be on their way while the title is
  try {
    window.clash = (await main()).mount(el, { afresh });
  } catch (e) {
    console.error(e);
    if (!afresh() && window.sdNoGame) window.sdNoGame();
  }
}
