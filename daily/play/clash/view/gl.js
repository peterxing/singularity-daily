// Shared rendering toolkit: the uniforms every material reads, the cel-shading chunks and small colour helpers.
// Colours are kept in display space from end to end (no tone mapping), so a hex value in data.js is the colour you see. The
// scene's alpha channel carries "how much does this glow", which the one bloom pass reads: only light sources bloom.
import {
  ColorManagement, Color, CustomBlending, AddEquation, OneFactor, ZeroFactor, OneMinusSrcAlphaFactor, ConstantAlphaFactor, ShaderMaterial, Vector2, Vector3, Vector4,
  DataTexture, RGBAFormat, UnsignedByteType, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter,
} from './vendor/three.min.js';

ColorManagement.enabled = false;

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Frame-rate independent approach: how far to move towards a target in dt at the given rate. */
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const TAU = Math.PI * 2;
export const RAD = Math.PI / 180;

/** Small seeded generator, so scenery is the same every time. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const col = hex => new Color(hex);
/** Mix two colours into a new one. */
export const mix = (a, b, t) => new Color(a).lerp(new Color(b), t);

/** Uniforms shared by reference with every material. */
export const G = {
  uTime: { value: 0 },
  uYear: { value: 2026.92 },
  uKey: { value: new Vector3(-0.42, 0.72, 0.55).normalize() },
  uKeyCol: { value: new Color(1, 1, 1) },
  uShade: { value: new Color(0.5, 0.45, 0.7) },
  uRim: { value: new Color(1, 0.8, 0.6) },
  uRimX: { value: 0 },
  uFogA: { value: new Color(0.9, 0.6, 0.5) },
  uFogB: { value: new Color(0.3, 0.2, 0.4) },
  uFogK: { value: 0.006 },
  uNight: { value: 1 },
  uRes: { value: new Vector2(1440, 900) },
  uPx: { value: 1 },
  uAmbient: { value: 1 },
  uZen: { value: new Color(0.1, 0.08, 0.27) },
  uMid: { value: new Color(0.36, 0.19, 0.5) },
  uLow: { value: new Color(0.8, 0.35, 0.49) },
  uGlow: { value: new Color(1, 0.62, 0.42) },
  uSea: { value: new Color(0.14, 0.1, 0.3) },
  uRing: { value: new Vector4(0, 0.05, 0.02, 0.4) }, // the ring in the sky: centre (as slopes from the camera), radius, strength
  uSun: { value: new Vector4(0.3, 0.2, 0.02, 0) },
  uStars: { value: 0 },
  uCloud: { value: 0.5 },
  uNoise: { value: null },
};

/** A small tiling texture of soft noise at four scales, shared by clouds, water, smoke and the ring. */
export function noiseTexture(size = 256) {
  const r = rng(7), data = new Uint8Array(size * size * 4);
  const layer = cells => {
    const g = Float32Array.from({ length: cells * cells }, r);
    return (x, y) => {
      const u = x * cells, v = y * cells, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b);
      const at = (m, n) => g[(n % cells) * cells + (m % cells)];
      return lerp(lerp(at(i, j), at(i + 1, j), s), lerp(at(i, j + 1), at(i + 1, j + 1), s), t);
    };
  };
  const sets = [3, 6, 12, 24].map(c => [layer(c), layer(c * 2), layer(c * 4), layer(c * 8)].filter((_, i) => c * 2 ** i <= size));
  for (let y = 0, k = 0; y < size; y++) for (let x = 0; x < size; x++) for (const set of sets) {
    let n = 0, w = 0.5, sum = 0;
    for (const f of set) { n += f(x / size, y / size) * w; sum += w; w *= 0.5; }
    data[k++] = clamp((n / sum - 0.5) * 1.5 + 0.5, 0, 1) * 255;
  }
  const t = new DataTexture(data, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

export const LIGHT = /* glsl */ `
uniform vec3 uKey, uKeyCol, uShade, uRim, uFogA, uFogB;
uniform float uTime, uYear, uFogK, uNight, uRimX, uAmbient;
float hash1(float n) { return fract(sin(n) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float band(float a, float b, float x) { return smoothstep(a, a + 0.03, x) * (1.0 - smoothstep(b, b + 0.03, x)); }
// Three crisp steps: lit, half-lit, shade. Shade leans towards the sky's shadow colour rather than going grey.
vec3 toon(vec3 base, vec3 n) {
  float d = dot(n, uKey);
  float lit = smoothstep(0.16, 0.2, d), half_ = smoothstep(-0.34, -0.3, d);
  vec3 dark = base * mix(uShade * 0.62, vec3(0.5), 0.25), mid = base * mix(uShade, vec3(0.86), 0.5);
  return mix(mix(dark, mid, half_), base * uKeyCol, lit) * uAmbient;
}
vec3 haze(vec3 c, float dist, float y) {
  float f = 1.0 - exp(-max(dist - 40.0, 0.0) * uFogK);
  return mix(c, mix(uFogB, uFogA, clamp(y * 0.02 + 0.5, 0.0, 1.0)), clamp(f, 0.0, 0.94));
}
`;

const blend = (srcA, dstA) => ({
  transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation,
  blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: srcA, blendDstAlpha: dstA,
});
/** Premultiplied transparency that leaves the glow channel alone. */
export const OVER = blend(ZeroFactor, OneFactor);
/** Painted light: solid colour that hides what is behind it, yet still glows (by k). Reads on a bright sky as well as a dark one. */
export const lit = k => ({ ...blend(ConstantAlphaFactor, OneFactor), blendAlpha: k });
/** Added light, which also adds to the glow channel. */
export const GLOW = { ...blend(OneFactor, OneFactor), blendDst: OneFactor };

/** A ShaderMaterial that shares the global uniforms. */
export function shader({ uniforms = {}, vertexShader, fragmentShader, ...rest }) {
  return new ShaderMaterial({ uniforms: { ...G, ...uniforms }, vertexShader, fragmentShader, ...rest });
}

/** Free every geometry, material and texture under a node. */
export function dispose(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const m = o.material;
    if (m) (Array.isArray(m) ? m : [m]).forEach(x => x.dispose());
    if (o.isInstancedMesh) o.dispose();
  });
}
