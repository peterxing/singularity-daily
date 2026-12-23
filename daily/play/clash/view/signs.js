// Words and numbers painted on the stage: a sheet of Anton for signs, and the split-flap board that shows the year.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh } from './vendor/three.min.js';
import { LIGHT, OVER, shader } from './gl.js';

const FACE = "Anton, 'Arial Narrow', Impact, sans-serif", BODY = "'Schibsted Grotesk', system-ui, sans-serif";
/** Resolves once the fonts the canvases draw with are here: true, or false if they can't be had. */
export function fontsReady() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve(false);
  return Promise.all([document.fonts.load('400 80px Anton'), document.fonts.load("700 40px 'Schibsted Grotesk'")]).then(r => r.every(f => f.length > 0), () => false);
}
export function texture(cv) {
  const t = new CanvasTexture(cv); t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.premultiplyAlpha = true; return t;
}

const SIGN_VERT = 'attribute vec4 aTint; varying vec2 vUv; varying vec4 vT; varying vec3 vW; void main() { vUv = uv; vT = aTint; vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const SIGN_FRAG = `${LIGHT} uniform sampler2D uSheet, uNoise; varying vec2 vUv; varying vec4 vT; varying vec3 vW;
void main() { float a = texture2D(uSheet, vUv).a * vT.a * (0.9 + 0.1 * step(0.36, texture2D(uNoise, vW.xy * 0.045).b)); gl_FragColor = vec4(vT.rgb * mix(uShade, uKeyCol, 0.86) * a, a); }`;

/**
 * Painted signs. list: [{ text, x, y, z, h (cap height in units), color, alpha, align: 'c'|'l'|'r', body, max (width) }]. One mesh, one sheet.
 */
export function signs(list) {
  const cv = document.createElement('canvas'), W = cv.width = 2048, PX = 150; let c = cv.getContext('2d');
  const font = s => (s.body ? `700 ${Math.round(PX * 0.62)}px ${BODY}` : `400 ${PX}px ${FACE}`), rects = []; let x = 8, y = 8;
  for (const s of list) { // shelve them
    c.font = font(s); const w = Math.ceil(c.measureText(s.text).width) + 16; s.w = Math.min(w, W - 16);
    if (x + s.w > W - 8) { x = 8; y += PX * 1.18; }
    rects.push([x, y]); x += s.w + 12;
  }
  cv.height = Math.min(4096, Math.ceil((y + PX * 1.2) / 4) * 4); c = cv.getContext('2d'); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
  const pos = [], uv = [], tint = [], idx = [], H = cv.height, base = PX * 0.98;
  list.forEach((s, i) => {
    const [px, py] = rects[i]; c.font = font(s); c.fillText(s.text, px + 8, py + base, s.w - 16);
    const cap = s.body ? PX * 0.62 * 0.71 : PX * 0.86, u = s.h / cap; let w = s.w * u, k = 1; if (s.max && w > s.max) { k = s.max / w; w = s.max; }
    const h = PX * 1.16 * u * k, x0 = s.align === 'l' ? s.x : s.align === 'r' ? s.x - w : s.x - w / 2, y0 = s.y - (PX * 1.16 - base) * u * k, n = pos.length / 3, col = [1, 3, 5].map(j => parseInt(s.color.slice(j, j + 2), 16) / 255);
    pos.push(x0, y0, s.z, x0 + w, y0, s.z, x0 + w, y0 + h, s.z, x0, y0 + h, s.z);
    const u0 = px / W, u1 = (px + s.w) / W, v0 = 1 - (py + PX * 1.16) / H, v1 = 1 - py / H; uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    for (let j = 0; j < 4; j++) tint.push(...col, s.alpha ?? 0.92); idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('aTint', new Float32BufferAttribute(tint, 4)); g.setIndex(idx);
  const tex = texture(cv), m = new Mesh(g, shader({ uniforms: { uSheet: { value: tex } }, vertexShader: SIGN_VERT, fragmentShader: SIGN_FRAG, ...OVER }));
  m.frustumCulled = false; m.renderOrder = 12; m.free = () => { tex.dispose(); g.dispose(); m.material.dispose(); };
  return m;
}

const FLAP_VERT = 'attribute vec2 aCard; varying vec2 vUv; varying float vI; void main() { vUv = uv; vI = aCard.x; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
const FLAP_FRAG = `${LIGHT} uniform sampler2D uDigits; uniform vec4 uNow, uWas, uFlip; uniform vec2 uCard; varying vec2 vUv; varying float vI;
float digit(float d, vec2 p) { return texture2D(uDigits, vec2((d + clamp(p.x, 0.02, 0.98)) / 10.0, p.y)).a; }
void main() {
  int i = int(vI + 0.5); float now = i == 0 ? uNow.x : i == 1 ? uNow.y : i == 2 ? uNow.z : uNow.w, was = i == 0 ? uWas.x : i == 1 ? uWas.y : i == 2 ? uWas.z : uWas.w, t = i == 0 ? uFlip.x : i == 1 ? uFlip.y : i == 2 ? uFlip.z : uFlip.w;
  vec2 p = vUv; float v = p.y * 2.0 - 1.0, up = step(0.0, v), a = abs(v), lit = 1.0, d;
  if (up > 0.5) { float s = 1.0 - t * 2.0; if (t < 0.5 && a < s) { d = digit(was, vec2(p.x, 0.5 + a / s * 0.5)); lit = 0.55 + 0.45 * s; } else { d = digit(now, p); lit = t < 0.5 ? 0.72 : 1.0; } }
  else { float s = t * 2.0 - 1.0; if (t > 0.5 && a < s) { d = digit(now, vec2(p.x, 0.5 - a / s * 0.5)); lit = 0.7 + 0.3 * s; } else d = digit(was, p); }
  vec2 q = abs(p - 0.5) * uCard - (uCard * 0.5 - 0.34); float edge = length(max(q, 0.0)) - 0.34, w = fwidth(edge); float cover = smoothstep(w, -w, edge); if (cover < 0.02) discard;
  float line = smoothstep(0.034, 0.012, a), pin = smoothstep(0.20, 0.16, length(vec2((abs(p.x - 0.5) - 0.5) * uCard.x + 0.1, v * uCard.y * 0.5)));
  vec3 card = mix(vec3(0.085, 0.085, 0.10), vec3(0.125, 0.125, 0.145), up), ink = vec3(0.965, 0.945, 0.90);
  vec3 c = mix(card, ink, d) * lit * mix(uShade, uKeyCol, 0.88); c = mix(c, vec3(0.02), line * 0.9); c = mix(c, vec3(0.55), pin);
  gl_FragColor = vec4(c * cover, cover);
}`;

/** The year, one card per digit. cards: [{ x, y, z, w, h }] four of them, left to right. */
export class YearBoard {
  constructor(cards) {
    const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 256; const c = cv.getContext('2d'), { w, h } = cards[0];
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = `400 226px ${FACE}`; const squash = (160 / w) / (256 / h);
    for (let i = 0; i < 10; i++) { c.save(); c.translate(80 + i * 160, 226); c.scale(squash, 1); c.fillText(String(i), 0, 0); c.restore(); }
    this.tex = texture(cv);
    const pos = [], uv = [], card = [], idx = [];
    cards.forEach((o, i) => { const n = i * 4; pos.push(o.x - o.w / 2, o.y - o.h / 2, o.z, o.x + o.w / 2, o.y - o.h / 2, o.z, o.x + o.w / 2, o.y + o.h / 2, o.z, o.x - o.w / 2, o.y + o.h / 2, o.z); uv.push(0, 0, 1, 0, 1, 1, 0, 1); for (let j = 0; j < 4; j++) card.push(i, 0); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('aCard', new Float32BufferAttribute(card, 2)); g.setIndex(idx);
    const four = v => ({ value: { x: v[0], y: v[1], z: v[2], w: v[3] } });
    this.u = { uDigits: { value: this.tex }, uNow: four([2, 0, 2, 6]), uWas: four([2, 0, 2, 6]), uFlip: four([1, 1, 1, 1]), uCard: { value: { x: w, y: h } } };
    this.mesh = new Mesh(g, shader({ uniforms: this.u, vertexShader: FLAP_VERT, fragmentShader: FLAP_FRAG, ...OVER })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12;
    this.shown = 0;
  }
  /** Turn over whatever changed. Returns true when a card starts to fall. */
  update(year, dt) {
    const y = Math.min(2040, Math.max(2026, Math.floor(year))), { uNow, uWas, uFlip } = this.u; let turned = false;
    if (y !== this.shown) {
      const d = String(y); ['x', 'y', 'z', 'w'].forEach((k, i) => { const n = +d[i]; if (uNow.value[k] !== n) { uWas.value[k] = this.shown ? uNow.value[k] : n; uNow.value[k] = n; uFlip.value[k] = this.shown ? 0 : 1; turned = turned || !!this.shown; } });
      this.shown = y;
    }
    for (const k of ['x', 'y', 'z', 'w']) if (uFlip.value[k] < 1) uFlip.value[k] = Math.min(1, uFlip.value[k] + dt / 0.42);
    return turned;
  }
  dispose() { this.tex.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
