// The backdrop everybody remembers: a sky whose centrepiece is a tilted ring of light on the horizon, growing every year and bending
// the clouds and stars around it, over a harbour that carries its reflection. One quad for the sky, one plane for the water.
import { BufferGeometry, Float32BufferAttribute, FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, Vector2, Vector4 } from './vendor/three.min.js';
import { G, LIGHT, RAD, clamp, rng, shader, smooth } from './gl.js';
import { cyl } from './geo.js';
import { ringPower, ringSize } from './themes.js';

/** Sky colour at a slope above (or below) the horizon, shared by the sky, the water and anything that fades into them. */
export const SKY = /* glsl */ `
uniform vec3 uZen, uMid, uLow, uGlow, uSea;
uniform vec4 uRing, uSun;
uniform float uStars, uCloud;
uniform sampler2D uNoise;
vec3 skyAt(float h) {
  vec3 c = mix(uLow, uMid, smoothstep(0.0, 0.19, h));
  c = mix(c, uZen, smoothstep(0.14, 0.5, h));
  return mix(c, uGlow, exp(-max(h, 0.0) * 24.0) * 0.6);
}
`;

const RING = /* glsl */ `
// Light held in a disc around something dark, seen almost edge-on: the near side crosses in front, the far side is bent up and over.
// p is measured in radii of the dark centre. Returns premultiplied colour, and in glow how much of it shines.
vec3 heat(float u) {
  vec3 c = mix(vec3(1.0, 0.93, 0.74), vec3(1.0, 0.74, 0.36), smoothstep(0.0, 0.24, u));
  c = mix(c, vec3(1.0, 0.45, 0.16), smoothstep(0.25, 0.58, u));
  return mix(c, vec3(0.72, 0.18, 0.42), smoothstep(0.6, 1.0, u));
}
float grooves(float a, float re, float speed) {
  float n = texture2D(uNoise, vec2(a / 6.2832 + uTime * speed / (0.7 + re), re * 0.42)).g;
  float n2 = texture2D(uNoise, vec2(a / 6.2832 * 2.0 - uTime * speed * 0.6 / (0.7 + re), re * 1.9)).b;
  return n * 0.65 + n2 * 0.35;
}
vec4 disc(vec2 p, float px, out float glow) {
  p = mat2(0.974, 0.225, -0.225, 0.974) * p;
  float r = length(p), a = atan(p.y, p.x);
  vec4 o = vec4(0.0); glow = 0.0;
  float beam = 1.0 - 0.34 * p.x / max(r, 0.4);                                // the side turning towards us is brighter
  float shadow = 1.0 - smoothstep(1.0 - px, 1.0 + px, r);
  o = vec4(vec3(0.030, 0.018, 0.055) * shadow, shadow);
  float over = smoothstep(-0.75, 0.45, p.y / max(r, 0.001)), rim = mix(1.12, 1.92, over), u = (r - 1.0) / (rim - 1.0);
  if (u > -0.1 && u < 1.0) {
    float g = grooves(a, 1.0 + u * 1.3, 0.05), step6 = (floor((u + (g - 0.5) * 0.35) * 6.0) + 0.5) / 6.0;
    float cut = smoothstep(0.30, 0.36, g + (1.0 - u) * 0.42) * smoothstep(1.0, 1.0 - px * 1.5 - 0.02, u) * smoothstep(1.0 - px, 1.0 + px, r);
    vec3 c = heat(clamp(step6, 0.0, 1.0)) * beam;
    o = mix(o, vec4(c, 1.0), cut * (1.0 - 0.45 * u)); glow = cut * (1.0 - u) * 0.8;
  }
  float edge = smoothstep(0.075 + px, 0.0, abs(r - 1.035));
  o = mix(o, vec4(1.0, 0.95, 0.80, 1.0), edge * 0.95); glow = max(glow, edge * 0.8);
  float re = length(vec2(p.x, p.y * 8.5)), v = (re - 1.16) / 1.95;             // the disc's own plane, tipped seven degrees
  float back = p.y < 0.0 ? 1.0 : max(smoothstep(0.05, 0.0, p.y), smoothstep(rim - 0.05, rim + 0.65, r));  // its far half hides behind the light bent over it
  if (v > 0.0 && v < 1.0 && back > 0.0) {
    float g = grooves(a * 1.0 + 1.0, re, 0.09), step7 = (floor((v + (g - 0.5) * 0.3) * 7.0) + 0.5) / 7.0;
    float cut = smoothstep(0.26, 0.33, g + (1.0 - v) * 0.5) * smoothstep(1.0, 0.94, v) * smoothstep(0.0, 0.03, v) * back;
    vec3 c = heat(clamp(step7, 0.0, 1.0)) * (beam * 1.06);
    o = mix(o, vec4(min(c, vec3(1.0)), 1.0), cut * (1.0 - 0.55 * v * v)); glow = max(glow, cut * (1.0 - v) * 0.95);
  }
  return o;
}
`;

const SKY_FRAG = /* glsl */ `
${LIGHT}
${SKY}
${RING}
uniform float uDetail, uSolar;
varying vec3 vD;
// Clouds as a printer would draw them: long bars with round ends, stacked into banks.
float bars(vec2 q, float rowH, float seed, float cover, float px) {
  float v = q.y / rowH, row = floor(v), h = hash1(row * 17.31 + seed), cell = mix(0.34, 0.86, fract(h * 7.13));
  float x = q.x + uTime * mix(0.0012, 0.0042, h) + h * 9.0, id = floor(x / cell), k = hash2(vec2(id + 3.0, row) + seed), len = cell * 0.5 * smoothstep(1.0 - cover, 1.15 - cover * 0.4, k);
  float r = rowH * 0.5, d = length(vec2(max(abs((fract(x / cell) - 0.5) * cell) - (len - r), 0.0), (fract(v) - 0.5) * rowH)) - r;
  return k > 1.0 - cover && len > r ? smoothstep(px, -px, d) : 0.0;
}
float star(vec2 q, float n, float seed) {
  vec2 g = q * n, id = floor(g), f = fract(g) - 0.5; float h = hash2(id + seed);
  vec2 o = (vec2(hash2(id + 7.7 + seed), hash2(id + 3.1 + seed)) - 0.5) * 0.7;
  return step(0.9, h) * smoothstep(0.09, 0.02, length(f - o)) * (0.55 + 0.45 * sin(uTime * (1.0 + h * 2.0) + h * 90.0)) * (h - 0.9) * 10.0;
}
void main() {
  vec3 d = normalize(vD);
  vec2 q = d.xy / max(0.02, -d.z);
  float R = uRing.z, px = fwidth(q.y);
  vec2 p = (q - uRing.xy) / R; float r = length(p);
  float pull = R * 1.15 / max(r, 0.55) * smoothstep(9.0, 2.0, r);              // how far light is bent towards the ring here
  vec2 b = q - p / max(r, 0.001) * pull;
  vec3 c = skyAt(b.y); float glow = 0.0;
  if (uStars > 0.01 && q.y > 0.0) c += (star(b, 26.0, 1.0) + star(b, 58.0, 5.0) * 0.6) * uStars * smoothstep(0.02, 0.22, q.y) * vec3(1.0, 0.95, 0.9);
  c = mix(c, uGlow, 0.42 * uRing.w * exp(-r * 0.62) * (1.0 - 0.35 * uNight));    // the air around it catches the light
  if (uSolar > 0.0) {
    vec2 s = q - uSun.xy; float l = length(s) / uSun.z;
    c = mix(c, vec3(1.0, 0.98, 0.9), uSolar * (0.28 * exp(-l * 0.42) + 0.10 * smoothstep(3.2, 3.15, l) + 0.10 * smoothstep(2.1, 2.05, l)));
    float body = smoothstep(1.0 + px / uSun.z, 1.0 - px / uSun.z, l); c = mix(c, vec3(1.0, 0.985, 0.9), body * uSolar); glow = body * uSolar;
  }
  if (uDetail > 0.0 && uCloud > 0.0 && q.y > -0.02) {
    float fade = smoothstep(0.0, 0.05, b.y) * smoothstep(0.62, 0.3, b.y);
    float far = 0.0, near = 0.0;
    if (b.y < 0.16) far = max(bars(b, 0.0105, 11.0, uCloud * 0.62, px), bars(b + 0.004, 0.0105, 4.0, uCloud * 0.4, px)) * smoothstep(0.16, 0.05, b.y);
    if (b.y > 0.08) near = max(bars(b, 0.0175, 2.0, uCloud * 0.46, px), bars(b + vec2(0.3, 0.006), 0.0175, 8.0, uCloud * 0.3, px)) * smoothstep(0.08, 0.17, b.y);
    vec3 lit = mix(uGlow, vec3(1.0), 0.28), dim = mix(uMid, uLow, 0.65);
    c = mix(c, mix(dim, lit, 0.66 * smoothstep(0.2, 0.0, b.y) + 0.18), far * fade * 0.6);
    c = mix(c, mix(dim, lit, 0.42 * smoothstep(0.42, 0.1, b.y)), near * fade * 0.34);
  }
  float g; vec4 o = disc(p, px / R, g);
  float show = uRing.w * smoothstep(-0.03 - px, 0.0, q.y + 0.03);
  c = mix(c, o.rgb / max(o.a, 0.001), o.a * show); glow = max(glow * (1.0 - o.a), g * show * 0.85);
  gl_FragColor = vec4(c, glow);
}`;

const SKY_VERT = /* glsl */ `
uniform vec2 uLens;
varying vec3 vD;
void main() { vD = transpose(mat3(viewMatrix)) * vec3(position.xy * uLens, -1.0); gl_Position = vec4(position.xy, 1.0, 1.0); }`;

const SEA_FRAG = /* glsl */ `
${LIGHT}
${SKY}
uniform float uDetail;
varying vec3 vW;
void main() {
  vec3 v = vW - cameraPosition; float dist = length(v); vec2 q = vec2(v.x, -v.y) / max(0.02, -v.z);   // the slope this ray would have if it bounced
  float far = smoothstep(60.0, 420.0, dist);
  float n = texture2D(uNoise, vW.xz * vec2(0.0052, 0.021) + uTime * vec2(0.0021, 0.0062)).g, n2 = texture2D(uNoise, vW.xz * vec2(0.013, 0.085) - uTime * vec2(0.0036, -0.013)).b;
  float wob = (n - 0.5) * 0.16 + (n2 - 0.5) * 0.08;
  vec3 c = mix(uSea, skyAt(max(q.y + wob * 0.6, 0.0)), 0.34 + 0.5 * smoothstep(0.34, 0.0, q.y));
  float dash = step(0.63, n2 * 0.75 + n * 0.25);
  c = mix(c, skyAt(0.03), dash * 0.3 * smoothstep(0.42, 0.02, q.y));
  float w = min(uRing.z, 0.052) * (1.4 + q.y * 4.2), x = abs(q.x - uRing.x + wob * min(uRing.z, 0.05) * 2.4) / w;                 // the ring's road of light
  float road = smoothstep(1.35, 0.0, x) * uRing.w, lit = smoothstep(0.80 - road * 0.42, 0.84 - road * 0.42, n2 * 0.72 + n * 0.28) * smoothstep(0.0, 0.12, road);
  c = mix(c, mix(uGlow, vec3(1.0, 0.86, 0.6), 0.35), lit * (0.25 + 0.4 * road) * (0.55 + 0.45 * smoothstep(0.02, 0.16, q.y)));
  c = mix(c, skyAt(0.0), far * far * 0.92);
  gl_FragColor = vec4(c, lit * road * 0.2);
}`;

const HEX_VERT = /* glsl */ `
attribute vec3 iDir; attribute vec2 iWhen;
uniform float uYear, uTime; uniform vec4 uAt;
varying vec3 vN, vW; varying vec2 vP; varying float vOn;
void main() {
  float in_ = smoothstep(iWhen.x, iWhen.x + 0.45, uYear); vOn = in_;
  vec3 z = iDir, x = normalize(cross(vec3(0.12, 1.0, 0.05), z)), y = cross(z, x);
  float far = uAt.w * (1.0 + (1.0 - in_) * (2.4 + iWhen.y * 3.0));
  float s = uAt.w * 0.172 * smoothstep(0.0, 0.3, in_);
  vec3 p = position.x * x + position.z * y; vP = position.xz;
  vec3 w = uAt.xyz + z * far + (p + z * position.y) * s;
  vN = z; vW = w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
}`;
const HEX_FRAG = /* glsl */ `
uniform vec4 uAt; uniform vec3 uGlow, uZen; uniform float uTime;
varying vec3 vN, vW; varying vec2 vP; varying float vOn;
void main() {
  if (vOn < 0.02) discard;
  float edge = smoothstep(0.86, 0.93, max(abs(vP.x) * 0.866 + abs(vP.y) * 0.5, abs(vP.y))), front = step(0.0, vN.z);
  vec3 c = mix(mix(uZen, vec3(0.05, 0.05, 0.12), 0.65), vec3(1.0, 0.82, 0.42), front > 0.5 ? edge * 0.95 : 0.85);
  c += vec3(0.5, 0.38, 0.2) * smoothstep(0.93, 1.0, sin(uTime * 0.7 + vN.x * 9.0 + vN.y * 7.0)) * front;
  gl_FragColor = vec4(c, front > 0.5 ? edge * 0.5 : 0.7);
}`;

/** The sky, the sun with its panels, and (in the city) the harbour. */
export class Sky {
  constructor({ sea = null, sun = true, water = null, lift = 0 } = {}) {
    this.u = { uLens: { value: new Vector2(1, 1) }, uDetail: { value: 1 }, uSolar: { value: 0 } }; this.lift = lift;
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.dome = new Mesh(g, shader({ uniforms: this.u, vertexShader: water ? 'varying vec2 vP; void main() { vP = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }' : SKY_VERT, fragmentShader: water || SKY_FRAG, depthWrite: false }));
    this.dome.frustumCulled = false; this.dome.renderOrder = 10;                 // after the solid things, so hidden sky costs nothing
    this.parts = [this.dome]; this.solar = sun;
    if (sea != null) {
      const p = new PlaneGeometry(2200, 900); p.rotateX(-Math.PI / 2); p.translate(0, sea, -420);
      this.sea = new Mesh(p, shader({ uniforms: this.u, vertexShader: 'varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }', fragmentShader: SEA_FRAG }));
      this.sea.frustumCulled = false; this.sea.renderOrder = 9; this.parts.push(this.sea);
    }
    if (sun) this.parts.push(this.swarm());
  }

  /** The panels that close around the sun from 2036: hexagons on a sphere, each with its own arrival date. */
  swarm() {
    const n = 170, dir = new Float32Array(n * 3), when = new Float32Array(n * 2), r = rng(41), gold = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 2, k = Math.sqrt(1 - y * y), a = i * gold;
      dir.set([Math.cos(a) * k, y, Math.sin(a) * k], i * 3);
      when.set([2036.2 + 4.2 * clamp((y * 0.5 + 0.5) * 0.7 + r() * 0.42, 0, 1), r()], i * 2);
    }
    const hex = cyl(1, 1, 0.08, 6), g = new InstancedBufferGeometry(); g.index = hex.index; g.attributes = hex.attributes; g.instanceCount = n;
    g.setAttribute('iDir', new InstancedBufferAttribute(dir, 3)); g.setAttribute('iWhen', new InstancedBufferAttribute(when, 2));
    this.hexU = { uAt: { value: new Vector4() } };
    this.hex = new Mesh(g, shader({ uniforms: this.hexU, vertexShader: HEX_VERT, fragmentShader: HEX_FRAG, side: FrontSide }));
    this.hex.frustumCulled = false; this.hex.renderOrder = 11; this.hex.material.depthWrite = false; this.hex.visible = false;
    return this.hex;
  }

  /** Aim everything for this camera and year. */
  update(cam, year) {
    const t = Math.tan(cam.fov * RAD / 2), R = ringSize(year), D = 900, c = cam.position;
    this.u.uLens.value.set(t * cam.aspect, t);
    G.uRing.value.set(-c.x / D, 0.012 + R * (0.62 + 0.5 * smooth(2028, 2041, year)) + this.lift, R, ringPower(year));
    if (this.solar) {
      const up = smooth(2029.6, 2032, year), S = 0.019 + 0.006 * smooth(2036, 2041, year);
      G.uSun.value.set(-0.29, 0.02 + 0.15 * up, S, 1); this.u.uSolar.value = up;
      this.hex.visible = year > 2036.1;
      const z = 700; this.hexU.uAt.value.set(c.x + G.uSun.value.x * z, c.y + G.uSun.value.y * z, c.z - z, S * z * 1.7);
    }
  }
  dispose() { for (const m of this.parts) { m.geometry.dispose(); m.material.dispose(); } }
}
