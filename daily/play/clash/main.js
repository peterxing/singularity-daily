// Singularity: Clash of Futures, on a page. mount() puts the game in an element: the title is there and usable at once, and the 3D world,
// the simulation and the sound arrive behind it. This file holds what every screen shares; the screens are in ui/, the match in ui/play.js.
import { HEROES, buildOdds } from './data.js';
import { FALLBACK } from './odds-fallback.js';
import { Input } from './input.js';
import { load } from './load.js';
import { Memory } from './ui/save.js';
import { calm, focusFirst, h, longDay, moveFocus, wait } from './ui/dom.js';
import { Title } from './ui/title.js';

const HERE = new URL('./', import.meta.url);
const SHEETS = ['ui/menus.css', 'ui/screens.css', 'ui/hud.css', 'ui/phone.css', 'ui/paper.css'];
const LATER = ['ui/pick.js', 'ui/play.js', 'ui/end.js', 'ui/pause.js', 'ui/online.js', 'ui/lobby.js', 'ui/howto.js', 'ui/settings.js', 'ui/seats.js', 'ui/share.js'];
const LOST = 'That part of the game didn\'t arrive. Check your connection, then try again.';

/** Put the game in an element. data: where the site's forecasts are, from this file; afresh: opens the page again if it hasn't lately. */
export function mount(el, opts = {}) {
  const game = new Game(el, opts);
  return { destroy: () => game.destroy(), game };
}

function sheet(path, again = 0) {
  const { href, pathname } = new URL(path, HERE);      // the page may have added it already, with a version on the end
  if ([...document.styleSheets].some(s => s.href && new URL(s.href).pathname === pathname)) return Promise.resolve();
  return new Promise(ok => {
    const link = h('link', { rel: 'stylesheet', href: again ? `${href}?again=${again}` : href, onload: ok, onerror: () => {
      link.remove();
      if (again === 3) return ok();
      setTimeout(() => ok(sheet(path, again + 1)), 300 * 2 ** again);
    } });
    document.head.append(link);
  });
}

export class Game {
  constructor(el, { data = '../../data/', onExit = null, afresh = () => false } = {}) {
    Object.assign(this, { host: el, onExit, afresh, dataUrl: new URL(data, HERE).href });
    this.memory = new Memory();
    this.odds = buildOdds(null, null, FALLBACK);
    this.asOf = '';
    this.view = this.scenes = this.sound = this.scene = this.match = this.screen = this.over = null;
    this.steps = 0;
    this.gone = false;
    this.small = false;                                // on a touch screen: a match was asked to stay in its place on the page
    this.last = 0;
    this.shown = true;                                 // whether enough of the box is on screen to be worth drawing

    this.canvas = h('canvas.c-view', { 'aria-hidden': 'true' });
    this.cover = h('div.c-cover', { 'aria-hidden': 'true' }, h('i'), h('i'));
    this.hudLayer = h('div.c-hud');
    this.layer = h('div.c-screen');
    this.overLayer = h('div.c-over');
    this.live = h('div.sr', { 'aria-live': 'polite' });
    this.root = h('div.clash', { role: 'application', tabindex: -1, 'aria-label': 'Singularity: Clash of Futures, a game' }, this.canvas, this.cover, this.hudLayer, this.layer, this.overLayer, this.live);
    el.replaceChildren(this.root);
    el.classList.add('clash-host');

    this.input = new Input(this.root, { onmenu: (act, dev, e) => this.menu(act, dev, e), ondevice: () => this.relabel(), onany: () => this.wake() });
    this.input.tapjump = this.memory.settings.tapjump;
    this.input.numpad = this.memory.settings.numpad;
    this.root.addEventListener('pointerdown', e => this.pointer(e), true);
    for (const type of ['pointerup', 'touchend']) this.root.addEventListener(type, () => this.wake(), true);   // an iPhone may only let the sound begin as a finger lifts
    this.root.addEventListener('pointerover', e => this.hover(e));
    this.guard();
    this.vis = () => this.hidden();
    document.addEventListener('visibilitychange', this.vis);
    this.blur = () => { if (this.match) this.match.pause(true); };
    window.addEventListener('blur', this.blur);
    this.sizer = new ResizeObserver(() => this.resize());
    this.sizer.observe(this.root);
    this.seen = new IntersectionObserver(list => this.onscreen(list[list.length - 1]), { threshold: [0, 0.15, 0.5] });
    this.seen.observe(this.root);
    this.resize();

    this.sheets = Promise.all([sheet('clash.css'), ...SHEETS.map(path => sheet(path))]);
    this.show(new Title(this));
    this.route();
    this.ready = this.load();
    this.tick = now => this.step(now);
    this.raf = requestAnimationFrame(this.tick);
  }

  // ---------------------------------------------------------------- arriving
  /** #join=CODE opens the door to a friend's room; #shot=... poses the world for a poster. */
  route() {
    const m = /[#&]join=([A-Za-z]{5})\b/.exec(location.hash);
    if (m) this.go('online', { code: m[1].toUpperCase(), asked: true });
    this.shotOf = (/[#&]shot=([^&]+)/.exec(location.hash) || [])[1] || null;
    if (this.shotOf) this.root.classList.add('is-shot');
  }

  async load() {
    const json = async name => (await fetch(this.dataUrl + name)).json();
    this.data = Promise.allSettled([json('predictions.json'), json('scorecard.json')]).then(([p, s]) => {
      if (p.value || s.value) this.odds = buildOdds(p.value, s.value, FALLBACK);
      this.asOf = longDay((p.value || {}).updated) || '';
      this.progress(1);
      if (this.screen && this.screen.data) this.screen.data();
    });
    load('audio/index.js').then(({ Sound }) => {
      const { music, effects } = this.memory.settings;
      this.sound = new Sound({ music, effects });
      this.sound.scene('menu');
      this.hush();
      if (this.touched) this.sound.unlock();
    }, () => {});
    try {
      await this.stage();
    } catch (e) {
      if (e.code !== 'nogl' && !this.touched && this.afresh()) return;
      this.flat(e);
    }
    // With the world up and nothing else to do, get the screens that come next, so nobody waits for one or finds it missing.
    if (navigator.connection && navigator.connection.saveData) return;
    for (const path of LATER) {
      if (this.gone) return;
      try {
        await load(path);
      } catch {
        if (!this.touched && this.afresh()) return;
      }
    }
  }
  /** One more of the seven things to load has arrived. */
  progress(n = 1) {
    this.steps = Math.min(7, this.steps + n);
    if (this.screen && this.screen.progress) this.screen.progress(this.steps / 7);
  }

  /** Bring up the 3D world behind the menu, in slices so the page never stalls for long. */
  async stage() {
    const probe = document.createElement('canvas').getContext('webgl2');
    if (!probe) throw Object.assign(new Error('WebGL2 is not available'), { code: 'nogl' });
    const lose = probe.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    const [{ View }, scenes, { fontsReady }] = await Promise.all([load('view/view.js').then(m => (this.progress(2), m)), load('view/scenes.js'), load('view/signs.js')]);
    await fontsReady();
    if (this.gone) return;
    this.progress();
    await wait(0);
    const s = this.memory.settings;
    const view = new View(this.canvas, { quality: s.graphics, reduced: calm(), shake: s.shake, markers: s.markers, onLost: () => this.lost(true), onBack: () => this.lost(false) });
    this.scenes = scenes;
    await wait(0);
    if (this.gone) return void view.dispose();
    view.load('meridian');
    view.resize(this.w, this.h, window.devicePixelRatio || 1);
    this.progress();
    this.parade = new scenes.Parade();
    this.parade.still = calm();
    this.table = new scenes.Turntable();
    await view.warm(this.parade.world);
    if (this.gone) return void view.dispose();
    this.progress();
    this.view = view;
    this.pose();
    this.draw(1 / 60);
    this.progress(7);
    this.root.classList.add('is-lit');
    if (this.shotOf) this.poster(this.shotOf);
  }
  /** No 3D here: say so plainly, with a picture. */
  flat(e) {
    this.noview = e && e.code === 'nogl' ? 'nogl' : 'broken';
    this.steps = 7;
    this.root.classList.add('is-flat');
    if (this.screen && this.screen.flat) this.screen.flat(this.noview);
    else if (!this.match) this.go('title');
    if (this.noview === 'broken') console.warn('The 3D view could not start:', e);
  }
  lost(gone) {
    this.root.classList.toggle('is-lost', gone);
    if (gone && this.match) this.match.pause(true);
  }

  // ---------------------------------------------------------------- the box
  resize() {
    const w = this.root.clientWidth, t = this.root.clientHeight;
    if (!w || !t || (w === this.w && t === this.h && this.dpr === window.devicePixelRatio)) return;
    this.w = w;
    this.h = t;
    this.dpr = window.devicePixelRatio;
    const shape = (w < t * (w < 700 ? 1.05 : 0.95) && w < 1000) || w < 540 ? 'tall' : t < 530 ? 'low' : 'wide';   // a folding phone held open is nearly square, and still a phone
    const u = shape === 'tall' ? Math.min(1.7, Math.max(0.82, Math.min(w / 390, t / 700))) : shape === 'low' ? Math.min(1.35, Math.max(0.66, Math.min(w / 844, t / 390))) : Math.max(0.6, Math.min(w / 1440, t / 820));
    this.shape = shape;
    this.root.dataset.shape = shape;
    this.root.toggleAttribute('data-tight', shape === 'low' && u < 0.8);
    this.root.toggleAttribute('data-short', shape === 'tall' && t < 574);   // upright, with too little height for the full layout: a small phone, one folded shut, or any with its browser's bars showing
    this.root.style.setProperty('--u', `${u.toFixed(4)}px`);
    this.u = u;
    this.thumb = shape === 'wide' ? u * 1.4 : Math.max(0.8, u);   // what a thumb presses is sized in these: a small phone doesn't come with smaller thumbs
    this.root.style.setProperty('--t', `${this.thumb.toFixed(4)}px`);
    if (this.view) {
      this.view.resize(w, t, window.devicePixelRatio || 1);
      this.pose(true);
    }
    if (this.match) this.match.resize();
    if (this.screen && this.screen.resize) this.screen.resize();
  }
  /** Two busy thumbs look like a pinch to Safari, and quick ones like a double tap: either zooms the page, whatever touch-action says, and then there's no zooming back with
   *  the match's buttons under every finger. So in a match those are refused where they start. Nothing in the match waits for a click (see press in ui/dom.js). */
  guard() {
    const no = e => { if (this.root.classList.contains('is-playing') && !this.root.classList.contains('is-zoomed') && e.cancelable) e.preventDefault(); }, on = (type, fn) => this.root.addEventListener(type, fn, { passive: false });
    for (const type of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick']) on(type, no);
    on('touchmove', e => { if (e.touches.length > 1) no(e); });
    on('touchstart', e => { if (e.touches.length > 1 || e.target === this.canvas || this.hudLayer.contains(e.target)) no(e); });
    this.refit = () => this.fit();
    if (window.visualViewport) for (const type of ['resize', 'scroll']) window.visualViewport.addEventListener(type, this.refit);
  }
  /** A match that has the window fills what can be seen of it. If the page was zoomed before the match began, that's only a part of the window, so the game is drawn smaller by
   *  as much and comes out its proper size, with everything in reach. Anywhere else on a zoomed page, a pinch has to be able to zoom it back. */
  fit() {
    const v = window.visualViewport, { style, classList } = this.root, zoomed = !!v && v.scale > 1.01, taking = classList.contains('is-taking');
    classList.toggle('is-zoomed', zoomed && !taking);
    Object.assign(style, { transform: '', width: '', height: '' });
    if (!zoomed || !taking) return;
    Object.assign(style, { width: `${v.width * v.scale}px`, height: `${v.height * v.scale}px` });
    const at = this.root.getBoundingClientRect();
    style.transform = `translate(${v.offsetLeft - at.left}px, ${v.offsetTop - at.top}px) scale(${1 / v.scale})`;
  }
  onscreen(entry) {
    this.shown = entry.isIntersecting && entry.intersectionRatio > 0.02;
    this.hush();
    if (this.match && entry.intersectionRatio < 0.35 && !this.root.classList.contains('is-taking')) this.match.pause(true);
  }
  hidden() {
    this.hush();
    if (document.hidden && this.match) this.match.pause(true);
    this.input.clear();
  }
  /** No sound from a tab, or a part of the page, that nobody's looking at. */
  hush() {
    if (this.sound) this.sound.hide(document.hidden || !this.shown);
  }

  // ---------------------------------------------------------------- the loop
  step(now) {
    if (this.gone) return;
    this.raf = requestAnimationFrame(this.tick);
    const ms = now - this.last, dt = Math.min(0.05, Math.max(0, ms / 1000));
    this.last = now;
    this.input.poll(now);
    if (this.screen && this.screen.frame) this.screen.frame(dt, now);
    if (this.match) this.match.frame(now, dt);
    else if (this.shown && !this.asleep) this.draw(dt);
    if (this.view && this.shown) this.view.tune(ms);
  }
  /** A frame of the menu's world. */
  draw(dt) {
    if (!this.view || !this.scene) return;
    const s = this.scene;
    s.update(dt);
    this.view.frame(s.world, s.events, NOBODY, null, dt);
    if (this.screen && this.screen.year) this.screen.year(s.world.year);
  }
  /** Point the camera for whichever menu is up. */
  pose(snap = false) {
    if (!this.view || this.match) return;
    const table = this.screen && this.screen.stage === 'table';
    this.scene = table ? this.table : this.parade;
    const shot = this.screen && this.screen.shot ? this.screen.shot(this.w, this.h) : this.scene.shot(this.w, this.h);
    this.view.eye.hold(shot, snap || calm());
  }

  // ---------------------------------------------------------------- screens
  /** Go to a screen by name. The last call wins, however long each takes to arrive. */
  async go(name, params = {}) {
    const turn = this.turn = (this.turn || 0) + 1;
    if (name === 'title') return this.show(new Title(this, params));
    let made;
    try {
      const [{ Screen }] = await Promise.all([load(`ui/${name}.js`), this.sheets]);
      if (turn !== this.turn || this.gone) return null;
      made = new Screen(this, params);
    } catch (e) {
      console.error(e);
      this.tell();
      return null;
    }
    return this.show(made);
  }
  show(next) {
    const was = this.screen, had = this.root.contains(document.activeElement);
    this.screen = next;
    if (was && was.close) was.close();
    if (next.name === 'title') this.surface();
    this.layer.replaceChildren(next.el);
    this.root.dataset.screen = next.name;
    this.asleep = false;
    this.pose();
    if (next.enter) next.enter();
    if (next.progress) next.progress(this.steps / 7);
    if (this.noview && next.flat) next.flat(this.noview);
    if (had) focusFirst(next.el);
    return next;
  }
  /** Lay something over the top (settings, a question, the pause menu); null takes it away. */
  lay(panel) {
    const was = this.over;
    this.over = panel;
    if (was && was.close) was.close();
    this.overLayer.replaceChildren(...(panel ? [panel.el] : []));
    this.layer.inert = !!panel;
    if (panel) {
      this.before = document.activeElement;
      if (panel.enter) panel.enter();
      focusFirst(panel.el);
    } else if (this.before && this.root.contains(this.before)) this.before.focus({ preventScroll: true });
  }

  /** A direction, a button or Escape in the menus. Returns false if the game had no use for it. */
  menu(act, device, e) {
    const top = this.over || this.screen;
    if (top && top.menu && top.menu(act, device, e)) return true;
    if (act === 'start') {
      if (this.match) return this.match.pause();
      act = 'ok';
    }
    if (act === 'back') return top && top.back ? (this.click('back'), top.back(), true) : false;
    const root = this.over ? this.over.el : this.layer, dx = act === 'right' ? 1 : act === 'left' ? -1 : 0, dy = act === 'down' ? 1 : act === 'up' ? -1 : 0;
    if (dx || dy) {
      if (moveFocus(root, dx, dy)) this.click('move');
      return true;
    }
    if (act === 'ok') {
      const el = document.activeElement;
      if (el && root.contains(el)) el.click();
      else focusFirst(root);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- small services
  click(name) {
    if (this.sound) this.sound.ui(name);
  }
  say(text) {
    this.live.textContent = '';
    requestAnimationFrame(() => { this.live.textContent = text; });
  }
  /** Something didn't arrive: say so where everyone can see it. */
  tell() {
    const p = h('p.c-note', null, LOST, ' ', h('button', { onclick: () => location.reload() }, 'Reload the page'));
    this.say(LOST);
    this.root.append(p);
    setTimeout(() => p.remove(), 9000);
  }
  pointer(e) {
    if (e.pointerType === 'touch') this.input.used('touch');
    else if (e.pointerType === 'mouse' && this.input.device === 'touch') this.input.used('keys');
    this.wake();
    if (this.match && this.match.pointer) this.match.pointer(e);
  }
  /** With a mouse, whatever is under it is the one in focus, once the game has focus at all. */
  hover(e) {
    if (e.pointerType !== 'mouse' || this.match) return;
    const el = e.target.closest('button, a[href]');
    if (el && el !== document.activeElement && this.root.contains(document.activeElement) && document.activeElement.tagName !== 'INPUT') el.focus({ preventScroll: true });
  }
  /** The first tap or key lets the sound begin; every one tells an online room there's somebody here. */
  wake() {
    this.touched = true;
    if (this.sound) this.sound.unlock();
    if (this.room) this.room.awake();
  }
  relabel() {
    this.root.dataset.device = this.input.device;
    if (this.match) this.match.relabel();
    if (this.screen && this.screen.relabel) this.screen.relabel();
  }
  setting(name, value) {
    this.memory.put('settings', { [name]: value });
    const { view, sound } = this;
    if (name === 'music' || name === 'effects') sound && sound.volume({ [name]: value });
    if (name === 'tapjump' || name === 'numpad') this.input[name] = value;
    if (!view) return;
    if (name === 'graphics') view.setQuality(value);
    if (name === 'shake') view.setShake(value);
    if (name === 'markers') view.actors.markers = value;
  }
  async full() {
    const on = document.fullscreenElement || document.webkitFullscreenElement;
    try {
      if (on) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else await (this.host.requestFullscreen || this.host.webkitRequestFullscreen).call(this.host);
    } catch {
      // not allowed here: the box stays as it is
    }
  }

  /** On a phone the match takes the whole screen, sideways, where the browser allows it. It has to be asked for straight from a tap. */
  immerse() {
    if (this.small || this.input.device !== 'touch' || document.fullscreenElement || !this.host.requestFullscreen || Math.min(window.innerWidth, window.innerHeight) > 620) return;
    this.immersed = true;
    this.host.requestFullscreen({ navigationUI: 'hide' }).then(() => window.screen.orientation.lock('landscape')).catch(() => {});
  }
  surface(always = false) {
    if ((always || this.immersed) && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.immersed = false;
  }

  /** Start a match on this device. See ui/play.js for what info holds. */
  async play(info) {
    this.immerse();
    const turn = this.turn = (this.turn || 0) + 1, { Play } = await Promise.all([load('ui/play.js'), this.sheets, this.data]).then(([m]) => m, e => (console.error(e), {}));
    if (turn !== this.turn || this.gone) return;
    if (!Play) {
      this.tell();
      if (!this.room) return;
      this.room.leave();                               // the others are playing: don't leave them waiting for someone who can't
      this.room = null;
      return void this.go('online');
    }
    if (this.match) this.match.close();
    this.match = new Play(this, info);
    this.match.enter();
  }
  /** Back to the menus. */
  endMatch() {
    if (!this.match) return;
    this.match.close();
    this.match = null;
    this.input.live = false;
    if (this.view) {
      this.view.clear();
      this.view.load('meridian');
      this.view.eye.hold(null);
    }
    if (this.sound) this.sound.scene('menu');
  }

  /** A posed scene with nothing over it, for making posters. #shot=title is the whole cast, #shot=lace one hero, #shot=2036 the stage that year. */
  async poster(what) {
    const { view, parade } = this, year = Number(what);
    view.setQuality('high');
    if (HEROES[what]) {
      this.scene = this.table;
      this.table.show(what);
      view.eye.hold(this.table.shot(this.w, this.h, 'alone'), true);
    } else if (year > 2000) {
      parade.posed = true;
      parade.world.year = year;
      view.eye.hold({ ...parade.shot(this.w, this.h), yaw: 0 }, true);
    } else {
      parade.gather();
      view.eye.hold(parade.card(this.w, this.h), true);
    }
    for (let i = 0; i < 90; i++) this.draw(1 / 60);
    window.__clashShot = true;
  }

  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    if (this.match) this.match.close();
    if (this.room) this.room.leave();
    if (this.screen && this.screen.close) this.screen.close();
    this.input.destroy();
    this.sizer.disconnect();
    this.seen.disconnect();
    document.removeEventListener('visibilitychange', this.vis);
    window.removeEventListener('blur', this.blur);
    if (window.visualViewport) for (const type of ['resize', 'scroll']) window.visualViewport.removeEventListener(type, this.refit);
    if (this.view) this.view.dispose();
    if (this.sound) this.sound.dispose();
    this.root.remove();
    this.host.classList.remove('clash-host');
  }
}
const NOBODY = [];
