// Blows and bodies: fists, feet and flights. A hit is a stack: a click, a body whose pitch falls, and whatever it was made of; for the
// hard ones a sub underneath, and a little of the room. k, its power, sets weight, brightness and length as well as level.
import { vary } from './engine.js';

const hard = k => (k > 0.5 ? k : 0);

// Each kind: a trim in decibels, so that they're all as strong as each other; its body's rate for the lightest blow and the heaviest;
// how much body; and what it's made of.
const KIND = {
  blunt: [0, [1.5, 0.74], 1, (v, k) => v.hit('smack', [1.25, 0.8], 0.8 + 0.3 * k).hit('knock', [1.25, 0.74], 0.55 + 0.25 * k)
    .hit('crack', 1, 0.5 * hard(k))],
  slash: [1.5, [2.05, 1.1], 0.4, (v, k) => v.hit('slice', [1.12, 0.84], 0.9).hit('smack', 1.4, 0.25)
    .hit('slice', 0.72, 0.5 * hard(k), 0.045)],
  shot: [0.4, [2.3, 1.22], 0.45, (v, k) => v.hit('zap', [1.15, 0.72], 0.85 + 0.2 * k).hit('smack', 1.2, 0.3)
    .hit('zap', 1.1, 0.6 * hard(k), 0.05)],
  heat: [1.3, [1.4, 0.68], 0.55, (v, k) => v.hit('whoomp', [1.4, 0.84], 0.75 + 0.2 * k).hit('smack', [1, 0.7], 0.4)
    .hit('sizzle', 0.95, 0.45 + 0.35 * k, 0, 0.16 + 0.36 * k)],
  stamp: [0.4, [1.28, 0.6], 0.4, (v, k) => v.hit('thunk', [1.35, 0.86], 1.15 - 0.1 * k).hit('flap2', 0.6, 0.4 * hard(k), 0.03)],
  coin: [2.2, [1.85, 0.96], 0.55, (v, k) => v.hit('smack', 1.2, 0.5)
    .times(2 + k * 4, 0.027, (at, i) => v.hit('coin', vary(0.98, 0.1), 0.52 - i * 0.04, vary(at, 0.3), 0.16 + 0.24 * k))],
  bio: [0, [1.72, 0.88], 0.5, (v, k) => v.hit('smack', 1.1, 0.3).hit('glass', 1.1, 0.18 + 0.3 * k, 0, 0.2 + 0.2 * k)
    .times(1 + k * 2.4, 0.05, (at, i) => v.hit('splat', [1.25 + i * 0.22, 0.9 + i * 0.22], 0.9 - 0.15 * k, at))],
  psi: [0.6, [1.8, 0.92], 0.4, (v, k) => v.hit('static', [1.2, 0.7], 0.9 + 0.2 * k).hit('smack', 1.3, 0.2)],
  loud: [1.4, [1.65, 0.8], 0.5, (v, k) => v.hit('honk', [1.3, 0.82], 0.75 + 0.1 * k).hit('smack', 1, 0.4)
    .hit('honk', 1.24, 0.4 * hard(k), 0.02)],
};
// How each hero's swing cuts the air.
const SWISH = { overtime: 0.74, fork: 1.2, lace: 1.4, docket: 0.62, divi: 0.92, helia: 1.1, placebo: 1.05, clickbait: 1 };

/** Every sound, here and in the other lists: its level in decibels, how much it matters from 0 to 10, and how it's made. */
export const HITS = {
  hit: [6, 6, (v, { k = 0.3, kind, mine }) => {
    const [trim, rates, body, made] = KIND[kind] || KIND.blunt;
    v.power(k, 11).down(-trim).hit('click', [1.2, 0.8], 0.25).hit('body', rates, mine ? body * 1.25 : body, 0, 0.14 + 0.25 * k);
    made(v, k).hit('sub', [1.35, 0.92], k > 0.4 ? 1.05 * (k - 0.35) : 0, 0, 0.2 + 0.22 * k).hit('room', 1, k > 0.25 ? 0.3 * k : 0);
  }],
  /** k is its size, from a puff to the whole stage. What flies out of it is what a hit of its kind is made of, only bigger. */
  boom: [5, 5, (v, { k = 0.3, kind }) => {
    const [trim, , , made] = KIND[kind] || KIND.blunt;
    v.power(k, 10).down(1.8 * k - trim).hit('sub', [1.5, 0.85], 0.55, 0, 0.2 + 0.35 * k).hit('body', [1.2, 0.7], 0.4);
    v.hit('blast', [1, 0.65], 0.6, 0, 0.2 + 0.7 * k).hit('rubble', 1.2, 0.4, 0, 0.3 + k).hit('room', 0.85, 0.4 * k);
    v.p *= 0.75;
    made(v, k);
  }],
  /** A blow to something that isn't a fighter: a robot's shell, a wall. */
  thud: [3, 3, (v, { k = 0.2, kind }) => v.power(k, 9).hit('tin', [1.2, 0.6], 0.6).hit('boot', [1.5, 0.8], 0.8)
    .hit(kind === 'slash' ? 'slice' : 'smack', 1.2, 0.3, 0, 0.08)],
  tick: [-3.5, 1, v => v.hit('sizzle', vary(1, 0.2), 0.9, 0, 0.07).hit('wood', 0.8, 0.4, 0, 0.03)],
  /** k 1 is a smash: a wind-up in the moment before, then a crack as it comes round. */
  swing: [-5, 2, (v, { k = 0.4, hero, delay = 0 }) => {
    const c = SWISH[hero] || 1;
    v.power(k, 9).hit('swish', [1.45 * c, 0.9 * c], Math.min(1, c) ** 0.6);
    if (hero === 'lace') v.hit('clank', 2.1, 0.15, 0.03, 0.12);
    if (k > 0.9) v.hit('gasp', 1.5 * c ** 0.5, 0.5, -delay).hit('swish', 0.62 * c, 0.55, 0.01).hit('crack', 1, 0.5, 0.055, 0.09);
  }],
  launch: [1.7, 5, (v, { k = 0.4 }) => v.power(k, 6).hit('flyoff', [1.2, 0.86])],
  block: [1, 5, (v, { k = 1 }) => v.power(k, 9).hit('shield', [1.25, 0.94]).hit('knock', 1.3, 0.5).hit('room', 1, 0.2 * hard(k))],
  /** A knockout: a boom at the edge they left by, a beam of air, a chord, and a crowd that saw it. */
  ko: [7, 10, (v, { mine, last }) => {
    const big = last ? 1.3 : mine ? 1 : 0.8, notes = last ? [-3, -1, 0, 2] : [-3, -1, 0];
    v.down(last ? 0 : mine ? 1.8 : 3).hit('blast', 1.05 / big, 0.75).hit('thump', 0.8 / big, 0.6).hit('sub', 0.85 / big, 0.7);
    v.hit('crack', 0.8, 0.5).hit('room', 0.7, 0.5, 0.01).hit('sink', 1.4 / big, 0.6).hit('sub', 0.6, last ? 0.7 : 0, 0.19);
    v.chord('saw', notes, 0.45, { h: 0.05, d: 0.45 * big }).chord('soft', notes, 0.35, { h: 0.1, d: big });
    v.hit('crowd', 1.05, mine || last ? 0.8 * big : 0, 0.03);
  }],

  jump: [-10.6, 1, v => v.hit('spring', 1.05)],
  jump2: [-8, 2, v => v.hit('spring', 1.5, 0.8).hit('puff', 1.2, 0.7)],
  land: [-2.5, 1, (v, { k = 0.3 }) => v.power(k, 9).hit('boot', [1.35, 0.78])],
  dodge: [-8.6, 2, v => v.hit('puff', 1.05).hit('swish', 1.7, 0.5)],
  perfect: [4.2, 6, v => v.hit('puff', 1.6, 0.4).run('bell', [5, 6, 8], 0.045, 0.55, 0.02, 0.6)],
  ledge: [-5.8, 2, v => v.hit('block', 1.35).hit('tin', 1.5, 0.4, 0.012, 0.07)],
  spawn: [-2.7, 4, v => v.hit('sink', 3.2, 0.3).run('bell', [5, 3, 2, 0], 0.055, 0.4, 0, 0.45).hit('boot', 1, 0.7, 0.24)],
  /** A robot coming apart. */
  pop: [-5, 3, (v, { k = 0.4, mine }) => {
    const heavy = k > 0.8;
    v.power(k, 1.5).hit('pop', [1.35, 0.72]).note('bar', 6, mine ? 0.5 : 0, 0.05, 0.25);
    if (heavy) v.hit('clank', 0.7, 0.4, 0.03, 0.2).hit('body', 0.8, 0.5);
  }],
};
