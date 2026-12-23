// Agents, by the dozen: each kind is one small model drawn once for everybody, with its legs, arms and rotors moved in the shader.
import { InstancedBufferAttribute, InstancedBufferGeometry, BackSide, DynamicDrawUsage, Group, Mesh, Vector4, Color } from './vendor/three.min.js';
import { LIGHT, clamp, col, ease, shader } from './gl.js';
import { ball, box, capsule, cyl, dome, rbox, torus } from './geo.js';
import { C, M, RigBuilder } from './rig.js';

const NOINK = { ink: 0 }, THIN = { ink: 0.6 };
// Parts: 0 body, 1 and 2 legs, 3 and 4 arms, 5 rotor, 6 what recoils. Forward is +z, as for the heroes.
const KINDS = {
  runner: { scale: 1, yaw: 52, pivots: [[0, 0.3, 0], [0.17, 0.34, 0], [-0.17, 0.34, 0], [0.36, 0.6, 0.04], [-0.36, 0.6, 0.04]], swing: 46, act: 95, bob: 0.07, build(b) {
    b.add(0, rbox(0.66, 0.6, 0.6, 0.19, 3), C.TEAM, M.ENAMEL, [0, 0.66, 0]).add(0, rbox(0.54, 0.38, 0.12, 0.1, 2), C.BLACK, M.ENAMEL, [0, 0.7, 0.27], null, null, THIN).add(0, ball(0.12, 14, 10), C.GLOW, M.GLOW, [0, 0.71, 0.33], null, [1.15, 1, 0.5], NOINK);
    b.add(0, rbox(0.5, 0.16, 0.5, 0.06, 1), C.LIGHT, M.MATTE, [0, 0.38, 0]).add(0, cyl(0.025, 0.03, 0.26, 6), C.DARK, M.METAL, [0.14, 1.08, -0.08], [0, 0, -12]).add(0, ball(0.085, 10, 8), C.GLOW, M.GLOW, [0.17, 1.23, -0.08], null, null, THIN);
    for (const s of [1, 2]) b.add(s, capsule(0.075, 0.12, 8), C.DARK, M.METAL, [0, -0.1, 0]).add(s, rbox(0.2, 0.12, 0.32, 0.05, 2), C.LIGHT, M.MATTE, [0, -0.27, 0.05]);
    for (const s of [3, 4]) b.add(s, capsule(0.07, 0.14, 8), C.DARK, M.METAL, [0, -0.1, 0.02]).add(s, ball(0.12, 12, 9), C.TEAM, M.ENAMEL, [0, -0.25, 0.04]);
  } },
  shooter: { scale: 1, yaw: 58, pivots: [[0, 0.75, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 1.2, 0], [0, 0.72, 0.3]], swing: 0, act: 0, bob: 0.1, float: 0.14, build(b) {
    b.add(0, ball(0.4, 20, 15), C.LIGHT, M.ENAMEL, [0, 0.75, 0]).add(0, torus(0.39, 0.09, 24, 8), C.TEAM, M.ENAMEL, [0, 0.75, 0], [90, 0, 0]).add(0, ball(0.2, 14, 10), C.BLACK, M.ENAMEL, [0, 0.86, 0.27], null, [1.2, 1, 0.8], THIN).add(0, ball(0.095, 12, 9), C.GLOW, M.GLOW, [0, 0.88, 0.42], null, null, NOINK);
    b.add(0, cyl(0.03, 0.03, 0.2, 6), C.DARK, M.METAL, [0, 1.17, 0]).add(0, cyl(0.16, 0.08, 0.14, 12), C.DARK, M.METAL, [0, 0.33, 0]).add(0, cyl(0.1, 0.05, 0.08, 10), C.GLOW, M.GLOW, [0, 0.24, 0], null, null, NOINK);
    b.add(5, box(0.95, 0.035, 0.12), C.TEAM, M.MATTE, [0, 0.07, 0], null, null, THIN).add(5, box(0.12, 0.035, 0.95), C.TEAM, M.MATTE, [0, 0.07, 0], null, null, THIN);
    b.add(6, cyl(0.075, 0.09, 0.42, 12), C.DARK, M.METAL, [0, -0.1, 0.22], [90, 0, 0]).add(6, torus(0.09, 0.03, 14, 6), C.GLOW, M.GLOW, [0, -0.1, 0.43], null, null, NOINK);
  } },
  heavy: { scale: 1, yaw: 48, pivots: [[0, 0.7, 0], [0.36, 0.7, 0], [-0.36, 0.7, 0], [0.76, 1.5, 0.05], [-0.76, 1.5, 0.05]], swing: 30, act: 130, bob: 0.06, slow: 0.6, build(b) {
    b.add(0, rbox(1.25, 1.0, 0.95, 0.24, 3), C.TEAM, M.ENAMEL, [0, 1.3, 0]).add(0, rbox(1.0, 0.4, 0.8, 0.12, 2), C.DARK, M.PANEL, [0, 0.74, 0]).add(0, rbox(0.8, 0.5, 0.7, 0.16, 2), C.DARK, M.METAL, [0, 1.95, 0.06]).add(0, box(0.52, 0.13, 0.08), C.GLOW, M.GLOW, [0, 1.98, 0.42], null, null, NOINK);
    b.add(0, rbox(0.9, 0.2, 0.1, 0.04, 1), C.HOT, M.HAZARD, [0, 1.06, 0.47], null, null, THIN).add(0, cyl(0.13, 0.15, 0.6, 10), C.DARK, M.METAL, [0.36, 1.95, -0.42]).add(0, cyl(0.13, 0.15, 0.6, 10), C.DARK, M.METAL, [-0.36, 1.95, -0.42]);
    for (const s of [1, 2]) b.add(s, cyl(0.17, 0.2, 0.5, 12), C.DARK, M.METAL, [0, -0.2, 0]).add(s, rbox(0.46, 0.26, 0.66, 0.09, 2), C.LIGHT, M.ENAMEL, [0, -0.55, 0.07]);
    for (const s of [3, 4]) b.add(s, ball(0.28, 14, 10), C.TEAM, M.ENAMEL).add(s, cyl(0.15, 0.18, 0.5, 12), C.DARK, M.METAL, [0, -0.35, 0.02]).add(s, rbox(0.44, 0.44, 0.5, 0.13, 2), C.LIGHT, M.ENAMEL, [0, -0.75, 0.04]);
  } },
  worker: { scale: 1, yaw: 50, pivots: [[0, 0.5, 0], [0.18, 0.5, 0], [-0.18, 0.5, 0], [0.4, 0.98, 0.03], [-0.4, 0.98, 0.03]], swing: 44, act: 120, bob: 0.06, build(b) {
    b.add(0, rbox(0.66, 0.56, 0.5, 0.14, 2), C.MAIN, M.ENAMEL, [0, 0.8, 0]).add(0, rbox(0.6, 0.12, 0.53, 0.04, 1), C.TEAM, M.ENAMEL, [0, 0.6, 0]).add(0, rbox(0.48, 0.34, 0.42, 0.12, 2), C.DARK, M.METAL, [0, 1.25, 0.02]).add(0, box(0.32, 0.08, 0.06), C.GLOW, M.GLOW, [0, 1.25, 0.23], null, null, NOINK);
    b.add(0, dome(0.3, 90, 16, 6), C.MAIN, M.ENAMEL, [0, 1.36, 0]).add(0, cyl(0.36, 0.36, 0.05, 18), C.MAIN, M.ENAMEL, [0, 1.37, 0.05]);
    for (const s of [1, 2]) b.add(s, capsule(0.09, 0.2, 8), C.DARK, M.METAL, [0, -0.16, 0]).add(s, rbox(0.24, 0.15, 0.36, 0.06, 2), C.MAIN, M.ENAMEL, [0, -0.42, 0.06]);
    for (const s of [3, 4]) b.add(s, capsule(0.08, 0.2, 8), C.DARK, M.METAL, [0, -0.14, 0.02]).add(s, rbox(0.24, 0.24, 0.26, 0.07, 2), C.MAIN, M.ENAMEL, [0, -0.38, 0.05]);
  } },
  sat: { scale: 1, yaw: 34, pivots: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, -0.1, 0.2]], swing: 0, act: 0, bob: 0.14, float: 0, build(b) {
    b.add(0, rbox(0.5, 0.5, 0.6, 0.12, 2), C.LIGHT, M.ENAMEL).add(0, ball(0.18, 14, 10), C.GLOW, M.GLOW, [0, 0, 0.3], null, null, THIN).add(0, cyl(0.24, 0.06, 0.16, 14), C.METAL, M.METAL, [0, 0.36, 0]).add(0, rbox(0.54, 0.12, 0.64, 0.05, 1), C.TEAM, M.ENAMEL, [0, -0.12, 0]);
    for (const s of [-1, 1]) b.add(5, cyl(0.03, 0.03, 0.4, 6), C.DARK, M.METAL, [s * 0.4, 0, 0], [0, 0, 90]).add(5, rbox(0.95, 0.05, 0.56, 0.02, 1), C.SECOND, M.SOLAR, [s * 1.0, 0, 0]).add(5, rbox(1.0, 0.04, 0.61, 0.02, 1), C.METAL, M.METAL, [s * 1.0, -0.03, 0]);
    b.add(6, cyl(0.06, 0.08, 0.34, 10), C.DARK, M.METAL, [0, -0.12, 0.2], [90, 0, 0]);
  } },
};
const PALETTE = { SECOND: '#28406e', DARK: '#3d4152', LIGHT: '#f6f2e8', METAL: '#b8bccb', GLOW: '#eafcff', HOT: '#ffc21a', BLACK: '#14151c', MAIN: '#ffc21a' };

const VERT = ink => /* glsl */ `
uniform vec4 uPivot[7], uMove, uSpan; uniform vec3 uPal[16]; uniform vec2 uRes; uniform float uPx, uInkW, uTime;
attribute vec4 aB, aM; attribute vec3 aS; attribute vec4 iA, iB, iC; // iA: x, y, face, scale. iB: phase, act 0-1, flash, speed. iC: colour, opacity
varying vec3 vN, vW, vC, vO; varying vec2 vUv; flat varying float vKind; varying float vAo, vFlash, vShow;
mat2 rot(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
void main() {
  int p = int(aB.x + 0.5); vec3 q = position, n = ${ink ? 'aS' : 'normal'}, piv = uPivot[p].xyz; float hit = sin(iB.y * 3.1416) * step(0.001, iB.y), a = 0.0;
  if (p == 1 || p == 2) a = sin(iB.x + (p == 2 ? 3.1416 : 0.0)) * uMove.x * iB.w;
  if (p == 3 || p == 4) a = sin(iB.x + (p == 3 ? 3.1416 : 0.0)) * uMove.x * 0.8 * iB.w - (p == 3 ? hit : hit * 0.4) * uMove.y;
  if (p == 5) { float s = uTime * 16.0; if (uSpan.x > 0.5) s = 0.0; q.xz = rot(s) * q.xz; n.xz = rot(s) * n.xz; }
  if (p == 6) q.z -= hit * 0.24;
  q.yz = rot(a) * q.yz; n.yz = rot(a) * n.yz; q += piv * step(0.5, float(p));
  float lean = 0.16 * iB.w + hit * 0.42; q.yz = rot(lean) * q.yz; n.yz = rot(lean) * n.yz;
  q.y += abs(sin(iB.x)) * uMove.z * iB.w + uMove.w + sin(uTime * 3.0 + iA.x) * uMove.z * 0.5 * step(uMove.x, 0.01); q.z += hit * 0.3;
  float yaw = uSpan.y * iA.z; q.xz = rot(-yaw) * q.xz; n.xz = rot(-yaw) * n.xz;              // turning goes by way of the camera
  float pop = 1.0 + iB.z * 0.16; vec3 w = vec3(iA.xy, 0.0) + q * iA.w * vec3(pop, 2.0 - pop, pop);
  int slot = int(aM.x + 0.5); vC = slot == 5 ? iC.rgb : slot == 6 ? iC.rgb * 0.55 : slot == 7 ? mix(iC.rgb, vec3(1.0), 0.72) : uPal[slot];
  vN = normalize(n); vW = w; vO = position; vUv = vec2(0.0); vKind = aM.y; vAo = aM.z / 255.0; vFlash = iB.z; vShow = iC.a;
  vec4 c = projectionMatrix * viewMatrix * vec4(w, 1.0);
  ${ink ? 'vec2 d = (projectionMatrix * vec4(mat3(viewMatrix) * vN, 0.0)).xy * uRes; float l = length(d); c.xy += (l > 1e-5 ? d / l : vec2(0.0)) * uInkW * uPx * (aB.w / 255.0) * 2.0 / uRes * c.w; c.z += 0.00004 * c.w;' : ''}
  gl_Position = c;
}`;
const FRAG = /* glsl */ `
${LIGHT} uniform vec3 uPal[16];
varying vec3 vN, vW, vC, vO; varying vec2 vUv; flat varying float vKind; varying float vAo, vFlash, vShow;
void main() {
  if (vShow < 1.0 && hash2(floor(gl_FragCoord.xy / 2.0)) > vShow) discard;
  int k = int(vKind + 0.5); vec3 n = normalize(vN), eye = normalize(cameraPosition - vW), base = vC; float glow = 0.0, facing = clamp(dot(n, eye), 0.0, 1.0);
  if (k == 7) base = mix(base, uPal[2], step(0.5, fract((vO.y - vO.x) * 4.2)));
  if (k == 8) { vec2 g = abs(fract(vO.xz * vec2(4.0, 5.0)) - 0.5); base = mix(base, uPal[4], step(0.42, max(g.x, g.y))); }
  vec3 c = toon(base * mix(0.82, 1.0, vAo), n); float spec = dot(n, normalize(uKey + eye));
  if (k == 1) c += vec3(0.4) * smoothstep(0.955, 0.965, spec); else if (k == 2) c += 0.25 * smoothstep(0.93, 0.95, spec); else if (k == 3) { c = mix(base, vec3(1.0), 0.35 * facing); glow = 0.8; }
  if (k != 3) c += uRim * smoothstep(0.66, 0.72, 1.0 - facing) * 0.3;
  c = mix(c, vec3(1.0), vFlash * 0.85); gl_FragColor = vec4(c, max(glow, vFlash * 0.3));
}`;
const INK = 'uniform vec3 uInk; varying float vShow, vFlash; float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } void main() { if (vShow < 1.0 && hash2(floor(gl_FragCoord.xy / 2.0)) > vShow) discard; gl_FragColor = vec4(mix(uInk, vec3(1.0), vFlash * 0.8), 0.0); }';

const MAX = 52;
class Kind {
  constructor(key) {
    const k = this.k = KINDS[key], b = new RigBuilder(); k.build(b); const src = b.build(), g = this.g = new InstancedBufferGeometry(); g.index = src.index; for (const n in src.attributes) g.setAttribute(n, src.attributes[n]);
    for (const n of ['iA', 'iB', 'iC']) { const a = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(DynamicDrawUsage); g.setAttribute(n, a); }
    const pal = Array.from({ length: 16 }, () => new Color(1, 1, 1)); for (const n in PALETTE) pal[C[n]].copy(col(PALETTE[n])); const R = Math.PI / 180;
    this.u = { uPivot: { value: Array.from({ length: 7 }, (_, i) => new Vector4(...(k.pivots[i] || [0, 0, 0]), 0)) }, uMove: { value: new Vector4(k.swing * R, k.act * R, k.bob, k.float || 0) }, uSpan: { value: new Vector4(key === 'sat' ? 1 : 0, k.yaw * R, 0, 0) }, uPal: { value: pal }, uInk: { value: new Color('#12111a') }, uInkW: { value: 1.45 } };
    this.body = new Mesh(g, shader({ uniforms: this.u, vertexShader: VERT(false), fragmentShader: FRAG })); this.ink = new Mesh(g, shader({ uniforms: this.u, vertexShader: VERT(true), fragmentShader: INK, side: BackSide }));
    this.body.frustumCulled = this.ink.frustumCulled = false; this.body.renderOrder = 2; this.ink.renderOrder = 3; this.n = 0;
    g.instanceCount = 0;
  }
}

export class Crowd {
  constructor() { this.group = new Group(); this.kinds = {}; this.state = new Map(); this.stamp = 0; }
  kind(key) { let k = this.kinds[key]; if (!k) { k = this.kinds[key] = new Kind(key); this.group.add(k.body, k.ink); } return k; }
  /** Somebody was hit: a white flash and a squash. */
  hit(id) { const s = this.state.get(id); if (s) s.flash = 1; }
  update(agents, colors, dt) {
    this.stamp++; for (const k in this.kinds) this.kinds[k].n = 0;
    for (const a of agents) {
      if (!KINDS[a.type]) continue; const k = this.kind(a.type); if (k.n >= MAX) continue;
      let s = this.state.get(a.id); if (!s) { s = { phase: a.id * 1.7, flash: 0, face: a.face, born: 0, seen: 0, hp: a.hp, x: 0, y: 0 }; this.state.set(a.id, s); }
      const speed = Math.min(1.2, Math.abs(a.vx) / 4.5) * (a.state === 'fight' || a.state === 'idle' ? 0.25 : 1); s.seen = this.stamp; s.born += dt; s.phase += dt * (6 + 9 * speed) * (k.k.slow || 1); s.flash = Math.max(0, s.flash - dt * 7); s.face += (a.face - s.face) * ease(18, dt); s.x = a.rx; s.y = a.ry;
      if (a.hp < s.hp - 0.01) s.flash = 1; s.hp = a.hp;
      const i = k.n++ * 4, A = k.g.attributes.iA.array, Q = k.g.attributes.iB.array, D = k.g.attributes.iC.array, c = colors[a.team] || colors[0], act = a.act && a.act !== 'drop' ? clamp(a.actT / 0.34, 0, 1) : 0, face = s.face;
      A[i] = a.rx; A[i + 1] = a.ry; A[i + 2] = face; A[i + 3] = k.k.scale * Math.min(1, 0.3 + s.born * 4); Q[i] = s.phase; Q[i + 1] = act < 1 ? act : 0; Q[i + 2] = s.flash; Q[i + 3] = speed; D[i] = c.r; D[i + 1] = c.g; D[i + 2] = c.b; D[i + 3] = 1;
    }
    for (const key in this.kinds) { const k = this.kinds[key]; k.g.instanceCount = k.n; k.body.visible = k.ink.visible = k.n > 0; if (k.n) for (const n of ['iA', 'iB', 'iC']) { const t = k.g.attributes[n]; t.clearUpdateRanges(); t.addUpdateRange(0, k.n * 4); t.needsUpdate = true; } }
    if (this.stamp % 120 === 0) for (const [id, s] of this.state) if (this.stamp - s.seen > 60) this.state.delete(id);
  }
  dispose() { for (const k in this.kinds) { this.kinds[k].g.dispose(); this.kinds[k].body.material.dispose(); this.kinds[k].ink.material.dispose(); } this.kinds = {}; }
}
