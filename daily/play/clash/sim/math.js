// Small deterministic maths: only + - * / and sqrt, which every browser rounds the same way, so a match replays identically
// anywhere. Math.sin and Math.pow may differ between engines and are never used in the simulation.

export const DT = 1 / 60;
export const PI = 3.141592653589793;
export const TAU = 6.283185307179586;
export const DEG = PI / 180;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const approach = (v, to, by) => (v < to ? (v + by > to ? to : v + by) : v - by < to ? to : v - by);
export const sign = v => (v > 0 ? 1 : v < 0 ? -1 : 0);
export const lerp = (a, b, t) => a + (b - a) * t;
export const abs = Math.abs;
export const sqrt = Math.sqrt;
export const dist2 = (ax, ay, bx, by) => (ax - bx) * (ax - bx) + (ay - by) * (ay - by);

export function sin(x) {
  x -= TAU * Math.floor(x / TAU + 0.5);
  if (x > PI / 2) x = PI - x;
  else if (x < -PI / 2) x = -PI - x;
  const s = x * x;
  return x * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s / 362880))));
}
export const cos = x => sin(x + PI / 2);

// ---------------------------------------------------------------- random numbers: mulberry32, one 32-bit state per stream
/** The next number in [0, 1) of the world's stream `key` ('rs' for the game, 'rb' for bots). */
export function rnd(w, key = 'rs') {
  const s = (w[key] = (w[key] + 0x6d2b79f5) | 0);
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rint = (w, n, key) => Math.floor(rnd(w, key) * n);
export const rrange = (w, a, b, key) => a + (b - a) * rnd(w, key);

/** A number in [0, 1) that depends only on the seed and what is asked (a forecast's index, and which of its questions). Nothing that
 * happens in a match can change it, so a seed always has the same future. */
export function fate(seed, i, k = 0) {
  let t = Math.imul((seed | 0) ^ (seed >>> 15), 0x85ebca6b) ^ Math.imul(i * 16 + k + 1, 0x9e3779b1);
  t = Math.imul(t ^ (t >>> 15), 0x2c1b3c6d);
  t = Math.imul(t ^ (t >>> 12), 0x297a2d39);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
}

/**
 * The constant c for a pseudo-random distribution whose chance on the n-th try since the last success is c * n, and whose
 * long-run rate is p. Streaks of bad (or good) luck become rare without changing the odds.
 */
export function prdConstant(p) {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  let lo = 0, hi = p;
  for (let i = 0; i < 40; i++) {
    const c = (lo + hi) / 2;
    let left = 1, mean = 0;
    for (let n = 1; left > 1e-9 && n < 5000; n++) {
      const q = c * n < 1 ? c * n : 1;
      mean += n * left * q;
      left *= 1 - q;
    }
    if (1 / mean > p) hi = c;
    else lo = c;
  }
  return (lo + hi) / 2;
}
