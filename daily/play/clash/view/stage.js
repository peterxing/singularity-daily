// The stage: decks, platforms and lifts built from the map's own numbers, painted with who holds which end and what year it is.
import { Group } from './vendor/three.min.js';
import { MAPS, TEAMS } from '../data.js';
import { liftY } from '../sim/stage.js';
import { box, cone, cyl, rbox, torus, ball, lathe, dome } from './geo.js';
import { B, BONES, C, M, RigBuilder, RigView } from './rig.js';
import { place } from './puppet.js';
import { col } from './gl.js';
import { K, Kit, scenery } from './kit.js';
import { signs, YearBoard } from './signs.js';

const PAPER = '#f5f3ef', FRONT = 3.0, BACK = -5.6;
const LOOKS = {
  city: { MAIN: '#e0d7c6', SECOND: '#403b52', DARK: '#24222f', LIGHT: '#fbf7ee', METAL: '#aeb0c4', GLOW: '#ffd98a', HOT: '#ffc21a', BLACK: '#17161d', B: '#6c6684' },
  orbit: { MAIN: '#e6e9f2', SECOND: '#4a5270', DARK: '#262b40', LIGHT: '#ffffff', METAL: '#b8c0d4', GLOW: '#a8e6ff', HOT: '#ffc21a', BLACK: '#12141f', B: '#7c86a8' },
  reef: { MAIN: '#e9e6d6', SECOND: '#2f5268', DARK: '#1b3345', LIGHT: '#f6fff8', METAL: '#9cc4c4', GLOW: '#9ff5e0', HOT: '#ffb545', BLACK: '#0f1f2b', B: '#4f8290' },
};
const side = x => (x < -14 ? C.TEAM : x > 14 ? C.A : C.GLOW);

/** Give every bone a resting place. */
export function rest(view) { for (let i = 0; i < BONES; i++) { const o = i * 12; view.bones[o] = view.bones[o + 5] = view.bones[o + 10] = 1; } return view; }

function deck(b, o, war) {
  const w = o.x1 - o.x0, x = (o.x0 + o.x1) / 2, D = FRONT - BACK, z = (FRONT + BACK) / 2, s = war ? side(x) : C.GLOW, h = o.depth - 0.95;
  b.add(0, rbox(w, 0.44, D, 0.1, 1), C.MAIN, M.DECK, [x, o.y - 0.22, z], null, null, { ao: 0 });
  b.add(0, box(w - 0.5, h, D - 0.9), C.SECOND, M.PANEL, [x, o.y - 0.44 - h / 2, z - 0.1], null, null, { ao: 0.45 });
  b.add(0, rbox(w - 0.1, 0.55, D - 0.5, 0.12, 1), C.DARK, M.MATTE, [x, o.y - o.depth + 0.27, z], null, null, { ao: 0 });
  b.add(0, box(w - 1.7, 0.12, 0.12), s, M.GLOW, [x, o.y - 0.66, FRONT - 0.42], null, null, { ink: 0 });
  for (const e of [-1, 1]) { // the corners you can catch
    b.add(0, rbox(0.8, 0.52, D + 0.12, 0.1, 1), C.HOT, M.HAZARD, [x + e * (w / 2 - 0.38), o.y - 0.24, z], null, null, { ao: 0 });
    b.add(0, box(0.5, h, 0.5), C.B, M.MATTE, [x + e * (w / 2 - 0.62), o.y - 0.44 - h / 2, FRONT - 0.62], null, null, { ao: 0.4 });
  }
}
function plat(b, bone, o, s, moving) {
  const w = o.x1 - o.x0, x = (o.x0 + o.x1) / 2, y = moving ? 0 : o.y;
  b.add(bone, rbox(w, 0.36, 3.7, 0.11, 1), C.MAIN, M.DECK, [x, y - 0.18, -0.35], null, null, { ao: 0 });
  b.add(bone, rbox(w - 0.7, 0.34, 3.0, 0.1, 1), C.SECOND, M.MATTE, [x, y - 0.5, -0.35], null, null, { ao: 0 });
  b.add(bone, box(w - 1.6, 0.09, 0.1), s, M.GLOW, [x, y - 0.5, 1.18], null, null, { ink: 0 });
  for (const e of [-1, 1]) b.add(bone, rbox(0.36, 0.44, 3.8, 0.1, 1), moving ? C.HOT : C.METAL, moving ? M.HAZARD : M.METAL, [x + e * (w / 2 - 0.16), y - 0.2, -0.35], null, null, { ao: 0 });
  if (moving) for (const e of [-1, 1]) b.add(bone, cyl(0.42, 0.3, 0.3, 14), C.METAL, M.METAL, [x + e * w * 0.28, y - 0.8, -0.3]).add(bone, cyl(0.26, 0.2, 0.1, 12), s, M.GLOW, [x + e * w * 0.28, y - 0.97, -0.3], null, null, { ink: 0 });
}
/** A mast from below up to a platform, set back so it never crosses a fighter. */
function mast(b, x, from, to, s) {
  const h = to - 0.6 - from, z = -4.3;
  b.add(0, rbox(0.5, h, 0.5, 0.08, 1), C.B, M.MATTE, [x, from + h / 2, z], null, null, { ao: 0.3, ink: 0.7 }).add(0, rbox(1.0, 0.36, 1.0, 0.1, 1), C.SECOND, M.MATTE, [x, from + 0.18, z], null, null, { ink: 0.7 });
  b.add(0, rbox(0.8, 0.32, 3.0, 0.1, 1), C.SECOND, M.MATTE, [x, to - 0.8, z + 1.5], null, null, { ink: 0.7 }).add(0, box(0.52, 0.14, 0.52), s, M.GLOW, [x, from + h * 0.72, z], null, null, { ink: 0 });
}

const EXTRA = {
  meridian(b, map, list, piers) {
    for (const [x, from, to] of [[-69, 0, 5], [-63, 0, 5], [-51, 0, 9.5], [-42.4, 0, 9.5], [-33.5, 0, 5], [-27.5, 0, 5], [-20.6, 0, 9.5], [-10.4, 0, 9.5], [-4.6, 0, 5], [4.6, 0, 5]]) { mast(b, x, from, to, side(x)); if (Math.abs(x) > 5) mast(b, -x, from, to, side(-x)); }
    for (const x of [-6.2, 6.2]) mast(b, x, 5, 15, C.GLOW);
    for (const o of map.blocks) { // a low wall along the back keeps feet readable against the water
      const w = o.x1 - o.x0; b.add(0, rbox(w - 1.2, 0.95, 0.5, 0.12, 1), C.B, M.MATTE, [(o.x0 + o.x1) / 2, 0.47, BACK + 0.4], null, null, { ao: 0.3 }).add(0, box(w - 2, 0.1, 0.12), side((o.x0 + o.x1) / 2), M.GLOW, [(o.x0 + o.x1) / 2, 0.98, BACK + 0.62], null, null, { ink: 0 });
      for (let x = o.x0 + 3; x < o.x1 - 1; x += 6) piers.add(cyl(0.9, 1.3, 9, 10), { color: '#5a5272', at: [x, -10.5, -1.5] });
    }
    // the Horizon: a dais under an arch that frames whatever is in the sky behind it
    b.add(0, cyl(8.1, 7.2, 0.5, 40), C.METAL, M.METAL, [0, 14.32, -1.2], null, [1, 1, 0.42]).add(0, lathe([[0, -1.5], [2.4, -1.1], [6.6, 0], [0, 0]], 36), C.SECOND, M.MATTE, [0, 14.1, -1.2], null, [1, 1, 0.42]);
    b.add(0, torus(6.9, 0.3, 48, 8, Math.PI), C.METAL, M.METAL, [0, 14.9, -3.0]).add(0, torus(6.55, 0.09, 48, 6, Math.PI), C.GLOW, M.GLOW, [0, 14.9, -2.85], null, null, { ink: 0 });
    for (let i = 1; i < 6; i++) { const a = i / 6 * Math.PI; b.add(0, rbox(0.5, 0.86, 0.6, 0.12, 1), C.SECOND, M.ENAMEL, [Math.cos(a) * 6.9, 14.9 + Math.sin(a) * 6.9, -3.0], [0, 0, a * 180 / Math.PI - 90]); }
    list.push({ text: TEAMS[0].name.toUpperCase(), x: -87.6, y: -6.5, z: FRONT - 0.44, h: 4.5, color: TEAMS[0].color, align: 'l' }, { text: TEAMS[1].name.toUpperCase(), x: 87.6, y: -6.5, z: FRONT - 0.44, h: 4.5, color: TEAMS[1].color, align: 'r' },
      { text: TEAMS[0].motto, x: -30.75, y: -3.6, z: FRONT - 0.44, h: 1.25, color: PAPER, max: 22, body: true, alpha: 0.8 }, { text: TEAMS[1].motto, x: 30.75, y: -3.6, z: FRONT - 0.44, h: 1.25, color: PAPER, max: 22, body: true, alpha: 0.8 },
      { text: 'December 2026 to December 2040', x: -30.75, y: -5.6, z: FRONT - 0.44, h: 0.62, color: PAPER, body: true, alpha: 0.4 }, { text: 'December 2026 to December 2040', x: 30.75, y: -5.6, z: FRONT - 0.44, h: 0.62, color: PAPER, body: true, alpha: 0.4 });
  },
  rooftop(b, map, list, piers) {
    b.add(0, rbox(30, 1.1, 0.5, 0.12, 1), C.B, M.MATTE, [0, 0.55, BACK + 0.4], null, null, { ao: 0.3 }).add(0, box(29, 0.1, 0.12), C.GLOW, M.GLOW, [0, 1.12, BACK + 0.62], null, null, { ink: 0 });
    for (const x of [-11.2, -6.8, 6.8, 11.2]) mast(b, x, 0, 4.6, C.GLOW); for (const x of [-3.2, 3.2]) mast(b, x, 0, 9.2, C.GLOW);
    b.add(0, cyl(1.9, 1.9, 2.6, 20), C.METAL, M.PANEL, [-13.2, 3.6, -8.4]).add(0, cyl(0.1, 2.1, 1.1, 20), C.SECOND, M.MATTE, [-13.2, 5.4, -8.4]); for (const x of [-14.4, -12]) b.add(0, box(0.24, 2.6, 0.24), C.SECOND, M.MATTE, [x, 1.2, -7.6]);
    for (const x of [9.4, 13]) b.add(0, rbox(2.7, 1.9, 2, 0.15, 1), C.METAL, M.PANEL, [x, 1.0, -8]).add(0, cyl(0.85, 0.85, 0.2, 20), C.DARK, M.MATTE, [x, 2.0, -7.6]);
    piers.add(box(30, 60, 8), { color: '#6f688c', kind: K.WINDOWS, seed: 0.31, at: [0, -41, -1.4] });
  },
  orbit(b) {
    for (const s of [-1, 1]) {
      b.add(0, rbox(12.6, 0.9, 0.5, 0.12, 1), C.B, M.MATTE, [s * 12, 0.45, BACK + 0.4], null, null, { ao: 0.3 }).add(0, box(12, 0.1, 0.12), C.GLOW, M.GLOW, [s * 12, 0.94, BACK + 0.62], null, null, { ink: 0 });
      b.add(0, cyl(2.3, 2.3, 9, 24), C.LIGHT, M.PANEL, [s * 12, -3.2, -7.4], [0, 0, 90]).add(0, dome(2.3, 90, 24, 6), C.METAL, M.ENAMEL, [s * 16.5, -3.2, -7.4], [0, 0, -s * 90], s < 0 ? [1, 1, 1] : null);
      for (let i = 0; i < 4; i++) b.add(0, box(0.16, 0.16, 6), C.METAL, M.METAL, [s * (20.5 + i * 2.6), -2.4, -6], [0, 0, 0]);
      for (const y of [1, -5.6]) b.add(0, rbox(9.6, 0.12, 4.4, 0.04, 1), C.SECOND, M.SOLAR, [s * 25.4, y - 0.4, -7.4], [62, 0, 0]);
      b.add(0, cyl(0.3, 0.3, 14, 10), C.METAL, M.METAL, [s * 24, -2.3, -7.4], [0, 0, 90]);
    }
    for (let i = -2; i <= 2; i++) b.add(0, box(0.2, 2.4, 0.2), C.B, M.METAL, [i * 2.3, -7.2, -5.4], [0, 0, i % 2 ? 40 : -40]); for (const y of [-6.2, -8.2]) b.add(0, box(12, 0.24, 0.24), C.B, M.METAL, [0, y, -5.4]);
  },
  reef(b, map, list, piers) {
    for (const x of [-17.5, -12.5, 12.5, 17.5]) mast(b, x, 0, 5, C.GLOW);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { // glass halls along the back, with their racks inside
      const x = s * (4.6 + i * 6.3); b.add(0, rbox(3.6, 2.6, 1.6, 0.1, 1), C.DARK, M.RACK, [x, 1.3, BACK - 1.6]).add(0, cyl(2.5, 2.5, 0.3, 26), C.METAL, M.METAL, [x, 0.1, BACK - 1.6]);
    }
    for (let i = 0; i < 40; i++) { const x = -20.4 + i * 1.05, k = (i * 7) % 5; piers.add(i % 3 ? ball(0.42 + k * 0.11, 10, 7) : cone(0.42 + k * 0.05, 1.7 + k * 0.2, 7), { born: 2028.5 + ((i * 13) % 17) * 0.62, rise: true, color: ['#ff8f7a', '#ffc46b', '#d68bd6', '#7ad6b0', '#ff7a9c'][(i * 3) % 5], kind: K.CORAL, seed: i / 40, at: [x, 0.95 + (k % 3) * 0.34, BACK + 0.5], scale: [1.1, 0.95, 0.8] }); }   // coral settles along the back wall
    b.add(0, rbox(41, 0.9, 0.7, 0.12, 1), C.B, M.MATTE, [0, 0.45, BACK + 0.4], null, null, { ao: 0.3 });
  },
};
const BOARD = {
  meridian: [-6.6, -2.2, 2.2, 6.6].map(x => ({ x, y: -4.0, z: FRONT - 0.4, w: 4.05, h: 5.5 })), rooftop: [-7.5, -2.5, 2.5, 7.5].map(x => ({ x, y: -4.4, z: FRONT - 0.4, w: 4.6, h: 6.2 })),
  orbit: [-14, -10.2, 10.2, 14].map(x => ({ x, y: -2.5, z: FRONT - 0.4, w: 3.0, h: 3.1 })), reef: [-6.6, -2.2, 2.2, 6.6].map(x => ({ x, y: -4.1, z: FRONT - 0.4, w: 4.05, h: 5.5 })),
};

export class Stage {
  constructor(key, faces) {
    const map = this.map = MAPS[key], b = new RigBuilder(), list = [], piers = new Kit(), war = map.mode === 'war'; this.group = new Group();
    for (const o of map.blocks) deck(b, o, war);
    for (const o of map.plats) plat(b, 0, o, war ? side((o.x0 + o.x1) / 2) : C.GLOW, false);
    map.lifts.forEach((o, i) => plat(b, B.X + i, o, war ? side((o.x0 + o.x1) / 2) : C.GLOW, true));
    EXTRA[key](b, map, list, piers);
    this.rig = rest(new RigView(b.build(), faces)); this.group.add(this.rig.body);
    const p = this.rig.pal, look = LOOKS[map.theme]; for (const k in look) p[C[k]].copy(col(look[k])); p[C.TEAM].copy(col(TEAMS[0].color)); p[C.A].copy(col(TEAMS[1].color));
    this.rig.u.uInkW.value = 1.25; this.rig.u.uGlowMul.value = 0.45; this.rig.u.uInk.value.set('#14121c'); this.rig.body.renderOrder = 0; this.rig.ink.renderOrder = 1;
    this.signs = list.length ? signs(list) : null; this.board = new YearBoard(BOARD[key]); this.group.add(this.board.mesh); if (this.signs) this.group.add(this.signs);
    this.under = piers.pos.length ? scenery(piers, { deep: map.theme === 'reef' }) : []; for (const m of this.under) this.group.add(m);
  }
  /** Move the lifts and turn the year over. Returns true as a card starts to fall. */
  update(world, dt) {
    this.map.lifts.forEach((o, i) => place(this.rig.bones, (B.X + i) * 12, 0, liftY(o, world.time), 0, 0, 0, 0));
    return this.board.update(world.year, dt);
  }
  dispose() { this.rig.body.geometry.dispose(); this.rig.dispose(); if (this.signs) this.signs.free(); this.board.dispose(); for (const m of this.under) { m.geometry.dispose(); m.material.dispose(); } }
}
