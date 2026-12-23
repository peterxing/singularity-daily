// Fork: a slim hologram that answers every problem with more of itself. A git branch for a crest, a text cursor for a face.
import { ball, capsule, cyl, facePlate, rbox, ribbon, torus, tube } from '../geo.js';
import { B, C, M, scarf, scarfChain } from './common.js';
import { clip } from '../puppet.js';

const TAIL = { n: 4, len: 0.17 };

export default {
  key: 'fork', row: 1, size: 1.0, run: 11.2, faceGlow: 1, echoes: 2, ink: '#062231', chainFrom: B.X,
  d: { hip: 0.86, hipW: 0.13, ankle: 0.1, leg: [0.4, 0.4], chest: [0, 0.12, 0], neck: [0, 0.5, 0.02], shoulder: [0.29, 0.4, 0], arm: [0.35, 0.35], center: 1.05 },
  skins: [{ SECOND: '#12506b' }, { SECOND: '#33357f' }, { SECOND: '#6b2f66' }, { SECOND: '#1d6350' }],
  chains: [scarfChain([0, 0.52, -0.16], { len: 0.18 }), { bone: B.X, ...TAIL, on: B.HIPS, at: [0, 0.12, -0.12], fall: 20, back: 9, drag: 0.86, phase: 2 }],
  stance: { L: [0.72, 0.05, 0.02], R: [0.3, -0.25, 0.35], c: [6, -18, 0], n: [-2, -8, 0], h: [0, -0.08] },
  style: { pace: 14.5, stride: 1.05, lift: 0.8, bob: 0.1, lean: 22, twist: 22, sway: 2, swing: 0.7, breath: 2.7 },
  fidgetFace: 6,
  build(b) {
    b.add(B.HIPS, rbox(0.32, 0.24, 0.24, 0.09), C.SECOND, M.HOLO, [0, 0.02, 0]);
    // jacket with a stand-up collar and a split tail
    b.add(B.CHEST, rbox(0.46, 0.48, 0.3, 0.13), C.MAIN, M.HOLO, [0, 0.24, 0]);
    b.add(B.CHEST, rbox(0.12, 0.44, 0.06, 0.02), C.DARK, M.MATTE, [0, 0.24, 0.135], null, null, { ink: 0.4 });
    b.add(B.CHEST, rbox(0.5, 0.1, 0.33, 0.045), C.SECOND, M.HOLO, [0, 0.03, 0]);
    scarf(b, { ring: 0.19, tube: 0.075, at: [0, 0.5, 0.01], w: 0.19, len: 0.18 });
    b.add(B.X, ribbon(0.66, u => 0.13 + 0.11 * u, 0.03, 8), C.MAIN, M.HOLO, [0.09, 0, 0.04], [0, 0, 9], null, { chain: TAIL, ao: 0 });
    b.add(B.X, ribbon(0.66, u => 0.13 + 0.11 * u, 0.03, 8), C.SECOND, M.HOLO, [-0.09, 0, -0.04], [0, 0, -11], null, { chain: TAIL, ao: 0 });
    // head: a smooth hood round a dark screen
    b.add(B.HEAD, rbox(0.58, 0.6, 0.54, 0.23, 4), C.MAIN, M.HOLO, [0, 0.3, 0]);
    b.add(B.HEAD, facePlate(0.262, 0.262, 0.285, 126, 118), C.BLACK, M.FACE, [0, 0.29, 0.015], null, null, { ink: 0.7 });
    // the branch: one stem, two prongs, three nodes
    b.add(B.HEAD, tube([[0, 0.54, -0.06], [0, 0.68, -0.1], [0, 0.78, -0.14]], () => 0.035, { seg: 5, sides: 7 }), C.DARK, M.MATTE);
    b.add(B.HEAD, tube([[0, 0.72, -0.12], [0, 0.82, 0.02], [0, 0.95, 0.07]], () => 0.032, { seg: 6, sides: 7 }), C.DARK, M.MATTE);
    b.add(B.HEAD, tube([[0, 0.74, -0.13], [0, 0.84, -0.27], [0, 1.0, -0.32]], () => 0.032, { seg: 6, sides: 7 }), C.DARK, M.MATTE);
    b.add(B.HEAD, ball(0.075, 12, 9), C.GLOW, M.GLOW, [0, 0.98, 0.08]);
    b.add(B.HEAD, ball(0.085, 12, 9), C.GLOW, M.GLOW, [0, 1.04, -0.33]);
    b.add(B.HEAD, ball(0.06, 12, 9), C.MAIN, M.GLOW, [0, 0.72, -0.12]);
    // slim limbs, bright cuffs and hands
    b.pair(B.ARM_L, B.ARM_R, () => ball(0.115, 12, 9), C.MAIN, M.HOLO, [0, 0, 0]);
    b.pair(B.ARM_L, B.ARM_R, () => capsule(0.075, 0.24, 10), C.SECOND, M.HOLO, [0, -0.18, 0]);
    b.pair(B.FORE_L, B.FORE_R, () => cyl(0.075, 0.115, 0.26, 12), C.MAIN, M.HOLO, [0, -0.17, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => rbox(0.2, 0.22, 0.2, 0.085, 3), C.GLOW, M.ENAMEL, [0, -0.09, 0]);
    b.pair(B.HAND_L, B.HAND_R, () => capsule(0.04, 0.08, 7), C.GLOW, M.ENAMEL, [-0.09, -0.05, 0.08], [40, 0, 30]);
    b.pair(B.LEG_L, B.LEG_R, () => capsule(0.095, 0.28, 10), C.SECOND, M.HOLO, [0, -0.2, 0]);
    b.pair(B.SHIN_L, B.SHIN_R, () => cyl(0.08, 0.12, 0.34, 12), C.MAIN, M.HOLO, [0, -0.2, 0]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.19, 0.14, 0.38, 0.06), C.MAIN, M.HOLO, [0, -0.03, 0.07]);
    b.pair(B.FOOT_L, B.FOOT_R, () => rbox(0.2, 0.05, 0.4, 0.02), C.GLOW, M.GLOW, [0, -0.085, 0.07], null, null, { ink: 0.5 });
    b.add(B.HIPS, torus(0.19, 0.025, 20, 6), C.GLOW, M.GLOW, [0, 0.12, 0], [90, 0, 0], [1, 0.8, 1], { ink: 0.4 });
  },
  moves(st, air) {
    const g = keys => clip([[0, {}], ...keys, [1, {}, 'io']], st), a = keys => clip([[0, {}], ...keys, [1, {}, 'io']], air);
    return {
      jab1: g([[0.18, { L: [0.3, 0.1, 0.2], c: [0, 10, 0], h: [-0.1, -0.05] }, 'out'], [0.36, { L: [1.22, 0.16, -0.18], R: [-0.3, -0.1, 0.5], c: [4, -44, 0], h: [0.16, -0.1], gl: 1.5 }, 'snap'], [0.6, { L: [1.1, 0.22, -0.18], R: [-0.3, -0.1, 0.5], c: [2, -40, 0], h: [0.1, -0.1], gl: 1.1 }]]),
      jab2: g([[0.18, { R: [-0.2, 0.1, 0.4], c: [2, -30, 0] }, 'out'], [0.36, { R: [1.25, 0.16, -0.25], L: [-0.3, -0.1, 0.5], c: [6, 44, 0], h: [0.2, -0.1], gr: 1.5 }, 'snap'], [0.6, { R: [1.1, 0.2, -0.25], L: [-0.3, -0.1, 0.5], c: [4, 40, 0], h: [0.15, -0.1], gr: 1.1 }]]),
      jab3: g([[0.22, { L: [0.1, -0.1, 0.1], R: [0.1, -0.1, 0.1], c: [12, 0, 0], h: [-0.15, -0.2] }, 'out'], [0.38, { L: [1.15, 0.18, -0.2], R: [1.15, 0.18, -0.2], c: [10, 0, 0], h: [0.3, -0.12], l: [0.8, 0], r: [-0.7, 0.05, 1, 30], gl: 1.6, gr: 1.6 }, 'snap'], [0.64, { L: [1.02, 0.25, -0.2], R: [1.02, 0.25, -0.2], c: [2, 0, 0], h: [0.2, -0.1], l: [0.8, 0], gl: 1.15, gr: 1.15 }]]),
      fair: a([[0.2, { r: [-0.4, 0.6, 1, 30], c: [14, 26, 0] }, 'out'], [0.4, { r: [1.85, 0.8, 0.2, -10], l: [1.2, 0.35, 0.8, 0], c: [-34, -8, 0], R: [-0.6, -0.1, 0.6], L: [-0.4, 0.1, 0.7] }, 'snap'], [0.66, { r: [1.65, 0.75, 0.2, -10], l: [1, 0.35, 0.8, 0], c: [-30, -8, 0], R: [-0.6, -0.1, 0.6], L: [-0.4, 0.1, 0.7] }]]),
      s1: g([[0.24, { R: [-0.75, 0.7, 0.4], L: [0.7, 0.3, 0.1], c: [-12, -54, 0], h: [-0.25, -0.12] }, 'out'], [0.4, { R: [1.2, 0.2, -0.3], L: [-0.5, -0.3, 0.5], c: [22, 46, 0], h: [0.45, -0.2], l: [1, 0], r: [-0.8, 0.12, 1, 40], gr: 1.6 }, 'snap'], [0.68, { R: [1, -0.1, -0.3], L: [-0.5, -0.3, 0.5], c: [20, 40, 0], h: [0.4, -0.18], l: [1, 0] }]]),
      s2: g([[0.22, { L: [0.2, -0.2, -0.2], R: [0.2, -0.2, -0.2], c: [20, 0, 0], h: [0, -0.3], sq: 0.88 }, 'out'], [0.4, { L: [-0.1, 0.35, 1.05], R: [-0.1, 0.35, 1.05], c: [-10, 0, 0], h: [0, 0.05], sq: 1.1, gl: 1.4, gr: 1.4 }, 'back'], [0.75, { L: [-0.1, 0.2, 1], R: [-0.1, 0.2, 1], c: [-6, 0, 0] }]]),
      s3: g([[0.2, { L: [0.5, 0.35, -0.5], R: [0.5, 0.35, -0.5], c: [16, 0, 0], n: [14, 0, 0], h: [0, -0.25], sq: 0.92 }, 'out'], [0.42, { L: [-0.3, -0.6, 0.7], R: [-0.3, -0.6, 0.7], c: [-16, 0, 0], n: [-18, 0, 0], h: [0, 0.12], sq: 1.12 }, 'back'], [0.8, { L: [-0.2, -0.6, 0.6], R: [-0.2, -0.6, 0.6], c: [-10, 0, 0], n: [-12, 0, 0] }]]),
      ult: g([[0.25, { R: [0.1, 1.05, 0.2], c: [-14, -20, 0], n: [-14, 0, 0], h: [-0.1, 0] }, 'out'], [0.45, { R: [1.25, 0.25, -0.2], c: [20, 34, 0], h: [0.35, -0.15], l: [0.9, 0], r: [-0.8, 0.05, 1, 30], gr: 1.7 }, 'snap'], [0.85, { R: [1.15, 0.25, -0.2], c: [16, 30, 0], h: [0.3, -0.15], l: [0.9, 0], gr: 1.3 }]]),
    };
  },
};
