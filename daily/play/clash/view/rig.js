// The hero rig: many small solids merged into one mesh, each part riding one bone, drawn in two calls (body, ink outline).
// Bones are 3x4 matrices in a uniform array, so posing a hero costs no geometry work and copies are just more matrices.
import { BufferGeometry, Float32BufferAttribute, Int8BufferAttribute, Uint8BufferAttribute, Uint16BufferAttribute, Matrix4, Euler, Quaternion, Vector3, Vector4, BackSide, FrontSide, Mesh, Color } from './vendor/three.min.js';
import { G, LIGHT, OVER, shader } from './gl.js';

/** Bone numbers. Limbs hang down -y from their joint; a chain is a run of bones for a scarf, hair or a tail. */
export const B = { ROOT: 0, HIPS: 1, CHEST: 2, HEAD: 3, ARM_L: 4, FORE_L: 5, HAND_L: 6, ARM_R: 7, FORE_R: 8, HAND_R: 9, LEG_L: 10, SHIN_L: 11, FOOT_L: 12,
  LEG_R: 13, SHIN_R: 14, FOOT_R: 15, WEP: 16, WEP2: 17, SCARF: 18, X: 24 };
export const BONES = 48;
/** Palette slots. */
export const C = { MAIN: 0, SECOND: 1, DARK: 2, LIGHT: 3, METAL: 4, TEAM: 5, TEAMDARK: 6, GLOW: 7, A: 8, B: 9, SKIN: 10, BLACK: 11, WHITE: 12, HOT: 13 };
/** Surface kinds. */
export const M = { MATTE: 0, ENAMEL: 1, METAL: 2, GLOW: 3, HOLO: 4, FACE: 5, GLASS: 6, HAZARD: 7, SOLAR: 8, CLOTH: 9, SKIN: 11, PANEL: 12, DECK: 13, RACK: 14, DISC: 15 };

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), p3 = new Vector3(), s3 = new Vector3(), v = new Vector3(), n3 = new Vector3();

export class RigBuilder {
  constructor() { this.pos = []; this.nor = []; this.smo = []; this.bon = []; this.mat = []; this.uvs = []; this.idx = []; }

  /** Add a part. at/turn (degrees)/scale place it in its bone's space; opts: ink (outline width 0-1), ao (0-1 shade at the bottom). */
  add(bone, geo, slot, kind = M.MATTE, at = [0, 0, 0], turn = null, scale = null, opts = {}) {
    e.set(...(turn || [0, 0, 0]).map(d => d * Math.PI / 180), 'YXZ');
    const s = scale == null ? [1, 1, 1] : typeof scale === 'number' ? [scale, scale, scale] : scale;
    m4.compose(p3.set(...at), q.setFromEuler(e), s3.set(...s));
    const base = this.pos.length / 3, P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, count = P.count;
    const flip = m4.determinant() < 0, nm = m4.clone().invert().transpose();
    const sums = new Map(), keys = new Array(count);
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m4);
      n3.fromBufferAttribute(N, i).transformDirection(nm);
      this.pos.push(v.x, v.y, v.z);
      this.nor.push(n3.x, n3.y, n3.z);
      const k = keys[i] = `${Math.round(v.x * 2000)},${Math.round(v.y * 2000)},${Math.round(v.z * 2000)}`;
      const sum = sums.get(k) || [0, 0, 0];
      sum[0] += n3.x; sum[1] += n3.y; sum[2] += n3.z; sums.set(k, sum);
      let a = bone, b = bone, w = 0;
      if (opts.chain) { // position along a chain picks the two nearest bones
        const u = Math.min(opts.chain.n - 0.001, Math.max(0, -v.y / opts.chain.len)), k0 = Math.floor(u - 0.5);
        a = bone + Math.max(0, k0); b = bone + Math.min(opts.chain.n - 1, k0 + 1); w = Math.min(1, Math.max(0, u - 0.5 - k0));
      }
      this.bon.push(a, b, Math.round(w * 255), Math.round((opts.ink ?? 1) * 255));
      this.mat.push(slot, kind, 0, 0);
      if (U && (kind === M.FACE || kind === M.DISC || kind === M.SOLAR || kind === M.CLOTH)) this.uvs.push(U.getX(i), U.getY(i)); else this.uvs.push(0, 0);
    }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < count; i++) { const y = this.pos[(base + i) * 3 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    for (let i = 0; i < count; i++) {
      const sum = sums.get(keys[i]), l = Math.hypot(...sum) || 1;
      this.smo.push(sum[0] / l, sum[1] / l, sum[2] / l);
      const y = (this.pos[(base + i) * 3 + 1] - lo) / Math.max(1e-4, hi - lo);
      this.mat[(base + i) * 4 + 2] = Math.round(255 * (1 - (opts.ao ?? 0.16) * (1 - y)));
    }
    const src = geo.index;
    const tri = src ? src.count : count;
    for (let i = 0; i < tri; i += 3) {
      const a = src ? src.getX(i) : i, b = src ? src.getX(i + 1) : i + 1, c = src ? src.getX(i + 2) : i + 2;
      if (flip) this.idx.push(base + a, base + c, base + b); else this.idx.push(base + a, base + b, base + c);
    }
    geo.dispose();
    return this;
  }

  /** The same part on both sides: x is mirrored for the right-hand bone. */
  pair(boneL, boneR, make, slot, kind, at = [0, 0, 0], turn = null, scale = null, opts) {
    this.add(boneL, make(), slot, kind, at, turn, scale, opts);
    const s = scale == null ? [1, 1, 1] : typeof scale === 'number' ? [scale, scale, scale] : scale;
    turn = turn || [0, 0, 0];
    return this.add(boneR, make(), slot, kind, [-at[0], at[1], at[2]], [turn[0], -turn[1], -turn[2]], [-s[0], s[1], s[2]], opts);
  }

  build() {
    const g = new BufferGeometry(), i8 = a => Int8Array.from(a, x => Math.round(Math.max(-1, Math.min(1, x)) * 127));
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Int8BufferAttribute(i8(this.nor), 3, true));
    g.setAttribute('aS', new Int8BufferAttribute(i8(this.smo), 3, true));
    g.setAttribute('aB', new Uint8BufferAttribute(this.bon, 4));
    g.setAttribute('aM', new Uint8BufferAttribute(this.mat, 4));
    g.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    g.setIndex(new Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

const SKIN = /* glsl */ `
uniform vec4 uBones[${BONES * 3}];
attribute vec4 aB, aM;
attribute vec3 aS;
vec4 R0, R1, R2;
void pose() {
  int a = int(aB.x + 0.5) * 3, b = int(aB.y + 0.5) * 3; float w = aB.z / 255.0;
  R0 = mix(uBones[a], uBones[b], w); R1 = mix(uBones[a + 1], uBones[b + 1], w); R2 = mix(uBones[a + 2], uBones[b + 2], w);
}
vec3 at(vec3 p) { vec4 q = vec4(p, 1.0); return vec3(dot(R0, q), dot(R1, q), dot(R2, q)); }
vec3 dir(vec3 n) { return vec3(dot(R0.xyz, n), dot(R1.xyz, n), dot(R2.xyz, n)); }
`;

const BODY_VERT = /* glsl */ `
${SKIN}
uniform vec3 uPal[16];
uniform float uGlitch, uTime;
varying vec3 vN, vW, vC, vO;
varying vec2 vUv;
flat varying float vKind;
varying float vAo;
void main() {
  pose();
  vec3 w = at(position);
  if (uGlitch > 0.0) w.x += (step(0.72, fract(sin(floor(w.y * 9.0) + floor(uTime * 22.0) * 1.7) * 43.7)) - 0.5) * uGlitch;
  vN = normalize(dir(normal)); vW = w; vO = position; vUv = uv;
  vC = uPal[int(aM.x + 0.5)]; vKind = aM.y; vAo = aM.z / 255.0;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;

const BODY_FRAG = /* glsl */ `
${LIGHT}
uniform vec3 uPal[16];
uniform sampler2D uFace;
uniform vec4 uCell, uFlash, uTone;
uniform float uFaceGlow, uFade, uGlowMul, uTilt, uRise, uCut;
uniform sampler2D uNoise;
varying vec3 vN, vW, vC, vO;
varying vec2 vUv;
flat varying float vKind;
varying float vAo;
void main() {
  int k = int(vKind + 0.5);
  vec3 n = normalize(vN), eye = normalize(cameraPosition - vW), base = vC;
  float glow = 0.0, facing = clamp(dot(n, eye), 0.0, 1.0);
  if (uFade < 1.0 && hash2(floor(gl_FragCoord.xy / 2.0)) > uFade) discard;
  if (vW.y > uCut + texture2D(uNoise, vec2(vW.x * 0.11, vW.z * 0.11)).b * 1.4) discard;           // a ruin: only the stump is left
  if (vW.y > uRise) {                                                                             // not built yet: a blueprint
    vec2 g = abs(fract(vO.xy * 1.6 + vO.z) - 0.5);
    if (max(g.x, g.y) < 0.45 && vW.y > uRise + 0.14) discard;
    gl_FragColor = vec4(mix(uPal[5], vec3(1.0), vW.y > uRise + 0.14 ? 0.15 : 0.6), 0.55); return;
  }
  if (k == 7) base = mix(base, uPal[2], step(0.5, fract((vO.y - vO.x) * 4.2 + 0.1)));
  if (k == 8) {
    vec2 g = abs(fract(vUv * vec2(4.0, 6.0)) - 0.5);
    base = mix(base, uPal[4], step(0.43, max(g.x, g.y)));
    base += vec3(0.10, 0.16, 0.26) * smoothstep(0.45, 0.5, fract(vUv.x * 0.7 + vUv.y * 0.5 + uTilt));
  }
  vec3 c = toon(base * mix(0.82, 1.0, vAo), n);
  vec3 h = normalize(uKey + eye); float spec = dot(n, h);
  if (k == 1) c += vec3(0.42) * smoothstep(0.955, 0.965, spec) + base * 0.12 * smoothstep(0.8, 0.82, spec);
  else if (k == 2) { float b = dot(n, normalize(vec3(-0.3, 0.9, 0.35))); c = mix(c * 0.86, base * 1.32 + 0.08, smoothstep(0.72, 0.76, b) * (1.0 - smoothstep(0.9, 0.94, b))); c += 0.35 * smoothstep(0.96, 0.97, spec); }
  else if (k == 3) { c = mix(base, vec3(1.0), 0.35 * facing); glow = uGlowMul; }
  else if (k == 4) {
    float line = step(0.55, fract(vW.y * 11.0 - uTime * 1.6)), edge = 1.0 - facing;
    c = mix(c, uPal[7], line * 0.2 + smoothstep(0.45, 0.8, edge) * 0.75); glow = (line * 0.12 + smoothstep(0.5, 0.85, edge) * 0.55) * uGlowMul;
  }
  else if (k == 5) {
    vec2 uv = uCell.xy + clamp(vUv, 0.01, 0.99) * uCell.zw; vec4 t = texture2D(uFace, uv);
    c = mix(c, t.rgb / max(t.a, 0.001), t.a); glow = t.a * uFaceGlow;
  }
  else if (k == 6) { c = mix(c * 0.8, vec3(1.0), 0.55 * smoothstep(0.93, 0.95, spec) + 0.22 * step(0.72, fract(vO.x * 1.4 + vO.y * 1.4 + 0.2))); }
  else if (k == 9) c *= 0.93 + 0.07 * step(0.5, fract(vO.y * 7.0));
  else if (k == 12) { vec2 g = abs(fract(vec2(vO.x / 4.0, vO.y / 2.6)) - 0.5); c *= 1.0 - 0.28 * step(0.488, max(g.x, g.y)); c += 0.035 * step(0.5, fract(floor(vO.x / 4.0) * 0.37 + floor(vO.y / 2.6) * 0.53)); }
  else if (k == 13) { float j = abs(fract(vO.x / 4.0) - 0.5); c *= 1.0 - 0.22 * step(0.485, j); if (n.y > 0.7) c *= 0.93 + 0.07 * step(0.0, vO.z + 2.6); }
  else if (k == 14) {
    vec2 g = vec2((vO.x + vO.z) * 5.0, vO.y * 6.0), id = floor(g), f = fract(g);
    float on = step(0.45, hash2(id + floor(uTime * (1.5 + hash1(id.x) * 5.0)) * 0.13)) * step(0.18, f.x) * step(f.x, 0.82) * step(0.3, f.y) * step(f.y, 0.62) * step(n.y, 0.6);
    c = mix(c * 0.7, uPal[7], on * min(1.0, uGlowMul)); glow = on * 0.7 * uGlowMul;
  }
  else if (k == 15) {                                                                             // a small accretion disc of its own
    vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x), g = texture2D(uNoise, vec2(a / 6.2832 + uTime * 0.25 / (0.4 + r), r * 0.6)).g;
    if (r > 1.0 || r < 0.42 || g + (1.0 - r) * 0.5 < 0.36) discard;
    c = mix(vec3(1.0, 0.95, 0.78), uPal[7], smoothstep(0.42, 0.8, r + (g - 0.5) * 0.3)); glow = (1.05 - r) * uGlowMul;
  }
  if (k != 3 && k != 5 && k != 15 && k != 13) { // light from the horizon behind catches the edges
    float edge = 1.0 - facing;
    c += uRim * smoothstep(0.66, 0.72, edge) * smoothstep(-0.25, 0.35, n.y * 0.6 + n.x * uRimX + 0.25) * 0.5;
  }
  if (uTone.x > 0.0) { float l = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(c, mix(vec3(0.2, 0.42, 0.62), vec3(0.86, 0.97, 1.0), l) + 0.25 * step(0.93, hash2(floor(vO.xy * 14.0) + vO.z)), uTone.x); }
  if (uTone.y > 0.0) c = mix(c, vec3(1.0, 0.45, 0.1), uTone.y * (0.35 + 0.25 * sin(uTime * 19.0 + vO.y * 9.0)));
  if (uTone.z > 0.0) c = mix(c, c * vec3(0.62, 1.05, 0.5) + vec3(0.02, 0.1, 0.0), uTone.z);
  if (uTone.w > 0.0) { c = mix(c, mix(vec3(0.7, 0.42, 0.06), vec3(1.0, 0.93, 0.55), smoothstep(0.25, 0.6, dot(c, vec3(0.34)))), uTone.w * 0.8); glow = max(glow, uTone.w * 0.25); }
  c = mix(c, uFlash.rgb, uFlash.a); glow = max(glow, uFlash.a * 0.3);
  gl_FragColor = vec4(c, glow);
}`;

const INK_VERT = /* glsl */ `
${SKIN}
uniform vec2 uRes;
uniform float uPx, uInkW, uGlitch, uTime;
varying vec3 vW;
void main() {
  pose();
  vec3 w = at(position); vW = w;
  if (uGlitch > 0.0) w.x += (step(0.72, fract(sin(floor(w.y * 9.0) + floor(uTime * 22.0) * 1.7) * 43.7)) - 0.5) * uGlitch;
  vec4 p = projectionMatrix * viewMatrix * vec4(w, 1.0);
  vec2 d = (projectionMatrix * vec4(mat3(viewMatrix) * normalize(dir(aS)), 0.0)).xy * uRes;
  float l = length(d);
  p.xy += (l > 1e-5 ? d / l : vec2(0.0)) * uInkW * uPx * (aB.w / 255.0) * 2.0 / uRes * p.w;
  p.z += 0.00004 * p.w;
  if (uInkW > 0.0 && aB.w == 0.0) p = vec4(2.0, 2.0, 2.0, 1.0);   // no outline: leave it out, or a cut-out shape gets its whole square inked behind it
  gl_Position = p;
}`;
const INK_FRAG = /* glsl */ `
uniform vec3 uInk; uniform vec4 uFlash; uniform float uFade, uRise, uCut;
varying vec3 vW;
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  if (vW.y > min(uRise, uCut) || (uFade < 1.0 && hash2(floor(gl_FragCoord.xy / 2.0)) > uFade)) discard;
  gl_FragColor = vec4(mix(uInk, uFlash.rgb, uFlash.a * 0.85), 0.0);
}`;

const GHOST_FRAG = /* glsl */ `
uniform vec3 uInk; uniform float uFade, uTime;
varying vec3 vW;
void main() {
  float line = step(0.4, fract(vW.y * 9.0 - uTime * 3.0));
  gl_FragColor = vec4(uInk, 1.0) * uFade * (0.45 + 0.55 * line);
}`;

/** One drawn character: a body, an outline and (for echoes) ghosts, all sharing a geometry and their own bones. */
export class RigView {
  constructor(geometry, faces) {
    this.bones = new Float32Array(BONES * 12);
    const pal = Array.from({ length: 16 }, () => new Color(1, 1, 1));
    this.u = {
      uBones: { value: this.bones }, uPal: { value: pal }, uFace: { value: faces }, uCell: { value: new Vector4(0, 0, 1, 1) }, uFlash: { value: new Vector4(1, 1, 1, 0) },
      uTone: { value: new Vector4(0, 0, 0, 0) }, uFaceGlow: { value: 0 }, uFade: { value: 1 }, uGlowMul: { value: 1 }, uTilt: { value: 0 }, uGlitch: { value: 0 },
      uRise: { value: 999 }, uCut: { value: 999 }, uInk: { value: new Color(0.04, 0.04, 0.05) }, uInkW: { value: 1.7 },
    };
    this.body = new Mesh(geometry, shader({ uniforms: this.u, vertexShader: BODY_VERT, fragmentShader: BODY_FRAG }));
    this.ink = new Mesh(geometry, shader({ uniforms: this.u, vertexShader: INK_VERT, fragmentShader: INK_FRAG, side: BackSide }));
    this.body.frustumCulled = this.ink.frustumCulled = false;
    this.body.add(this.ink);
    this.body.renderOrder = 2; this.ink.renderOrder = 3;
  }
  get pal() { return this.u.uPal.value; }
  /** Mirrored characters turn their triangles inside out; a negative scale tells the renderer to flip them back. */
  mirror(m) { const s = m ? -1 : 1; if (this.body.scale.x !== s) this.body.scale.x = s; }
  dispose() { this.body.material.dispose(); this.ink.material.dispose(); }
}

/** A see-through echo of a rig: afterimages, copies in a stampede. */
export function ghostMesh(geometry) {
  const u = { uBones: { value: new Float32Array(BONES * 12) }, uInk: { value: new Color(1, 1, 1) }, uFade: { value: 0.5 }, uInkW: { value: 0 }, uGlitch: { value: 0 } };
  const mesh = new Mesh(geometry, shader({ uniforms: u, vertexShader: INK_VERT, fragmentShader: GHOST_FRAG, side: FrontSide, ...OVER }));
  mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.u = u;
  return mesh;
}
export { G };
