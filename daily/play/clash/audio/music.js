// The music: one tune at 122 beats a minute that grows by age. It's mixed in plain arithmetic, a beat at a time and a little before
// it's heard, so a slow frame or a sleepy tab doesn't trip it. What plays changes on the bar.
import { Take } from './clay.js';
import { MOTIF, clamp, hz, pitch } from './engine.js';
import { ARPS, BASS, BASSLINES, CALM, CHORDS, DRUMS, FILLS, ORDER, PADS, SECTIONS, rungs } from './patterns.js';

const BPM = 122, STEP = 15 / BPM, AHEAD = 0.5, SWING = 0.09, WATCHED = 4, MENU = 5, END = 6;
// How loud each part is at each age, then under the gaze of the Superintelligence, on the menu, and at the end.
const MIX = {
  drums: [1.3, 1.3, 1.35, 1.3, 1.4], hats: [0.5, 0.42, 0.4, 0.4, 0.36], clap: [0, 0.8, 0.8, 0.75, 0.9], metal: [0, 0, 0.4, 0.36, 0.36],
  bass: [1.05, 0.95, 0.9, 0.8, 1, 0.95, 0.95], arp: [0, 0.7, 0.6, 0.5, 0.45, 1.2, 0.95],
  pad: [0, 0, 0.2, 0.45, 0.3, 0.6, 0.7], lead: [0, 0.6, 0.6, 0.75, 0, 1.05, 0.95],
};

export class Music {
  /** state: { mode, age, danger, closing, boss, year }, kept up to date by whoever made this. */
  constructor(engine, state) {
    const c = engine.ctx, sr = c.sampleRate, half = Math.round(30 / BPM * sr), space = n => new Float32Array(n);
    // A beat is `half` frames at half the sample rate, `beat` at all of it, and `secs` seconds.
    Object.assign(this, { e: engine, state, c, sr, half, beat: half * 2, secs: half * 2 / sr });
    this.muffle = c.createBiquadFilter();
    this.muffle.frequency.value = 18000;
    this.muffle.Q.value = -3;
    this.muffle.connect(engine.music);
    this.bus = engine.gain(0, this.muffle);
    this.mix = { drums: space(half * 2), dry: space(half), wet: space(half), left: space(half), right: space(half) };
    this.echo = space(2 * Math.round(half * 0.75)); // six sixteenths: the left hears it after three, the right after six
    this.now = 'off';
    this.live = false; // the beat is running, rather than waiting for the countdown
    this.queue = [];
    this.spare = [];
    this.loud = this.quiet = this.gap = this.looked = 0;
    this.clear();
  }
  clear() {
    this.takes = [];
    this.bars = [];
    this.n = this.at = this.under = this.low = this.wasL = this.wasR = this.sang = 0;
    this.rising = false;
    this.echo.fill(0);
  }

  scene(name) {
    if (name === this.now) return;
    const t = this.c.currentTime;
    this.now = name;
    this.live = false;
    this.fade(0, t, 0.09);
    if (name !== 'off') this.begin(Math.max(t + 0.35, this.quiet));
  }
  fade(v, t, secs) {
    this.bus.gain.cancelScheduledValues(t);
    this.bus.gain.setTargetAtTime(v, t, secs);
  }
  /** From the top, at time t, forgetting whatever was written for after it. */
  begin(t) {
    for (const q of this.queue) if (q.end > t) q.s.stop(t);
    this.clear();
    this.next = Math.round(t * this.sr);
    this.fade(0, t - 0.04, 0.008);
    this.bus.gain.setTargetAtTime(1, t, 0.002);
  }
  /** The countdown is over: the beat starts here. */
  go(t) {
    if (this.now !== 'match') return;
    this.live = true;
    this.begin(t);
  }
  /** Leave room for a fanfare: nothing for this long, and then the next scene. */
  rest(secs) {
    const t = this.c.currentTime;
    this.quiet = t + secs;
    this.fade(0, t, 0.07);
    if (this.now === 'end') this.begin(this.quiet);
    else this.now = 'off';
  }
  /** At t everything drops out, like a held breath, and comes back on a beat. */
  hold(t, secs) {
    if (this.now !== 'match' || !this.live) return;
    const next = this.next / this.sr;
    this.fade(0.03, t, 0.015);
    this.bus.gain.setTargetAtTime(1, next + Math.ceil((t + secs - next) / this.secs) * this.secs - 0.01, 0.01);
  }
  volume(v, secs) {
    this.loud = v;
    this.duck(0, 0, secs);
  }
  duck(depth, secs, fall = 0.02) {
    const { gain } = this.e.music, t = this.c.currentTime;
    gain.cancelScheduledValues(t);
    gain.setTargetAtTime(this.loud * (1 - clamp(depth)), t, fall);
    if (depth) gain.setTargetAtTime(this.loud, t + secs, 0.28);
  }
  hush(on) {
    this.muffle.frequency.setTargetAtTime(on ? 420 : 18000, this.c.currentTime, 0.08);
  }
  /** The chord sounding at time t, for effects to be in tune with. */
  chordAt(t) {
    return (this.bars.filter(b => b.t <= t + 0.03).pop() || { chord: CHORDS.Dm }).chord;
  }
  /** Which column of MIX: the age (or in a brawl, which has none, the years), unless there's something else going on. */
  get stage() {
    const { mode, age, year, boss } = this.state;
    if (this.now !== 'match') return this.now === 'end' ? END : MENU;
    if (boss) return WATCHED;
    return mode === 'brawl' ? clamp(1 + Math.floor((year - 2026.9) / 4.7), 1, 3) : mode === 'practice' ? 1 : clamp(age | 0, 0, 3);
  }

  /** Write whatever is due soon. A timer calls this; when it has been slow, look further ahead. */
  tick() {
    const now = this.c.currentTime;
    this.gap = Math.max(now - this.looked, this.gap * 0.9);
    this.looked = now;
    while (this.queue.length && this.queue[0].end < now - 0.05) this.spare.push(this.queue.shift().buf);
    if (this.now === 'off') return;
    const late = Math.ceil(((now + 0.01) * this.sr - this.next) / this.beat);
    if (late > 0) { // slept through some: carry on in time, rather than playing them all at once
      this.n += late;
      this.next += late * this.beat;
    }
    while (this.next < (now + clamp(this.gap * 1.5, AHEAD, 1.8)) * this.sr) this.write();
  }
  /** One beat: the drums at the full sample rate, the rest, which has nothing up high, at half. */
  write() {
    const { beat, half, sr, mix, next, bars } = this, bar = this.n >> 2, q = this.n & 3;
    if (!bars.length || bars[bars.length - 1].bar !== bar) this.startBar(bar, next / sr - q * this.secs);
    this.kicks = [];
    const part = this.now !== 'match' ? 'calm' : this.live ? 'fight' : 'wait';
    for (let i = 0; i < 4; i++) this[part](bar, q * 4 + i, (i + (i & 1 ? SWING : 0)) / 4);
    for (const k in mix) mix[k].fill(0);
    this.takes = this.takes.filter(t => t.play(mix[t.to], t.to === 'drums' ? beat : half));
    const buf = this.spare.pop() || this.c.createBuffer(2, beat, sr), s = this.c.createBufferSource();
    this.blend(buf.getChannelData(0), buf.getChannelData(1));
    s.buffer = buf;
    s.connect(this.bus);
    s.start(next / sr);
    this.n++;
    this.next += beat;
    this.queue.push({ s, buf, end: this.next / sr });
  }
  /** Put the parts together, with the echo, and each kick pushing everything but the drums down a little. */
  blend(L, R) {
    const { mix: { drums, dry, wet, left, right }, echo } = this, size = echo.length, fall = Math.exp(-2 / (0.075 * this.sr));
    const tiny = 1e-18; // keeps silence from becoming the very small numbers that processors are slow at
    let { under, at, low, wasL, wasR } = this;
    for (let i = 0, k = 0; i < this.half; i++) {
      if (i === this.kicks[k]) {
        under = 0.42;
        k++;
      }
      under = under * fall + tiny;
      const a = echo[(at + size / 2) % size], b = echo[at], mid = dry[i] + wet[i];
      const l = (1 - under) * (mid + left[i] + a), r = (1 - under) * (mid + right[i] + b * 0.9);
      low += (b - low) * 0.3;
      echo[at] = wet[i] * 0.34 + low * 0.4 + tiny;
      if (++at === size) at = 0;
      const d = drums[i * 2], e = drums[i * 2 + 1];
      L[i * 2] = wasL + d;
      R[i * 2] = wasR + d;
      L[i * 2 + 1] = (wasL + l) / 2 + e;
      R[i * 2 + 1] = (wasR + r) / 2 + e;
      wasL = l;
      wasR = r;
    }
    Object.assign(this, { under, at, low, wasL, wasR });
  }

  startBar(bar, t) {
    const { danger, closing } = this.state, s = this.stage, turn = bar & 7;
    this.section = SECTIONS[s === END ? 'home' : closing > 0 && s < MENU ? 'climb' : ORDER[(bar >> 3) % ORDER.length]];
    const { chords } = this.section, name = chords[turn], chord = CHORDS[name];
    Object.assign(this, { s, danger, closing, chord, rungs: rungs(chord[1]), bars: [...this.bars.slice(-3), { bar, t, chord }] });
    if (this.now === 'match' && !this.live) return;
    if (closing > 0 && !this.rising) this.rise();
    if (chords[turn - 1] !== name) {
      let n = 1;
      while (chords[turn + n] === name) n++;
      this.pad(PADS[name], MIX.pad[s], n, s < MENU ? 0.2 : 0.5);
    }
    if (s === WATCHED && !(bar & 1)) this.pad([38, 45, 56], 0.6, 2, 0.9);
  }
  // The next three each play one step, i, of the bar's sixteen; at is where in its beat that falls.
  /** Waiting for the countdown. */
  wait(bar, i, at) {
    if (bar > 7) this.live = true; // nobody counted: start anyway
    if (!(bar & 1) && !i) this.pad([38, 45, 50], 0.4, 2.4, 1.2);
    if (!(i & 1)) this.strike('shaker', 'hats', at, i & 3 ? 0.4 : 0.8);
  }
  fight(bar, i, at) {
    const { s, danger, closing, chord } = this, turn = bar & 7, soft = i & 3 ? 0.7 : 1;
    const fill = turn === 7 && i > 7 && s < WATCHED ? FILLS[(bar >> 3) % FILLS.length] : null;
    const drum = (part, name, to, k = 1, rate = 1) => {
      const list = DRUMS[part][s], g = { x: 1, o: 0.5 }[list[(bar >> 1) % list.length][i]];
      if (g) this.strike(name, to, at, g * k, rate);
      return g === 1;
    };
    if (!fill && drum('kick', s > 1 ? 'thump' : 'kick', 'drums')) this.kicks.push(Math.round(at * this.half));
    if (!fill) drum('clap', 'clap', 'clap');
    else if (fill[1][i - 8] === 'x') this.strike(fill[0], 'drums', at, 0.6, fill[0] === 'tom' ? 1.5 - i * 0.05 : 1);
    drum('open', 'open', 'hats', 0.7);
    drum('metal', i % 3 ? 'tin' : 'clank', 'metal', 1, 0.9 + (i % 5) * 0.12);
    if (closing < 0.25) drum('hat', 'hat', 'hats');
    else this.strike('hat', 'hats', at, i & 1 ? 0.6 : 1);
    if (closing > 0.5) this.strike('hat', 'hats', at + 0.125, 0.45);
    if (closing > 0 && turn > 3 && !(i & (turn > 5 ? 1 : 3))) this.strike('snare', 'drums', at, 0.2 + turn * 0.05);
    if (!turn && !i && bar && s < WATCHED) this.strike('crash', 'hats', at, 0.8);

    const b = BASSLINES[s][(bar >> 1) % 2][i];
    if (b !== '.') this.note('bass', 'bass', chord[0] - 24 + BASS[b], at, s === WATCHED ? 7 : 2.4, i ? 0.9 : 1);
    if (danger > 0.25) this.note('bass', 0.6 * clamp(danger * 1.3 - 0.3), chord[0] - 12 + (turn & 1 && i > 7 ? 1 : 0), at, 0.7, soft);
    if (!s) return;
    const arps = ARPS[s === 1 || s === WATCHED ? 0 : 1], a = arps[(bar >> 2) % arps.length][i], up = closing > 0 ? turn >> 1 : 0;
    if (a !== '.') this.note('pluck', 'arp', chord[0] - (up ? 0 : 12) + this.rungs[Math.min(9, +a + up)], at, 3, soft);
    if (s === 3) this.sing(turn, i, at);
    const m = [0, 2, 4, 8].indexOf(i); // before then, only a hint of the tune, every sixteen bars
    if (s < 3 && !(bar & 15) && m >= 0) this.note('bell', 'lead', pitch(chord, MOTIF[m] + 3), at, 16, 0.8);
  }
  /** The menu and the end: the same tune, sitting down. When it rests, the keys answer it from an octave up. */
  calm(bar, i, at) {
    const { s, chord: [root] } = this, turn = bar & 7, a = CALM[(bar >> 2) % CALM.length][i], tune = s === END ? turn & 2 : !(turn & 2);
    if (!i) this.note('bass', 'bass', root - 24, at, 14, 0.9);
    if (a !== '.') this.note('keys', 'arp', root + this.rungs[a] - (tune && root > 59 ? 12 : 0), at, 7, 0.7 + 0.1 * Math.random());
    if (s === END) return this.sing(turn, i, at);
    const n = this.section.lead[turn * 16 + i];
    if (tune && n) this.note('bell', 'lead', n[0], at, n[1] + 3, 0.8);
  }

  /** Add something to the mix. part: a row of MIX, or a level. o.at: when in this beat, from 0 to 1. The rest of o is a Take's. */
  add(name, part, g, o, to = 'dry') {
    const level = g * (typeof part === 'number' ? part : MIX[part][this.s] || 0), sr = to === 'drums' ? this.sr : this.sr / 2;
    const t = new Take(this.e.bank.get(name), sr, { ...o, g: level, at: (o.at || 0) * this.secs }, to === 'right');
    t.to = to;
    if (level > 0) this.takes.push(t);
    return t;
  }
  strike(name, part, at, g, rate = 1) {
    this.add(name, part, g * (0.93 + Math.random() * 0.14), { at, rate }, 'drums');
  }
  /** A note, let go after `len` steps. */
  note(name, part, midi, at, len, g) {
    this.add(name, part, g, { at, f: hz(midi), h: len * STEP }, name === 'bass' ? 'dry' : 'wet');
  }
  pad(notes, g, bars, a) {
    for (const n of notes) for (const side of ['left', 'right']) {
      const t = this.add('pad', g, 0.5, { f: hz(n), a, h: bars * 16 * STEP - a, d: 0.3 + a * 2 }, side);
      t.x = Math.random() * t.size;
    }
  }
  /** The lead, sliding a little from one note to the next, trembling on the long ones. */
  sing(bar, i, at) {
    const [midi, len] = this.section.lead[bar * 16 + i] || [];
    if (!midi) return;
    const f = hz(midi), was = (this.sang || f * 0.985) / f, h = len * STEP * 0.97;
    const t = this.add('voice', 'lead', 1, { at, f, a: 0.02, h, d: 0.22 }, 'wet'), { level } = t;
    t.bend = secs => {
      const x = Math.max(0, secs), slide = x < 0.045 ? was ** (1 - x / 0.045) : 1;
      t.rate = t.pace * slide * (1 + (h > 0.8 ? 0.0075 * clamp(x * 2 - 0.4) * Math.sin(x * 33) : 0));
      t.level = level * (0.75 + 0.25 * Math.exp(-x * 5));
    };
    this.sang = f;
  }
  /** A staircase that only goes up: one tone in five octaves, each fading in at the bottom and out at the top. */
  rise() {
    this.rising = true;
    for (let i = 0; i < 5; i++) {
      const t = this.add('voice', 1, 1, { f: 36.7 });
      t.bend = secs => {
        const x = (i + secs / 9) % 5;
        t.rate = t.pace * 2 ** x;
        t.level = (0.12 + 0.38 * this.closing) * Math.sin(Math.PI * x / 5) ** 2;
      };
    }
  }
}
