// Scenery that builds itself. Everything here is merged into one mesh whose shader knows when each part was started and finished,
// so the whole skyline grows, lights up and turns green from nothing but the year. Cranes, trains and drones are instanced.
import { BufferGeometry, Color, Euler, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Int8BufferAttribute, Matrix4, Mesh, Quaternion, Uint32BufferAttribute, Uint8BufferAttribute, Vector3, Vector4 } from './vendor/three.min.js';
import { G, LIGHT, OVER, shader } from './gl.js';
import { box, cyl } from './geo.js';
import { SKY } from './sky.js';

/** What a surface is. */
export const K = { PLAIN: 0, WINDOWS: 1, CURTAIN: 2, RACKS: 3, LEAF: 4, DOME: 5, LAMP: 6, FRAME: 7, STRIP: 8, STONE: 9, BEACON: 10, CORAL: 11 };

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), P = new Vector3(), S = new Vector3(), v = new Vector3(), n = new Vector3(), c = new Color();
const RADS = Math.PI / 180;

export class Kit {
  constructor() { this.pos = []; this.nor = []; this.rgb = []; this.kin = []; this.grow = []; this.u = []; this.idx = []; this.cranes = []; }

  /**
   * Add a part. o: at, turn (degrees), scale, color, kind, born and done (years; default always there), base and top (what grows:
   * the part is hidden above the current height), seed, round (walls that curve), rise (true: the part rides up on the growing top).
   */
  add(geo, o) {
    const { at = [0, 0, 0], turn = [0, 0, 0], scale = 1, color = '#8f8aa8', kind = K.PLAIN, born = 1990, done = born + 0.6, seed = Math.random, round = false, rise = false } = o;
    e.set(turn[0] * RADS, turn[1] * RADS, turn[2] * RADS, 'YXZ');
    const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
    m4.compose(P.set(...at), q.setFromEuler(e), S.set(...s));
    const from = this.pos.length / 3, A = geo.attributes.position, N = geo.attributes.normal;
    let lo = Infinity, hi = -Infinity;
    c.set(color); const sd = typeof seed === 'number' ? seed : 0.5;
    for (let i = 0; i < A.count; i++) {
      v.fromBufferAttribute(A, i).applyMatrix4(m4); n.fromBufferAttribute(N, i).transformDirection(m4);
      this.pos.push(v.x, v.y, v.z); this.nor.push(n.x * 127, n.y * 127, n.z * 127);
      this.rgb.push(c.r * 255, c.g * 255, c.b * 255, sd * 255); this.kin.push(kind, rise ? 1 : 0, 0, 0);
      this.u.push(Math.abs(n.y) > 0.7 ? -999 : round ? Math.atan2(n.x, n.z) * Math.hypot(v.x - at[0], v.z - at[2]) : Math.abs(n.x) > Math.abs(n.z) ? v.z - at[2] + 40 : v.x - at[0]);
      lo = Math.min(lo, v.y); hi = Math.max(hi, v.y);
    }
    const base = o.base ?? lo, top = o.top ?? hi;
    for (let i = 0; i < A.count; i++) this.grow.push(born, done, base, top);
    const src = geo.index, t = src ? src.count : A.count;
    for (let i = 0; i < t; i++) this.idx.push(from + (src ? src.getX(i) : i));
    geo.dispose();
    return this;
  }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new Int8BufferAttribute(Int8Array.from(this.nor), 3, true));
    g.setAttribute('aRgb', new Uint8BufferAttribute(Uint8Array.from(this.rgb), 4, true)); g.setAttribute('aKind', new Uint8BufferAttribute(Uint8Array.from(this.kin), 4));
    g.setAttribute('aGrow', new Float32BufferAttribute(this.grow, 4)); g.setAttribute('aU', new Float32BufferAttribute(this.u, 1));
    g.setIndex(new Uint32BufferAttribute(this.idx, 1));
    return g;
  }
}

const VERT = /* glsl */ `
uniform float uYear;
attribute vec4 aRgb, aKind, aGrow; attribute float aU;
varying vec3 vC, vN, vW; varying vec4 vS; // vS: seed, how built, height now, along the wall
flat varying float vKind;
void main() {
  float k = clamp((uYear - aGrow.x) / max(0.01, aGrow.y - aGrow.x), 0.0, 1.0), tall = aGrow.w - aGrow.z, storey = max(tall / 26.0, 1.2);
  float raw = tall * k, now = k >= 1.0 ? tall : (floor(raw / storey) + smoothstep(0.0, 0.5, fract(raw / storey))) * storey;
  vec3 p = position; float top = aGrow.z + now;
  if (aKind.y > 0.5) {}
  else if (aKind.x == 7.0) p.y = k > 0.0 && k < 1.0 ? clamp(p.y, top - 0.5, min(top + storey * 5.0, aGrow.w)) : aGrow.z;
  else p.y = min(p.y, top);
  if (uYear < aGrow.x) p = vec3(0.0, -900.0, 0.0);                              // not yet: folded away to nothing
  vC = aRgb.rgb; vKind = aKind.x; vS = vec4(aRgb.a, k, top, aU); vN = normal; vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = /* glsl */ `
${LIGHT}
${SKY}
uniform float uDeep;
varying vec3 vC, vN, vW; varying vec4 vS;
flat varying float vKind;
void main() {
  int k = int(vKind + 0.5);
  vec3 n = normalize(vN), base = vC; float glow = 0.0, seed = vS.x * 255.0, dist = length(vW - cameraPosition), dark = mix(1.0, k == 11 ? 0.72 : uDeep > 0.0 ? 0.6 : 0.36, uNight);
  bool wall = vS.w > -500.0;
  if (k == 7) {                                                                // steel, open to the weather
    vec2 g = vec2(vS.w, vW.y) / vec2(2.4, 1.9), f = abs(fract(g) - 0.5), w = fwidth(g) * 0.7;
    if (!wall || max(smoothstep(0.42 - w.x, 0.42, f.x), smoothstep(0.42 - w.y, 0.42, f.y)) < 0.5) discard;
  }
  vec3 c = toon(base * dark, n);
  if (wall && (k == 1 || k == 2)) {
    vec2 g = vec2(vS.w, vW.y) / (k == 1 ? vec2(1.5, 1.75) : vec2(2.3, 1.3)), id = floor(g), f = fract(g), w = fwidth(g);
    float near = 1.0 - smoothstep(0.35, 0.85, max(w.x, w.y));
    float pane = k == 1 ? smoothstep(0.2, 0.2 + w.x, f.x) * smoothstep(0.8, 0.8 - w.x, f.x) * smoothstep(0.24, 0.24 + w.y, f.y) * smoothstep(0.8, 0.8 - w.y, f.y) : smoothstep(0.05, 0.05 + w.x, f.x) * smoothstep(0.3, 0.3 + w.y, f.y);
    pane = mix(k == 1 ? 0.34 : 0.66, pane, near);
    float h = hash2(id + seed * 3.7), late = hash2(vec2(floor(id.y * 0.34), seed));
    float on = mix(0.42, step(h, 0.30 + 0.30 * late), near) * smoothstep(0.12, 0.6, uNight) * step(0.02, vS.y);
    vec3 sky = skyAt(0.02 + 0.16 * fract(vW.y * 0.011 + seed * 0.13)), warm = mix(vec3(1.0, 0.76, 0.44), vec3(0.62, 0.88, 1.0), step(0.72, fract(seed * 0.137)) * 0.8);
    c = mix(c, mix(c * 0.62, sky * dark, k == 2 ? 0.55 : 0.3), pane * 0.8);
    c = mix(c, warm, on * pane * 0.86); glow = on * pane * 0.16 * near;
    if (vS.y < 1.0 && vW.y > vS.z - 1.6) { float spark = step(0.94, hash2(vec2(floor(vS.w * 0.4), floor(uTime * 9.0) + seed))); c = mix(c, vec3(1.0, 0.9, 0.6), spark); glow = max(glow, spark); }
  } else if (wall && k == 3) {                                                   // server halls: louvres and running lights
    vec2 g = vec2(vS.w / 2.1, vW.y / 1.15), id = floor(g), f = fract(g), w = fwidth(g); float near = 1.0 - smoothstep(0.35, 0.9, max(w.x, w.y));
    float bar = smoothstep(0.12, 0.2, f.x) * smoothstep(0.88, 0.8, f.x), slit = bar * smoothstep(0.62, 0.70, f.y);
    float run = step(0.35, hash2(id + floor(uTime * 2.2 + hash1(id.x) * 9.0) * 0.17));
    vec3 lit = mix(vec3(0.42, 0.92, 1.0), vec3(1.0, 0.62, 0.28), step(0.0, vW.x) * step(0.4, fract(seed * 0.31)));
    c = mix(c, c * 0.55, bar * 0.6 * near); float on = mix(0.3, slit * run, near) * mix(0.55, 1.0, uNight);
    c = mix(c, lit, on * 0.9); glow = on * 0.4 * uNight;
  } else if (k == 4) {
    float l = texture2D(uNoise, vW.xy * 0.09 + seed).b; c = mix(c, c * vec3(0.72, 0.86, 0.74), step(0.52, l)); c += vec3(0.10, 0.11, 0.02) * step(0.62, l) * (1.0 - uNight) * step(0.0, n.y);
  } else if (k == 5) {
    vec3 eye = normalize(cameraPosition - vW); float f = 1.0 - clamp(dot(n, eye), 0.0, 1.0);
    c = mix(mix(vC * 0.7, skyAt(0.1), 0.5) * dark, vec3(1.0), 0.5 * smoothstep(0.982, 0.986, dot(n, normalize(uKey + eye)))) + uGlow * smoothstep(0.55, 0.8, f) * 0.25;
    float rib = smoothstep(0.46, 0.49, abs(fract(vS.w * 0.4) - 0.5)); c = mix(c, vC, rib * 0.5); glow = 0.14 * uNight * (1.0 - rib); c += vec3(0.5, 0.4, 0.15) * uNight * 0.4;
    if (uDeep > 0.0) {                                                           // underwater: glass with the racks alight inside
      vec2 g = vec2(vS.w * 0.55, vW.y * 0.8), id = floor(g), q = fract(g); float run = step(0.42, hash2(id + floor(uTime * 1.4 + hash1(id.x + seed) * 9.0) * 0.17)) * step(0.16, q.x) * step(q.x, 0.84) * step(0.34, q.y) * step(q.y, 0.66) * (1.0 - smoothstep(0.35, 0.8, max(fwidth(g.x), fwidth(g.y))));
      vec3 lamp = mix(vec3(0.45, 1.0, 0.92), vec3(1.0, 0.8, 0.45), step(0.6, hash1(id.x * 3.1 + seed))); c = mix(mix(uFogB, uFogA, 0.55) * 0.9, vC, 0.16 + 0.5 * smoothstep(0.45, 0.95, f)); c = mix(c, lamp, run * 0.8 * (1.0 - f)); glow = run * 0.4 + smoothstep(0.7, 1.0, f) * 0.3;
    }
  } else if (k == 6) { c = mix(vC * 0.7, vC, uNight); glow = 0.25 + 0.55 * uNight; }
  else if (k == 8) { float on = mix(0.62, 1.0, uNight); c = vC * on + 0.12; glow = 0.42 * on; }
  else if (k == 9) c *= 0.94 + 0.06 * step(0.5, fract(vW.y * 0.45));
  else if (k == 10) { float on = step(0.55, fract(uTime * 0.55 + vS.x)); c = mix(vC * 0.4, vC, on); glow = on * 0.9; }
  else if (k == 11) { float l = texture2D(uNoise, vW.xy * 0.13 + seed).b; c = mix(c, c * 0.74, step(0.55, l)); c += vC * 0.12 * step(0.66, l); }
  float edge = 1.0 - clamp(dot(n, normalize(cameraPosition - vW)), 0.0, 1.0);
  c += uRim * smoothstep(0.7, 0.76, edge) * 0.14 * (1.0 - step(4.5, vKind) * step(vKind, 8.5));
  float f = clamp(1.0 - exp(-max(dist - 40.0, 0.0) * uFogK), 0.0, 0.95);
  c = mix(c, mix(uFogB, uFogA, clamp(vW.y * 0.022 + 0.36, 0.0, 1.0)), f);
  c = mix(c, uDeep > 0.0 ? uFogB : mix(uFogB, uGlow, 0.18), 0.55 * smoothstep(12.0, -12.0, vW.y) * smoothstep(50.0, 90.0, dist));  // mist on the water keeps the lane clear
  gl_FragColor = vec4(c, glow * (1.0 - f * 0.6));
}`;

const CRANE = /* glsl */ `
uniform float uYear, uTime;
attribute vec4 iAt, iWhen; attribute float aPart; // iAt: x, z, base, top. iWhen: born, done, seed, size
varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind;
void main() {
  float k = clamp((uYear - iWhen.x) / max(0.01, iWhen.y - iWhen.x), 0.0, 1.0), on = step(0.01, k) * step(k, 0.99);
  float a = sin(uTime * 0.11 + iWhen.z * 40.0) * 1.1 + iWhen.z * 6.0, y = iAt.z + (iAt.w - iAt.z) * k;
  vec3 p = position * iWhen.w, m = normal;
  if (aPart > 0.5) { float s = sin(a), t = cos(a); p.xz = mat2(t, s, -s, t) * p.xz; m.xz = mat2(t, s, -s, t) * m.xz; }
  if (aPart > 1.5) p.y -= (0.5 + 0.5 * sin(uTime * 0.19 + iWhen.z * 20.0)) * 6.0 * iWhen.w;
  vec3 w = vec3(iAt.x, y - 1.0, iAt.y) + p * on;
  vC = aPart > 1.5 ? vec3(0.35, 0.32, 0.42) : vec3(0.93, 0.62, 0.25); vKind = 0.0; if (aPart > 2.5) { vC = vec3(1.0, 0.25, 0.2); vKind = 10.0; }
  vS = vec4(iWhen.z, 1.0, 999.0, -999.0); vN = m; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const TRAIN = /* glsl */ `
uniform float uYear, uTime;
attribute vec4 iCar; // lane y, lane z, offset, direction and speed
varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind;
void main() {
  float on = step(2031.4, uYear), L = 520.0, x = mod(iCar.z + uTime * iCar.w, L) - L * 0.5;
  vec3 w = vec3(x, iCar.x, iCar.y) + position * on;
  vC = normal.y > 0.7 ? vec3(0.95) : vec3(0.88, 0.9, 0.95); vKind = abs(position.y - 0.3) < 0.5 && abs(normal.z) > 0.7 ? 6.0 : 0.0; if (vKind > 5.0) vC = vec3(1.0, 0.86, 0.55);
  vS = vec4(0.5, 1.0, 999.0, -999.0); vN = normal; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const DRONE = /* glsl */ `
uniform float uYear, uTime; uniform vec4 uSpace; // width, floor, ceiling, depth
attribute vec4 iSeed;
varying vec3 vC, vN, vW; varying vec4 vS; flat varying float vKind;
void main() {
  float born = mix(2029.4, 2039.0, iSeed.x * iSeed.x), on = smoothstep(born, born + 0.3, uYear), sp = mix(2.2, 5.0, iSeed.y) * (iSeed.w > 0.5 ? 1.0 : -1.0);
  float x = mod(iSeed.z * uSpace.x * 7.0 + uTime * sp, uSpace.x) - uSpace.x * 0.5, y = mix(uSpace.y, uSpace.z, fract(iSeed.x * 5.7 + iSeed.y * 3.1)) + sin(uTime * 0.6 + iSeed.z * 30.0) * 0.8;
  vec3 w = vec3(x, y, -mix(38.0, uSpace.w, fract(iSeed.y * 7.3))) + position * on * vec3(sign(sp), 1.0, 1.0) * mix(0.7, 1.25, iSeed.z);
  float lamp = step(0.62, position.x) + step(position.x, -0.62); vC = lamp > 0.5 ? (position.x * sp > 0.0 ? vec3(0.75, 0.95, 1.0) : vec3(1.0, 0.36, 0.24)) : vec3(0.62, 0.62, 0.7); vKind = lamp > 0.5 ? 8.0 : 0.0;
  vS = vec4(iSeed.x, 1.0, 999.0, -999.0); vN = normal; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

/** Merge several placed boxes into one plain geometry, each tagged with a part number. */
function parts(list) {
  const pos = [], nor = [], part = [], idx = [];
  for (const [g, x, y, z, k, rz = 0] of list) {
    if (rz) g.rotateZ(rz * RADS); g.translate(x, y, z);
    const at = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) part.push(k);
    for (const i of g.index.array) idx.push(at + i); g.dispose();
  }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('aPart', new Float32BufferAttribute(part, 1)); g.setIndex(idx);
  return g;
}
const inst = (g, name, data, size) => { g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(data), size)); g.instanceCount = data.length / size; return g; };

/** Turn a kit into meshes. extra: { trains: [[y, z, dir], ...], drones: count, space: [width, floor, ceiling, depth], deep } */
export function scenery(kit, extra = {}) {
  const u = { uDeep: { value: extra.deep ? 1 : 0 }, uSpace: { value: new Vector4(...(extra.space || [300, 6, 40, 120])) } };
  const make = (g, vertexShader) => { const m = new Mesh(g, shader({ uniforms: u, vertexShader, fragmentShader: FRAG })); m.frustumCulled = false; m.renderOrder = 5; return m; };
  const out = [make(kit.build(), VERT)];
  if (kit.cranes.length) {
    const g = parts([[box(0.7, 12, 0.7), 0, 6, 0, 0], [box(16, 0.55, 0.55), 5, 11.4, 0, 1], [box(0.35, 3.4, 0.35), 0, 13.2, 0, 1], [box(2, 1.4, 1), -3.6, 10.7, 0, 1], [box(1.2, 1.3, 1.1), 0.9, 10.4, 0.4, 1], [box(9.6, 0.14, 0.14), 4.6, 13.2, 0, 1, -21], [box(0.1, 7, 0.1), 10, 7.7, 0, 2], [box(1.4, 0.8, 0.8), 10, 4, 0, 2], [box(0.5, 0.5, 0.5), 0, 15.1, 0, 3]]);
    inst(g, 'iAt', kit.cranes.flatMap(o => [o.x, o.z, o.base, o.top]), 4); inst(g, 'iWhen', kit.cranes.flatMap(o => [o.born, o.done, o.seed, o.size]), 4);
    out.push(make(g, CRANE));
  }
  if (extra.trains) {
    const g = parts([[box(8.4, 2.4, 2.2), 0, 0, 0, 0], [box(8.5, 0.9, 2.3), 0, 0.3, 0, 0]]), data = [];
    for (const [y, z, dir] of extra.trains) for (let t = 0; t < 3; t++) for (let i = 0; i < 5; i++) data.push(y, z, t * 173 + i * 9 + z, dir);
    out.push(make(inst(g, 'iCar', data, 4), TRAIN));
  }
  if (extra.drones) {
    const g = parts([[box(1.0, 0.34, 0.5), 0, 0, 0, 0], [box(0.3, 0.3, 0.3), 0.75, 0, 0, 0], [box(0.3, 0.3, 0.3), -0.75, 0, 0, 0], [box(0.5, 0.1, 1.5), 0, 0.2, 0, 0]]), data = [];
    let s = 0.137; for (let i = 0; i < extra.drones * 4; i++) { s = (s * 7.919 + 0.31337) % 1; data.push(s); }
    out.push(make(inst(g, 'iSeed', data, 4), DRONE));
  }
  return out;
}
export { G, OVER, cyl };
