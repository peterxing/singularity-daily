// The effects engine: pooled, instanced and allocation-free. Sprites (little pictures that fly), arcs (swings, rings, shockwaves),
// beams (light between two points), ribbons (trails), floor marks (shadows, rings underfoot) and small health bars.
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh } from './vendor/three.min.js';
import { GLOW, LIGHT, OVER, TAU, clamp, lit, shader } from './gl.js';
import { SHAPES, sheet } from './sheet.js';

const QUAD = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0];
function quads(n, attrs) {
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(QUAD, 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [name, size] of attrs) { const a = new InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); }
  g.instanceCount = 0; return g;
}
const mesh = (g, uniforms, vertexShader, fragmentShader, look, order) => { const m = new Mesh(g, shader({ uniforms, vertexShader, fragmentShader, ...look })); m.frustumCulled = false; m.renderOrder = order; return m; };
const rgb = new Map();
/** '#rrggbb' to [r, g, b], remembered. */
export function hue(c) { let v = rgb.get(c); if (!v) { v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); rgb.set(c, v); } return v; }

const SPRITE_VERT = `attribute vec4 iPos, iRot, iCol; attribute float iShape; varying vec2 vUv; varying vec4 vC;
void main() { vec2 p = position.xy * iRot.zw; p = vec2(p.x * iRot.x - p.y * iRot.y, p.x * iRot.y + p.y * iRot.x) * iPos.w; vC = iCol; vUv = (vec2(mod(iShape, 8.0), 7.0 - floor(iShape / 8.0)) + uv_()) / 8.0; gl_Position = projectionMatrix * viewMatrix * vec4(iPos.xyz + vec3(p, 0.0), 1.0); }`.replace('uv_()', '(position.xy + 0.5)');
const SPRITE_FRAG = 'uniform sampler2D uSheet; varying vec2 vUv; varying vec4 vC; void main() { vec4 t = texture2D(uSheet, vUv); gl_FragColor = vec4(t.rgb * vC.rgb, t.a) * vC.a; }';

const DEF = { x: 0, y: 0, z: 0.6, vx: 0, vy: 0, vz: 0, g: 0, drag: 0, life: 0.5, size: 0.5, to: null, rot: 0, spin: 0, color: '#ffffff', a: 1, fade: 0.4, stretch: 0, sx: 1, sy: 1, floor: -99, delay: 0, homeX: null, homeY: 0, homeId: -1 };
/** One pool of sprites. light: added light (and it blooms) rather than paint. */
class Sprites {
  constructor(n, tex, light) {
    this.n = n; this.live = 0; this.d = new Float32Array(n * 24); this.shape = new Float32Array(n); this.id = new Int32Array(n); this.q = new Float32Array(140 * 12); this.k = 0;
    this.g = quads(n + 140, [['iPos', 4], ['iRot', 4], ['iCol', 4], ['iShape', 1]]); this.mesh = mesh(this.g, { uSheet: { value: tex } }, SPRITE_VERT, SPRITE_FRAG, light ? GLOW : OVER, light ? 32 : 30); this.follow = null;
  }
  /** Throw one. o overrides DEF; when the pool is full the newest is dropped. */
  add(shape, o) {
    if (this.live >= this.n) return; const i = this.live++, k = i * 24, d = this.d, get = q => (o[q] === undefined ? DEF[q] : o[q]), c = hue(o.color || DEF.color), size = get('size');
    d[k] = o.x; d[k + 1] = o.y; d[k + 2] = get('z'); d[k + 3] = get('vx'); d[k + 4] = get('vy'); d[k + 5] = get('vz'); d[k + 6] = get('g'); d[k + 7] = get('drag'); d[k + 8] = -get('delay'); d[k + 9] = get('life'); d[k + 10] = size; d[k + 11] = o.to ?? size;
    d[k + 12] = get('rot'); d[k + 13] = get('spin'); d[k + 14] = c[0]; d[k + 15] = c[1]; d[k + 16] = c[2]; d[k + 17] = get('a'); d[k + 18] = get('fade'); d[k + 19] = get('stretch'); d[k + 20] = get('sx'); d[k + 21] = get('sy'); d[k + 22] = get('floor'); d[k + 23] = 0;
    this.shape[i] = SHAPES[shape]; this.id[i] = get('homeId');
  }
  /** Draw one for this frame only. */
  put(shape, x, y, z, size, rot, color, a = 1, sx = 1, sy = 1) {
    if (this.k >= 140) return; const o = this.k++ * 12, q = this.q, c = hue(color); q[o] = x; q[o + 1] = y; q[o + 2] = z; q[o + 3] = size; q[o + 4] = rot; q[o + 5] = sx; q[o + 6] = sy; q[o + 7] = c[0]; q[o + 8] = c[1]; q[o + 9] = c[2]; q[o + 10] = a; q[o + 11] = SHAPES[shape];
  }
  update(dt) {
    const d = this.d, P = this.g.attributes.iPos.array, R = this.g.attributes.iRot.array, C = this.g.attributes.iCol.array, H = this.g.attributes.iShape.array; let out = 0;
    for (let i = 0; i < this.live; i++) {
      const k = i * 24; let t = (d[k + 8] += dt);
      if (t >= d[k + 9]) { const l = --this.live; if (l !== i) { d.copyWithin(k, l * 24, l * 24 + 24); this.shape[i] = this.shape[l]; this.id[i] = this.id[l]; } i--; continue; }
      if (t < 0) continue;
      const u = t / d[k + 9];
      if (this.id[i] >= 0 && this.follow) { // compute flying home, hearts rising to a hero
        const h = this.follow(this.id[i]); if (h && u > 0.25) { const e = (u - 0.25) * 9 * dt; d[k + 3] += ((h[0] - d[k]) * 14 - d[k + 3]) * e; d[k + 4] += ((h[1] - d[k + 1]) * 14 - d[k + 4]) * e; }
      }
      const q = Math.exp(-d[k + 7] * dt); d[k + 3] *= q; d[k + 4] = d[k + 4] * q - d[k + 6] * dt; d[k + 5] *= q;
      d[k] += d[k + 3] * dt; d[k + 1] += d[k + 4] * dt; d[k + 2] += d[k + 5] * dt; d[k + 12] += d[k + 13] * dt;
      if (d[k + 1] < d[k + 22]) { d[k + 1] = d[k + 22]; d[k + 4] = Math.abs(d[k + 4]) * 0.42; d[k + 3] *= 0.7; d[k + 13] *= 0.6; }
      const o = out * 4, e = 1 - (1 - u) * (1 - u), s = d[k + 10] + (d[k + 11] - d[k + 10]) * e, sp = d[k + 19], v = sp ? Math.hypot(d[k + 3], d[k + 4]) : 0, a = sp && v > 0.01 ? Math.atan2(d[k + 4], d[k + 3]) : d[k + 12], f = d[k + 18];
      P[o] = d[k]; P[o + 1] = d[k + 1]; P[o + 2] = d[k + 2]; P[o + 3] = Math.max(0.0001, s); R[o] = Math.cos(a); R[o + 1] = Math.sin(a); R[o + 2] = d[k + 20] * (1 + v * sp); R[o + 3] = d[k + 21];
      C[o] = d[k + 14]; C[o + 1] = d[k + 15]; C[o + 2] = d[k + 16]; C[o + 3] = d[k + 17] * (u > 1 - f ? (1 - u) / f : 1); H[out++] = this.shape[i];
    }
    for (let i = 0; i < this.k; i++) {
      const s = i * 12, o = out * 4, q = this.q; P[o] = q[s]; P[o + 1] = q[s + 1]; P[o + 2] = q[s + 2]; P[o + 3] = q[s + 3]; R[o] = Math.cos(q[s + 4]); R[o + 1] = Math.sin(q[s + 4]); R[o + 2] = q[s + 5]; R[o + 3] = q[s + 6];
      C[o] = q[s + 7]; C[o + 1] = q[s + 8]; C[o + 2] = q[s + 9]; C[o + 3] = q[s + 10]; H[out++] = q[s + 11];
    }
    this.k = 0; this.g.instanceCount = out; flag(this.g, out);
  }
}
/** Upload only what is in use. */
function flag(g, n) { for (const k in g.attributes) { const a = g.attributes[k]; if (a.isInstancedBufferAttribute) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * a.itemSize); a.needsUpdate = true; } } }

const ARC_VERT = 'attribute vec4 iA, iB, iC, iD; varying vec2 vP; varying vec4 vB, vC, vD; void main() { vP = position.xy * 2.0; vB = iB; vC = iC; vD = iD; float s = sin(iD.w), c = cos(iD.w); vec2 p = vP * vec2(1.0, iD.z); p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) * iA.w; gl_Position = projectionMatrix * viewMatrix * vec4(iA.xyz + vec3(p, 0.0), 1.0); }';
// iB: start angle, sweep, progress, thickness. iD: tail sharpness, softness, squash, tilt.
const ARC_FRAG = `varying vec2 vP; varying vec4 vB, vC, vD;
void main() {
  float r = length(vP), a = atan(vP.y, vP.x), full = step(6.2, abs(vB.y)), t = vB.z, dir = sign(vB.y), sweep = abs(vB.y), u;
  if (full > 0.5) u = 1.0; else { float d = mod((a - vB.x) * dir + 12.5664, 6.2832), head = sweep * min(1.0, t * 2.4); if (d > head) discard; u = d / max(head, 0.001); }
  float thick = vB.w * mix(u * sqrt(u) * smoothstep(1.0, 0.84, u), 1.0, full) * mix(1.0 - smoothstep(0.4, 1.0, t), (1.0 - t) * (1.0 - t), full), mid = 0.98 - thick * 0.5, d = abs(r - mid) - thick * 0.5, w = fwidth(r) + 0.001;
  float body = smoothstep(w, -w, d); if (body < 0.01) discard;
  float core = smoothstep(w, -w, abs(r - (0.98 - thick * 0.27)) - thick * 0.15) * (1.0 - full);
  vec3 c = mix(vC.rgb, vec3(1.0), core * 0.9); float k = body * vC.a * mix(1.0, smoothstep(0.0, 0.3, u), 1.0 - full); gl_FragColor = vec4(c * k, k);
}`;
class Arcs {
  constructor(n) { this.n = n; this.live = 0; this.d = new Float32Array(n * 18); this.g = quads(n, [['iA', 4], ['iB', 4], ['iC', 4], ['iD', 4]]); this.mesh = mesh(this.g, {}, ARC_VERT, ARC_FRAG, lit(0.1), 31); }
  /** A swing: x, y, r, from (radians), sweep (signed), life, thick (0-1 of r), color. A ring: sweep left out; it grows from r0 to r. */
  add({ x, y, z = 0.7, r, r0 = r, from = 0, sweep = TAU, life = 0.22, thick = 0.4, color = '#ffffff', a = 1, squash = 1, tilt = 0, vx = 0, vy = 0, delay = 0 }) {
    if (this.live >= this.n) return; const d = this.d, k = this.live++ * 18, c = hue(color); d[k] = x; d[k + 1] = y; d[k + 2] = z; d[k + 3] = r0; d[k + 4] = r; d[k + 5] = from; d[k + 6] = sweep; d[k + 7] = -delay; d[k + 8] = life; d[k + 9] = thick; d[k + 10] = c[0]; d[k + 11] = c[1]; d[k + 12] = c[2]; d[k + 13] = a; d[k + 14] = squash; d[k + 15] = tilt; d[k + 16] = vx; d[k + 17] = vy;
  }
  update(dt) {
    const d = this.d, A = this.g.attributes.iA.array, Q = this.g.attributes.iB.array, C = this.g.attributes.iC.array, D = this.g.attributes.iD.array; let n = 0;
    for (let i = 0; i < this.live; i++) {
      const k = i * 18; if ((d[k + 7] += dt) >= d[k + 8]) { const l = --this.live; if (l !== i) d.copyWithin(k, l * 18, l * 18 + 18); i--; continue; } if (d[k + 7] < 0) continue;
      const t = d[k + 7] / d[k + 8], e = 1 - Math.pow(1 - t, 3), o = n++ * 4; d[k] += d[k + 16] * dt; d[k + 1] += d[k + 17] * dt;
      A[o] = d[k]; A[o + 1] = d[k + 1]; A[o + 2] = d[k + 2]; A[o + 3] = d[k + 3] + (d[k + 4] - d[k + 3]) * e; Q[o] = d[k + 5]; Q[o + 1] = d[k + 6]; Q[o + 2] = t; Q[o + 3] = d[k + 9]; C[o] = d[k + 10]; C[o + 1] = d[k + 11]; C[o + 2] = d[k + 12]; C[o + 3] = d[k + 13]; D[o] = 0; D[o + 1] = 0; D[o + 2] = d[k + 14]; D[o + 3] = d[k + 15];
    }
    this.g.instanceCount = n; flag(this.g, n);
  }
}

const BEAM_VERT = 'attribute vec4 iA, iB, iC; varying vec2 vP; varying vec4 vB, vC; varying float vL; void main() { vec2 d = iA.zw - iA.xy; float l = max(length(d), 0.001); d /= l; vec2 n = vec2(-d.y, d.x); vP = vec2(position.x + 0.5, position.y * 2.0); vB = iB; vC = iC; vL = l; vec2 p = iA.xy + d * vP.x * l + n * vP.y * iB.x * 0.5; gl_Position = projectionMatrix * viewMatrix * vec4(p, iB.w, 1.0); }';
// iB: width, kind (0 light, 1 wavy thread, 2 sunlight, 3 dashed sight line, 4 crackle), seed, z
const BEAM_FRAG = `uniform float uTime; uniform sampler2D uNoise; varying vec2 vP; varying vec4 vB, vC; varying float vL;
void main() {
  float v = vP.y, k = vB.y, a, core, along = vP.x * vL;
  if (k > 3.5) { float n = texture2D(uNoise, vec2(along * 0.05 + vB.z, floor(uTime * 24.0) * 0.13)).b - 0.5; v += n * 2.6 * sin(vP.x * 3.1416); a = smoothstep(0.34, 0.1, abs(v)); core = smoothstep(0.14, 0.04, abs(v)); }
  else if (k > 2.5) { a = smoothstep(1.0, 0.7, abs(v)) * step(0.45, fract(along * 0.8 - uTime * 3.0)); core = 0.0; }
  else if (k > 1.5) { float n = texture2D(uNoise, vec2(vP.y * 0.35 + vB.z, along * 0.02 - uTime * 0.6)).g; a = smoothstep(1.0, 0.94, abs(v)) * (0.42 + 0.26 * step(0.5, n)) * smoothstep(0.0, 0.08, vP.x) * smoothstep(1.0, 0.9, vP.x * step(along, vL)); core = smoothstep(0.42, 0.36, abs(v) + (n - 0.5) * 0.3) * 0.75; }
  else if (k > 0.5) { v += sin(along * 2.2 - uTime * 9.0 + vB.z) * 0.55 * sin(vP.x * 3.1416); a = smoothstep(0.3, 0.12, abs(v)); core = smoothstep(0.12, 0.05, abs(v)); }
  else { a = smoothstep(1.0, 0.86, abs(v)) * 0.85; core = smoothstep(0.52, 0.44, abs(v)); a = max(a, core); }
  a *= vC.a; gl_FragColor = vec4(mix(vC.rgb, vec3(1.0, 0.99, 0.95), core * 0.92) * a, a);
}`;
/** Beams are laid down again every frame, or left to fade by themselves with flash(). */
class Beams {
  constructor(n) { this.n = n; this.k = 0; this.live = 0; this.d = new Float32Array(n * 13); this.g = quads(n, [['iA', 4], ['iB', 4], ['iC', 4]]); this.mesh = mesh(this.g, {}, BEAM_VERT, BEAM_FRAG, lit(0.42), 29); }
  put(x0, y0, x1, y1, width, color, a = 1, kind = 0, seed = 0, z = 0.4) {
    if (this.k >= this.n) return; const o = this.k++ * 4, A = this.g.attributes.iA.array, Q = this.g.attributes.iB.array, C = this.g.attributes.iC.array, c = hue(color);
    A[o] = x0; A[o + 1] = y0; A[o + 2] = x1; A[o + 3] = y1; Q[o] = width; Q[o + 1] = kind; Q[o + 2] = seed; Q[o + 3] = z; C[o] = c[0]; C[o + 1] = c[1]; C[o + 2] = c[2]; C[o + 3] = a;
  }
  flash(x0, y0, x1, y1, width, color, life = 0.18, kind = 0) { if (this.live >= this.n) return; const c = hue(color), k = this.live++ * 13; this.d.set([x0, y0, x1, y1, width, c[0], c[1], c[2], 0, life, kind, Math.random() * 9, 0], k); }
  update(dt) {
    const d = this.d; for (let i = 0; i < this.live; i++) {
      const k = i * 13; if ((d[k + 8] += dt) >= d[k + 9]) { const l = --this.live; if (l !== i) d.copyWithin(k, l * 13, l * 13 + 13); i--; continue; } if (this.k >= this.n) break;
      const f = 1 - d[k + 8] / d[k + 9], o = this.k++ * 4, A = this.g.attributes.iA.array, Q = this.g.attributes.iB.array, C = this.g.attributes.iC.array;
      A[o] = d[k]; A[o + 1] = d[k + 1]; A[o + 2] = d[k + 2]; A[o + 3] = d[k + 3]; Q[o] = d[k + 4] * (0.3 + 0.7 * f); Q[o + 1] = d[k + 10]; Q[o + 2] = d[k + 11]; Q[o + 3] = 0.5; C[o] = d[k + 5]; C[o + 1] = d[k + 6]; C[o + 2] = d[k + 7]; C[o + 3] = f;
    }
    this.g.instanceCount = this.k; flag(this.g, this.k); this.k = 0;
  }
}

const RIB_VERT = 'attribute vec4 aC; attribute float aV; varying vec4 vC; varying float vV; void main() { vC = aC; vV = aV; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const RIB_FRAG = 'varying vec4 vC; varying float vV; void main() { float e = 1.0 - abs(vV), a = vC.a * smoothstep(0.0, 0.12, e) * 0.85; gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), smoothstep(0.55, 0.62, e) * vC.a * 0.7) * a, a); }';
const LEN = 16;
/** Trails: up to n at once, each following a point for as long as it is fed. */
class Ribbons {
  constructor(n) {
    this.n = n; this.list = Array.from({ length: n }, () => ({ key: null, pts: new Float32Array(LEN * 3), count: 0, w: 0.5, c: [1, 1, 1], fed: 0, a: 1 }));
    const g = this.g = new BufferGeometry(), v = n * LEN * 2, idx = [];
    for (const [k, s] of [['position', 3], ['aC', 4], ['aV', 1]]) { const a = new Float32BufferAttribute(new Float32Array(v * s), s); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); }
    for (let r = 0; r < n; r++) for (let i = 0; i < LEN - 1; i++) { const a = (r * LEN + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let i = 0; i < v; i++) g.attributes.aV.array[i] = i % 2 ? 1 : -1; g.setIndex(idx);
    this.mesh = mesh(g, {}, RIB_VERT, RIB_FRAG, { ...lit(0.12), side: 2 }, 28);
  }
  /** Feed a trail its next point. The same key keeps the same trail. */
  feed(key, x, y, z, w, color, a = 1) {
    let t = null, free = null; for (const o of this.list) { if (o.key === key) { t = o; break; } if (o.key === null) free = o; }
    if (!t) { if (!free) return; t = free; t.key = key; t.count = 0; }
    const p = t.pts, n = t.count; if (n && Math.hypot(p[0] - x, p[1] - y) > 9) t.count = 0;
    p.copyWithin(3, 0, (LEN - 1) * 3); p[0] = x; p[1] = y; p[2] = z; t.count = Math.min(LEN, t.count + 1); t.w = w; t.c = hue(color); t.a = a; t.fed = 2;
  }
  update() {
    const P = this.g.attributes.position.array, C = this.g.attributes.aC.array;
    for (let r = 0; r < this.n; r++) {
      const t = this.list[r], b = r * LEN * 2; if (t.key !== null && --t.fed < 0) { t.count -= 2; if (t.count < 2) t.key = null; }
      for (let i = 0; i < LEN; i++) {
        const j = (b + i * 2) * 3, q = (b + i * 2) * 4, m = Math.min(i, Math.max(0, t.count - 1)), on = t.key !== null && t.count > 1, x = t.pts[m * 3], y = t.pts[m * 3 + 1], z = t.pts[m * 3 + 2];
        const u = m === 0 ? 0 : (m - 1), v = m === 0 ? Math.max(0, Math.min(1, t.count - 1)) : m; let nx = -(t.pts[u * 3 + 1] - t.pts[v * 3 + 1]), ny = t.pts[u * 3] - t.pts[v * 3]; const l = Math.hypot(nx, ny) || 1, k = on ? t.w * 0.5 * (1 - i / Math.max(2, t.count)) / l : 0; nx *= Math.max(0, k); ny *= Math.max(0, k);
        P[j] = x + nx; P[j + 1] = y + ny; P[j + 2] = z; P[j + 3] = x - nx; P[j + 4] = y - ny; P[j + 5] = z;
        const a = on ? t.a * (1 - i / Math.max(2, t.count)) : 0; for (let s = 0; s < 8; s += 4) { C[q + s] = t.c[0]; C[q + s + 1] = t.c[1]; C[q + s + 2] = t.c[2]; C[q + s + 3] = a; }
      }
    }
    this.g.attributes.position.needsUpdate = this.g.attributes.aC.needsUpdate = true;
  }
}

const MARK_VERT = 'attribute vec4 iA, iB, iC; varying vec2 vP; varying vec4 vB, vC; void main() { vP = position.xy * 2.0; vB = iB; vC = iC; vec3 p = iA.xyz + (iB.w > 0.5 ? vec3(vP * iA.w, 0.0) : vec3(vP.x * iA.w, 0.0, -vP.y * iA.w * 0.8)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.0006 * gl_Position.w; }';
// iB: kind (0 shadow, 1 ring, 2 ring with corners for the other side, 3 progress ring, 4 filled bar), value, spare, upright
const MARK_FRAG = `uniform float uTime; varying vec2 vP; varying vec4 vB, vC;
void main() {
  float r = length(vP), k = vB.x, a, w = fwidth(r) + 0.002; vec3 c = vC.rgb;
  if (k < 0.5) a = 0.5 * smoothstep(1.0, 0.72, r);
  else if (k < 1.5) { float d = r; a = smoothstep(1.0 + w, 1.0 - w, d) * smoothstep(0.76 - w, 0.76 + w, d) + 0.24 * smoothstep(0.76, 0.7, d); }
  else if (k < 2.5) { float d = max(abs(vP.x) * 0.72 + abs(vP.y) * 0.72, max(abs(vP.x), abs(vP.y)) * 0.86); a = smoothstep(1.0 + w, 1.0 - w, d) * smoothstep(0.74 - w, 0.74 + w, d) + 0.24 * smoothstep(0.74, 0.68, d); }
  else if (k < 3.5) { float t = atan(vP.x, vP.y) / 6.2832 + 0.5, on = step(t, vB.y); a = smoothstep(1.0 + w, 1.0 - w, r) * smoothstep(0.8 - w, 0.8 + w, r) * mix(0.35, 1.0, on) + 0.14 * step(r, 0.8); c = mix(vec3(0.94, 0.92, 0.88), c, on); }
  else { vec2 q = abs(vP); if (q.y > 0.13) discard; float in_ = step(vP.x * 0.5 + 0.5, vB.y); c = q.x > 0.97 || q.y > 0.09 ? vec3(0.06) : mix(vec3(0.16, 0.15, 0.19), c, in_); a = 1.0; }
  a *= vC.a; if (a < 0.01) discard; gl_FragColor = vec4(c * a, a);
}`;
/** Marks on the floor and small bars, laid down again every frame. */
class Marks {
  constructor(n) { this.n = n; this.k = 0; this.g = quads(n, [['iA', 4], ['iB', 4], ['iC', 4]]); this.mesh = mesh(this.g, {}, MARK_VERT, MARK_FRAG, OVER, 14); }
  put(kind, x, y, z, r, color, a = 1, value = 0, up = 0) {
    if (this.k >= this.n) return; const o = this.k++ * 4, A = this.g.attributes.iA.array, Q = this.g.attributes.iB.array, C = this.g.attributes.iC.array, c = hue(color);
    A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = r; Q[o] = kind; Q[o + 1] = value; Q[o + 2] = 0; Q[o + 3] = up; C[o] = c[0]; C[o + 1] = c[1]; C[o + 2] = c[2]; C[o + 3] = a;
  }
  update() { this.g.instanceCount = this.k; flag(this.g, this.k); this.k = 0; }
}

export class Fx {
  constructor(size = 1) {
    this.tex = sheet(); this.size = size; this.group = new Group();
    this.paint = new Sprites(Math.round(900 * size), this.tex, false); this.light = new Sprites(Math.round(900 * size), this.tex, true);
    this.arcs = new Arcs(90); this.beams = new Beams(72); this.trails = new Ribbons(26); this.marks = new Marks(170);
    for (const s of [this.marks, this.trails, this.beams, this.paint, this.arcs, this.light]) this.group.add(s.mesh);
  }
  update(dt) { this.paint.update(dt); this.light.update(dt); this.arcs.update(dt); this.beams.update(dt); this.trails.update(); this.marks.update(); }
  /** n sprites flung out in a fan: angle and spread in radians, speed range. */
  spray(pool, shape, n, x, y, ang, spread, v0, v1, o) {
    n = Math.max(1, Math.round(n * (0.4 + 0.6 * this.size)));
    for (let i = 0; i < n; i++) { const a = ang + (Math.random() - 0.5) * spread, v = v0 + (v1 - v0) * Math.random(), k = 0.7 + Math.random() * 0.6; pool.add(shape, { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: Math.random() * TAU, ...o, size: (o.size || 0.3) * k, to: (o.to ?? o.size ?? 0.3) * k, life: (o.life || 0.5) * (0.7 + Math.random() * 0.6) }); }
  }
  clear() { this.paint.live = this.light.live = this.arcs.live = this.beams.live = 0; for (const t of this.trails.list) t.key = null; }
  dispose() { this.tex.dispose(); for (const s of [this.marks, this.trails, this.beams, this.paint, this.arcs, this.light]) { s.g.dispose(); s.mesh.material.dispose(); } }
}
export { LIGHT, clamp };
