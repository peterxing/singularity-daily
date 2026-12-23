// Helia: a tall satellite pilot in white ceramic, with folding solar wings and a small sun where the heart would be.
import { ball, box, capsule, cyl, facePlate, rbox, torus } from '../geo.js';
import { B, C, M, scarf, scarfChain } from './common.js';
import { clip, mul, place } from '../puppet.js';
import { ease } from '../gl.js';

const HINGE = new Float32Array(12);

export default {
  key: 'helia', row: 5, size: 0.97, run: 10.0, faceGlow: 0.35, ink: '#2b1608',
  d: { hip: 1.0, hipW: 0.13, ankle: 0.09, leg: [0.47, 0.47], chest: [0, 0.12, 0], neck: [0, 0.5, 0.02], shoulder: [0.31, 0.4, 0], arm: [0.37, 0.37], center: 1.15 },
  skins: [{ LIGHT: '#fbf7ef', METAL: '#e8b04a', SECOND: '#1c2f63', DARK: '#4a4f5c' }, { LIGHT: '#4d5468', METAL: '#ffcf6b', SECOND: '#5a2a18', DARK: '#2b303c' }, { LIGHT: '#f4d9c6', METAL: '#c98b4a', SECOND: '#3a2458', DARK: '#5a4038' }, { LIGHT: '#d6e6ea', METAL: '#f2d27a', SECOND: '#0f4a4f', DARK: '#3a4c52' }],
  chains: [scarfChain([0, 0.5, -0.14], { len: 0.17, fall: 6, back: 17 })],
  stance: { L: [0.7, 0, 0.12], R: [0.35, -0.3, 0.45], c: [2, -16, 0], n: [-2, -10, 0], h: [0, -0.04], a: 0.28 },
  air: { a: 1, l: [0.15, 0.15, 0.8, 40], r: [-0.35, 0.05, 0.8, 55], c: [4, -12, 0] },
  states: { dash: { a: 0.1 }, hit: { a: 0.8 }, tumble: { a: 0.9 }, stun: { a: 0.05 }, ledge: { a: 0.6 } },
  style: { pace: 12, stride: 0.95, lift: 0.45, bob: 0.06, lean: 20, twist: 10, sway: 2, swing: 0.45, breath: 1.9 },
  fidget: [[0, {}], [0.3, { a: 1, c: [-8, -10, 0], n: [-16, -10, 0], L: [0.2, -0.4, 0.8], R: [0.1, -0.4, 0.9] }, 'back'], [0.65, { a: 0.8, c: [-6, -10, 0], n: [-16, -10, 0], L: [0.2, -0.4, 0.8], R: [0.1, -0.4, 0.9] }], [1, {}]],
  win: [[0, { a: 0.9, up: 0.25, L: [0.1, -0.6, 0.7], R: [0.2, 0.6, 0.3], l: [0.1, 0.05, 0.8, 40], r: [-0.15, 0.1, 0.8, 50] }], [0.5, { a: 1, up: 0.5, L: [0.1, -0.5, 0.8], R: [0.3, 1.0, 0.2], c: [-8, -10, 0], n: [-14, -10, 0], l: [0.1, 0.05, 0.8, 40], r: [-0.15, 0.1, 0.8, 50] }], [1, { a: 0.9, up: 0.25, L: [0.1, -0.6, 0.7], R: [0.2, 0.6, 0.3], l: [0.1, 0.05, 0.8, 40], r: [-0.15, 0.1, 0.8, 50] }]],
  build(b) {
    b.add(B.HIPS, rbox(0.34, 0.24, 0.27, 0.1, 3), C.LIGHT, M.ENAMEL, [0, 0.02, 0]);
    b.add(B.HIPS, cyl(0.15, 0.15, 0.12, 16), C.DARK, M.MATTE, [0, 0.14, 0], null, [1.1, 1, 0.85]);
    b.add(B.CHEST, rbox(0.54, 0.46, 0.36, 0.15, 3), C.LIGHT, M.ENAMEL, [0, 0.26, 0]);
    b.add(B.CHEST, rbox(0.4, 0.09, 0.38, 0.03), C.MAIN, M.ENAMEL, [0, 0.07, 0]);
    // the sun in its housing
    b.add(B.CHEST, torus(0.135, 0.035, 24, 8), C.METAL, M.METAL, [0, 0.29, 0.175]);
    b.add(B.CHEST, ball(0.125, 16, 12), C.HOT, M.GLOW, [0, 0.29, 0.145], null, null, { ink: 0 });
    b.add(B.CHEST, ball(0.078, 14, 10), C.GLOW, M.GLOW, [0, 0.29, 0.21], null, null, { ink: 0 });
    b.add(B.CHEST, rbox(0.34, 0.42, 0.16, 0.06), C.DARK, M.MATTE, [0, 0.28, -0.22]);
    b.pair(B.CHEST, B.CHEST, () => cyl(0.05, 0.075, 0.14, 12), C.METAL, M.METAL, [0.1, 0.05, -0.24]);
    scarf(b, { ring: 0.185, tube: 0.07, at: [0, 0.5, 0], w: 0.19, len: 0.17 });
    // helmet: ceramic shell, wraparound gold visor, a crest
    b.add(B.HEAD, ball(0.32, 24, 18), C.LIGHT, M.ENAMEL, [0, 0.31, 0], null, [0.96, 1.06, 1.04]);
    b.add(B.HEAD, facePlate(0.322, 0.352, 0.348, 168, 78), C.METAL, M.FACE, [0, 0.305, 0.006], null, null, { ink: 0.9 });
    b.add(B.HEAD, torus(0.33, 0.026, 28, 7, Math.PI * 1.06), C.MAIN, M.ENAMEL, [0, 0.31, 0], [0, 90, 0], [1.05, 1.08, 1]);
    b.pair(B.HEAD, B.HEAD, () => cyl(0.105, 0.105, 0.07, 18), C.MAIN, M.ENAMEL, [0.31, 0.29, -0.03], [0, 0, 90]);
    b.add(B.HEAD, cyl(0.012, 0.018, 0.3, 6), C.DARK, M.MATTE, [-0.34, 0.5, -0.05], [-10, 0, 8]);
    b.add(B.HEAD, ball(0.036, 8, 6), C.HOT, M.GLOW, [-0.36, 0.66, -0.08]);
    // ceramic limbs, orange joints
    b.pair(B.ARM_L, B.ARM_R, () => ball(0.13, 14, 10), C.MAIN, M.ENAMEL);
    b.pair(B.ARM_L, B.ARM_R, () => capsule(0.078, 0.26, 10), C.LIGHT, M.ENAMEL, [0, -0.19, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => cyl(0.08, 0.108, 0.3, 14), C.LIGHT, M.ENAMEL, [0, -0.18, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => torus(0.105, 0.025, 16, 6), C.METAL, M.METAL, [0, -0.32, 0], [90, 0, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => rbox(0.18, 0.2, 0.18, 0.075, 3), C.DARK, M.MATTE, [0, -0.07, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => cyl(0.05, 0.05, 0.03, 14), C.HOT, M.GLOW, [0, -0.08, 0.095], [90, 0, 0], null, { ink: 0.5 });
    b.pair(B.LEG_L, B.LEG_R, () => cyl(0.115, 0.085, 0.46, 14), C.LIGHT, M.ENAMEL, [0, -0.22, 0]);
    b.pair(B.SHIN_L, B.SHIN_R, () => ball(0.095, 12, 9), C.MAIN, M.ENAMEL, [0, 0, 0.01]);
    b.pair(B.SHIN_L, B.SHIN_R, () => cyl(0.082, 0.12, 0.38, 14), C.LIGHT, M.ENAMEL, [0, -0.24, 0]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.18, 0.14, 0.34, 0.06), C.DARK, M.MATTE, [0, -0.015, 0.05]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.185, 0.05, 0.35, 0.02), C.MAIN, M.ENAMEL, [0, -0.07, 0.05], null, null, { ink: 0.6 });
    // two wings of three hinged panels; each panel hangs along +y from its hinge
    for (let s = 0; s < 2; s++) for (let i = 0; i < 3; i++) {
      const bone = B.X + s * 3 + i, w = 0.42 - i * 0.04;
      b.add(bone, box(w, 0.4, 0.026), C.SECOND, M.SOLAR, [0, 0.23, 0], null, null, { ao: 0 });
      b.add(bone, rbox(w + 0.05, 0.045, 0.05, 0.02), C.METAL, M.METAL, [0, 0.015, 0]);
      b.pair(bone, bone, () => rbox(0.035, 0.44, 0.045, 0.015), C.METAL, M.METAL, [w / 2 + 0.005, 0.23, 0], [0, 0, 0], null, { ink: 0.8 });
    }
  },
  extras(p, L, P, dt, h) {
    const want = P[34] + (h.fx & 16384 ? 0.25 : 0);
    p.wing = (p.wing ?? want) + (want - (p.wing ?? want)) * ease(13, dt);
    p.flap = Math.max(0, (p.flap || 0) - dt * 3.2);
    const o = Math.max(0, p.wing), beat = Math.sin(p.t * (h.fx & 16384 ? 13 : 2.6)) * (h.fx & 16384 ? 14 : 3) + p.flap * 34;
    p.view.u.uTilt.value = o * 0.8 + beat * 0.01;
    for (let s = 0; s < 2; s++) {
      const k = s ? -1 : 1;
      // folded: panels stacked down the back; open: swept up, back and out
      place(L, 0, 0.17 * k, 0.4, -0.27, 188 - o * 116 - beat * 0.6, k * (18 + o * 34), 0); mul(L, (B.X + s * 3) * 12, L, B.CHEST * 12, L, 0);
      for (let i = 1; i < 3; i++) { place(HINGE, 0, 0, 0.46, 0, (1 - o) * (i % 2 ? 168 : -168) - o * (10 + i * 4) - beat * 0.5, 0, 0); mul(L, (B.X + s * 3 + i) * 12, L, (B.X + s * 3 + i - 1) * 12, HINGE, 0); }
    }
  },
  moves(st, air) {
    const g = keys => clip([[0, {}], ...keys, [1, {}, 'io']], st), a = keys => clip([[0, {}], ...keys, [1, {}, 'io']], air);
    return {
      jab1: g([[0.18, { L: [0.4, 0.1, 0.1], c: [0, 6, 0], h: [-0.1, -0.02] }, 'out'], [0.36, { L: [1.15, 0.12, -0.2], c: [2, -38, 0], h: [-0.02, -0.04], gl: 1.35, a: 0.4 }, 'snap'], [0.6, { L: [1.02, 0.2, -0.2], c: [-2, -34, 0], h: [-0.1, -0.04], gl: 1.1, a: 0.4 }]]),
      jab2: g([[0.18, { R: [0.2, 0, 0.3], c: [0, -26, 0] }, 'out'], [0.36, { R: [1.2, 0.12, -0.25], L: [-0.3, -0.2, 0.5], c: [2, 38, 0], gr: 1.35, a: 0.4 }, 'snap'], [0.6, { R: [1.05, 0.2, -0.25], L: [-0.3, -0.2, 0.5], c: [-2, 34, 0], h: [-0.1, -0.04], gr: 1.1, a: 0.4 }]]),
      jab3: g([[0.24, { L: [0.4, -0.3, 0], R: [0.4, -0.3, 0], c: [12, 0, 0], h: [-0.1, -0.2], a: 0 }, 'out'], [0.4, { L: [0.9, 0.2, 0.7], R: [0.9, 0.2, 0.7], c: [-14, 0, 0], n: [-10, -10, 0], h: [-0.05, 0.05], a: 1.15, sq: 1.05 }, 'snap'], [0.66, { L: [0.8, 0.2, 0.8], R: [0.8, 0.2, 0.8], c: [-10, 0, 0], h: [-0.1, 0], a: 1 }]]),
      up: g([[0.2, { h: [0, -0.35], c: [20, 0, 0], a: 0, sq: 0.9 }, 'out'], [0.4, { R: [0.2, 1.25, 0], L: [-0.2, -0.6, 0.5], c: [-12, 20, 0], n: [-22, 0, 0], h: [0.05, 0.25], up: 0.1, a: 1.1, sq: 1.12, gr: 1.4 }, 'snap'], [0.64, { R: [0.1, 1.15, 0], c: [-10, 16, 0], n: [-20, 0, 0], h: [0, 0.05], a: 0.9 }]]),
      fair: a([[0.2, { c: [-14, 0, 0], a: 1.1, L: [-0.2, 0.7, 0.8], R: [-0.2, 0.7, 0.8] }, 'out'], [0.4, { c: [30, 0, 0], a: 0.45, L: [0.8, 0.2, 0.6], R: [0.8, 0.2, 0.6], h: [0.2, 0], l: [-0.3, 0.2, 1, 50], r: [-0.8, 0.25, 1, 60], spin: 16 }, 'snap'], [0.66, { c: [26, 0, 0], a: 0.5, L: [0.7, 0, 0.6], R: [0.7, 0, 0.6], l: [-0.3, 0.2, 1, 50], r: [-0.8, 0.25, 1, 60], spin: 14 }]]),
      s1: g([[0.24, { R: [0.3, -0.5, 0.1], c: [10, -10, 0], h: [0, -0.2] }, 'out'], [0.42, { R: [0.4, 1.25, 0], c: [-14, 14, 0], n: [-28, -6, 0], h: [0, 0.1], a: 0.8, gr: 1.3 }, 'back'], [0.75, { R: [0.4, 1.15, 0], c: [-12, 12, 0], n: [-26, -6, 0], a: 0.7 }]]),
      s2: g([[0.24, { c: [16, 0, 0], L: [0.3, -0.4, 0.6], R: [0.3, -0.4, 0.6], a: 0, h: [-0.1, -0.25], sq: 0.93 }, 'out'], [0.4, { c: [-24, 0, 0], n: [10, -10, 0], L: [-0.4, -0.3, 0.9], R: [-0.4, -0.3, 0.9], a: 1.15, h: [0.05, 0], sq: 1.06 }, 'snap'], [0.75, { c: [-20, 0, 0], n: [8, -10, 0], L: [-0.4, -0.3, 0.9], R: [-0.4, -0.3, 0.9], a: 1 }]]),
      s3: g([[0.25, { h: [0, -0.4], c: [22, 0, 0], a: 0, sq: 0.86 }, 'out'], [0.45, { h: [0, 0.2], up: 0.4, c: [-8, 0, 0], n: [-20, 0, 0], L: [-0.2, -0.6, 0.8], R: [-0.2, -0.6, 0.8], l: [0.1, 0.05, 0.8, 50], r: [-0.15, 0, 0.8, 60], a: 1.2, sq: 1.12 }, 'back'], [1, { a: 1 }]]),
      ult: g([[0.25, { L: [0.45, 0.3, -0.4], R: [0.45, 0.3, -0.4], c: [18, 0, 0], n: [16, 0, 0], a: 0, h: [0, -0.25] }, 'out'], [0.45, { L: [0.75, 0.55, 0.5], R: [0.75, 0.55, 0.5], c: [-22, 0, 0], n: [-20, -8, 0], a: 1.2, h: [0, 0.1], up: 0.35, l: [0.1, 0.05, 0.8, 45], r: [-0.15, 0, 0.8, 55] }, 'back'], [0.88, { L: [0.8, 0.45, 0.5], R: [0.8, 0.45, 0.5], c: [-18, 0, 0], n: [-14, -8, 0], a: 1.1, up: 0.35, l: [0.1, 0.05, 0.8, 45], r: [-0.15, 0, 0.8, 55] }]]),
    };
  },
};
