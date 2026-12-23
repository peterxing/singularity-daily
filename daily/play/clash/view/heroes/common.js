// What every hero shares: how a build description becomes a model, the poses for each state, and a few reusable parts.
import { col, mix } from '../gl.js';
import { ribbon, torus } from '../geo.js';
import { RigBuilder, B, C, M } from '../rig.js';
import { pose, clip, baseMoves } from '../puppet.js';

const STYLE = { pace: 13, stride: 0.95, lift: 0.75, bob: 0.16, lean: 16, twist: 26, sway: 4, swing: 0.75, fore: -0.1, arms: 'swing', breath: 2.4, bounce: 0, winRate: 0.55 };

/** The guard everybody starts from: far side leading, so the chest and face stay open to the camera. */
export const STANCE = { h: [0, -0.1], c: [7, -14, 0], n: [-4, 6, 0], L: [0.62, 0.02, 0.12], R: [0.22, -0.2, 0.5], l: [0.48, 0, 1, 0], r: [-0.42, 0, 1.1, 0], w: [40, 0], v: [40, 0] };

function states(def) {
  const stance = pose({ ...STANCE, ...def.stance });
  const air = pose({ h: [0, 0.06], c: [6, -12, 0], L: [0.5, -0.1, 0.6], R: [-0.3, -0.05, 0.7], l: [0.38, 0.5, 1, 12], r: [-0.5, 0.25, 1, 42], ...def.air }, stance);
  const at = (o, base = stance) => pose(o, base);
  const s = def.states || {};
  return {
    stance, air,
    dash: at({ c: [38, -10, 0], n: [-20, 0, 0], h: [0.15, -0.3], L: [-0.8, -0.2, 0.35], R: [-0.85, -0.25, 0.35], l: [-0.35, 0.35, 1, 40], r: [-1, 0.35, 1, 60], sq: 0.86, spin: 24, ...s.dash }, air),
    hit: at({ c: [-26, 24, 0], n: [-12, 0, 6], h: [-0.25, -0.06], L: [0.7, 0.35, 0.5], R: [0.45, 0.5, 0.6], l: [0.55, 0.12, 1, -20], r: [0.05, 0, 1, 0], spin: -12, ...s.hit }),
    tumble: at({ c: [-16, 0, 0], L: [0.4, 0.7, 0.8], R: [0.3, 0.6, 0.9], l: [0.75, 0.6, 1.6, 0], r: [-0.4, 0.65, 1.6, 30], ...s.tumble }, air),
    stun: at({ c: [16, 0, 0], n: [12, 0, 0], h: [0, -0.16], L: [0.1, -0.9, 0.4], R: [0.05, -0.9, 0.4], l: [0.3, 0, 1.2, 0], r: [-0.3, 0, 1.2, 0], w: [-60, 0], v: [-60, 0], ...s.stun }),
    ledge: at({ c: [-8, 0, 0], n: [-18, 0, 0], L: [0.55, 1.05, 0.05], R: [0.5, 1.1, 0.05], l: [0, 0.05, 0.9, 40], r: [0.12, 0.2, 0.9, 40], ...s.ledge }, air),
    win: clip(def.win || [[0, { R: [0.3, 1.1, 0.2], L: [0, -0.7, 0.5], c: [-10, 6, 0], h: [0, 0.05], gr: 1.2 }], [0.25, { R: [0.3, 0.6, 0.2], L: [0, -0.7, 0.5], c: [0, 0, 0], h: [0, -0.3], sq: 0.94, gr: 1.1 }, 'io'],
      [0.5, { R: [0.3, 1.25, 0.2], L: [0, -0.6, 0.6], c: [-14, 8, 0], h: [0, 0.2], up: 0.18, sq: 1.08, gr: 1.3 }, 'out'], [1, { R: [0.3, 1.1, 0.2], L: [0, -0.7, 0.5], c: [-10, 6, 0], h: [0, 0.05], gr: 1.2 }]], stance),
    fidget: clip(def.fidget || [[0, {}], [0.35, { n: [-6, 30, 0], c: [2, 0, 0] }], [0.7, { n: [-4, -22, 0], c: [4, -10, 0] }], [1, {}]], stance),
    moves: { ...baseMoves(stance, air), ...(def.moves ? def.moves(stance, air) : {}) },
  };
}

/** Build a hero's model once: geometry plus the finished description. */
export function model(def) {
  const b = new RigBuilder();
  def.build(b);
  return { geometry: b.build(), def: { yaw: 50, look: 20, size: 1, ...def, style: { ...STYLE, ...def.style }, base: states(def) } };
}

/** A scarf in the side's colour: a roll at the neck and two tails on one chain. */
export function scarf(b, { ring = 0.26, tube = 0.085, at = [0, 0.62, 0.02], n = 6, len = 0.17, w = 0.2, squash = 1 } = {}) {
  if (ring) b.add(B.CHEST, torus(ring, tube, 22, 8), C.TEAM, M.CLOTH, at, [84, 0, 0], [1, squash, 1.25]);
  const chain = { n, len };
  b.add(B.SCARF, ribbon(n * len, u => w * (0.75 + 0.5 * u), 0.035, n * 2), C.TEAM, M.CLOTH, [0, 0, 0.03], null, null, { chain, ao: 0 });
  b.add(B.SCARF, ribbon(n * len * 0.74, u => w * (0.7 + 0.45 * u), 0.035, n * 2), C.TEAMDARK, M.CLOTH, [0.05, 0, -0.05], [0, 0, 7], null, { chain, ao: 0 });
}
export const scarfChain = (at, o = {}) => ({ bone: B.SCARF, n: 6, len: 0.17, on: B.CHEST, at, fall: 9, back: 15, drag: 0.9, ...o });

/** Fill a palette from the hero's data, the side's colour and a skin. */
export function paint(pal, hero, team, skin = {}) {
  const set = (slot, c) => pal[slot].copy(col(c));
  set(C.MAIN, hero.color); set(C.SECOND, '#e9e4da'); set(C.DARK, '#3b414d'); set(C.LIGHT, '#f5f3ef'); set(C.METAL, '#aeb6c2');
  set(C.TEAM, team.color); pal[C.TEAMDARK].copy(mix(team.color, team.deep || '#14181f', 0.42)); set(C.GLOW, hero.glow);
  set(C.A, hero.color); set(C.B, '#ffffff'); set(C.SKIN, '#c98a5e'); set(C.BLACK, '#1a1c22'); set(C.WHITE, '#ffffff'); set(C.HOT, '#ff5a1f');
  for (const [slot, c] of Object.entries(skin)) set(C[slot], c);
}
export { B, C, M };
