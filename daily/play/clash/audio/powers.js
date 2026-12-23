// The powers. Each hero has a workshop: Overtime machinery, Fork stuttering copies, Lace blades and thought-static, Docket a stamp and
// red tape, Divi coins, Helia radio and sunlight, Placebo glass and bubbles, Clickbait notifications and a megaphone.
import { MOTIF, lerp, vary } from './engine.js';

const servo = (v, f, to, d, g) => v.tone('saw', f, g, { to, a: d * 0.3, d })
  .tone('reed', f * 1.503, g * 0.4, { to: to * 1.503, a: d * 0.3, d });
const bubbles = (v, n, at, rate, up, g) => v.times(n, 0.057, (t, i) => v.hit('splat', vary(rate + i * up, 0.12), g, at + t));
/** A few notes from a long way up: a warbling set in a bed of static. */
const radio = v => v.hit('static', 1.2, 0.35)
  .times(4, 0.055, (at, i) => v.chord('reed', [[3, 5, 3, 4, 5, 6][i]], 0.5, { at, h: 0.025, d: 0.03, vib: [31, 0.02] }));
const notify = (v, at, g = 0.7) => v.run('bar', [6, 8], 0.055, g, at, 0.3);
const stamp = (v, at, size) => v.hit('thunk', 0.9 / size, 1.1, at).hit('sub', 1.1 / size, 0.5, at).hit('room', 0.8, 0.3, at);

// Each hero's three, with a trim in decibels, so that they're all as strong as each other.
const CAST = {
  overtime: [
    [2.2, v => servo(v, 62, 200, 0.42, 0.9).hit('puff', 0.6, 0.4).hit('clank', 0.6, 0.4, 0, 0.25) // Line Shift
      .times(5, 0.085, (at, i) => v.hit('boot', 1.1 + i * 0.05, 0.45, 0.05 + at), 0.9)],
    [1.7, v => servo(v, 90, 290, 0.17, 0.8).hit('clank', 0.5, 0.5, 0.02, 0.3).hit('puff', 0.7, 0.8, 0.13)], // Heavy Lifting
    [0, v => v.hit('knock', 0.7, 0.8).hit('tin', 0.75, 0.7, 0.06).note('bell', 3, 0.35, 0.06, 0.5) // Robot Boom
      .times(1, 0.14, (at, i) => v.hit('falling', 1.3 - i * 0.15, 0.5, 0.08 + at))],
  ],
  fork: [
    [1.8, v => v.hit('swish', 1.1, 0.6) // Long Task
      .times(3, 0.08, (at, i) => v.note('pluck', 2, 0.9 * 0.6 ** i, at, 0.14).hit('zap', 0.62, 0.5 * 0.6 ** i, at))],
    [4, v => v.times(7, 0.1, (at, i) => v.note('pluck', i % 2 ? 2 : 0, 0.9, at, 0.1).hit('click', 1, 0.2, at), 0.84)], // Million Copies
    [3.8, v => v.hit('gasp', 0.65, 0.45).run('pluck', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], 0.038, 0.65, 0, 0.18)], // 10x Research
  ],
  lace: [
    [3, v => v.hit('slice', 1.15, 0.7).hit('static', 1.15, 0.6, 0.04).tone('soft', 1300, 0.5, { to: 420, d: 0.12 })], // Thought Cursor
    [2.3, v => v.hit('static', 0.8, 0.5).chord('saw', [-3], 0.7, { a: 0.05, d: 0.5, chop: 43 }) // Connectome
      .times(3, 0.09, (at, i) => v.note('pluck', i * 2, 0.8, at, 0.45))],
    [4.1, v => v.hit('swish', 0.95, 0.5) // Read/Write: there and back
      .times(1, 0.16, at => v.tone('soft', 300, 0.9, { to: [1150, 260], at, a: 0.02, d: 0.28 }))],
  ],
  docket: [
    [0, v => stamp(v.hit('swish', 0.62, 0.5), 0.16, 1)], // Under Review: the arm comes over, then the stamp
    [1.6, v => v.hit('knock', 0.8, 0.6).hit('shield', 0.7, 0.7, 0.05).hit('gasp', 0.7, 0.2) // Safety Case
      .chord('soft', [-3, -1, 0], 0.45, { at: 0.04, a: 0.12, d: 0.6 })],
    [-1.8, v => v.hit('gasp', 0.8, 1).hit('flap0', 0.9, 0.5, 0.3) // Compute Tracking: tape off the reel
      .times(13, 0.036, (at, i) => v.hit('click', 0.8 + i * 0.05, 0.3, at), 0.94)],
  ],
  divi: [
    [3.4, v => v.hit('swish', 0.9, 0.6).times(5, 0.05, at => v.hit('coin', vary(0.88, 0.1), 0.45, vary(at, 0.2), 0.2))], // Compute Rent
    [3.4, v => v.hit('knock', 1.1, 0.7).note('bell', 6, 0.6, 0.06, 0.8) // Citizen's Dividend: a till, and enough for everybody
      .chord('soft', [0, 1, 2], 0.4, { at: 0.05, a: 0.06, d: 0.6 })
      .times(5, 0.055, (at, i) => v.hit('coin', 0.8 + i * 0.05, 0.42, 0.06 + at, 0.35))],
    [0, v => v.tone('sine', 50, 1.3, { to: 88, a: 0.05, d: 0.45 }).hit('rubble', 0.95, 0.9, 0, 0.65) // Raw Materials
      .times(4, 0.07, at => v.hit('knock', vary(0.6, 0.2), 0.6, at))],
  ],
  helia: [
    [1, v => radio(v).hit('whoomp', 1.1, 0.7, 0.12).tone('sine', 130, 0.7, { to: 380, at: 0.12, a: 0.04, d: 0.32 })], // Demonstrator
    [-0.8, v => v.hit('whoomp', 0.7, 1.1, 0.04).hit('sizzle', 0.75, 0.5, 0.1) // One Megawatt
      .tone('sine', 58, 1, { to: [104, 46], a: 0.08, d: 0.55 })],
    [-2.8, v => v.hit('gasp', 0.5, 0.5).brass([-3, -1, 0], 0.45, { a: 0.1, h: 0.15, d: 0.5 }) // Terawatt Drift: wings, and up
      .times(4, 0.05, (at, i) => v.hit('flap' + (i % 3), 0.75, 0.5, at))],
  ],
  placebo: [
    [3.9, v => bubbles(v, 3, 0.05, 1.5, 0, 0.5).hit('glass', 1.1, 0.5, 0, 0.35).hit('swish', 1, 0.5)], // First Approval
    [0, v => bubbles(v, 6, 0, 0.9, 0.12, 0.35).hit('glass', 0.7, 0.35, 0.02) // Biodefence
      .chord('sine', [0, 1, 2], 0.55, { a: 0.09, d: 0.7 })],
    [4.2, v => v.tone('sine', 260, 0.75, { to: 1040, a: 0.02, d: 0.25 }) // Paradigm Shift: two things pass each other
      .tone('sine', 1040, 0.75, { to: 260, a: 0.02, d: 0.25 }).hit('glass', 0.9, 0.55, 0.2, 0.4).hit('splat', 1.3, 0.6, 0.22)],
  ],
  clickbait: [
    [4, v => notify(v, 0).times(1, 0.09, (at, i) => v.hit('honk', 0.9 + i * 0.3, 0.7, 0.11 + at))], // Targeted Influence
    [0, v => notify(v, 0.2, 0.5).tone('sine', 500, 0.8, { to: 150, at: 0.02, d: 0.14 }) // For You Feed
      .times(3, 0.075, (at, i) => v.hit('puff', 1 + i * 0.2, 0.8, at))],
    [0, v => v.hit('static', 0.6, 0.6).tone('reed', 180, 0.6, { to: [236, 190, 250], a: 0.05, d: 0.5, vib: [26, 0.12] }) // Lie Detector
      .times(3, 0.09, (at, i) => v.hit('wood', 0.9 + i * 0.1, 0.7, at))],
  ],
};

const ULT = {
  overtime: [-4.4, v => servo(v, 50, 150, 1.2, 0.6).brass([-3, -1, 0], 0.6, { a: 0.08, h: 0.6, d: 0.7 }).hit('sub', 0.8, 0.7)
    .hit('puff', 0.4, 0.8, 0.95)
    .times(9, 0.13, (at, i) => v.hit('clank', i % 2 ? 0.55 : 0.7, 0.45, at, 0.2).hit('boot', 0.8, 0.7, at + 0.06), 0.95)],
  fork: [0, v => v.hit('sub', 0.7, 0.8).hit('gust', 1.6, 0.3)
    .times(16, 0.105, (at, i) => v.note('pluck', i % 5, 1, at, 0.1).hit('boot', 1 + (i % 3) * 0.12, 0.65, at), 0.92)],
  lace: [0, v => v.chord('soft', [0, 1, 2, 3], 0.6, { a: 0.03, d: 1.8, vib: [3.1, 0.008] }) // time thickens
    .tone('sine', 1400, 0.7, { to: 130, a: 0.02, d: 1.2 }).hit('sink', 0.9, 0.7)
    .times(6, 0.08, (at, i) => v.hit('wood', 1 - i * 0.1, 0.55, at), 1.5)],
  docket: [-0.6, v => stamp(v.hit('gasp', 1, 0.9).tone('sine', 60, 0.8, { to: 150, a: 0.24, d: 0.02 }), 0.27, 1.25) // a breath in, a stop
    .hit('glass', 0.5, 0.3, 0.27).chord('sine', [8], 0.12, { at: 0.4, a: 0.3, d: 1.3 })],
  divi: [2.3, v => v.times(16, 0.075, (at, i) => v.hit('coin', 0.7 + i * 0.035, 0.4, at, 0.35), 0.98) // a jackpot
    .run('bell', [0, 1, 2, 3, 4, 5, 6], 0.11, 0.5, 0, 0.7).chord('soft', [-3, -2, -1, 0], 0.35, { a: 0.3, d: 1.1 })
    .hit('knock', 0.8, 0.8).hit('sub', 0.9, 0.5)],
  helia: [-3.1, v => radio(v).brass([-3, -1, 0, 1, 2], 0.45, { at: 0.22, a: 0.1, h: 0.6, d: 1.3 }).hit('whoomp', 0.45, 0.8, 0.18) // sunrise
    .hit('blast', 0.6, 0.35, 0.22).tone('sine', 52, 1.2, { to: 40, at: 0.22, a: 0.03, h: 0.4, d: 1 })],
  placebo: [0, v => bubbles(v, 12, 0.26, 0.9, 0.1, 0.32).hit('kick', 1, 0.9).hit('kick', 1, 0.9, 0.17) // a heartbeat, then everyone's
    .hit('glass', 0.6, 0.5, 0.3).chord('sine', [0, 1, 2, 3, 4], 0.45, { at: 0.3, a: 0.16, h: 0.3, d: 1.3, vib: [4.6, 0.005] })
    .chord('soft', [3, 5], 0.25, { at: 0.36, a: 0.2, d: 1.2 })],
  clickbait: [-3, v => v.times(7, 0.09, (at, i) => v.note('bar', 6 + (i * 2) % 5, 0.6, at, 0.25), 0.9)
    .chord('reed', [0, 1, 2, 3], 0.6, { at: 0.36, a: 0.012, h: 0.35, d: 0.6 })
    .hit('honk', 0.75, 0.7, 0.36).hit('thump', 1, 0.9, 0.36).hit('crowd', 1.3, 0.5, 0.36)],
};
const perform = (v, [trim, made] = [0, () => {}]) => made(v.down(-trim));

export const POWERS = {
  /** yes: the forecast behind it came true, so there's more of it, and it's deeper. */
  cast: [-1, 5, (v, { hero, slot = 0, yes }) => {
    if (yes) Object.assign(v, { more: 1.5, p: v.p * 0.93 });
    perform(v, (CAST[hero] || [])[slot]);
  }],
  ult: [4, 8, (v, { hero }) => perform(v, ULT[hero])],
  /** A forecast came true: the motif, brighter and longer the longer the odds. */
  true: [3, 7, (v, { k = 0.4 }) => {
    const long = k > 0.7, s = lerp(0.05, 0.085, k), end = 0.05 + 4 * s;
    [0, 1, 2, 4].forEach((n, i) => {
      const last = i === 3, at = 0.05 + n * s, g = last ? 0.9 : 0.7;
      v.note('bell', MOTIF[i] + 3, g, at, last ? 0.6 + 0.9 * k : 0.4).note('bell', MOTIF[i] + 6, long ? g * 0.35 : 0, at, 0.6);
      v.chord('soft', [MOTIF[i]], 0.35 + 0.2 * k, { at, d: last ? 0.4 + 0.6 * k : 0.16 });
    });
    if (!long) return;
    v.chord('soft', [0, 1, 2, 3], 0.35, { at: end, a: 0.03, d: 1.2 }).run('bell', [8, 9, 10, 11, 12, 13], 0.06, 0.2, end + 0.05, 0.3);
  }],
  pew: [-8, 1, (v, { type }) => {
    if (type === 'coin') v.hit('coin', 1.1, 0.9, 0, 0.12).hit('knock', 1.6, 1);
    else if (type === 'token') v.hit('zap', 1.3, 0.8).hit('click', 1.3, 0.4);
    else if (type) v.hit('puff', 1.5, 0.5).hit('zap', 0.8, 0.7);
    else v.hit('zap', 1.7, 0.56);
  }],
  throw: [-7.8, 2, (v, { type }) => v.hit('swish', type === 'orb' || type === 'cursor' ? 1.25 : 1)
    .hit(...({ tape: ['flap1', 1.2, 0.4], vial: ['glass', 1.3, 0.3, 0, 0.15], bag: ['coin', 0.8, 0.4, 0, 0.15] }[type] || ['wood', 1, 0]))],
  bolt: [-5, 2, v => v.hit('bolt')],
  whistle: [-3.5, 1, v => v.hit('falling', vary(1.1, 0.1), 1, 0, 0.55)],
};
