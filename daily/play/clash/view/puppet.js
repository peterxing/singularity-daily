// Procedural animation: a hero's state in, a full set of bone matrices out. Poses are authored in body lengths (see `pose`), so
// one library of moves fits every build; hands and feet are targets that two-bone limbs reach for, and stretch towards when a
// swing outruns them. State changes carry the old pose's difference and let it die away, so nothing ever snaps.
import { clamp, ease, lerp, RAD, TAU } from './gl.js';
import { B, BONES, RigView } from './rig.js';

// ---------------------------------------------------------------- 3x4 matrices, row by row, inside big arrays
export function mul(o, oi, a, ai, b, bi) {
  for (let r = 0; r < 3; r++) {
    const x = a[ai + r * 4], y = a[ai + r * 4 + 1], z = a[ai + r * 4 + 2], w = a[ai + r * 4 + 3], k = oi + r * 4;
    const b0 = b[bi], b1 = b[bi + 1], b2 = b[bi + 2], b3 = b[bi + 3];
    const c0 = b[bi + 4], c1 = b[bi + 5], c2 = b[bi + 6], c3 = b[bi + 7], d0 = b[bi + 8], d1 = b[bi + 9], d2 = b[bi + 10], d3 = b[bi + 11];
    o[k] = x * b0 + y * c0 + z * d0; o[k + 1] = x * b1 + y * c1 + z * d1; o[k + 2] = x * b2 + y * c2 + z * d2; o[k + 3] = x * b3 + y * c3 + z * d3 + w;
  }
}
/** Translate, then turn (degrees: yaw, then pitch, then roll), then scale. Pitch leans forward (+z), yaw turns to the left. */
export function place(o, oi, x, y, z, pitch, yaw, roll, sx = 1, sy = 1, sz = 1) {
  const cx = Math.cos(pitch * RAD), kx = Math.sin(pitch * RAD), cy = Math.cos(yaw * RAD), ky = Math.sin(yaw * RAD), cz = Math.cos(roll * RAD), kz = Math.sin(roll * RAD);
  o[oi] = (cy * cz + ky * kx * kz) * sx; o[oi + 1] = (-cy * kz + ky * kx * cz) * sy; o[oi + 2] = ky * cx * sz; o[oi + 3] = x;
  o[oi + 4] = cx * kz * sx; o[oi + 5] = cx * cz * sy; o[oi + 6] = -kx * sz; o[oi + 7] = y;
  o[oi + 8] = (-ky * cz + cy * kx * kz) * sx; o[oi + 9] = (ky * kz + cy * kx * cz) * sy; o[oi + 10] = cy * cx * sz; o[oi + 11] = z;
}
export function point(m, i, x, y, z, out) {
  out[0] = m[i] * x + m[i + 1] * y + m[i + 2] * z + m[i + 3];
  out[1] = m[i + 4] * x + m[i + 5] * y + m[i + 6] * z + m[i + 7];
  out[2] = m[i + 8] * x + m[i + 9] * y + m[i + 10] * z + m[i + 11];
  return out;
}
/** A bone from S to E hanging down its -y, with its +z turned towards F. `wide` thickens it, `rest` is its unstretched length. */
function limb(o, oi, sx, sy, sz, ex, ey, ez, fx, fy, fz, rest, wide = 1) {
  let yx = sx - ex, yy = sy - ey, yz = sz - ez; const l = Math.hypot(yx, yy, yz) || 1e-4; yx /= l; yy /= l; yz /= l;
  const d = fx * yx + fy * yy + fz * yz; let zx = fx - yx * d, zy = fy - yy * d, zz = fz - yz * d; let k = Math.hypot(zx, zy, zz);
  if (k < 1e-3) { zx = 0; zy = -yz; zz = yy; k = Math.hypot(zy, zz) || 1; } zx /= k; zy /= k; zz /= k;
  const s = l / rest, w = wide / Math.sqrt(Math.max(0.5, s));
  o[oi] = (yy * zz - yz * zy) * w; o[oi + 1] = yx * s; o[oi + 2] = zx * w; o[oi + 3] = sx;
  o[oi + 4] = (yz * zx - yx * zz) * w; o[oi + 5] = yy * s; o[oi + 6] = zy * w; o[oi + 7] = sy;
  o[oi + 8] = (yx * zy - yy * zx) * w; o[oi + 9] = yz * s; o[oi + 10] = zz * w; o[oi + 11] = sz;
}
const EL = [0, 0, 0];
/** Two-bone reach: where the elbow or knee goes. */
function elbow(sx, sy, sz, tx, ty, tz, a, b, px, py, pz) {
  let nx = tx - sx, ny = ty - sy, nz = tz - sz; const d = Math.hypot(nx, ny, nz) || 1e-4; nx /= d; ny /= d; nz /= d;
  if (d >= (a + b) * 0.998) { const k = d * a / (a + b); EL[0] = sx + nx * k; EL[1] = sy + ny * k; EL[2] = sz + nz * k; return EL; }
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), h = a * Math.sqrt(1 - c * c), k = px * nx + py * ny + pz * nz;
  let qx = px - nx * k, qy = py - ny * k, qz = pz - nz * k; const l = Math.hypot(qx, qy, qz) || 1; qx /= l; qy /= l; qz /= l;
  EL[0] = sx + nx * a * c + qx * h; EL[1] = sy + ny * a * c + qy * h; EL[2] = sz + nz * a * c + qz * h;
  return EL;
}

// ---------------------------------------------------------------- poses
// Directions are [forward, up, out]. Hands: arm lengths from the shoulder. Feet: leg lengths from the ground under the hips, then
// toe-down degrees. Hips: leg lengths from standing. Turns are [pitch, yaw, roll] in degrees. w: weapon angle (0 ahead, 90 up) and
// tilt towards the camera. sq: height. spin: the whole body forwards. gl, gr: hand sizes. a, b: extras each hero reads its own way.
const KEYS = { h: [0, 2], hp: [2, 1], hy: [3, 1], hr: [4, 1], c: [5, 3], n: [8, 3], L: [11, 3], R: [14, 3], l: [17, 4], r: [21, 4], sq: [25, 1], spin: [26, 1], yaw: [27, 1],
  w: [28, 2], v: [30, 2], gl: [32, 1], gr: [33, 1], a: [34, 1], b: [35, 1], up: [36, 1], grip: [37, 1] };
export const N = 38;
const REST = { h: [0, 0], c: [0, 0, 0], n: [0, 0, 0], L: [0.1, -0.85, 0.25], R: [0.1, -0.85, 0.25], l: [0, 0, 1, 0], r: [0, 0, 1, 0], sq: 1, w: [90, 0], v: [90, 0], gl: 1, gr: 1 };
/** Build a full pose from a base pose and the parts that differ. */
export function pose(o, base = null) {
  const out = base ? Float32Array.from(base) : new Float32Array(N);
  for (const [k, val] of Object.entries(base ? o : { ...REST, ...o })) {
    const at = KEYS[k]; if (!at) continue;
    if (Array.isArray(val)) for (let i = 0; i < val.length; i++) { if (val[i] != null) out[at[0] + i] = val[i]; } else out[at[0]] = val;
  }
  return out;
}
const EASE = {
  lin: t => t, in: t => t * t, out: t => 1 - (1 - t) * (1 - t), io: t => t * t * (3 - 2 * t), snap: t => 1 - Math.pow(1 - t, 4),
  back: t => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2), hold: () => 0,
};
/** A move: [[time 0-1, changes from the base pose, easing into it], ...]. */
export const clip = (keys, base) => keys.map(([t, o, e = 'io']) => ({ t, p: pose(o, base), e: EASE[e] }));
function sample(c, t, out) {
  let i = 0; while (i < c.length - 1 && t >= c[i + 1].t) i++;
  const a = c[i], b = c[Math.min(i + 1, c.length - 1)], k = a === b ? 0 : b.e(clamp((t - a.t) / Math.max(1e-4, b.t - a.t), 0, 1));
  for (let j = 0; j < N; j++) out[j] = a.p[j] + (b.p[j] - a.p[j]) * k;
}

/** The shared moves. Contact comes at 0.4 in each attack; a hero's own `moves(stance, air)` replaces any of them. */
export function baseMoves(st, air) {
  const g = keys => clip([[0, {}], ...keys, [1, {}, 'io']], st), a = keys => clip([[0, {}], ...keys, [1, {}, 'io']], air);
  return {
    jab1: g([[0.2, { L: [0.1, 0, 0.3], c: [0, 6, 0], h: [-0.1, -0.06] }, 'out'], [0.38, { L: [1.25, 0.1, -0.3], c: [10, -40, 0], h: [0.25, -0.1], l: [0.8, 0], gl: 1.4 }, 'snap'], [0.58, { L: [1.12, 0.06, -0.25], c: [8, -34, 0], h: [0.22, -0.1], l: [0.8, 0], gl: 1.1 }]]),
    jab2: g([[0.2, { R: [-0.4, 0.05, 0.4], c: [4, -34, 0] }, 'out'], [0.38, { R: [1.3, 0.12, -0.35], L: [-0.1, -0.2, 0.3], c: [14, 44, 0], h: [0.4, -0.12], l: [0.9, 0], r: [-0.7, 0.08, 1, 30], gr: 1.45 }, 'snap'], [0.6, { R: [1.15, 0.06, -0.3], L: [-0.1, -0.2, 0.3], c: [12, 38, 0], h: [0.36, -0.12], l: [0.9, 0], r: [-0.7, 0.08, 1, 30], gr: 1.1 }]]),
    jab3: g([[0.22, { R: [-0.7, -0.4, 0.5], c: [18, -48, 0], h: [-0.1, -0.35], sq: 0.9 }, 'out'], [0.4, { R: [0.95, 1.0, -0.3], L: [-0.4, -0.3, 0.4], c: [-14, 50, 0], h: [0.45, 0.1], l: [0.8, 0], r: [-0.8, 0.15, 1, 45], gr: 1.75, sq: 1.08 }, 'snap'], [0.64, { R: [0.7, 1.05, -0.2], L: [-0.4, -0.3, 0.4], c: [-10, 44, 0], h: [0.4, 0.05], l: [0.8, 0], r: [-0.8, 0.1, 1, 40], gr: 1.2 }]]),
    up: g([[0.2, { R: [0.1, -0.8, 0.3], c: [24, -20, 0], h: [0, -0.4], sq: 0.86 }, 'out'], [0.4, { R: [0.3, 1.35, -0.1], L: [-0.3, -0.5, 0.4], c: [-14, 32, 0], n: [-22, 0, 0], h: [0.1, 0.28], l: [0.3, 0, 1, 20], r: [-0.4, 0.2, 1, 50], gr: 1.8, sq: 1.15 }, 'snap'], [0.64, { R: [0.15, 1.25, -0.1], L: [-0.3, -0.5, 0.4], c: [-10, 26, 0], n: [-18, 0, 0], h: [0.08, 0.1], gr: 1.2, sq: 1.04 }]]),
    low: g([[0.2, { h: [-0.1, -0.4], c: [26, -20, 0], r: [-0.6, 0], sq: 0.92 }, 'out'], [0.4, { h: [-0.3, -0.6], c: [-14, -30, 0], r: [1.9, 0.08, 0.3, -20], l: [-0.1, 0, 1.3], R: [-0.7, -0.5, 0.5], L: [0.4, -0.3, 0.5], n: [14, 0, 0] }, 'snap'], [0.62, { h: [-0.3, -0.6], c: [-12, -30, 0], r: [1.7, 0.08, 0.1, -20], l: [-0.1, 0, 1.3], R: [-0.7, -0.5, 0.5], L: [0.4, -0.3, 0.5] }]]),
    charge: clip([[0, {}], [1, { R: [-1.05, 0.35, 0.6], L: [0.65, 0.15, 0.15], c: [-6, -58, 0], h: [-0.3, -0.24], l: [0.6, 0], r: [-0.85, 0, 1.2], n: [4, 30, 0], gr: 1.25, sq: 0.94 }, 'out']], st),
    smash: clip([[0, { R: [-1.05, 0.35, 0.6], L: [0.65, 0.15, 0.15], c: [-6, -58, 0], h: [-0.3, -0.24], l: [0.6, 0], r: [-0.85, 0, 1.2], gr: 1.25, sq: 0.94 }], [0.24, { R: [1.6, 0.12, -0.45], L: [-0.6, -0.2, 0.5], c: [22, 64, 0], h: [0.85, -0.2], l: [1.35, 0, 1.2], r: [-1.1, 0.12, 1, 55], gr: 2.3 }, 'snap'], [0.5, { R: [1.35, 0.02, -0.4], L: [-0.6, -0.2, 0.5], c: [22, 58, 0], h: [0.85, -0.24], l: [1.35, 0, 1.2], r: [-1.1, 0.12, 1, 55], gr: 1.5 }], [1, {}]], st),
    fair: a([[0.2, { r: [-0.5, 0.5, 1, 30], c: [14, -26, 0], R: [-0.4, 0.2, 0.5] }, 'out'], [0.4, { r: [1.9, 0.85, 0.2, -10], l: [-0.3, 0.5, 1, 40], c: [-24, 8, 0], R: [-0.6, 0.1, 0.6], L: [0.4, 0.3, 0.5] }, 'snap'], [0.66, { r: [1.7, 0.8, 0.2, -10], l: [-0.3, 0.5, 1, 40], c: [-20, 6, 0], R: [-0.6, 0.1, 0.6], L: [0.4, 0.3, 0.5] }]]),
    uair: a([[0.2, { c: [26, 0, 0], h: [0, -0.2], r: [-0.3, 0.6, 1, 40], sq: 0.9 }, 'out'], [0.4, { r: [0.5, 2.9, 0.2, -70], l: [-0.4, 0.5, 1, 30], c: [-46, 0, 0], n: [-16, 0, 0], R: [-0.7, -0.3, 0.5], L: [-0.3, -0.6, 0.6], spin: -26, sq: 1.08 }, 'snap'], [0.66, { r: [0.1, 2.6, 0.2, -70], l: [-0.4, 0.5, 1, 30], c: [-40, 0, 0], R: [-0.7, -0.3, 0.5], L: [-0.3, -0.6, 0.6], spin: -34 }]]),
    dair: a([[0.2, { l: [0.2, 0.9, 1, 0], r: [0, 1, 1, 0], c: [20, 0, 0], L: [0.4, 0.5, 0.5], R: [0.2, 0.6, 0.6], sq: 0.88 }, 'out'], [0.4, { l: [0.12, -0.55, 0.5, 30], r: [-0.08, -0.65, 0.5, 30], c: [4, 0, 0], L: [0, 1, 0.6], R: [-0.2, 1, 0.6], sq: 1.18 }, 'snap'], [0.7, { l: [0.12, -0.45, 0.5, 30], r: [-0.08, -0.55, 0.5, 30], c: [4, 0, 0], L: [0, 0.9, 0.6], R: [-0.2, 0.9, 0.6], sq: 1.1 }]]),
    throw: g([[0.24, { R: [-0.8, 0.5, 0.5], L: [0.6, 0.3, 0.2], c: [-8, -50, 0], h: [-0.2, -0.1] }, 'out'], [0.42, { R: [1.2, 0.35, -0.25], L: [-0.2, -0.4, 0.4], c: [18, 40, 0], h: [0.4, -0.1], l: [0.8, 0], r: [-0.7, 0.08, 1, 30], gr: 1.4 }, 'snap'], [0.66, { R: [1.05, 0, -0.2], L: [-0.2, -0.4, 0.4], c: [18, 34, 0], h: [0.35, -0.1], l: [0.8, 0] }]]),
    raise: g([[0.22, { h: [0, -0.35], L: [0.2, -0.5, 0.3], R: [0.2, -0.5, 0.3], c: [20, 0, 0], sq: 0.9 }, 'out'], [0.42, { h: [0, 0.18], L: [0.25, 1.15, 0.45], R: [0.25, 1.15, 0.45], c: [-10, 0, 0], n: [-20, 0, 0], sq: 1.1, gl: 1.3, gr: 1.3 }, 'back'], [0.75, { L: [0.25, 1.05, 0.5], R: [0.25, 1.05, 0.5], c: [-8, 0, 0], n: [-16, 0, 0] }]]),
    slam: g([[0.28, { h: [0, 0.2], L: [-0.2, 1.2, 0.3], R: [-0.2, 1.2, 0.3], c: [-20, 0, 0], sq: 1.1, gl: 1.3, gr: 1.3 }, 'out'], [0.42, { h: [0.15, -0.55], L: [0.75, -0.75, 0.1], R: [0.75, -0.75, 0.1], c: [40, 0, 0], sq: 0.86, gl: 1.8, gr: 1.8 }, 'snap'], [0.7, { h: [0.15, -0.5], L: [0.75, -0.7, 0.1], R: [0.75, -0.7, 0.1], c: [38, 0, 0], sq: 0.96, gl: 1.2, gr: 1.2 }]]),
    point: g([[0.2, { R: [0.1, 0.1, 0.4], c: [0, -20, 0], h: [-0.15, -0.1] }, 'out'], [0.38, { R: [1.15, 0.15, -0.15], L: [-0.2, -0.3, 0.6], c: [6, 26, 0], h: [0.1, -0.12], gr: 1.3 }, 'snap'], [0.85, { R: [1.1, 0.15, -0.15], L: [-0.2, -0.3, 0.6], c: [6, 24, 0], h: [0.05, -0.12] }]]),
    brace: g([[0.15, { L: [0.55, 0.05, -0.35], R: [0.55, 0.2, -0.35], c: [14, 0, 0], h: [-0.05, -0.3], sq: 0.93 }, 'snap'], [0.85, { L: [0.55, 0.05, -0.35], R: [0.55, 0.2, -0.35], c: [12, 0, 0], h: [-0.05, -0.28], sq: 0.95 }]]),
  };
}

const WORK = new Float32Array(N), T3 = [0, 0, 0], S3 = [0, 0, 0], H3 = [0, 0, 0];

// ---------------------------------------------------------------- chains: scarves, hair, tails, in world space
class Chain {
  constructor(o) {
    Object.assign(this, { bone: B.SCARF, n: 6, len: 0.2, on: B.CHEST, at: [0, 0.5, -0.2], fall: 14, back: 10, drag: 0.9, wave: 1, wide: 1, side: 0, phase: 0 }, o);
    this.p = new Float32Array((this.n + 1) * 3); this.q = new Float32Array((this.n + 1) * 3); this.fresh = true;
  }
  step(dt, bones, face, scale, t, ground) {
    const { p, q, n } = this, len = this.len * scale;
    point(bones, this.on * 12, this.at[0], this.at[1], this.at[2], T3);
    if (this.fresh || Math.hypot(T3[0] - p[0], T3[1] - p[1]) > 4) {
      for (let i = 0; i <= n; i++) { p[i * 3] = q[i * 3] = T3[0] - face * i * len * 0.7; p[i * 3 + 1] = q[i * 3 + 1] = T3[1] - i * len * 0.6; p[i * 3 + 2] = q[i * 3 + 2] = T3[2]; }
      this.fresh = false;
    }
    p[0] = T3[0]; p[1] = T3[1]; p[2] = T3[2];
    const k = Math.min(dt, 0.033), kk = k * k, keep = Math.pow(this.drag, k * 60);
    for (let i = 1; i <= n; i++) {
      const j = i * 3, w = Math.sin(t * 5.2 + this.phase - i * 0.9) * this.wave;
      const vx = (p[j] - q[j]) * keep, vy = (p[j + 1] - q[j + 1]) * keep, vz = (p[j + 2] - q[j + 2]) * keep;
      q[j] = p[j]; q[j + 1] = p[j + 1]; q[j + 2] = p[j + 2];
      p[j] += vx - face * this.back * kk; p[j + 1] += vy + (w * 9 - this.fall) * kk; p[j + 2] += vz + (T3[2] + this.side - p[j + 2]) * 0.1;
      if (p[j + 1] < ground + 0.04) p[j + 1] = ground + 0.04;
    }
    for (let r = 0; r < 3; r++) for (let i = 1; i <= n; i++) {
      const j = i * 3, h = j - 3; let dx = p[j] - p[h], dy = p[j + 1] - p[h + 1], dz = p[j + 2] - p[h + 2]; const d = Math.hypot(dx, dy, dz) || 1e-4, e = (d - len) / d, m = i === 1 ? 1 : 0.5;
      p[j] -= dx * e * m; p[j + 1] -= dy * e * m; p[j + 2] -= dz * e * m;
      if (i > 1) { p[h] += dx * e * 0.5; p[h + 1] += dy * e * 0.5; p[h + 2] += dz * e * 0.5; }
    }
  }
  /** Bones for a ribbon whose flat side faces the camera. Matrices take points measured along the whole chain. */
  write(bones, scale, mirror) {
    const { p, n, len } = this, w = this.wide * scale;
    for (let i = 0; i < n; i++) {
      const j = i * 3, o = (this.bone + i) * 12; let yx = p[j] - p[j + 3], yy = p[j + 1] - p[j + 4], yz = p[j + 2] - p[j + 5]; const l = Math.hypot(yx, yy, yz) || 1e-4; yx /= l; yy /= l; yz /= l;
      let zx = -yx * yz, zy = -yy * yz, zz = 1 - yz * yz; const k = Math.hypot(zx, zy, zz) || 1; zx /= k; zy /= k; zz /= k;
      const xx = (yy * zz - yz * zy) * mirror, xy = (yz * zx - yx * zz) * mirror, xz = (yx * zy - yy * zx) * mirror, off = i * len * scale;
      bones[o] = xx * w; bones[o + 1] = yx * scale; bones[o + 2] = zx * w; bones[o + 3] = p[j] + yx * off;
      bones[o + 4] = xy * w; bones[o + 5] = yy * scale; bones[o + 6] = zy * w; bones[o + 7] = p[j + 1] + yy * off;
      bones[o + 8] = xz * w; bones[o + 9] = yz * scale; bones[o + 10] = zz * w; bones[o + 11] = p[j + 2] + yz * off;
    }
  }
}

// ---------------------------------------------------------------- the puppet
/**
 * One hero on stage. def (heroes/*.js) gives the build: d (sizes), stance, air, style, moves, chains, extras. update() reads a hero
 * from the world exactly as the contract describes it.
 */
export class Puppet {
  constructor(model, faces) {
    this.def = model.def; this.model = model;
    this.view = new RigView(model.geometry, faces);
    this.local = new Float32Array(BONES * 12);
    this.root = new Float32Array(12);
    for (let i = 0; i < BONES; i++) { this.local[i * 12] = this.local[i * 12 + 5] = this.local[i * 12 + 10] = 1; }
    this.cur = Float32Array.from(this.def.base.stance); this.off = new Float32Array(N); this.last = Float32Array.from(this.cur);
    this.key = ''; this.fade = 18; this.t = Math.random() * 9; this.phase = 0; this.turn = 1; this.sq = 0; this.sqV = 0; this.flip = 0; this.spin = 0; this.lean = 0;
    this.shake = 0; this.blink = 2; this.faceCell = 0; this.faceHold = 0; this.fidget = 4 + Math.random() * 4; this.fidgetT = -1; this.x = 0; this.y = 0; this.ground = 0; this.scale = 1;
    this.chains = (this.def.chains || []).map(c => new Chain(c));
    this.echo = []; this.faceTo = 1; this.landed = 9; this.swing = this.def.yaw; this.pan = null; // pan: a fixed yaw, for turntables
  }

  /** A nudge from the event stream. */
  jump(n) { this.sqV += n > 1 ? 5 : 7; if (n > 1) this.flip = 1; }
  land(speed) { this.sqV -= clamp(speed * 0.42, 2, 11); this.landed = 0; }
  hurt(power) { this.shake = Math.max(this.shake, 0.1 + power * 0.25); this.express(2, 0.35 + power * 0.5); this.sqV += (Math.random() - 0.5) * 6 * power; }
  express(cell, hold) { this.faceCell = cell; this.faceHold = hold; }

  /** Choose this frame's target pose. Returns how quickly to settle into it. */
  target(h, dt) {
    const d = this.def, m = d.base, out = WORK, st = h.state, spd = Math.abs(h.vx) / (d.run || 10);
    let settle = 16;
    if (h.act && m.moves[h.act] && (st === 'attack' || st === 'cast' || st === 'charge' || h.act !== 'smash')) {
      const mv = m.moves, c = st === 'charge' ? mv.charge : mv[h.act];
      const k = st === 'charge' ? clamp(h.actT / 0.18, 0, 1) : d.time ? d.time(h.act, h.actT, h.actD) : clamp(h.actT / Math.max(0.05, h.actD), 0, 1);
      sample(c, k, out);
      if (c.run) { this.phase += dt * 15; this.legs(out, 1.15, d.style); }
      if (st === 'charge') { const s = clamp(h.actT / 0.8, 0, 1); out[0] += Math.sin(this.t * 60) * 0.02 * s; out[1] += Math.sin(this.t * 47) * 0.02 * s; out[33] += s * 0.4; }
      return st === 'charge' ? 26 : 44;
    }
    if (st === 'run' || (st === 'idle' && spd > 0.12)) {
      out.set(m.stance); this.phase += dt * d.style.pace * clamp(spd, 0.35, 1.5); this.legs(out, clamp(spd * 1.1, 0.35, 1.2), d.style); settle = 15;
    } else if (st === 'air' || st === 'dash') {
      out.set(m.air);
      const k = clamp(h.vy / 16, -1, 1), up = Math.max(0, k), dn = Math.max(0, -k);
      out[5] += up * -8 + dn * 12; out[17] += up * -0.35 + dn * 0.25; out[18] += up * -0.35 + dn * 0.1; out[21] += up * 0.3 - dn * 0.4; out[22] += up * 0.35 + dn * 0.05;
      out[12] += dn * 1.0 - up * 0.3; out[15] += dn * 1.0 - up * 0.3; out[13] += dn * 0.3; out[16] += dn * 0.3; out[25] = 1 + Math.min(0.12, Math.abs(h.vy) * 0.006);
      if (st === 'dash') { out.set(m.dash); settle = 40; }
    } else if (st === 'hit') { out.set(m.hit); settle = 50; }
    else if (st === 'tumble') { out.set(m.tumble); const s = Math.sin(this.t * 21), c = Math.cos(this.t * 17); out[11] += s * 0.3; out[12] += c * 0.3; out[14] += c * 0.3; out[15] -= s * 0.3; out[17] += c * 0.3; out[21] -= s * 0.3; settle = 24; }
    else if (st === 'stun') { out.set(m.stun); const s = Math.sin(this.t * 4.2), c = Math.cos(this.t * 4.2); out[7] += s * 12; out[10] += c * 16; out[8] += s * 8; out[0] += c * 0.12; settle = 12; }
    else if (st === 'ledge') { out.set(m.ledge); out[17] += Math.sin(this.t * 3) * 0.1; out[21] -= Math.sin(this.t * 3) * 0.1; settle = 24; }
    else if (st === 'win') { sample(m.win, (this.t * d.style.winRate) % 1, out); settle = 9; }
    else {
      out.set(m.stance);
      const b = Math.sin(this.t * d.style.breath), b2 = Math.sin(this.t * d.style.breath * 0.5 + 1);
      out[1] += b * 0.035; out[5] += b * 1.8; out[8] -= b * 1.5; out[12] += b * 0.05; out[15] += b * 0.04; out[14] += b2 * 0.04; out[6] += b2 * 3; out[25] += b * 0.012;
      this.fidget -= dt;
      if (this.fidget < 0) { this.fidget = 6 + Math.random() * 6; this.fidgetT = 0; if (d.fidgetFace != null) this.express(d.fidgetFace, 1); }
      if (this.fidgetT >= 0) { this.fidgetT += dt / 1.3; if (this.fidgetT >= 1) this.fidgetT = -1; else sample(m.fidget, this.fidgetT, out); settle = 12; }
      if (d.style.bounce) { const k = Math.abs(Math.sin(this.t * d.style.bounce)); out[36] += k * 0.12; out[25] *= 0.95 + k * 0.07; }
    }
    if (st !== 'idle') { this.fidgetT = -1; this.fidget = Math.max(this.fidget, 2.5); }
    return settle;
  }

  /** The run cycle: two feet on a flattened wheel, with the body riding on top. */
  legs(out, k, s) {
    const p = this.phase, cl = Math.cos(p), sl = Math.sin(p), stride = s.stride * k, lift = s.lift * k;
    out[17] = cl * stride + s.fore; out[18] = Math.max(0, -sl) * lift; out[20] = clamp(-cl * 30 - (sl < 0 ? 26 : 0), -40, 55) * -1;
    out[21] = -cl * stride + s.fore; out[22] = Math.max(0, sl) * lift; out[24] = clamp(cl * 30 - (sl > 0 ? 26 : 0), -40, 55) * -1;
    out[1] = -0.1 * k + Math.abs(sl) * s.bob * k; out[5] += s.lean * k; out[3] = cl * 9 * k; out[6] = -cl * s.twist * k; out[8] -= s.lean * 0.6 * k; out[7] += sl * s.sway * k;
    if (s.arms === 'back') { out[11] = -0.85; out[12] = -0.25 + sl * 0.06; out[13] = 0.35; out[14] = -0.85; out[15] = -0.2 - sl * 0.06; out[16] = 0.35; }
    else if (s.arms !== 'hold') { out[11] = -cl * s.swing * k + 0.12; out[12] = -0.55 + Math.abs(cl) * 0.18; out[14] = cl * s.swing * k + 0.12; out[15] = -0.55 + Math.abs(cl) * 0.18; }
    out[25] = 1 - Math.abs(cl) * 0.03 * k + Math.abs(sl) * 0.03 * k;
  }

  update(dt, h, groundY = -99) {
    const d = this.def, D = d.d, L = this.local, W = this.view.bones, leg = D.leg[0] + D.leg[1], arm = D.arm[0] + D.arm[1];
    if (h.pan !== undefined) this.pan = h.pan;         // menus turn a hero by hand
    this.t += dt; this.landed += dt;
    const scale = this.scale = (h.h || 1.9) / 1.9 * (d.size || 1), frozen = h.hitstop > 0;
    const step = frozen ? 0 : dt;

    // pose, with the leftovers of the last one fading out
    const key = `${h.state}|${h.act || ''}`, settle = this.target(h, step);
    if (key !== this.key) {
      for (let i = 0; i < N; i++) this.off[i] = this.last[i] - WORK[i];
      for (const i of [26, 27, 28, 30]) this.off[i] -= Math.round(this.off[i] / 360) * 360; // spins take the short way home
      this.key = key; this.fade = settle;
    }
    const keep = Math.exp(-this.fade * step), P = this.last;
    for (let i = 0; i < N; i++) { this.off[i] *= keep; P[i] = WORK[i] + this.off[i]; }

    // whole-body motion: turning, spins, squash, shake
    this.faceTo = h.face; this.turn += (h.face - this.turn) * ease(26, dt);
    const side = this.turn < 0 ? -1 : 1, yawBase = (d.yaw + (h.act ? 20 : 0)) * Math.abs(this.turn);
    this.sqV += (-260 * this.sq - 17 * this.sqV) * step; this.sq += this.sqV * step; this.sq = clamp(this.sq, -0.4, 0.45);
    if (this.flip > 0) this.flip = Math.max(0, this.flip - step / 0.36);
    if (h.state === 'tumble') this.spin += step * clamp(Math.hypot(h.vx, h.vy) * 0.55, 5, 19) * Math.sign(h.vx * h.face || -1); else this.spin *= Math.exp(-18 * step);
    if (h.state !== 'tumble' && Math.abs(this.spin) > Math.PI) this.spin -= Math.sign(this.spin) * TAU * Math.round(Math.abs(this.spin) / TAU);
    this.shake = Math.max(0, this.shake - dt);
    const js = (frozen ? 0.09 : 0) + this.shake * 0.12, jx = js * Math.sin(this.t * 95), jy = js * 0.5 * Math.sin(this.t * 121);
    this.lean += (clamp(h.vx * h.face * 0.5, -5, 7) * (h.ground ? 0 : 1) - this.lean) * ease(9, dt);
    this.swing += (yawBase - this.swing) * ease(24, dt);
    const sy = clamp(P[25] + this.sq, 0.55, 1.6), sx = 1 / Math.sqrt(sy), spin = (P[26] + this.lean) * RAD + this.spin - this.flip * this.flip * TAU;
    const cs = Math.cos(spin), sn = Math.sin(spin), c0 = D.center * scale, yaw = ((this.pan ?? this.swing) + P[27]) * RAD, cy = Math.cos(yaw), ky = Math.sin(yaw), R = this.root;
    this.x = h.rx + jx; this.y = h.ry + jy + P[36] * scale;
    // root = move * mirror * spin about the middle * squash * yaw
    const X = sx * scale, Y = sy * scale;
    R[0] = side * cs * X * cy; R[1] = side * sn * Y; R[2] = side * cs * X * ky; R[3] = this.x - side * sn * c0;
    R[4] = -sn * X * cy; R[5] = cs * Y; R[6] = -sn * X * ky; R[7] = this.y + c0 - cs * c0;
    R[8] = -ky * X; R[9] = 0; R[10] = cy * X; R[11] = h.rz || 0;

    // trunk
    place(L, B.HIPS * 12, 0, D.hip + P[1] * leg, P[0] * leg, P[2], P[3], P[4]);
    place(L, 0, D.chest[0], D.chest[1], D.chest[2], P[5], P[6] - P[3], P[7]); mul(L, B.CHEST * 12, L, B.HIPS * 12, L, 0);
    place(L, 0, D.neck[0], D.neck[1], D.neck[2], P[8] - P[5] * 0.6, P[9] - P[6] * 0.75 - (this.pan == null ? d.look : 0), P[10]); mul(L, B.HEAD * 12, L, B.CHEST * 12, L, 0);
    // weapon first: a two-handed grip pulls the left hand to it
    const S = D.shoulder;
    point(L, B.CHEST * 12, -S[0] - P[16] * arm, S[1] + P[15] * arm, S[2] + P[14] * arm, H3);
    const hrx = H3[0], hry = H3[1], hrz = H3[2];
    place(L, B.WEP * 12, hrx, hry, hrz, 90 - P[28], -P[29], 0);
    if (P[37] > 0.5) { point(L, B.WEP * 12, 0, D.grip || 0.4, 0, H3); } else point(L, B.CHEST * 12, S[0] + P[13] * arm, S[1] + P[12] * arm, S[2] + P[11] * arm, H3);
    const hlx = H3[0], hly = H3[1], hlz = H3[2];
    place(L, B.WEP2 * 12, hlx, hly, hlz, 90 - P[30], P[31], 0);
    // arms
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, tx = i ? hrx : hlx, ty = i ? hry : hly, tz = i ? hrz : hlz, up = i ? B.ARM_R : B.ARM_L;
      point(L, B.CHEST * 12, S[0] * s, S[1], S[2], S3);
      const e = elbow(S3[0], S3[1], S3[2], tx, ty, tz, D.arm[0], D.arm[1], 0.55 * s, -0.75, -0.6), ex = e[0], ey = e[1], ez = e[2];
      limb(L, up * 12, S3[0], S3[1], S3[2], ex, ey, ez, 0, 0.2, 1, D.arm[0]);
      limb(L, (up + 1) * 12, ex, ey, ez, tx, ty, tz, 0, 0.35, 1, D.arm[1]);
      const o = (up + 2) * 12, f = (up + 1) * 12, g = P[i ? 33 : 32], fl = Math.hypot(L[f + 1], L[f + 5], L[f + 9]) || 1, fw = Math.hypot(L[f], L[f + 4], L[f + 8]) || 1;
      for (let r = 0; r < 3; r++) { L[o + r * 4] = L[f + r * 4] / fw * g; L[o + r * 4 + 1] = L[f + r * 4 + 1] / fl * g; L[o + r * 4 + 2] = L[f + r * 4 + 2] / fw * g; }
      L[o + 3] = tx; L[o + 7] = ty; L[o + 11] = tz;
    }
    // legs
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1, k = i ? 21 : 17, up = i ? B.LEG_R : B.LEG_L, tx = D.hipW * s * P[k + 2], ty = D.ankle + P[k + 1] * leg, tz = P[k] * leg;
      point(L, B.HIPS * 12, D.hipW * s, 0, 0, S3);
      const e = elbow(S3[0], S3[1], S3[2], tx, ty, tz, D.leg[0], D.leg[1], 0.25 * s, 0.1, 1), ex = e[0], ey = e[1], ez = e[2];
      limb(L, up * 12, S3[0], S3[1], S3[2], ex, ey, ez, 0, 0.1, 1, D.leg[0]);
      limb(L, (up + 1) * 12, ex, ey, ez, tx, ty, tz, 0, 0.1, 1, D.leg[1]);
      place(L, (up + 2) * 12, tx, ty, tz, P[k + 3], 8 * s, 0);
    }
    if (d.extras) d.extras(this, L, P, step, h);
    place(L, 0, 0, 0, 0, 0, 0, 0);

    // into the world, then everything that trails behind
    const chainFrom = d.chainFrom ?? BONES;
    for (let i = 0; i < BONES; i++) if (i < B.SCARF || (i >= B.X && i < chainFrom)) mul(W, i * 12, R, 0, L, i * 12);
    for (const c of this.chains) { if (step > 0) c.step(step, W, side, scale, this.t, groundY); c.write(W, scale, side); }
    this.view.mirror(side < 0);
    this.expression(dt, h);
  }

  expression(dt, h) {
    this.faceHold -= dt; this.blink -= dt;
    let cell = 0;
    if (this.faceHold > 0) cell = this.faceCell;
    else if (h.state === 'stun') cell = 5; else if (h.state === 'hit' || h.state === 'tumble') cell = 2; else if (h.state === 'win') cell = 3;
    else if (h.state === 'attack' || h.state === 'charge') cell = 1; else if (h.state === 'cast') cell = 7; else if (h.fx & 64) cell = 6;
    else if (this.blink < 0) { cell = 4; if (this.blink < -0.12) this.blink = 1.6 + Math.random() * 3.4; }
    this.cell = cell;
    this.view.u.uCell.value.set(cell / 8, 1 - (this.def.row + 1) / 8, 1 / 8, 1 / 8);
  }

  /** World position of a point riding a bone. */
  spot(bone, x, y, z, out) { return point(this.view.bones, bone * 12, x, y, z, out); }
  dispose() { this.view.dispose(); }
}
export { lerp };
