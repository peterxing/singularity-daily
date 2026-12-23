// Clickbait: all elbows and attention. A phone for a head, a megaphone, and notifications that will not leave it alone.
import { ball, box, capsule, cone, cyl, lathe, rbox, ribbon, torus } from '../geo.js';
import { PlaneGeometry } from '../vendor/three.min.js';
import { B, C, M, scarf, scarfChain } from './common.js';
import { clip, place } from '../puppet.js';

const TAIL = { n: 4, len: 0.15 };

export default {
  key: 'clickbait', row: 7, size: 0.94, run: 11.6, faceGlow: 0.32, ink: '#2a0a26', chainFrom: B.X + 4, yaw: 48, look: 12,
  d: { hip: 0.96, hipW: 0.12, ankle: 0.08, leg: [0.46, 0.46], chest: [0, 0.1, 0], neck: [0, 0.5, 0.02], shoulder: [0.25, 0.42, 0], arm: [0.4, 0.4], center: 1.15 },
  skins: [{ SECOND: '#6d1f8f', LIGHT: '#fff4fb', DARK: '#3a2440' }, { SECOND: '#1f4f8f', LIGHT: '#fff4d6', DARK: '#20304a' }, { SECOND: '#1f7a5c', LIGHT: '#f6fff0', DARK: '#1f3a34' }, { SECOND: '#c2571b', LIGHT: '#fff6ea', DARK: '#4a2a1a' }],
  chains: [scarfChain([0, 0.52, -0.1], { len: 0.14, back: 13 }), { bone: B.X + 4, ...TAIL, on: B.HIPS, at: [0, 0.1, -0.1], fall: 22, back: 9, drag: 0.86, phase: 1 }],
  stance: { L: [0.6, 0.25, 0.5], R: [0.35, 0.05, 0.4], c: [2, -22, 4], n: [0, -20, -6], w: [-6, 8], h: [0, -0.08], l: [0.4, 0, 1.2, 0], r: [-0.42, 0, 1.2, 0] },
  air: { L: [0.3, 0.7, 0.9], R: [0.1, 0.5, 0.9], w: [30, 10], l: [0.7, 0.5, 1.2, 0], r: [-0.6, 0.35, 1.2, 40] },
  states: { dash: { w: [160, 0] }, stun: { w: [-70, 0] }, ledge: { w: [-80, 0] } },
  style: { pace: 15.5, stride: 1.2, lift: 1.05, bob: 0.18, lean: 8, twist: 26, sway: 10, swing: 1.05, breath: 3.4, winRate: 0.8 },
  fidgetFace: 3,
  fidget: [[0, {}], [0.22, { L: [0.2, 0.75, 0.6], R: [0.35, 0.4, 0.3], w: [34, 0], h: [0.1, 0], c: [-8, -10, -10], n: [-6, -20, 12] }, 'back'], [0.5, { L: [0.5, 0.6, 0.7], R: [0.35, 0.45, 0.2], w: [40, 0], h: [-0.1, -0.08], c: [-4, -30, 12], n: [0, -20, -14] }], [0.78, { L: [0.2, 0.75, 0.6], R: [0.35, 0.4, 0.3], w: [34, 0], h: [0.1, 0], c: [-8, -10, -10], n: [-6, -20, 12] }], [1, {}]],
  win: [[0, { L: [0.1, 0.9, 0.7], R: [0.5, 0.4, 0.2], w: [30, 0], c: [-8, -10, -12], h: [0.1, -0.05], r: [-0.4, 0.3, 1.2, 40] }], [0.5, { L: [0.4, 0.5, 0.9], R: [0.5, 0.5, 0.2], w: [40, 0], c: [-8, -30, 14], h: [-0.1, 0.02], l: [0.5, 0.35, 1.2, 0], r: [-0.3, 0] }], [1, { L: [0.1, 0.9, 0.7], R: [0.5, 0.4, 0.2], w: [30, 0], c: [-8, -10, -12], h: [0.1, -0.05], r: [-0.4, 0.3, 1.2, 40] }]],
  build(b) {
    b.add(B.HIPS, rbox(0.27, 0.2, 0.22, 0.08), C.DARK, M.CLOTH, [0, 0.01, 0]);
    // tailcoat, shirt front, buttons
    b.add(B.CHEST, rbox(0.42, 0.5, 0.28, 0.11, 3), C.MAIN, M.CLOTH, [0, 0.26, 0]);
    b.add(B.CHEST, rbox(0.17, 0.42, 0.06, 0.03), C.LIGHT, M.CLOTH, [0, 0.28, 0.125], null, null, { ink: 0.6 });
    b.pair(B.CHEST, B.CHEST, () => box(0.08, 0.32, 0.035), C.SECOND, M.CLOTH, [0.105, 0.34, 0.145], [0, 0, -13], null, { ink: 0.6 });
    for (let i = 0; i < 3; i++) b.add(B.CHEST, ball(0.02, 8, 6), C.DARK, M.MATTE, [0, 0.36 - i * 0.12, 0.16], null, null, { ink: 0 });
    b.pair(B.CHEST, B.CHEST, () => cone(0.09, 0.16, 8), C.TEAM, M.CLOTH, [0.085, 0.5, 0.15], [0, 0, 90], [1, 1, 0.6]);
    b.add(B.CHEST, ball(0.045, 10, 8), C.TEAMDARK, M.CLOTH, [0, 0.5, 0.165]);
    scarf(b, { ring: 0, w: 0.16, len: 0.14 });
    b.add(B.CHEST, torus(0.13, 0.05, 18, 7), C.TEAM, M.CLOTH, [0, 0.51, 0.01], [88, 0, 0]);
    b.add(B.X + 4, ribbon(0.6, u => 0.15 + 0.05 * Math.sin(u * 3), 0.035, 8), C.MAIN, M.CLOTH, [0.1, 0, 0.05], [0, 0, 8], null, { chain: TAIL, ao: 0 });
    b.add(B.X + 4, ribbon(0.6, u => 0.15 + 0.05 * Math.sin(u * 3), 0.035, 8), C.SECOND, M.CLOTH, [-0.1, 0, -0.05], [0, 0, -9], null, { chain: TAIL, ao: 0 });
    // a phone for a head
    b.add(B.HEAD, cyl(0.05, 0.05, 0.12, 10), C.DARK, M.MATTE, [0, 0.03, 0]);
    b.add(B.HEAD, rbox(0.62, 0.94, 0.13, 0.062, 4), C.DARK, M.ENAMEL, [0, 0.53, 0]);
    b.add(B.HEAD, new PlaneGeometry(0.535, 0.83), C.BLACK, M.FACE, [0, 0.53, 0.0672], null, null, { ink: 0, ao: 0 });
    b.add(B.HEAD, rbox(0.2, 0.3, 0.05, 0.02), C.SECOND, M.ENAMEL, [0.16, 0.8, -0.075], null, null, { ink: 0.7 });
    b.add(B.HEAD, rbox(0.04, 0.17, 0.07, 0.015), C.SECOND, M.ENAMEL, [-0.315, 0.66, 0], null, null, { ink: 0.7 });
    // wire limbs, white gloves, dancing shoes
    b.pair(B.ARM_L, B.ARM_R, () => ball(0.1, 12, 9), C.MAIN, M.CLOTH, [0, 0, 0]);
    b.pair(B.ARM_L, B.ARM_R, () => capsule(0.062, 0.32, 9), C.MAIN, M.CLOTH, [0, -0.2, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => capsule(0.056, 0.3, 9), C.MAIN, M.CLOTH, [0, -0.19, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => cyl(0.075, 0.09, 0.08, 12), C.LIGHT, M.CLOTH, [0, -0.36, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => rbox(0.19, 0.2, 0.19, 0.08, 3), C.LIGHT, M.MATTE, [0, -0.07, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => capsule(0.036, 0.1, 7), C.LIGHT, M.MATTE, [-0.08, -0.04, 0.09], [50, 0, 25]);
    b.pair(B.LEG_L, B.LEG_R, () => capsule(0.07, 0.36, 9), C.DARK, M.CLOTH, [0, -0.22, 0]);
    b.pair(B.SHIN_L, B.SHIN_R, () => capsule(0.06, 0.34, 9), C.DARK, M.CLOTH, [0, -0.22, 0]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.15, 0.12, 0.4, 0.055), C.MAIN, M.ENAMEL, [0, -0.015, 0.08]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.13, 0.1, 0.12, 0.03), C.LIGHT, M.ENAMEL, [0, -0.005, -0.04], null, null, { ink: 0.6 });
    // the megaphone opens along +y
    b.add(B.WEP, lathe([[0.05, -0.12], [0.075, -0.1], [0.085, 0.1], [0.13, 0.3], [0.3, 0.56], [0.33, 0.57], [0.33, 0.61], [0.28, 0.6], [0.1, 0.34], [0, 0.32]], 24), C.LIGHT, M.ENAMEL, [0, 0.02, 0]);
    b.add(B.WEP, cyl(0.093, 0.093, 0.14, 16), C.MAIN, M.ENAMEL, [0, 0.02, 0], null, null, { ink: 0.6 });
    b.add(B.WEP, torus(0.325, 0.03, 28, 7), C.MAIN, M.ENAMEL, [0, 0.62, 0], [90, 0, 0]);
    b.add(B.WEP, rbox(0.07, 0.07, 0.18, 0.025), C.DARK, M.MATTE, [0, 0.02, -0.12]);
    for (let i = 0; i < 4; i++) { // three red dots and a speech bubble
      if (i < 3) { b.add(B.X + i, ball(0.125, 14, 10), C.HOT, M.ENAMEL); b.add(B.X + i, rbox(0.035, 0.12, 0.03, 0.01), C.WHITE, M.MATTE, [0, 0, 0.12], null, null, { ink: 0 }); } else {
        b.add(B.X + i, rbox(0.36, 0.25, 0.09, 0.045, 3), C.WHITE, M.MATTE); b.add(B.X + i, cone(0.06, 0.14, 6), C.WHITE, M.MATTE, [-0.08, -0.15, 0], [180, 0, 14], [1, 1, 0.6]);
        for (let j = 0; j < 3; j++) b.add(B.X + i, ball(0.03, 8, 6), C.DARK, M.MATTE, [(j - 1) * 0.1, 0, 0.045], null, null, { ink: 0 });
      }
    }
  },
  extras(p, L, P, dt, h) {
    for (let i = 0; i < 4; i++) { // each pops in, floats up a little, pops out
      const t = (p.t * (0.42 + i * 0.05) + i * 0.29) % 1, s = h.fx & 512 ? 0 : t < 0.12 ? 1.25 * t / 0.12 : t < 0.2 ? 1.25 - (t - 0.12) * 3.1 : t > 0.88 ? (1 - t) / 0.12 : 1;
      const side = i % 2 ? -1 : 1, k = Math.max(0.001, s);
      place(L, (B.X + i) * 12, side * (0.6 + i * 0.05), 1.85 + i * 0.16 + t * 0.35 + P[1] * 0.4, -0.15 + (i - 1.5) * 0.2, 0, -52 * (p.turn < 0 ? 1 : 1), Math.sin(p.t * 3 + i) * 8, k, k, k);
    }
  },
  moves(st, air) {
    const g = keys => clip([[0, {}], ...keys, [1, {}, 'io']], st), a = keys => clip([[0, {}], ...keys, [1, {}, 'io']], air);
    return {
      jab1: g([[0.2, { L: [-0.2, 0.3, 0.5], c: [0, 20, 0], h: [-0.1, -0.04] }, 'out'], [0.37, { L: [1.2, 0.2, -0.2], c: [8, -40, 0], h: [0.25, -0.08], l: [0.8, 0], gl: 1.5 }, 'snap'], [0.58, { L: [1.05, 0.15, -0.2], c: [6, -36, 0], h: [0.22, -0.08], l: [0.8, 0], gl: 1.1 }]]),
      jab2: g([[0.2, { R: [-0.4, 0.2, 0.5], w: [60, 10], c: [0, -34, 0] }, 'out'], [0.37, { R: [1.0, 0.05, -0.1], w: [0, 4], c: [10, 40, 0], h: [0.35, -0.1], l: [0.9, 0], r: [-0.7, 0.1, 1, 30] }, 'snap'], [0.58, { R: [0.9, 0, -0.1], w: [-8, 4], c: [10, 38, 0], h: [0.32, -0.1], l: [0.9, 0] }]]),
      jab3: g([[0.24, { c: [10, 60, 0], h: [-0.1, -0.2], R: [-0.3, 0.1, 0.5], yaw: -60 }, 'out'], [0.4, { r: [1.7, 1.15, 0.2, -10], l: [0.05, 0, 1, 0], c: [-30, -20, 0], h: [0.1, 0.05], L: [-0.4, 0.4, 0.8], R: [-0.6, 0.2, 0.8], w: [140, 0] }, 'snap'], [0.62, { r: [1.5, 1.1, 0.2, -10], l: [0.05, 0, 1, 0], c: [-26, -20, 0], h: [0.1, 0.03], L: [-0.4, 0.4, 0.8], R: [-0.6, 0.2, 0.8], w: [140, 0] }]]),
      up: g([[0.2, { h: [0, -0.4], c: [22, 0, 0], sq: 0.88 }, 'out'], [0.4, { r: [0.5, 2.3, 0.3, -70], l: [0, 0, 1, 10], c: [-40, 0, 0], n: [-10, -14, 0], h: [0.05, 0.1], L: [-0.5, -0.2, 0.8], R: [-0.6, -0.3, 0.8], sq: 1.1 }, 'snap'], [0.62, { r: [0.4, 2.0, 0.3, -70], l: [0, 0, 1, 0], c: [-36, 0, 0], h: [0.05, 0.05], L: [-0.5, -0.2, 0.8], R: [-0.6, -0.3, 0.8] }]]),
      charge: clip([[0, {}], [1, { R: [-0.6, 0.5, 0.5], w: [110, 10], L: [0.6, 0.5, 0.3], c: [-14, -46, 0], n: [6, 20, 0], h: [-0.35, -0.12], l: [0.5, 0.25, 1, -10], r: [-0.6, 0, 1.1], sq: 0.96 }, 'out']], st),
      smash: clip([[0, { R: [-0.6, 0.5, 0.5], w: [110, 10], L: [0.6, 0.5, 0.3], c: [-14, -46, 0], h: [-0.35, -0.12], l: [0.5, 0.25, 1, -10], r: [-0.6, 0, 1.1] }], [0.24, { R: [0.85, 0.3, -0.1], w: [2, 0], L: [-0.5, 0.5, 0.8], c: [20, 34, 0], n: [-10, -20, 0], h: [0.5, -0.2], l: [1.1, 0, 1.1], r: [-0.9, 0.15, 1, 50], gr: 1.8 }, 'snap'], [0.52, { R: [0.7, 0.3, -0.1], w: [6, 0], L: [-0.5, 0.5, 0.8], c: [16, 32, 0], h: [0.5, -0.2], l: [1.1, 0, 1.1], r: [-0.9, 0.1, 1, 50], gr: 1.4 }], [1, {}]], st),
      s1: g([[0.22, { R: [0.2, 0.35, 0.1], w: [40, 0], c: [-10, -10, 0], h: [-0.15, 0], L: [0.2, 0.6, 0.7] }, 'out'], [0.4, { R: [0.75, 0.45, -0.1], w: [2, 0], c: [12, 26, 0], n: [-6, -20, 0], h: [0.3, -0.1], l: [0.8, 0], L: [-0.4, 0.3, 0.9], gr: 1.5 }, 'snap'], [0.75, { R: [0.65, 0.42, -0.1], w: [4, 0], c: [10, 24, 0], h: [0.25, -0.1], l: [0.8, 0], L: [-0.4, 0.3, 0.9], gr: 1.25 }]]),
      s2: g([[0.3, { L: [0.4, 0.3, -0.5], R: [0.4, 0.3, -0.5], c: [24, 0, 0], h: [0, -0.4], sq: 0.86 }, 'out'], [0.5, { yaw: 200, L: [0, 0.8, 0.8], R: [0, 0.8, 0.8], c: [-10, 0, 0], sq: 1.12 }, 'snap'], [1, { yaw: 360 }]]),
      s3: g([[0.16, { L: [0.7, 0.5, -0.1], c: [-6, -24, 0], n: [4, -20, 0], h: [-0.15, -0.12], gl: 1.35, R: [-0.3, -0.4, 0.4], w: [150, 0] }, 'snap'], [0.85, { L: [0.7, 0.5, -0.1], c: [-6, -24, 0], n: [4, -20, 0], h: [-0.15, -0.12], gl: 1.35, R: [-0.3, -0.4, 0.4], w: [150, 0] }]]),
      ult: g([[0.25, { R: [0.1, -0.2, 0.3], w: [20, 0], c: [22, 0, 0], h: [0, -0.35], sq: 0.88 }, 'out'], [0.45, { R: [0.35, 0.95, 0], w: [58, 0], L: [-0.1, 0.8, 1], c: [-16, 10, 0], n: [-14, -16, 0], h: [0, 0.15], sq: 1.08, gr: 2.1 }, 'back'], [0.88, { R: [0.35, 0.9, 0], w: [54, 0], L: [-0.1, 0.8, 1], c: [-14, 10, 0], n: [-12, -16, 0], h: [0, 0.1], gr: 1.8 }]]),
    };
  },
};
