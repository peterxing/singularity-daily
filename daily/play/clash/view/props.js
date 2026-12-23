// Everything that is built and can be broken: the two Cores, towers, what stands on the pads, the sites, crates and the boss.
// Each is one rigged mesh, like the heroes, so parts can turn, aim and pump. Managed builds lenses and rings; Unpaused builds engines.
import { TEAMS } from '../data.js';
import { ball, box, capsule, cone, cyl, dome, gem, lathe, rbox, ringPoints, rock, slab, torus } from './geo.js';
import { PlaneGeometry } from './vendor/three.min.js';
import { B, C, M, RigBuilder, RigView } from './rig.js';
import { rest } from './stage.js';
import { place } from './puppet.js';
import { clamp, col, ease, mix } from './gl.js';

const X = B.X, NOINK = { ink: 0 }, THIN = { ink: 0.6 };

const MODELS = {
  core0(b) { // the Observatory
    b.add(0, lathe([[0, 0], [2.9, 0], [2.9, 0.35], [2.55, 0.5], [2.45, 1.0], [2.2, 1.1], [0, 1.1]], 40), C.LIGHT, M.MATTE).add(0, torus(2.66, 0.07, 44, 6), C.TEAM, M.GLOW, [0, 0.5, 0], [90, 0, 0], null, NOINK);
    b.add(0, cyl(2.0, 2.15, 1.5, 40), C.MAIN, M.ENAMEL, [0, 1.8, 0]).add(0, torus(2.08, 0.12, 40, 8), C.METAL, M.METAL, [0, 2.55, 0], [90, 0, 0]);
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.36; b.add(0, rbox(0.42, 0.7, 0.1, 0.05, 1), C.GLOW, M.GLOW, [Math.sin(a) * 2.1, 1.85, Math.cos(a) * 2.1], [0, a * 57.3, 0], null, THIN); }
    b.add(X, dome(2.0, 90, 36, 12), C.LIGHT, M.ENAMEL, [0, 0, 0]).add(X, box(0.62, 1.9, 1.2), C.BLACK, M.MATTE, [0, 1.05, 1.15], [-28, 0, 0], null, THIN);
    b.add(X + 1, cyl(0.42, 0.52, 2.3, 20), C.METAL, M.METAL, [0, 0.7, 0]).add(X + 1, cyl(0.62, 0.62, 0.5, 20), C.MAIN, M.ENAMEL, [0, 1.7, 0]).add(X + 1, cyl(0.5, 0.5, 0.08, 20), C.TEAM, M.GLOW, [0, 1.98, 0], null, null, NOINK);
    b.add(X + 2, torus(3.0, 0.12, 60, 8), C.TEAM, M.ENAMEL).add(X + 2, ball(0.26, 12, 9), C.GLOW, M.GLOW, [3, 0, 0]);
    b.add(X + 3, torus(3.45, 0.075, 64, 6), C.METAL, M.METAL).add(X + 3, ball(0.34, 14, 10), C.LIGHT, M.ENAMEL, [-3.45, 0, 0]).add(X + 3, ball(0.16, 10, 8), C.GLOW, M.GLOW, [3.45, 0, 0]);
    b.add(X + 4, torus(2.55, 0.055, 54, 6), C.GLOW, M.GLOW, [0, 0, 0], null, null, NOINK);
  },
  core1(b) { // the Accelerator
    b.add(0, rbox(5.4, 1.0, 3.6, 0.16, 2), C.DARK, M.PANEL, [0, 0.5, 0]).add(0, rbox(5.5, 0.3, 3.7, 0.08, 1), C.HOT, M.HAZARD, [0, 1.05, 0]);
    b.add(0, torus(2.25, 0.42, 48, 12), C.MAIN, M.METAL, [0, 3.25, 0]).add(0, torus(2.25, 0.16, 48, 8), C.TEAM, M.GLOW, [0, 3.25, 0.36], null, null, NOINK);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; b.add(0, rbox(0.34, 1.0, 1.05, 0.08, 1), i % 3 ? C.DARK : C.TEAM, M.ENAMEL, [Math.cos(a) * 2.25, 3.25 + Math.sin(a) * 2.25, 0], [0, 0, a * 57.3 - 90]); }
    b.add(0, ball(0.95, 24, 16), C.DARK, M.METAL, [0, 3.25, -0.1]).add(X, cyl(0.7, 0.7, 0.3, 24), C.GLOW, M.GLOW, [0, 0, 0], [90, 0, 0]);
    for (let i = 0; i < 6; i++) b.add(X, rbox(0.2, 0.75, 0.12, 0.04, 1), C.DARK, M.MATTE, [Math.sin(i * 1.047) * 0.5, Math.cos(i * 1.047) * 0.5, 0.18], [0, 0, -i * 60], null, THIN);
    for (const s of [-1, 1]) {
      b.add(0, cyl(0.62, 0.72, 2.4, 18), C.MAIN, M.ENAMEL, [s * 2.35, 2.0, -0.9]).add(0, cyl(0.3, 0.3, 1.8, 12), C.DARK, M.METAL, [s * 2.35, 4.0, -0.9]);
      b.add(X + (s < 0 ? 1 : 2), cyl(0.34, 0.34, 1.1, 14), C.METAL, M.METAL, [s * 2.35, 0, -0.9]).add(X + (s < 0 ? 1 : 2), rbox(1.1, 0.4, 0.9, 0.1, 1), C.HOT, M.HAZARD, [s * 2.35, 0.65, -0.9]);
      b.add(X + 3, cyl(0.12, 0.12, 0.14, 8), C.GLOW, M.GLOW, [s * 0.0, 2.25 * s, 0.42], [90, 0, 0], [2.4, 1, 2.4], NOINK);
    }
    b.add(0, box(3.4, 0.24, 0.2), C.TEAM, M.GLOW, [0, 0.55, 1.85], null, null, NOINK);
  },
  tower0(b) { // a lens on a stem
    b.add(0, lathe([[0, 0], [1.5, 0], [1.5, 0.3], [1.2, 0.45], [1.05, 0.9], [0.62, 1.2], [0.42, 2.4], [0.38, 4.0], [0.6, 4.5], [0, 4.6]], 28), C.LIGHT, M.ENAMEL);
    for (const y of [1.35, 2.5, 3.65]) b.add(0, torus(0.56 - (y - 1.35) * 0.04, 0.09, 24, 7), C.TEAM, M.ENAMEL, [0, y, 0], [90, 0, 0]);
    b.add(0, torus(1.32, 0.06, 30, 6), C.TEAM, M.GLOW, [0, 0.42, 0], [90, 0, 0], null, NOINK);
    b.add(X, ball(0.62, 22, 16), C.MAIN, M.ENAMEL).add(X, cyl(0.4, 0.46, 0.4, 20), C.DARK, M.METAL, [0, 0, 0.5], [90, 0, 0]).add(X, dome(0.36, 90, 18, 7), C.GLOW, M.GLOW, [0, 0, 0.62], [90, 0, 0], [1, 0.6, 1], NOINK);
    b.add(X + 1, torus(1.05, 0.085, 36, 7), C.METAL, M.METAL).add(X + 1, ball(0.17, 10, 8), C.TEAM, M.GLOW, [1.05, 0, 0]).add(X + 1, ball(0.17, 10, 8), C.TEAM, M.GLOW, [-1.05, 0, 0]);
  },
  tower1(b) { // an engine with a barrel
    b.add(0, rbox(2.9, 0.7, 2.4, 0.14, 1), C.DARK, M.PANEL, [0, 0.35, 0]).add(0, rbox(2.95, 0.24, 2.45, 0.06, 1), C.HOT, M.HAZARD, [0, 0.8, 0]);
    for (const [y, r] of [[1.5, 0.95], [2.6, 0.82], [3.7, 0.7]]) b.add(0, cyl(r, r + 0.08, 0.86, 18), C.MAIN, M.METAL, [0, y, 0]).add(0, torus(r + 0.03, 0.12, 24, 7), C.TEAM, M.ENAMEL, [0, y + 0.52, 0], [90, 0, 0]);
    for (const s of [-1, 1]) b.add(0, cyl(0.17, 0.17, 3.6, 10), C.DARK, M.METAL, [s * 1.12, 2.5, -0.3]).add(0, ball(0.24, 10, 8), C.METAL, M.METAL, [s * 1.12, 4.3, -0.3]);
    b.add(X, rbox(1.5, 1.1, 1.3, 0.18, 2), C.MAIN, M.ENAMEL).add(X, cyl(0.3, 0.38, 1.3, 16), C.DARK, M.METAL, [0, 0, 1.1], [90, 0, 0]).add(X, torus(0.33, 0.1, 18, 7), C.TEAM, M.GLOW, [0, 0, 1.72], null, null, THIN).add(X, box(1.54, 0.16, 0.7), C.TEAM, M.GLOW, [0, 0.2, 0.2], null, null, NOINK);
    b.add(X + 1, cyl(0.5, 0.5, 0.2, 6), C.METAL, M.METAL, [0, 0.66, -0.1]).add(X + 1, box(0.9, 0.12, 0.2), C.HOT, M.MATTE, [0, 0.8, -0.1]);
  },
  pad(b) {
    b.add(0, rbox(3.4, 0.16, 3.2, 0.06, 1), C.DARK, M.MATTE, [0, 0.05, -0.6], null, null, { ao: 0 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.add(0, box(0.8, 0.06, 0.14), C.TEAM, M.GLOW, [x * 1.18, 0.16, -0.6 + z * 1.4], null, null, NOINK).add(0, box(0.14, 0.06, 0.8), C.TEAM, M.GLOW, [x * 1.52, 0.16, -0.6 + z * 1.07], null, null, NOINK);
    b.add(X, box(0.9, 0.08, 0.24), C.TEAM, M.GLOW, [0, 0, 0], null, null, NOINK).add(X, box(0.24, 0.08, 0.9), C.TEAM, M.GLOW, [0, 0, 0], null, null, NOINK);
  },
  datacenter(b) {
    b.add(0, rbox(3.2, 0.4, 2.4, 0.1, 1), C.LIGHT, M.MATTE, [0, 0.2, 0]);
    for (const x of [-0.98, 0, 0.98]) b.add(0, rbox(0.86, 2.0, 1.7, 0.08, 1), C.DARK, M.RACK, [x, 1.4, 0]);
    b.add(0, rbox(3.3, 0.26, 2.2, 0.08, 1), C.MAIN, M.ENAMEL, [0, 2.5, 0]).add(0, box(3.0, 0.1, 0.1), C.TEAM, M.GLOW, [0, 2.36, 1.06], null, null, NOINK);
    for (const [i, x] of [-0.8, 0.8].entries()) { b.add(0, cyl(0.6, 0.62, 0.24, 20), C.METAL, M.METAL, [x, 2.72, 0]); for (let k = 0; k < 4; k++) b.add(X + i, box(0.95, 0.05, 0.2), C.LIGHT, M.MATTE, [0, 0, 0], [0, k * 45, 0], null, THIN); }
  },
  foundry(b) {
    b.add(0, rbox(3.3, 0.36, 2.6, 0.1, 1), C.DARK, M.PANEL, [0, 0.18, 0]).add(0, rbox(3.0, 1.5, 2.0, 0.1, 1), C.MAIN, M.PANEL, [0, 1.1, -0.1]);
    for (const x of [-1, 0, 1]) b.add(0, slab([[-0.5, 0], [0.5, 0], [0.5, 0.75]], 2.0, 0.03), C.TEAM, M.ENAMEL, [x, 1.85, -0.1]);
    b.add(0, cyl(0.28, 0.36, 2.0, 14), C.DARK, M.METAL, [-1.25, 2.4, -0.7]).add(0, torus(0.3, 0.07, 16, 6), C.HOT, M.ENAMEL, [-1.25, 3.3, -0.7], [90, 0, 0]);
    b.add(0, rbox(1.5, 1.0, 0.2, 0.06, 1), C.BLACK, M.MATTE, [0.25, 0.8, 0.86]).add(0, box(1.2, 0.7, 0.06), C.GLOW, M.GLOW, [0.25, 0.8, 0.97], null, null, NOINK);
    b.add(X, rbox(0.24, 1.0, 0.24, 0.08, 1), C.HOT, M.ENAMEL, [0, 0.5, 0]).add(X + 1, rbox(0.2, 0.9, 0.2, 0.07, 1), C.HOT, M.ENAMEL, [0, 0.4, 0]).add(X + 1, rbox(0.5, 0.2, 0.3, 0.06, 1), C.DARK, M.METAL, [0, 0.9, 0]);
  },
  firewall(b) {
    b.add(0, rbox(3.0, 0.45, 1.9, 0.12, 1), C.DARK, M.PANEL, [0, 0.22, 0]);
    for (const x of [-1.05, 1.05]) b.add(0, rbox(0.62, 2.1, 0.8, 0.12, 1), C.MAIN, M.ENAMEL, [x, 1.4, 0]).add(0, cone(0.42, 0.5, 4), C.TEAM, M.ENAMEL, [x, 2.66, 0], [0, 45, 0]);
    b.add(0, slab([[0, -0.78], [0.62, -0.3], [0.62, 0.62], [0, 0.82], [-0.62, 0.62], [-0.62, -0.3]], 0.3, 0.06), C.TEAM, M.ENAMEL, [0, 1.32, 0.1]).add(0, slab([[0, -0.44], [0.2, 0.04], [0.1, 0.02], [0.16, 0.5], [-0.24, 0.0], [-0.08, 0.02]], 0.1, 0.02), C.GLOW, M.GLOW, [0, 1.36, 0.3], null, null, THIN);
    b.add(X, ball(0.36, 16, 12), C.METAL, M.METAL).add(X, cyl(0.13, 0.17, 0.8, 12), C.DARK, M.METAL, [0, 0, 0.5], [90, 0, 0]).add(X, cyl(0.16, 0.16, 0.1, 12), C.TEAM, M.GLOW, [0, 0, 0.92], [90, 0, 0], null, NOINK);
  },
  wonder(b) { // a Singularity of your own, held between two horns
    b.add(0, lathe([[0, 0], [2.7, 0], [2.7, 0.3], [2.2, 0.5], [1.9, 0.95], [0, 0.95]], 40), C.LIGHT, M.ENAMEL).add(0, torus(2.3, 0.07, 44, 6), C.TEAM, M.GLOW, [0, 0.52, 0], [90, 0, 0], null, NOINK);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const a = -0.95 + i * 0.4, r = 2.5; b.add(0, rbox(0.62 - i * 0.07, 1.2, 0.8 - i * 0.08, 0.14, 1), i % 2 ? C.TEAM : C.MAIN, M.ENAMEL, [s * Math.cos(a) * r, 3.5 + Math.sin(a) * r, -0.3], [0, 0, s * a * 57.3]); }
    b.add(X, ball(1.05, 30, 20), C.BLACK, M.MATTE).add(X, torus(1.12, 0.05, 44, 6), C.WHITE, M.GLOW, [0, 0, 0], null, null, NOINK);
    b.add(X + 1, new PlaneGeometry(5.0, 5.0), C.GLOW, M.DISC, [0, 0, 0], null, null, NOINK).add(X + 2, new PlaneGeometry(5.0, 5.0), C.GLOW, M.DISC, [0, 0, 0], [0, 180, 0], null, NOINK);
  },
  site0(b) { // solar grid: a mast with panels that turn to the light
    b.add(0, cyl(1.0, 1.15, 0.2, 24), C.DARK, M.MATTE, [0, 0.1, -1.5]).add(0, cyl(0.1, 0.14, 3.0, 10), C.METAL, M.METAL, [0, 1.6, -1.5]);
    for (const x of [-0.95, 0.95]) b.add(X, rbox(1.7, 0.08, 1.4, 0.03, 1), C.SECOND, M.SOLAR, [x, 0, 0]).add(X, rbox(1.76, 0.06, 1.46, 0.03, 1), C.METAL, M.METAL, [x, -0.06, 0]);
    b.add(X, box(3.9, 0.1, 0.12), C.TEAM, M.GLOW, [0, 0.0, 0.78], null, null, NOINK).add(X + 1, slab([[0, 0], [1.3, -0.3], [0, -0.62]], 0.05), C.TEAM, M.CLOTH, [0.1, 0, 0]);
  },
  site1(b) { // orbital uplink: a dish that looks up
    b.add(0, cyl(1.2, 1.4, 0.24, 28), C.DARK, M.MATTE, [0, 0.12, -1.5]).add(0, cyl(0.2, 0.3, 1.6, 12), C.METAL, M.METAL, [0, 0.95, -1.5]);
    b.add(X, lathe([[0, 0], [0.9, 0.16], [1.6, 0.62], [1.68, 0.72], [1.55, 0.7], [0.85, 0.28], [0, 0.12]], 32), C.LIGHT, M.ENAMEL).add(X, cyl(0.03, 0.03, 1.2, 6), C.METAL, M.METAL, [0, 0.7, 0]).add(X, ball(0.17, 12, 9), C.TEAM, M.GLOW, [0, 1.3, 0]).add(X, torus(1.63, 0.05, 36, 6), C.TEAM, M.GLOW, [0, 0.72, 0], [90, 0, 0], null, NOINK);
    b.add(X + 1, slab([[0, 0], [1.3, -0.3], [0, -0.62]], 0.05), C.TEAM, M.CLOTH, [0.1, 0, 0]);
  },
  crate(b) {
    b.add(X, rbox(1.15, 1.0, 1.0, 0.13, 2), C.LIGHT, M.MATTE, [0, 0.5, 0]).add(X, rbox(1.19, 0.22, 1.04, 0.05, 1), C.TEAM, M.ENAMEL, [0, 0.5, 0]);
    for (const x of [-0.5, 0.5]) for (const y of [0.1, 0.9]) b.add(X, rbox(0.26, 0.26, 1.08, 0.07, 1), C.DARK, M.METAL, [x, y, 0]);
    b.add(X, slab(ringPoints(i => (i % 2 ? 0.13 : 0.3), 10, Math.PI / 2), 0.08, 0.02), C.GLOW, M.GLOW, [0, 0.52, 0.56], null, null, THIN);
    b.add(X + 1, dome(0.95, 80, 18, 6), C.TEAM, M.CLOTH, [0, 1.9, 0]); for (const x of [-0.7, 0.7]) b.add(X + 1, box(0.04, 1.2, 0.04), C.DARK, M.MATTE, [x * 0.75, 1.5, 0], [0, 0, x * 26], null, NOINK);
  },
  boss(b) { // the Superintelligence: perfect, calm, and looking at you
    b.add(X, ball(2.35, 48, 32), C.BLACK, M.ENAMEL);
    for (const [i, r] of [[1, 3.2], [2, 3.75], [3, 4.4]]) { b.add(X + i, torus(r, i === 2 ? 0.2 : 0.1, 72, 8), i === 2 ? C.LIGHT : C.TEAM, i === 2 ? M.ENAMEL : M.GLOW, [0, 0, 0], null, null, i === 2 ? {} : NOINK); if (i !== 1) for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; b.add(X + i, ball(0.24, 12, 9), i === 2 ? C.TEAM : C.LIGHT, i === 2 ? M.GLOW : M.ENAMEL, [Math.cos(a) * r, Math.sin(a) * r, 0]); } }
    b.add(X + 4, cyl(1.18, 1.18, 0.05, 48), C.LIGHT, M.GLOW, [0, 0, 0], [90, 0, 0], null, NOINK).add(X + 5, cyl(1.0, 1.0, 0.06, 48), C.TEAM, M.GLOW, [0, 0, 0], [90, 0, 0], null, NOINK).add(X + 6, cyl(1, 1, 0.07, 40), C.BLACK, M.MATTE, [0, 0, 0], [90, 0, 0], null, NOINK);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; b.add(X + 5, box(0.03, 0.42, 0.08), C.WHITE, M.GLOW, [Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0.01], [0, 0, -i * 15], null, NOINK); }
    b.add(X + 7, ball(0.2, 12, 9), C.WHITE, M.GLOW, [0, 0, 0], null, null, NOINK);
  },
};

const LIGHTS = { MAIN: '#dfe4f2', SECOND: '#26365e', DARK: '#3a4666', LIGHT: '#f7f5f0', METAL: '#b9c4da', HOT: '#ffc21a', BLACK: '#0e1018', WHITE: '#ffffff' };
const HEAVY = { MAIN: '#8d8794', SECOND: '#26365e', DARK: '#3a3440', LIGHT: '#f3ece2', METAL: '#b4a9a4', HOT: '#ffc21a', BLACK: '#120e12', WHITE: '#ffffff' };
const NEUTRAL = { color: '#e9e4da', deep: '#6c6684' };

/** Models are built once and shared; every prop on stage is a view of one. */
export class PropShop {
  constructor(faces) { this.faces = faces; this.made = new Map(); }
  view(name) {
    let g = this.made.get(name);
    if (!g) { const b = new RigBuilder(); MODELS[name](b); g = b.build(); this.made.set(name, g); }
    const v = rest(new RigView(g, this.faces)); v.u.uInkW.value = 1.5; v.u.uInk.value.set('#12111a'); return v;
  }
  dispose() { for (const g of this.made.values()) g.dispose(); this.made.clear(); }
}

/** Paint a prop for a side (-1 is nobody's). */
export function dress(view, team, own = team) {
  const p = view.pal, t = TEAMS[team] || NEUTRAL, base = own === 1 ? HEAVY : LIGHTS;
  for (const k in base) p[C[k]].copy(col(base[k]));
  p[C.TEAM].copy(col(t.color)); p[C.TEAMDARK].copy(mix(t.color, t.deep, 0.5)); p[C.GLOW].copy(mix(t.color, '#ffffff', 0.55));
}

/** Set a bone from a place in the prop's own space. */
const set = (v, i, x, y, z, p = 0, yaw = 0, r = 0, s = 1, sy = s, sz = s) => place(v.bones, (X + i) * 12, x, y, z, p, yaw, r, s, sy, sz);

/** How each prop moves. t: its own clock, o: { x, y, aim (degrees up), side, busy 0-1, on } */
export const MOVES = {
  core0(v, t, o) { set(v, 0, 0, 2.55, 0, 0, Math.sin(t * 0.16) * 24); set(v, 1, Math.sin(t * 0.16) * 0.4, 2.9, 0.5, 48 + Math.sin(t * 0.3) * 5, Math.sin(t * 0.16) * 24); set(v, 2, 0, 3.3, 0, 74 + Math.sin(t * 0.4) * 4, 0, t * 16); set(v, 3, 0, 3.3, 0, 62, 24 + Math.sin(t * 0.22) * 8, -t * 11); set(v, 4, 0, 3.3, 0, 90 + Math.sin(t * 0.6) * 9, 0, 0, 1 + 0.02 * Math.sin(t * 2)); },
  core1(v, t, o) { const k = 1 + o.busy * 2; set(v, 0, 0, 3.25, 0.72, 0, 0, -t * 210 * k); set(v, 1, 0, 3.9 + Math.sin(t * 5 * k) * 0.42, 0); set(v, 2, 0, 3.9 + Math.sin(t * 5 * k + 2.6) * 0.42, 0); set(v, 3, 0, 3.25, 0, 0, 0, t * 150 * k); },
  tower0(v, t, o) { const y = 5.35 + Math.sin(t * 1.5) * 0.1; set(v, 0, 0, y, 0, -o.aim, o.side * 74); set(v, 1, 0, y, 0, 70 + Math.sin(t * 0.7) * 14, 0, t * 60 * (1 + o.busy * 3)); },
  tower1(v, t, o) { const kick = o.busy * 0.4; set(v, 0, -o.side * kick, 5.1, 0, -o.aim, o.side * 74); set(v, 1, -o.side * kick, 5.1, 0, 0, t * 90 * (1 + o.busy * 6)); },
  pad(v, t, o) { const s = o.busy ? 0.001 : 0.8 + 0.12 * Math.sin(t * 3); set(v, 0, 0, 0.17, -0.6, 0, 0, 0, s, 1, s); },
  datacenter(v, t) { set(v, 0, -0.8, 2.88, 0, 0, t * 420); set(v, 1, 0.8, 2.88, 0, 0, -t * 380); },
  foundry(v, t) { const a = Math.sin(t * 1.7) * 26, b = Math.sin(t * 1.7 + 1.1) * 40; set(v, 0, 1.35, 0.4, 1.0, 0, 0, -10 + a); const r = (-10 + a) * Math.PI / 180; set(v, 1, 1.35 - Math.sin(r) * 1.0, 0.4 + Math.cos(r) * 1.0, 1.0, 0, 0, 50 + b); },
  firewall(v, t, o) { set(v, 0, 0, 2.62, 0.1, -o.aim, o.side * 74); },
  wonder(v, t, o) { const y = 3.6 + Math.sin(t * 1.2) * 0.12, s = 0.35 + 0.65 * o.grown; set(v, 0, 0, y, 0.2, 0, 0, 0, s); set(v, 1, 0, y, 0.2, -74, 0, 12, s * 1.15); set(v, 2, 0, y, 0.2, -74, 0, 12, s * 1.15); },
  site0(v, t, o) { set(v, 0, 0, 3.2, -1.5, 30 + o.held * 14 + Math.sin(t * 0.4) * 3, Math.sin(t * 0.2) * 10); set(v, 1, 0, 1.2 + o.held * 1.7, -1.3, 0, Math.sin(t * 3) * 12 - 10, Math.sin(t * 2.4) * 5, Math.max(0.001, o.flag)); },
  site1(v, t, o) { set(v, 0, 0, 1.8, -1.5, 22 - o.held * 8, 0, Math.sin(t * 0.3) * 16 * (1 - o.held * 0.7)); set(v, 1, 1.7, 1.0 + o.held * 1.4, -1.3, 0, Math.sin(t * 3) * 12 - 10, Math.sin(t * 2.4) * 5, Math.max(0.001, o.flag)); },
  crate(v, t, o) { const air = o.air; set(v, 0, 0, air ? 0.1 : 0, 0, 0, 24 + (air ? Math.sin(t * 2) * 14 : 0), air ? Math.sin(t * 2.4) * 8 : 0); set(v, 1, 0, 0, 0, 0, 0, Math.sin(t * 2.4) * 8, air ? 1 : 0.001); },
};

/** The boss moves on its own terms: rings turn, the iris follows, narrows and flares. */
export function moveBoss(v, t, b, look, open) {
  const y = Math.sin(t * 0.9) * 0.12;
  set(v, 0, 0, y, 0); set(v, 1, 0, y, 0, 70 + Math.sin(t * 0.5) * 12, 0, t * 26); set(v, 2, 0, y, 0, 66 + Math.sin(t * 0.33) * 10, 28, -t * 17); set(v, 3, 0, y, 0, 78, -30 + Math.sin(t * 0.21) * 14, t * 9);
  const [lx, ly] = look, R = 2.36, yaw = lx * 34, pit = -ly * 30, sx = Math.sin(yaw * Math.PI / 180) * Math.cos(pit * Math.PI / 180), sy = -Math.sin(pit * Math.PI / 180), sz = Math.cos(yaw * Math.PI / 180) * Math.cos(pit * Math.PI / 180);
  const at = (i, d, s) => set(v, i, sx * (R + d), y + sy * (R + d), sz * (R + d), pit, yaw, i === 5 ? t * 20 : 0, s);
  at(4, -0.06, 1); at(5, 0.0, 1); at(6, 0.03, clamp(0.62 - open * 0.36 + Math.sin(t * 1.7) * 0.02, 0.12, 0.8)); at(7, 0.09, 0.5 + open * 1.1); v.bones[(X + 7) * 12 + 3] -= 0.3; v.bones[(X + 7) * 12 + 7] += 0.32;
}
export { capsule, rock, gem, ease };
