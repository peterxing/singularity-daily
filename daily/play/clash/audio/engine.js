// The desk: two buses, a limiter, and the voices. It takes any context, live or offline, so a test renders what a player hears.
import { Bank, Take, along } from './clay.js';
import { THINGS } from './things.js';

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const db = n => 10 ** (n / 20);
export const hz = midi => 440 * 2 ** ((midi - 69) / 12);
export const vary = (x, k) => x * (1 + (Math.random() * 2 - 1) * k);
/** The midi number of step n of a chord: 0 is its root, near D4, 1 the third, 2 the fifth, 3 the root above; a half is the second. */
export const pitch = ([root, third], n) => {
  const oct = Math.floor(n / 3);
  return n > 23 ? n : root + 12 * oct + (n % 1 ? 2 : [0, third, 7][n - oct * 3]); // 24 and up are midi numbers already
};
export const MOTIF = [-1, 0, 0.5, 2]; // the game's four notes, as steps of whatever chord is sounding

const VOICES = 40;
// The limiter is fed at half level. After it, this curve takes off the gain a compressor adds of its own accord, puts the half back,
// and bends from 0.75 up, so that nothing passes 0.98.
const OUT = Float32Array.from({ length: 4097 }, (_, i) => {
  const x = i / 2048 - 1, a = Math.abs(x) * 2 / 1.68;
  return Math.sign(x) * (a < 0.75 ? a : 0.75 + 0.23 * Math.tanh((a - 0.75) / 0.23));
});
const shelves = new Map(); // what's been made outlives the engine, in case there's another

export class Engine {
  constructor(ctx) {
    this.ctx = ctx;
    this.voices = [];
    this.spare = {};
    this.sheets = [0, 1, 2].map(() => new Float32Array(50000));
    if (!shelves.has(ctx.sampleRate)) shelves.set(ctx.sampleRate, new Bank(ctx.sampleRate, THINGS));
    this.bank = shelves.get(ctx.sampleRate);
    const out = ctx.createWaveShaper(), limit = ctx.createDynamicsCompressor();
    out.curve = OUT;
    out.connect(ctx.destination);
    for (const [k, v] of [['threshold', -9], ['knee', 3], ['ratio', 16], ['attack', 0.0015], ['release', 0.13]]) limit[k].value = v;
    limit.connect(out);
    this.master = this.gain(0.5, limit);
    this.effects = this.gain(0, this.master);
    this.music = this.gain(0, this.master);
  }
  gain(v, to) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    g.connect(to);
    return g;
  }
  /** Used buffers of one size. Using them again keeps a long fight from leaving litter. */
  used(size) {
    return (this.spare[size] = this.spare[size] || []);
  }
  /** Three sheets to mix n frames on, wiped. */
  paper(n) {
    if (this.sheets[0].length < n) this.sheets = this.sheets.map(() => new Float32Array(n * 1.5));
    return this.sheets.map(s => s.fill(0, 0, n));
  }
  /** Something to build a sound in, or null when everything already sounding matters more. */
  voice(o) {
    const now = this.ctx.currentTime;
    this.sweep(now);
    const all = this.voices.filter(v => !v.over);
    if (all.length >= VOICES) {
      const low = all.reduce((a, b) => (b.prio < a.prio ? b : a));
      if (low.prio > o.prio) return null;
      low.cut(now);
    }
    const v = new Voice(this, o);
    this.voices.push(v);
    return v;
  }
  sweep(now) {
    this.voices = this.voices.filter(v => v.end + 0.06 > now || v.free());
  }
}

/** One sound, built out of things from the bank. They're matched: anything at level 1 is as loud as anything else at 1. */
class Voice {
  /** key: the chord to be in tune with. lag: when it starts, after now. dull: a cutoff in hertz. half: mix at half the sample rate. */
  constructor(e, { at, key, lag, gain, pan, dull, prio, half }) {
    Object.assign(this, { e, key, lag, gain, dull, prio, t: at, end: at, takes: [], frames: 0, buf: null, source: null, over: false });
    this.sr = e.ctx.sampleRate / (half ? 2 : 1);
    this.p = this.more = 1; // every rate is multiplied by p, and anything done a number of times is done `more` times that
    this.pan = (clamp(pan, -1, 1) * 0.7 + 1) * Math.PI / 4;
    this.level = e.gain(gain, e.effects);
  }
  cut(now) {
    this.level.gain.setTargetAtTime(0, now, 0.006);
    this.end = Math.min(this.end, now + 0.05);
    this.over = true;
  }
  free() {
    this.level.disconnect();
    if (!this.buf) return;
    this.source.stop();
    this.e.used(this.buf.length).push(this.buf);
    this.buf = null;
  }
  swell(k) {
    this.level.gain.setTargetAtTime(this.gain * k, this.e.ctx.currentTime, 0.004);
  }

  // What a recipe can do. Each of these gives back the voice, for the next.
  /** So many decibels quieter, all of it. */
  down(n) {
    this.level.gain.value = this.gain *= db(-n);
    return this;
  }
  /** How hard a blow it is, from 0 to 1, which makes it up to `range` decibels quieter. */
  power(k, range) {
    this.k = k;
    return this.down(range * (1 - k ** 0.65));
  }
  /**
   * A thing, at a rate, or between two by how hard it is; so loud; `at` seconds in. With d it dies in d seconds; without, in its own time.
   * It's never quite the same twice.
   */
  hit(name, rate = 1, g = 1, at = 0, d = 0) {
    const r = rate.length ? lerp(...rate, this.k) : rate;
    return this.put(name, { rate: vary(r * this.p, 0.03), g: vary(g, 0.06), at, ...(d && { h: 0, d }) });
  }
  /** The same, tuned to step n of the chord that's sounding, or to a midi number. */
  note(name, n, g = 1, at = 0, d = 0) {
    return this.put(name, { f: this.hertz(n), g, at, ...(d && { h: 0, d }) });
  }
  /** Notes one after another. */
  run(name, notes, gap, g, at = 0, d = 0) {
    notes.forEach((n, i) => this.note(name, n, g, at + i * gap, d));
    return this;
  }
  /** Notes together, in a steady wave, every other one a hair sharp. bend: how far they slide, as a ratio. o: see tone. */
  chord(wave, notes, g, { bend = 0, ...o } = {}) {
    notes.forEach((n, i) => {
      const f = this.hertz(n) * (i % 2 ? 1.003 : 0.997);
      this.tone(wave, f, g, { ...o, to: bend * f });
    });
    return this;
  }
  /** A chord that opens like a filter: the bright part swells after the round one, and is gone before it. */
  brass(notes, g, { at = 0, a = 0.05, h = 0.2, d = 0.8 } = {}) {
    return this.chord('soft', notes, g, { at, a, h, d }).chord('saw', notes, g * 0.8, { at, a: a + h * 0.8, h: h * 0.2, d: d * 0.6 });
  }
  /** A steady wave: up in a, held for h, dying in d, and sliding to `to` or along a list of them. vib: [times a second, how far]. chop: cut
   * out so many times a second. */
  tone(wave, f, g, { to = 0, at = 0, a = 0.003, h = 0, d = 0.2, vib = [0, 0], chop = 0 } = {}) {
    this.put(wave, { f, g, at, a, h, d });
    if (!to && !vib[0] && !chop) return this;
    const path = to ? [f].concat(to) : f, t = this.takes[this.takes.length - 1];
    t.bend = x => {
      t.rate = t.pace * along(path, Math.max(0, x) / (a + h + d)) / f * (1 + vib[1] * Math.sin(x * vib[0] * 6.283));
      if (chop) t.level = (x * chop) % 1 < 0.5 ? g : g * 0.12;
    };
    return this;
  }
  /** f(at, i), n times (or more), gap seconds apart, the gap growing by `ease` each time. */
  times(n, gap, f, ease = 1) {
    for (let i = 0, at = 0; i < Math.round(n * this.more); i++, at += gap, gap *= ease) f(at, i);
    return this;
  }
  hertz(n) {
    return hz(pitch(this.key, n));
  }
  put(name, o) {
    if (!o.g) return this;
    const thing = this.e.bank.get(name);
    for (const to of thing.a === thing.b ? [0] : [1, 2]) { // the middle, or left and right
      const t = new Take(thing, this.sr, { ...o, at: o.at + this.lag }, to === 2);
      t.to = to;
      this.takes.push(t);
      this.frames = Math.max(this.frames, t.at + Math.ceil(t.lasts));
    }
    return this;
  }

  /** Mix it all into one buffer, and play that. */
  done() {
    const { e, frames: n, sr, pan } = this, { ctx } = e, half = sr < ctx.sampleRate, sheets = e.paper(n), [mid, left, right] = sheets;
    const size = 2 ** Math.max(12, Math.ceil(Math.log2(half ? n * 2 : n))), l = Math.SQRT2 * Math.cos(pan), r = Math.SQRT2 * Math.sin(pan);
    const buf = e.used(size).pop() || ctx.createBuffer(2, size, ctx.sampleRate), L = buf.getChannelData(0), R = buf.getChannelData(1);
    const c = this.dull ? 1 - Math.exp(-6.283 * this.dull / sr) : 1;
    for (const t of this.takes) t.play(sheets[t.to], n);
    for (let i = 0, y = 0, a = 0, b = 0; i < n; i++) {
      const wasA = a, wasB = b;
      y += (mid[i] - y) * c + 1e-18;
      a = (y + left[i]) * l;
      b = (y + right[i]) * r;
      if (half) {
        L[i * 2] = (wasA + a) / 2;
        R[i * 2] = (wasB + b) / 2;
        L[i * 2 + 1] = a;
        R[i * 2 + 1] = b;
      } else {
        L[i] = a;
        R[i] = b;
      }
    }
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(this.level);
    s.start(this.t, 0, n / sr);
    Object.assign(this, { buf, source: s, takes: [], end: this.t + n / sr });
  }
}
