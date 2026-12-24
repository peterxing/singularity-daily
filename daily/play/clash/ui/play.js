// A match, from the countdown to the moment the front page comes up: feeds the players' buttons to the simulation, the world to the view and
// the interface, and keeps an eye out for a good photograph.
import { HEROES, TEAMS } from '../data.js';
import { load } from '../load.js';
import { localSession } from '../net/index.js';
import { h } from './dom.js';
import { Flaps } from './flap.js';
import { Hud } from './hud.js';
import { glyph } from './icons.js';
import { Photos } from './photo.js';
import { rolled } from './story.js';

const CHEER = 1.0, WORDS = 1.25, PAGE = 4.1;           // seconds after the end: look at the winners, name them, print the page

export class Play {
  constructor(game, info) {
    this.game = game;
    this.info = info;
    this.seats = info.seats;
    this.session = info.session || localSession({ mode: info.mode, map: info.map, seed: info.seed, players: info.players, odds: game.odds, level: info.level });
    this.hud = null;
    this.paused = this.done = this.covered = false;
    this.overAt = 0;
    this.moodAt = 0;
    this.calls = new Map(this.session.locals.map(slot => [slot, new Map()]));   // what each person here called, and whether they were right, by the forecast's place in EVENTS
    this.called = new Map();                           // their calls on the next one
    this.known = { claimed: -1, rolls: new Map() };    // for the front page's honours: things only the events tell
    this.photos = new Photos(game);
  }

  /** Clear the menus away. If the 3D world is still coming, the board counts towards it. */
  enter() {
    const { game } = this;
    if (game.screen && game.screen.close) game.screen.close();
    game.screen = null;
    game.lay(null);
    game.layer.replaceChildren();
    game.root.dataset.screen = 'play';
    game.root.classList.add('is-playing');
    if (game.input.device === 'touch' && !game.small) this.take(true);
    if (!game.view) {
      this.count = new Flaps(4, { cls: 'wait-year', text: '2026' });
      this.hold = h('div.waiting', null, this.count.el, h('p', null, 'Building the world'));
      game.layer.append(this.hold);
    }
    if (game.sound) game.sound.scene('match');
    game.root.focus({ preventScroll: true });
  }
  /** On a phone the match gets the whole window, whatever the page around it is doing. */
  take(on) {
    const { game } = this;
    game.root.classList.toggle('is-taking', on);
    document.documentElement.classList.toggle('clash-lock', on);
    game.fit();
    game.resize();
  }
  /** Whether it has the window now, or the browser's own full screen; null if there's nothing to choose. */
  get wide() {
    return document.fullscreenElement ? true : this.game.input.device === 'touch' ? this.game.root.classList.contains('is-taking') : null;
  }
  /** Give the window back to the page, or take it again. A touch would take it straight back, so remember which was asked for. */
  widen(on) {
    this.game.small = !on;
    if (!on) this.game.surface(true);
    this.take(on);
    if (on) this.game.immerse();
    else this.game.host.scrollIntoView({ block: 'start', behavior: 'instant' });
  }

  /** The world is ready: put the match on it. */
  begin() {
    const { game, session } = this, { view } = game, w = session.world;
    if (this.hold) this.hold.remove();
    this.hold = null;
    view.clear();
    view.load(w.map);
    view.eye.hold(null);
    view.eye.snap = true;
    this.hud = new Hud(game, this, w);
    game.hudLayer.replaceChildren(this.hud.el);
    const d = view.director;
    d.hud = this.hud;
    d.audio = game.sound;
    d.pad = k => this.seats.length === 1 && game.input.rumble(this.seats[0], k);
    game.input.seats = this.seats;
    game.input.live = true;
    game.input.clear();
    if (!game.root.contains(document.activeElement)) game.root.focus({ preventScroll: true });
    this.upright();
    if (this.info.words) this.hud.note(this.info.words, 6500);
    if (this.turn) game.input.live = false;
  }

  frame(now, dt) {
    if (this.covered) return;                          // the front page is over everything
    const { game, session } = this, { view, input } = game;
    if (!view) {
      if (this.count) this.count.set(String(2026 + Math.round(game.steps * 2)));
      return;
    }
    if (!this.hud) this.begin();
    const w = session.world, stopped = this.paused || !!this.turn || w.phase === 'over';
    let bits = 0;
    for (let i = 0; i < this.seats.length; i++) {
      const b = stopped ? 0 : input.bits(this.seats[i], now);
      if (i === 0) bits = b;
      session.input(this.seats[i].slot, b);
    }
    session.frame(now);
    const step = (this.paused || this.turn) && session.kind === 'local' ? 0 : dt;
    view.frame(w, session.events, session.locals, session, step);
    this.photos.frame(w);
    this.hud.update(w, step, now, bits);
    if (game.sound && now > this.moodAt) this.mood(w, now);
    if (this.overAt) this.ending(w, (now - this.overAt) / 1000);
  }

  mood(w, now) {
    this.moodAt = now + 250;
    const me = this.hud.me(w), ours = this.hud.ours;
    let age = 1, danger = 0;
    if (w.war) {
      age = Math.max(w.teams[0].age, w.teams[1].age);
      const s = w.structs[ours ?? 0], o = w.teams[(ours ?? 0) ^ 1].wonder;
      danger = Math.max(s ? Math.min(1, Math.max(0, 0.45 - s.hp / s.max) / 0.35) : 0, o ? 0.6 + 0.4 * (1 - o.left / 45) : 0);
    } else if (me) danger = Math.min(1, (me.stocks === 1 ? 0.35 : 0) + Math.max(0, me.pct - 80) / 160);
    this.game.sound.mood({ mode: w.mode, age, danger, closing: Math.min(1, w.closing / 30), boss: !!w.boss, year: w.year });
  }

  /** The HUD passes every event on. */
  event(e, w) {
    this.photos.event(e, w, this.session.locals);
    if (e.k === 'hit' && e.on === 'boss') this.striker = e.by;   // the blow that wins it over is always the one just before
    else if (e.k === 'boss' && e.what === 'claim') this.known.claimed = this.striker;
    else if (e.k === 'roll') rolled(this.known.rolls, e, w.odds || this.game.odds);
    else if (e.k === 'call' && w.heroes[e.id] && this.calls.has(w.heroes[e.id].slot)) this.called.set(w.heroes[e.id].slot, e.yes ? 1 : 2);
    else if (e.k === 'world') {
      for (const [slot, call] of this.called) this.calls.get(slot).set(e.i, { call, right: (call === 1) === e.yes });
      this.called.clear();
    }
    if (e.k !== 'over') return;
    this.overAt = performance.now();
    this.game.input.live = false;
    this.hud.el.classList.add('is-over');
    if (this.game.sound) this.game.sound.scene('end');
  }

  /** The winners cheer, their name lands across them, and then the paper's out. */
  ending(w, t) {
    const { game } = this;
    if (!this.cheered && t > CHEER) {
      this.cheered = true;
      const f = game.scenes.cheer(w, this.session.locals);
      if (f) game.view.eye.hold(f);
    }
    if (!this.named && t > WORDS) {
      this.named = true;
      const won = w.war ? TEAMS[w.winner] : w.heroes[w.winner], name = w.war ? won.name : won.name === 'You' ? HEROES[won.hero].name : won.name;
      this.hud.moments.shout(`${name} wins`, { ms: 2600, cls: 'won', color: w.war ? won.color : '', now: true });
    }
    if (t > WORDS + 0.6) this.photos.cheer(w, this.session.locals);
    if (!this.done && t > PAGE) this.finish();
  }
  /** Any key or tap hurries the last beat along. */
  hurry() {
    if (this.overAt && performance.now() - this.overAt > 1500) this.finish();
  }
  async finish() {
    if (this.done) return;
    this.done = true;
    const { game } = this, { world, locals } = this.session, report = { world, info: this.info, locals, calls: this.calls, known: this.known, book: game.odds, photo: this.photos.best(world) };
    const page = await game.go('end', { report });
    this.hud.el.hidden = true;
    game.root.classList.remove('is-playing');
    this.take(false);
    if (page || game.match !== this || game.screen) return;
    game.endMatch();                                   // the page couldn't be had: better the title than nowhere
    game.go('title');
  }

  // ---------------------------------------------------------------- pausing and leaving
  async pause(quiet = false) {
    if (this.overAt) return this.hurry();
    if (!this.hud || this.paused || this.game.over) return;
    this.paused = true;
    this.session.pause(true);
    this.game.input.live = false;
    this.game.input.clear();
    if (this.game.sound) this.game.sound.pause(this.session.kind === 'local');
    const { Pause } = await load('ui/pause.js').catch(() => ({}));
    if (!this.paused || this.closed) return;
    if (!Pause) return this.resume();
    this.game.lay(new Pause(this.game, this));
    if (!quiet) this.game.click('back');
  }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.session.pause(!!this.turn);
    this.game.lay(null);
    this.game.input.live = !this.turn;
    if (this.game.sound) this.game.sound.pause(false);
    this.game.root.focus({ preventScroll: true });
  }
  pointer(e) {
    if (this.overAt) return this.hurry();
    const { input, canvas } = this.game;
    if (e.pointerType === 'touch' && !this.game.small && !this.game.root.classList.contains('is-taking')) this.take(true);
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target !== canvas || this.seats.length > 1) return;
    input.mouse = 32;
    const up = () => {
      input.mouse = 0;
      window.removeEventListener('pointerup', up);
    };
    window.addEventListener('pointerup', up);
  }
  relabel() {
    if (this.hud) this.hud.relabel();
    this.upright();
  }
  resize() {
    if (this.hud) this.hud.resize();
    this.upright();
  }
  /** A match needs a phone on its side. Held upright it waits, and carries on once it's turned. */
  upright() {
    const { game } = this, on = game.shape === 'tall' && game.input.device === 'touch' && !this.overAt && !this.closed;
    if (on === !!this.turn) return;
    if (on) {
      this.turn = h('div.turn', { role: 'alert' }, glyph('turn'), h('b', null, 'Turn your phone sideways'), h('p', null, this.session.kind === 'local' ? 'The match is waiting. It needs both your thumbs.' : 'It needs both your thumbs, and the others are playing.'),
        h('button.plain', { onclick: () => this.pause() }, 'Menu'));
      game.root.append(this.turn);
    } else {
      this.turn.remove();
      this.turn = null;
    }
    if (!this.paused) {
      this.session.pause(on);
      if (this.hud) game.input.live = !on;
      game.input.clear();
    }
  }
  close() {
    this.closed = true;
    if (this.turn) this.turn.remove();
    const { game } = this;
    this.session.leave();
    if (this.hud) this.hud.destroy();
    game.hudLayer.replaceChildren();
    game.root.classList.remove('is-playing');
    this.take(false);
    if (game.view) Object.assign(game.view.director, { hud: null, audio: null, pad: null });
    if (game.sound) game.sound.pause(false);
  }
}
