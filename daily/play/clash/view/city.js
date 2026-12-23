// The city behind the fight. Left of centre it grows the Managed way (rounded, spaced, green early); right of centre the Unpaused
// way (stacked, wired, never quite finished). The middle stays low so the ring always has the horizon to itself.
import { faceted, ball, box, cyl, dome, lathe, rock, torus } from './geo.js';
import { K, Kit, scenery } from './kit.js';
import { clamp, lerp, rng, smooth } from './gl.js';

const COOL = ['#aeb2d6', '#959dca', '#c9c8e0', '#8793c0', '#b7bfe0'], WARM = ['#a792b2', '#8d7ba0', '#bba0a8', '#75709a', '#a08496'], BRICK = ['#b98a94', '#9a7894', '#c7a29a', '#8a7aa0'];
const LEAVES = ['#58a866', '#7cc06a', '#3f8f62', '#a8cf6a'];
const pick = (r, a) => a[Math.floor(r() * a.length)];

/** One tower. All its parts share a base and a top, so they rise together. */
function tower(kit, r, o) {
  const { x, z, w, h, style, born = 1990, done = born, sea, d = w * (0.7 + r() * 0.4), crane = false } = o, warm = x > 0, seed = r(), color = o.color || pick(r, warm ? WARM : COOL);
  const g = { born, done, base: sea, top: sea + h, seed, color }, on = { born: done, seed, rise: true }, y = sea + h, kind = r() < 0.6 ? K.WINDOWS : K.CURTAIN, trim = warm ? '#ff8a4a' : '#8fdcff';
  if (style === 'slab') {
    kit.add(box(w, h, d), { ...g, kind, at: [x, sea + h / 2, z] }).add(box(w * 0.55, 2.4, d * 0.6), { ...on, color, at: [x - w * 0.1, y + 1.2, z] });
    if (r() < 0.6) kit.add(box(w + 0.3, 0.5, d + 0.3), { ...on, color: trim, kind: K.STRIP, at: [x, y - 1.4, z] });
  } else if (style === 'step') {
    for (const [k, f] of [[1, 0.52], [0.72, 0.8], [0.46, 1]]) kit.add(box(w * k, h * f, d * k), { ...g, kind, at: [x, sea + h * f / 2, z] });
    kit.add(cyl(0.1, 0.35, 7, 6), { ...on, color, at: [x, y + 3.5, z] }).add(box(0.8, 0.8, 0.8), { ...on, color: '#ff4a3a', kind: K.BEACON, at: [x, y + 7.2, z] });
  } else if (style === 'taper') {
    kit.add(faceted(cyl(w * 0.34, w * 0.72, h, 4)), { ...g, kind: K.CURTAIN, at: [x, sea + h / 2, z], turn: [0, 45, 0] });
    kit.add(faceted(cyl(0.05, w * 0.34, 5, 4)), { ...on, color: warm ? '#ff9a5a' : '#a8e4ff', kind: K.STRIP, at: [x, y + 2.5, z], turn: [0, 45, 0] });
  } else if (style === 'round') {
    const R = w * 0.52; kit.add(cyl(R * 0.86, R, h, 18), { ...g, kind: K.CURTAIN, round: true, at: [x, sea + h / 2, z] }).add(dome(R * 0.86, 90, 18, 5), { ...on, color, kind: K.DOME, at: [x, y, z], scale: [1, 0.6, 1] });
    for (let i = 1; i < 4; i++) kit.add(cyl(R * 1.12, R * 1.12, 0.7, 18), { born: born + (done - born) * i / 4, rise: true, color: '#e4e4f2', at: [x, sea + h * i / 4, z] });
  } else if (style === 'twist') {
    const n = 9; for (let i = 0; i < n; i++) kit.add(box(w * (1 - i * 0.035), h / n + 0.02, w * (1 - i * 0.035)), { ...g, kind, at: [x, sea + h * (i + 0.5) / n, z], turn: [0, i * 8, 0] });
    kit.add(box(0.5, 6, 0.5), { ...on, color, at: [x, y + 3, z] });
  } else if (style === 'twin') {
    for (const s of [-1, 1]) kit.add(box(w * 0.36, h * (s > 0 ? 1 : 0.86), d), { ...g, kind, at: [x + s * w * 0.34, sea + h * (s > 0 ? 1 : 0.86) / 2, z] });
    for (const f of [0.45, 0.7]) kit.add(box(w * 0.4, 1.6, d * 0.4), { ...on, color: '#f0e4dc', kind: K.CURTAIN, at: [x, sea + h * f, z] });
  } else if (style === 'needle') {
    kit.add(cyl(0.5, w * 0.24, h, 10), { ...g, at: [x, sea + h / 2, z] }).add(lathe([[0, -1.6], [w * 0.5, 0], [w * 0.56, 0.7], [w * 0.3, 2], [0, 2.2]], 20), { ...on, color: '#d8dcee', at: [x, sea + h * 0.8, z] });
    kit.add(cyl(w * 0.57, w * 0.57, 0.4, 20), { ...on, color: trim, kind: K.STRIP, at: [x, sea + h * 0.8 + 0.3, z] }).add(box(0.8, 0.8, 0.8), { ...on, color: '#ff4a3a', kind: K.BEACON, at: [x, y + 0.5, z] });
  } else if (style === 'stack') { // floors on floors, pipes up the side, never one light the same
    const n = 5; for (let i = 0; i < n; i++) {
      const k = 1 - (i % 2) * 0.24, c = [x + (i % 2 ? 0.6 : 0), sea + h * (i + 0.45) / n, z];
      kit.add(box(w * k, h / n * 0.9, d * k), { ...g, kind: i % 2 ? K.RACKS : K.WINDOWS, at: c }).add(box(w * 1.06, h / n * 0.1, d * 1.06), { ...g, color: i % 2 ? '#ff7a3a' : '#574e70', kind: i % 2 ? K.STRIP : K.PLAIN, at: [x, sea + h * (i + 0.95) / n, z] });
    }
    for (const s of [-1, 1]) kit.add(cyl(0.5, 0.5, h * 0.92, 8), { ...g, color: '#6f6684', at: [x + s * w * 0.42, sea + h * 0.46, z + d * 0.56] });
  }
  if (done > 2026.9 && born < done) kit.add(box(w * 0.92, h, d * 0.92), { ...g, color: warm ? '#e08a4a' : '#d9b06a', kind: K.FRAME, at: [x, sea + h / 2, z] });
  if (crane) kit.cranes.push({ x: x + w * 0.2, z: z + d * 0.3, base: sea, top: y, born, done: done + 0.25, seed: r(), size: clamp(w / 11, 0.7, 1.25) });
}

/** A hall of servers on its own pier, with fans on the roof. */
function hall(kit, r, x, y, z, w, h, d, born) {
  const g = { born, done: born + 0.9, base: y, top: y + h, seed: r() }, n = Math.round(w / 4.5);
  kit.add(box(w, h, d), { ...g, color: x > 0 ? '#5d5678' : '#5f6d9a', kind: K.RACKS, at: [x, y + h / 2, z] }).add(box(w + 0.8, 0.9, d + 0.8), { born: born + 0.9, rise: true, color: '#d5d3e4', at: [x, y + h, z] }).add(box(w + 2, 1.2, d + 3), { born: born - 0.6, rise: true, color: '#7d7a98', at: [x, y, z] });
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) kit.add(box(1.5, 7.6, 1.5), { born: born - 0.8, rise: true, color: x > 0 ? '#6f6684' : '#7a83a8', at: [x + (i - 2) * w * 0.21, y - 3.6, z + k * d * 0.36] });
  for (let i = 0; i < n; i++) kit.add(cyl(1.3, 1.6, 1.5, 12), { born: born + 0.9, seed: r(), rise: true, color: '#b9b7cc', at: [x - w / 2 + (i + 0.5) * w / n, y + h + 1.1, z] });
}

/** A terraced hill of gardens under glass: robots do the watering. */
function arcology(kit, r, x, y, z, R, h, born) {
  const n = 5, done = born + 1.6;
  kit.add(cyl(R * 1.12, R * 1.2, 1.6, 26), { born, rise: true, color: '#ded9cf', at: [x, y, z] });
  for (let i = 0; i < n; i++) {
    const f = i / n, k = R * (1 - f * 0.72), yy = y + 0.6 + h * f, at = born + (done - born) * f, hh = h / n, m = Math.round(k * 1.5);
    kit.add(cyl(k * 0.86, k * 0.92, hh, 26), { born: at, done: at + 0.35, color: '#8fb6c4', kind: K.CURTAIN, round: true, seed: r(), at: [x, yy + hh / 2, z] }).add(cyl(k, k * 0.98, 0.7, 26), { born: at, rise: true, color: '#f1ece0', at: [x, yy, z] });
    for (let j = 0; j < m; j++) {
      const a = j / m * Math.PI * 2 + i, s = 0.7 + r() * 0.6; if (Math.sin(a) < -0.45) continue;
      kit.add(rock(s * R * 0.11, 1), { born: at + 0.3 + r() * 0.8, rise: true, color: pick(r, LEAVES), kind: K.LEAF, seed: r(), at: [x + Math.cos(a) * k * 0.95, yy + 0.7, z + Math.sin(a) * k * 0.95], scale: [1.15, 0.9, 1] });
    }
  }
  kit.add(dome(R * 0.3, 90, 20, 8), { born: done, rise: true, color: '#f7efc8', kind: K.DOME, round: true, at: [x, y + 0.6 + h, z], scale: [1, 1.15, 1] });
}

/** Trees that take the roofs and quays back, a few each year. */
function green(kit, r, x, y, z, w, born) {
  for (let i = 0; i < 4; i++) kit.add(rock(1.1 + r() * 1.1, 1), { born: born + r() * 3, rise: true, color: pick(r, LEAVES), kind: K.LEAF, seed: r(), at: [x + (r() - 0.5) * w, y + 0.5, z + (r() - 0.5) * 3], scale: [1.2, 0.85, 1] });
}

/** The bridge under the ring: its two halves meet in 2028, and the trains start in 2031. */
function bridge(kit, sea, z) {
  const deck = sea + 8;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) kit.add(box(27, 1.1, 5), { color: '#6d5f8e', at: [s * (76 + i * 27), deck, z] }).add(box(1.6, 8, 3), { color: '#65588a', at: [s * (76 + i * 27), sea + 4, z] });
    for (let i = 0; i < 12; i++) kit.add(box(5.4, 1.1, 5), { born: 2026.1 + i * 0.17, rise: true, color: '#6d5f8e', at: [s * (59.9 - i * 5.4), deck, z] });
    kit.add(faceted(cyl(0.7, 1.5, 34, 4)), { color: '#7d6c9c', at: [s * 34, sea + 17, z] }).add(box(0.9, 0.9, 0.9), { color: '#ff4a3a', kind: K.BEACON, seed: s > 0 ? 0.1 : 0.6, at: [s * 34, sea + 34.4, z] });
    for (let i = 1; i < 6; i++) for (const t of [-1, 1]) {
      const up = 23 - i * 0.6, across = i * 5.2, a = Math.atan2(across, up) * 180 / Math.PI;
      kit.add(box(0.24, Math.hypot(across, up), 0.24), { born: t * s < 0 ? 2026.4 + i * 0.28 : 1990, rise: true, color: '#a899c0', at: [s * 34 + t * across / 2, deck + up / 2 + 0.5, z], turn: [0, 0, t * a] });
    }
  }
}

/** Build the city. gap: how wide the open water in the middle is. up: extra height. dense: closer in, for the rooftop. */
export function city({ sea = -13, seed = 5, gap = 24, up = 0, dense = false } = {}) {
  const kit = new Kit(), r = rng(seed), span = dense ? 150 : 250, calm = ['round', 'taper', 'step', 'slab', 'needle'], raw = ['slab', 'twist', 'stack', 'twin', 'step', 'stack'];
  // far shore: low hills, then a skyline that thickens
  kit.add(box(1000, 3, 10), { color: '#6f6396', at: [0, sea + 0.6, -326] });
  for (let i = 0; i < 15; i++) kit.add(ball(1, 14, 8), { color: i > 7 ? '#75658f' : '#6f74a6', at: [(i - 7) * 66 + r() * 30, sea - 2, -352 - r() * 30], scale: [52 + r() * 34, 7 + r() * 11, 16] });
  for (let i = 0; i < 130; i++) {
    const x = lerp(-460, 460, (i + r() * 0.8) / 130), late = r() < 0.55, born = late ? 2027 + r() * 12 : 1990, w = 4 + r() * 7;
    const h = up * 0.7 + (late ? 16 + (born - 2026) * 2.6 * r() + 10 * r() : 9 + 20 * r() * r()) * lerp(0.5, 1.15, smooth(20, 130, Math.abs(x)));
    kit.add(box(w, h, 8), { born, done: born + 1.2, seed: r(), color: x > 0 ? '#8a7aa6' : '#8d94c4', kind: K.WINDOWS, at: [x, sea + h / 2, -334 - r() * 50] });
  }
  const mid = dense ? 58 : 74;
  for (let i = 0; i < mid; i++) { // the skyline
    const side = i % 2 ? 1 : -1, u = (Math.floor(i / 2) + r() * 0.9) / (mid / 2), x = side * lerp(gap, span, Math.pow(u, 1.15)), z = -120 - r() * 95, tall = up + lerp(13, 48, smooth(gap - 6, 92, Math.abs(x))) * (0.62 + r() * 0.62), old = r() < 0.34;
    const born = old ? 1990 : side > 0 ? 2025.6 + Math.pow(r(), 1.3) * 11 : 2026 + r() * 11, time = side > 0 ? 1.1 + r() : 1.6 + r(), w = 7 + r() * 7;
    tower(kit, r, { x, z, w, h: old ? tall * 0.52 : tall * (1 + (born - 2026) * 0.018), style: old ? pick(r, ['slab', 'step', 'slab']) : pick(r, side > 0 ? raw : calm), born, done: old ? born : born + time, sea, color: old ? pick(r, BRICK) : undefined, crane: !old && i % 3 !== 2 && born < 2037 });
    if (r() < 0.45) green(kit, r, x, sea + (old ? tall * 0.52 : 6), z + w * 0.5, w, side > 0 ? 2035.5 : 2032.5);
  }
  // half-built in the first frame anybody sees
  for (const [x, z, w, h, style, born, done] of [[-44, -112, 11, 38, 'taper', 2025.5, 2028.4], [48, -106, 12, 44, 'twist', 2025.3, 2028], [92, -128, 13, 52, 'stack', 2025.7, 2028.6], [-96, -122, 12, 46, 'round', 2025.4, 2028.8], [24, -138, 8, 26, 'slab', 2025.8, 2027.8], [-128, -150, 14, 50, 'step', 2025.9, 2029.2]])
    if (!dense || Math.abs(x) > 40) tower(kit, r, { x, z, w, h: h + up, style, born, done, sea, crane: true });
  // landmarks: the Assembly on the left, the Stack on the right
  for (const [f, k] of [[0.4, 1], [0.72, 0.74], [1, 0.5]]) kit.add(cyl(9 * k * 0.92, 9 * k, 56 * f, 26), { born: 2028.6, done: 2031.4, base: sea, top: sea + 56, color: '#c6cdf0', kind: K.CURTAIN, round: true, seed: 0.2, at: [-68, sea + 28 * f, -140] });
  for (const f of [0.42, 0.74, 1.04]) kit.add(torus(13 - f * 5.5, 0.42, 40, 6), { born: 2031.5 + f, rise: true, color: '#9fe6ff', kind: K.STRIP, at: [-68, sea + 56 * f, -140], turn: [78, 0, 0] });
  for (let i = 0; i < 3; i++) tower(kit, r, { x: 72, z: -138, w: 17 - i * 4, h: up + 34 + i * 13, style: 'stack', born: 2027.2 + i * 4.2, done: 2029 + i * 4.4, sea, crane: true, color: '#7a6c92' });
  // low town on the quay, warm windows, there from the start
  const town = dense ? 10 : 44;
  for (let i = 0; i < town; i++) {
    const x = lerp(-span * 0.9, span * 0.9, (i + r() * 0.7) / town), h = 9 + r() * 9, w = 6 + r() * 5, z = -98 - r() * 10; if (Math.abs(x) < gap + 6) continue;
    kit.add(box(w, h, 7), { color: pick(r, BRICK), kind: K.WINDOWS, seed: r(), at: [x, sea + h / 2, z] });
    if (r() < 0.7) kit.add(box(w * 0.4, 1.4, 3), { color: '#6b5a7c', at: [x, sea + h + 0.7, z] });
    if (r() < 0.6) green(kit, r, x, sea + h, z + 2, w * 0.8, 2033 + r() * 2);
  }
  if (!dense) {
    bridge(kit, sea, -215);
    for (const [x, w, born] of [[-122, 34, 2028.5], [-46, 22, 2029.3], [40, 26, 2027.7], [76, 24, 2028.3], [118, 38, 2027.9], [160, 30, 2029], [-168, 30, 2029.6]]) hall(kit, r, x, sea + 7, -88, w, 11, 12, born);
    for (const [x, z, R, h, born] of [[-86, -84, 12, 24, 2033.4], [-150, -92, 15, 28, 2034.2], [-34, -104, 9, 20, 2034.9], [58, -92, 11, 23, 2035.8], [140, -88, 14, 27, 2036.4]]) arcology(kit, r, x, sea + 4, z, R, h, born);
  }
  // a line to orbit
  kit.add(box(1.3, 420, 1.3), { born: 2036.4, done: 2038.2, color: '#ffe6ac', kind: K.STRIP, at: [-31, sea + 210, -372] }).add(cyl(5, 9, 6, 16), { born: 2036, rise: true, color: '#d9d2e4', at: [-31, sea + 3, -372] });
  return scenery(kit, { trains: dense ? null : [[sea + 9.8, -214, 34], [sea + 9.8, -217, -39]], drones: dense ? 60 : 80, space: [330, sea + 22, sea + 62, 150] });
}
