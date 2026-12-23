// The world around the fight: the departures board, the clock and its forecasts, ages, buildings, the Superintelligence, the end.
import { MOTIF, vary } from './engine.js';

/** A split-flap turning through n cards and landing: quick at first, then slower, never even. */
const flaps = (v, n, g = 1, at = 0) => v.times(n, 0.036, (t, i) => {
  const last = i === n - 1;
  v.hit('flap' + (Math.random() * 3 | 0), last ? 0.84 : vary(1.06, 0.06), g * (last ? 0.8 : vary(0.47, 0.25)), at + vary(t, 0.06));
}, 1.11);
/** The needle settles: ticks further and further apart, until the answer. */
const needle = (v, secs, g, n = 4 + Math.round(secs * 9)) => v.times(n, 1 / n,
  x => v.hit('wood', 1.5 - x * 0.5, g * (0.5 + x * 0.3), secs * (1 - (1 - x) ** 0.6), 0.03));
/** The motif in its own rhythm, on bells. */
const motif = (v, gap, g, at, d) => [0, 1, 2, 4].forEach((s, i) => v.note('bell', MOTIF[i], g, at + s * gap, i === 3 ? d : d * 0.4));
/** The Superintelligence's chord: two of everything, a hair apart, so that it breathes. One note isn't where you'd put it. */
const mind = (v, notes, g, a, d, bend = 0) => v.chord('sine', notes.slice(0, 2), g, { a, h: d * 0.2, d, bend })
  .chord('soft', [...notes, ...notes.map(n => n + 0.07)], g * 0.5, { a, h: d * 0.2, d, bend });
const wreck = (v, k) => v.down(6 * (1 - k)).hit('blast', 1 - 0.3 * k, 0.8, 0, 0.7 + 1.1 * k).hit('thump', 0.75, 0.6).hit('sub', 0.75, 0.8)
  .hit('crack', 0.7, 0.5).hit('rubble', 1.05 - 0.3 * k, 0.8, 0.05).hit('sizzle', 0.6, 0.4, 0.1).hit('room', 0.6, 0.5);

export const WORLD = {
  /** n: how many cards go by. */
  flap: [-7, 2, (v, { n = 7 }) => flaps(v, n)],
  /** The needle has begun to swing: a tick each time it crosses the middle. */
  clock: [-4.5, 6, (v, { k = 0.5 }) => v.down(6 * (1 - k))
    .times(3, 0.349, (at, i) => v.hit('wood', i % 2 ? 1 : 1.2, 1, at).hit('block', i % 2 ? 1.3 : 1.6, 0.5, at))],
  /** A forecast's month has come: the needle settles, for so long, and the board says yes. k: how unlikely it was. */
  worldyes: [4.8, 9, (v, { settle = 0.8, k = 0.5 }) => {
    const at = settle + 0.03;
    if (settle) needle(v, settle, 0.6);
    flaps(v, 5, 0.6, settle).hit('thump', 1, 0.6, at).chord('soft', [-3, -2, -1, 0], 0.35, { at, a: 0.05, d: 1.2 });
    motif(v, 0.078, 0.7, at, 1 + k);
  }],
  worldno: [-1, 8, (v, { settle = 0.8 }) => {
    if (settle) needle(v, settle, 0.8);
    flaps(v, 3, 0.8, settle).note('bar', -1, 0.8, settle + 0.02, 0.3).note('bar', -3, 0.9, settle + 0.16, 0.45);
  }],

  /** A side reaches a new age: a chord that climbs, with one more voice each time. Theirs is lower and darker than ours. */
  age: [6, 8, (v, { us, k = 0.34 }) => v.down(us ? 3.4 + 2.4 * k : 8.8 + 2.2 * k).hit('thump', 0.85, 0.6)
    .tone('sine', 60, 0.5, { to: 118, a: 0.4, d: 0.5 }).times(3 + k * 3, 0.11, (at, i) => {
      const o = { at, a: 0.08, h: 0.25 + 0.4 * k, d: 1.4 - at };
      if (us) v.brass([i], 0.5, o).note('bell', i + 3, 0.55, at, 0.9);
      else v.chord('soft', [i - 3], 0.7, o);
    })],
  draft: [-0.6, 7, v => v.times(3, 0.075, (at, i) => v.hit('puff', 1.1 + i * 0.12, 0.6, at).note('bar', i + 1, 0.7, at + 0.02, 0.35))],
  card: [1, 5, (v, { mine }) => v.hit('puff', 1.3, 0.6).hit('flap1', 0.9, 0.6, 0.05)
    .run('bell', [2, 3, 5], 0.05, mine ? 0.6 : 0, 0.06, 0.6)],
  /** Compute: splinters of glass, one for every few. */
  pay: [2, 7, (v, { k = 0.3 }) => {
    const n = 2 + Math.round(k * 5);
    v.down(5 * (1 - k)).times(n, 0.045, (at, i) => v.note('glass', i + 3, 0.5, at, 0.16)).note('bar', n, 0.7, n * 0.045, 0.4);
  }],
  build: [-3, 3, v => v.hit('knock', 0.8).hit('smack', 0.7, 0.4)
    .times(4, 0.11, (at, i) => v.hit(i % 2 ? 'tin' : 'clank', 0.95, 0.55, 0.12 + at, 0.12))],
  built: [1.3, 4, v => v.hit('thump', 1.05, 0.7).hit('clank', 0.6, 0.6, 0, 0.3).run('bar', [0, 2], 0.1, 0.8, 0.07)],
  destroy: [8, 9, (v, { k = 0.5 }) => wreck(v, k)],
  /** A place taken: up for us, down for them. */
  site: [3, 7, (v, { us }) => v.down(us ? 0 : 3.5).hit('block', 0.9, 0.8).run('bar', us ? [0, 2, 3] : [-1, -3], 0.09, 0.8, 0.03, 0.5)],
  ping: [5.4, 7, v => v.run('bar', [3, 3], 0.13, 0.9, 0, 0.35)],
  count: [-0.5, 9, v => flaps(v, 3, 0.7).note('bar', 0, 0.8, 0.05).hit('tom', 0.85, 0.7, 0.05)],
  go: [3.6, 9, v => flaps(v, 3, 0.6).hit('thump', 1, 0.8, 0.05).hit('crack', 0.8, 0.4, 0.05).hit('swish', 0.6, 0.5, 0.03)
    .chord('saw', [50, 57, 62, 69], 0.45, { at: 0.05, d: 0.4 }).chord('soft', [50, 57, 62, 69], 0.4, { at: 0.05, d: 0.9 })],

  bossarrive: [-1, 9, v => mind(v, [38, 45, 53, 56, 64], 1, 1.3, 4.4).hit('gust', 0.7, 0.35).note('bell', 80, 0.3, 1.1)],
  bossclaim: [1.2, 9, v => {
    mind(v, [38, 45, 53, 57, 65], 0.7, 0.12, 2.4).hit('thump', 0.8, 0.8).hit('crowd', 0.95, 0.5, 0.1);
    motif(v, 0.12, 0.7, 0.1, 1.5);
  }],
  bossleave: [-2.5, 8, v => mind(v, [45, 56, 62, 68], 0.8, 0.6, 2.6, 1.5).hit('gust', 1, 0.25)],
  bossdown: [4.2, 9, v => mind(wreck(v, 0.8), [38, 44, 53], 0.7, 0.05, 2, 0.6)],
  wonderstart: [3.1, 9, v => v.hit('thump', 0.8, 0.9).chord('saw', [38, 45, 50, 57], 0.45, { a: 1.1, d: 0.9 })
    .chord('soft', [38, 45, 50, 57], 0.45, { a: 0.5, d: 1.6 })
    .times(6, 0.16, (at, i) => v.hit('clank', 0.6 + i * 0.07, 0.5, 0.15 + at, 0.25))],
  wonderdone: [3.2, 9, v => v.hit('thump', 0.7, 0.8).hit('crowd', 0.9, 0.4).brass([41, 48, 53, 57, 60, 67], 0.4, { a: 0.3, h: 0.7, d: 1.8 })
    .run('bell', [72, 77, 79, 84, 89], 0.12, 0.6, 0.1)],
  wonderbroken: [6, 9, v => wreck(v, 0.8).chord('soft', [69, 65, 62], 0.4, { bend: 0.2, a: 0.02, d: 1.2 })
    .times(9, 0.045, at => v.hit('glass', vary(0.9, 0.4), 0.45, 0.03 + vary(at, 0.4), 0.4))],
  /** December 2040 is behind us, and the horizon starts to come in. */
  closing: [4.5, 9, v => v.hit('thump', 0.6, 0.9).hit('clank', 0.29, 0.8).hit('gust', 0.8, 0.8).tone('sine', 73.4, 1.3, { d: 3.4 })
    .tone('soft', 77.8, 0.6, { d: 3 }).tone('soft', 147, 0.6, { to: 588, a: 1.6, d: 0.9 })],

  /** The motif at last in the major, then up to the tonic. In F, whatever is playing: it's the tune's own way home. */
  win: [2.2, 10, v => {
    const s = 0.123;
    for (const [n, midi] of [[0, 60], [1, 65], [2, 67], [4, 72], [8, 74], [10, 72], [12, 77]]) {
      const at = n * s, d = n === 12 ? 2.2 : 0.6;
      v.chord('saw', [midi], 0.6, { at, a: 0.03, h: 0.06, d: d * 0.7 }).chord('soft', [midi], 0.5, { at, h: 0.1, d });
      v.note('bell', midi + 12, 0.6, at);
    }
    for (const [n, d, notes] of [[4, 0.8, [46, 53, 58, 62]], [8, 0.7, [48, 55, 60, 64]], [12, 2.6, [41, 53, 57, 60, 65]]]) {
      v.brass(notes, 0.35, { at: n * s, d }).hit('thump', 1, 0.7, n * s);
    }
    v.hit('crash', 1, 0.3, 12 * s).hit('crowd', 0.85, 0.55, 0.4);
  }],
  /** The same four notes on the way down. It still ends somewhere warm. */
  lose: [4, 10, v => {
    for (const [at, midi, d] of [[0, 69, 0.9], [0.32, 64, 0.9], [0.64, 62, 0.9], [1.12, 57, 1.8]]) {
      v.note('keys', midi, 0.9, at, d).chord('soft', [midi - 12], 0.6, { at, a: 0.02, d: d * 0.8 });
    }
    v.chord('soft', [46, 53, 58, 62], 0.35, { at: 0.64, a: 0.2, d: 0.9 });
    v.chord('soft', [41, 48, 57, 65], 0.4, { at: 1.12, a: 0.25, h: 0.3, d: 1.7 });
  }],
};
