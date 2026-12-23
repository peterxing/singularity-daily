// Overtime: a stocky factory humanoid. Everything about it is wide, low and heavy; the fists do the talking.
import { ball, capsule, cyl, dome, facePlate, rbox, torus } from '../geo.js';
import { B, C, M, scarf, scarfChain } from './common.js';
import { clip } from '../puppet.js';

export default {
  key: 'overtime', row: 0, size: 1.06, run: 9.6, faceGlow: 1, ink: '#14161b',
  d: { hip: 0.58, hipW: 0.2, ankle: 0.13, leg: [0.24, 0.24], chest: [0, 0.14, 0], neck: [0, 0.6, 0.05], shoulder: [0.58, 0.42, 0], arm: [0.34, 0.34], center: 0.9 },
  skins: [{ DARK: '#434a57' }, { DARK: '#7a3b2e', METAL: '#d9c9b4' }, { DARK: '#2f5d62', METAL: '#c4d6d2' }, { DARK: '#e8e4da', METAL: '#8c94a1' }],
  chains: [scarfChain([0, 0.6, -0.3])],
  stance: { L: [0.7, -0.2, 0.05], R: [0.35, -0.35, 0.3], c: [12, -14, 0], h: [0, -0.12], l: [0.55, 0, 1.15, 0], r: [-0.5, 0, 1.2, 0] },
  style: { pace: 11.5, stride: 0.95, lift: 0.7, bob: 0.2, lean: 20, twist: 30, sway: 9, swing: 0.85, breath: 2 },
  fidget: [[0, {}], [0.25, { L: [0.55, 0.05, -0.55], R: [0.5, 0.05, -0.35], c: [14, 0, 0], n: [10, 0, 0], gl: 1.05, gr: 1.05 }, 'io'], [0.4, { L: [0.5, 0, -0.75], R: [0.45, 0, -0.55], c: [16, 0, 0], n: [12, 0, 0], sq: 0.97, gl: 1.15, gr: 1.15 }, 'snap'],
    [0.7, { L: [0.55, 0.05, -0.55], R: [0.5, 0.05, -0.35], c: [12, 0, 0], n: [4, 0, 0] }], [1, {}]],
  build(b) {
    // hips and belt
    b.add(B.HIPS, rbox(0.54, 0.28, 0.42, 0.11), C.DARK, M.MATTE, [0, 0, 0]);
    b.add(B.HIPS, rbox(0.62, 0.1, 0.5, 0.04), C.METAL, M.METAL, [0, 0.12, 0]);
    // a graphite core wearing yellow plates
    b.add(B.CHEST, rbox(0.9, 0.6, 0.6, 0.2), C.DARK, M.MATTE, [0, 0.3, 0]);
    b.add(B.CHEST, rbox(0.96, 0.44, 0.34, 0.15), C.MAIN, M.ENAMEL, [0, 0.42, 0.18]);
    b.add(B.CHEST, rbox(0.92, 0.46, 0.26, 0.12), C.MAIN, M.ENAMEL, [0, 0.4, -0.22]);
    b.add(B.CHEST, rbox(0.7, 0.13, 0.62, 0.05), C.MAIN, M.HAZARD, [0, 0.1, 0.01]);
    b.add(B.CHEST, rbox(0.2, 0.27, 0.03, 0.02), C.WHITE, M.MATTE, [0.24, 0.38, 0.37], [-6, 0, 5], null, { ink: 0.7 });
    b.add(B.CHEST, rbox(0.2, 0.06, 0.034, 0.01), C.HOT, M.MATTE, [0.232, 0.475, 0.368], [-6, 0, 5], null, { ink: 0 });
    b.add(B.CHEST, rbox(0.07, 0.08, 0.05, 0.015), C.DARK, M.METAL, [0.226, 0.53, 0.37], [-6, 0, 5], null, { ink: 0.6 });
    for (const x of [0.27, -0.27]) { // exhaust stacks
      b.add(B.CHEST, cyl(0.075, 0.085, 0.42, 12), C.METAL, M.METAL, [x, 0.62, -0.36], [-14, 0, 0]);
      b.add(B.CHEST, cyl(0.09, 0.09, 0.06, 12), C.DARK, M.MATTE, [x, 0.82, -0.415], [-14, 0, 0]);
    }
    scarf(b, { ring: 0.29, tube: 0.1, at: [0, 0.62, 0.04], w: 0.24 });
    // a head sunk between the shoulders, under a hard hat
    b.add(B.HEAD, rbox(0.52, 0.42, 0.5, 0.15), C.DARK, M.MATTE, [0, 0.19, 0]);
    b.add(B.HEAD, facePlate(0.268, 0.235, 0.27, 128, 84), C.BLACK, M.FACE, [0, 0.19, 0], null, [1, 1, 1], { ink: 0.6 });
    b.add(B.HEAD, dome(0.35, 90, 22, 9), C.MAIN, M.ENAMEL, [0, 0.32, -0.01], null, [1, 0.86, 1.06]);
    b.add(B.HEAD, cyl(0.42, 0.44, 0.055, 26), C.MAIN, M.ENAMEL, [0, 0.325, 0.07], [4, 0, 0], [0.95, 1, 1.14]);
    b.add(B.HEAD, torus(0.33, 0.05, 18, 8, Math.PI), C.MAIN, M.ENAMEL, [0, 0.32, -0.01], [0, 90, 0], [1.05, 0.95, 1]);
    b.add(B.HEAD, cyl(0.075, 0.085, 0.08, 14), C.GLOW, M.GLOW, [0, 0.46, 0.33], [68, 0, 0], null, { ink: 0.8 });
    // shoulders, arms, fists
    b.pair(B.ARM_L, B.ARM_R, () => ball(0.27, 18, 12), C.MAIN, M.ENAMEL, [0.03, 0.02, 0], [0, 0, 0], [1, 0.92, 1]);
    b.pair(B.ARM_L, B.ARM_R, () => torus(0.2, 0.045, 18, 7), C.DARK, M.MATTE, [0.03, -0.12, 0], [90, 0, 0]);
    b.pair(B.ARM_L, B.ARM_R, () => capsule(0.105, 0.22, 10), C.DARK, M.MATTE, [0, -0.18, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => cyl(0.14, 0.215, 0.32, 16), C.MAIN, M.HAZARD, [0, -0.16, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => torus(0.205, 0.04, 18, 7), C.METAL, M.METAL, [0, -0.32, 0], [90, 0, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => rbox(0.43, 0.4, 0.44, 0.13), C.DARK, M.MATTE, [0, -0.16, 0.01]);
    b.pair(B.HAND_L, B.HAND_R, () => rbox(0.45, 0.17, 0.2, 0.06), C.MAIN, M.ENAMEL, [0, -0.3, 0.12]);
    b.pair(B.HAND_L, B.HAND_R, () => rbox(0.14, 0.22, 0.16, 0.06), C.DARK, M.MATTE, [-0.18, -0.12, 0.2], [30, 0, 20]);
    // short legs, big boots
    b.pair(B.LEG_L, B.LEG_R, () => capsule(0.12, 0.14, 10), C.DARK, M.MATTE, [0, -0.11, 0]);
    b.pair(B.SHIN_L, B.SHIN_R, () => rbox(0.27, 0.27, 0.3, 0.08), C.MAIN, M.ENAMEL, [0, -0.12, 0.01]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.31, 0.18, 0.5, 0.07), C.DARK, M.MATTE, [0, -0.04, 0.08]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.32, 0.15, 0.2, 0.07), C.METAL, M.METAL, [0, -0.035, 0.26]);
  },
  moves(st, air) {
    const g = (keys, run) => Object.assign(clip([[0, {}], ...keys, [1, {}, 'io']], st), { run });
    return {
      jab3: g([[0.24, { R: [-0.5, 0.9, 0.4], L: [-0.5, 0.9, 0.4], c: [-20, 0, 0], h: [-0.1, 0.05], sq: 1.06 }, 'out'], [0.4, { R: [1.05, -0.25, -0.1], L: [1.05, -0.25, -0.1], c: [40, 0, 0], h: [0.45, -0.3], l: [0.9, 0], r: [-0.7, 0.1, 1, 40], gr: 1.8, gl: 1.8, sq: 0.9 }, 'snap'],
        [0.64, { R: [1, -0.4, -0.1], L: [1, -0.4, -0.1], c: [40, 0, 0], h: [0.45, -0.34], l: [0.9, 0], gr: 1.25, gl: 1.25 }]]),
      s1: g([[0.12, { c: [-10, -30, 0], h: [-0.2, -0.2], R: [-0.6, 0.1, 0.3] }, 'out'], [0.24, { c: [48, 34, 0], n: [-30, 0, 0], h: [0.4, -0.25], R: [0.7, 0.15, -0.5], L: [-0.6, -0.2, 0.5], gr: 1.35 }, 'snap'], [0.9, { c: [48, 34, 0], n: [-30, 0, 0], h: [0.4, -0.25], R: [0.8, 0.15, -0.5], L: [-0.6, -0.2, 0.5], gr: 1.35 }]], true),
      s2: g([[0.28, { h: [0, 0.35], L: [-0.1, 1.25, 0.2], R: [-0.1, 1.25, 0.2], c: [-24, 0, 0], up: 0.3, sq: 1.12, gl: 1.4, gr: 1.4 }, 'out'], [0.42, { h: [0.2, -0.75], L: [0.8, -0.85, 0], R: [0.8, -0.85, 0], c: [46, 0, 0], n: [-26, 0, 0], sq: 0.8, gl: 2.1, gr: 2.1 }, 'snap'], [0.72, { h: [0.2, -0.65], L: [0.8, -0.8, 0], R: [0.8, -0.8, 0], c: [42, 0, 0], n: [-20, 0, 0], sq: 0.95, gl: 1.3, gr: 1.3 }]]),
      s3: g([[0.25, { R: [0.5, -0.4, 0.2], c: [16, 0, 0], h: [0, -0.2] }, 'out'], [0.42, { R: [0.1, 1.3, 0.1], c: [-12, 0, 0], n: [-26, 0, 0], h: [0, 0.1], gr: 1.4, sq: 1.06 }, 'back'], [0.75, { R: [0.1, 1.2, 0.1], c: [-10, 0, 0], n: [-26, 0, 0], gr: 1.2 }]]),
      ult: g([[0.25, { h: [0, -0.4], L: [0.4, -0.6, 0], R: [0.4, -0.6, 0], c: [30, 0, 0], sq: 0.86 }, 'out'], [0.45, { h: [0, 0.3], L: [0, 1.2, 0.7], R: [0, 1.2, 0.7], c: [-20, 0, 0], n: [-26, 0, 0], sq: 1.14, gl: 1.7, gr: 1.7 }, 'back'], [0.8, { L: [0, 1.1, 0.7], R: [0, 1.1, 0.7], c: [-16, 0, 0], n: [-24, 0, 0], gl: 1.4, gr: 1.4 }]]),
    };
  },
};
