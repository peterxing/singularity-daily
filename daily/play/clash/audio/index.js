// Singularity: Clash of Futures. All the game's sound, worked out as it plays: there are no audio files.
import { Engine, clamp, db, vary } from './engine.js';
import { HITS } from './hits.js';
import { POWERS } from './powers.js';
import { WORLD } from './world.js';
import { UI } from './ui.js';
import { Music } from './music.js';

const SOUNDS = { ...HITS, ...POWERS, ...WORLD, ...UI };
const CLIMBS = new Set(['hit', 'thud', 'pop', 'pay', 'pew']); // these rise in pitch as they come faster
const CRISP = new Set(['hit', 'cast', 'pop', 'pay', 'pew', 'card', 'block']); // the rest have little up high, so half the sample rate does
const MERGE = 0.025;
const wake = ctx => Promise.resolve(ctx.resume()).catch(() => {}); // it's refused until there's been a tap

export class Sound {
  /** context: an AudioContext or OfflineAudioContext to use, for tests. Otherwise there isn't one until the first tap. */
  constructor({ music = 0.6, effects = 0.9, context = null } = {}) {
    this.levels = { music, effects };
    this.engine = this.music = null;
    this.where = 'off';
    this.state = { mode: 'war', age: 0, danger: 0, closing: 0, boss: false, year: 2027 };
    this.paused = this.hidden = false;
    this.last = new Map(); // what sounded most recently, by name and kind
    this.runs = new Map(); // how busy each name is
    if (context) this.start(context);
  }

  /** Call from a tap or a key, as often as you like. Browsers stay silent until then. */
  unlock() {
    if (this.engine && this.engine.ctx.state === 'closed') this.stop();
    const Context = window.AudioContext || window.webkitAudioContext;
    try {
      if (!this.engine) this.start(new Context({ latencyHint: 'interactive' }));
    } catch {
      return; // no Web Audio here, or no way out for it
    }
    const { ctx } = this.engine;
    if (ctx.state === 'running' || this.hidden || this.offline) return;
    wake(ctx);
    const s = ctx.createBufferSource(); // older iPhones only open up for something played inside the tap
    s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    s.connect(ctx.destination);
    s.start();
  }
  start(ctx) {
    this.offline = 'startRendering' in ctx;
    this.engine = new Engine(ctx);
    this.music = new Music(this.engine, this.state);
    this.volume({}, 0.001);
    this.scene(this.where);
    if (!this.offline) this.timer = setInterval(() => this.tick(), 90);
  }
  /** Get ahead with what hasn't been made, write the music that's due, and let go of what has finished. */
  tick() {
    const { ctx, bank } = this.engine;
    if (!this.offline) bank.stock(4);
    if (!this.offline && ctx.state !== 'running') return;
    this.music.tick();
    this.engine.sweep(ctx.currentTime);
  }

  play(name, pan = 0, o = {}) {
    if (!this.paused) this.make(name, pan, o);
  }
  ui(name) {
    this.make('ui ' + name, 0, {});
  }
  make(name, pan, o) {
    const [level, prio, recipe] = SOUNDS[name] || [], { engine, music } = this;
    if (!recipe || !engine || this.hidden || (!this.offline && engine.ctx.state !== 'running')) return;
    const now = engine.ctx.currentTime + 0.004, lag = o.delay || 0, t = now + lag, k = o.k ?? 1;
    // far is how many metres past the edge of the picture it is. The less a sound matters, the sooner that makes it half as loud.
    const far = o.far || 0, near = 1 / (1 + (far / (prio < 7 ? 5 + 2 * prio : 60)) ** 1.5);
    if (near < 0.2 && prio < 8) return;

    const key = name + (o.kind || o.hero || o.type || '') + (o.slot ?? ''), was = this.last.get(key);
    if (was && Math.abs(t - was.t) < MERGE && k < was.k + 0.2) {
      was.v.swell(1 + 0.12 * Math.min(4, ++was.n));
      return;
    }
    const run = this.runs.get(name) || { t: -9, heat: 0, up: 0 };
    run.heat = run.heat * Math.exp((run.t - t) * 4) + 1;
    run.up = t - run.t < 0.45 ? Math.min(run.up + 1, 7) : 0;
    run.t = t;
    this.runs.set(name, run);

    const crowded = run.heat > 2.5 ? (2.5 / run.heat) ** 0.7 : 1, close = o.mine === true ? 1.15 : o.mine === false ? 0.75 : 1;
    const v = engine.voice({ at: now, lag, pan, gain: vary(db(level) * near * crowded * close, 0.06), prio: prio * near + k,
      half: !CRISP.has(name), dull: far > 1 ? 13000 / (1 + far / 5) : 0, key: music.chordAt(t) });
    if (!v) return;
    v.p = vary(1, 0.03) * (CLIMBS.has(name) ? 2 ** (run.up * 0.4 / 12) : 1);
    recipe(v, o);
    v.done();
    this.last.set(key, { t, v, k, n: 0 });
    if (name === 'go' || (name === 'hit' && !music.live)) music.go(t + 0.05);
    else if (name === 'win' || name === 'lose') music.rest(name === 'win' ? 3.4 : 3);
    else if (name === 'ult' && o.hero === 'docket') music.hold(t + 0.27, 1.2);
    else if (o.effect === 'pause') music.hold(t + (o.settle ?? 0.8), 2);
  }

  duck(depth = 0.5, secs = 0.4) {
    if (this.music) this.music.duck(depth, secs);
  }
  scene(name) {
    this.where = name;
    if (this.music) this.music.scene(name);
  }
  mood(m) {
    Object.assign(this.state, m);
  }
  volume({ music = this.levels.music, effects = this.levels.effects }, secs = 0.03) {
    this.levels = { music: clamp(music), effects: clamp(effects) };
    if (!this.engine) return;
    this.engine.effects.gain.setTargetAtTime(this.levels.effects ** 2, this.engine.ctx.currentTime, secs);
    this.music.volume(this.levels.music ** 2 * (this.paused ? 0.4 : 1), secs);
  }
  /** A paused match: the music goes next door, and everything but the interface stops. */
  pause(on) {
    if (this.paused === !!on) return;
    this.paused = !!on;
    if (!this.engine) return;
    this.volume({});
    this.music.hush(this.paused);
    if (on) for (const v of this.engine.voices) v.cut(this.engine.ctx.currentTime);
  }
  /** The tab is hidden, or back. */
  hide(on) {
    this.hidden = !!on;
    if (!this.engine || this.offline) return;
    const { ctx, master } = this.engine;
    master.gain.setTargetAtTime(on ? 0 : 0.5, ctx.currentTime, 0.015);
    clearTimeout(this.sleep);
    if (on) this.sleep = setTimeout(() => ctx.state === 'running' && ctx.suspend().catch(() => {}), 80);
    else wake(ctx);
  }
  stop() {
    clearInterval(this.timer);
    clearTimeout(this.sleep);
    this.engine = this.music = null;
    this.last.clear();
  }
  dispose() {
    const ctx = this.engine && this.engine.ctx;
    this.stop();
    if (ctx && ctx.state !== 'closed' && ctx.close) ctx.close().catch(() => {});
  }
}
