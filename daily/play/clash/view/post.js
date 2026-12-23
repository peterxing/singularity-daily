// The picture's last mile: the scene is drawn into an antialiased target whose alpha says what glows; that is blurred down a short
// chain and laid back over the image with the grade (contrast, vignette, freezes, flashes).
import { BufferGeometry, Camera, Float32BufferAttribute, HalfFloatType, LinearFilter, Mesh, NoBlending, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector4, WebGLRenderTarget } from './vendor/three.min.js';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const pass = (fragmentShader, uniforms) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: NoBlending });

export class Post {
  constructor(renderer) {
    this.r = renderer;
    this.half = !!renderer.extensions.get('EXT_color_buffer_float') || !!renderer.extensions.get('EXT_color_buffer_half_float');
    const g = this.geo = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new Mesh(g); this.quad.frustumCulled = false; this.scene = new Scene(); this.scene.add(this.quad); this.cam = new Camera();
    const px = () => ({ value: new Vector2() });
    this.pick = pass('uniform sampler2D t; uniform vec2 px; varying vec2 vUv; vec3 g(vec2 o) { vec4 c = texture2D(t, vUv + o * px); return c.rgb * c.a; } void main() { gl_FragColor = vec4((g(vec2(-1.0, -1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0, 1.0))) * 0.25, 1.0); }', { t: { value: null }, px: px() });
    this.down = pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main() { vec3 c = texture2D(t, vUv).rgb * 4.0; c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 8.0, 1.0); }`, { t: { value: null }, px: px() });
    this.up = pass(`uniform sampler2D t, u; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(t, vUv + vec2(-px.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(px.x * 2.0, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y * 2.0)).rgb + texture2D(t, vUv - vec2(0.0, px.y * 2.0)).rgb;
        c += (texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb) * 2.0;
        gl_FragColor = vec4(c / 12.0 * k + texture2D(u, vUv).rgb, 1.0); }`, { t: { value: null }, u: { value: null }, px: px(), k: { value: 0.85 } });
    this.last = pass(`uniform sampler2D t, b; uniform float uBloom, uFreeze, uVig, uSat, uTime, uDim, uSmooth; uniform vec2 px; uniform vec4 uFlash, uEdge; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
      float lum(vec2 uv) { return dot(texture2D(t, uv).rgb, vec3(0.3, 0.59, 0.11)); }
      // Edge smoothing without multisampling: find which way an edge runs, walk along it to both ends, and slide the sample across
      // it by how close the nearer end is.
      vec3 smoothed(vec2 uv) {
        vec3 rgb = texture2D(t, uv).rgb; float m = dot(rgb, vec3(0.3, 0.59, 0.11));
        float n = lum(uv + vec2(0.0, px.y)), s = lum(uv - vec2(0.0, px.y)), e = lum(uv + vec2(px.x, 0.0)), w = lum(uv - vec2(px.x, 0.0));
        float hi = max(m, max(max(n, s), max(e, w))), lo = min(m, min(min(n, s), min(e, w))), range = hi - lo;
        if (range < max(0.045, hi * 0.11)) return rgb;
        float ne = lum(uv + px), sw = lum(uv - px), nw = lum(uv + vec2(-px.x, px.y)), se = lum(uv + vec2(px.x, -px.y));
        bool flat_ = abs(nw + ne - 2.0 * n) + 2.0 * abs(w + e - 2.0 * m) + abs(sw + se - 2.0 * s) >= abs(nw + sw - 2.0 * w) + 2.0 * abs(n + s - 2.0 * m) + abs(ne + se - 2.0 * e);
        float a = flat_ ? s : w, b2 = flat_ ? n : e, ga = abs(a - m), gb = abs(b2 - m), across = flat_ ? px.y : px.x; bool first = ga >= gb; if (first) across = -across;
        float mean = 0.5 * ((first ? a : b2) + m), limit = 0.25 * max(ga, gb);
        vec2 along = flat_ ? vec2(px.x, 0.0) : vec2(0.0, px.y), mid = uv + (flat_ ? vec2(0.0, across * 0.5) : vec2(across * 0.5, 0.0));
        float da = 0.0, db = 0.0, ea = 0.0, eb = 0.0; bool ra = false, rb = false; float stride = 1.0;
        for (int i = 0; i < 7; i++) {
          if (!ra) { da += stride; ea = lum(mid - along * da) - mean; ra = abs(ea) >= limit; }
          if (!rb) { db += stride; eb = lum(mid + along * db) - mean; rb = abs(eb) >= limit; }
          if (ra && rb) break; if (i > 1) stride = i > 4 ? 4.0 : 2.0;
        }
        float near = min(da, db), end = da < db ? ea : eb, slide = (end < 0.0) == (m - mean < 0.0) ? 0.0 : 0.5 - near / (da + db);
        float ave = (2.0 * (n + s + e + w) + ne + nw + se + sw) / 12.0, sub = clamp(abs(ave - m) / range, 0.0, 1.0); sub = sub * sub * (3.0 - 2.0 * sub); slide = max(slide, sub * sub * 0.6);
        return texture2D(t, uv + (flat_ ? vec2(0.0, across * slide) : vec2(across * slide, 0.0))).rgb;
      }
      void main() {
        vec2 q = vUv - 0.5; vec3 c = uSmooth > 0.5 ? smoothed(vUv) : texture2D(t, vUv).rgb;
        if (uBloom > 0.0) { vec3 g = texture2D(b, vUv).rgb * uBloom; c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - min(g, 0.9)); }
        float l = dot(c, vec3(0.3, 0.56, 0.14));
        c = mix(vec3(l), c, uSat);
        if (uFreeze > 0.0) { vec3 cold = mix(vec3(0.10, 0.16, 0.28), vec3(0.86, 0.94, 1.0), smoothstep(0.02, 0.9, l)); c = mix(c, cold, uFreeze); }
        float v = smoothstep(0.35, 1.0, length(q * vec2(1.0, 0.92)) * 1.3); c *= 1.0 - v * uVig;
        c = mix(c, uEdge.rgb, uEdge.a * smoothstep(0.25, 0.72, length(q)));
        c = mix(c, uFlash.rgb, uFlash.a) * (1.0 - uDim);
        gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) / 255.0 * 1.5, 1.0);
      }`, { t: { value: null }, b: { value: null }, uBloom: { value: 0.8 }, uFreeze: { value: 0 }, uVig: { value: 0.32 }, uSat: { value: 1.04 }, uTime: { value: 0 }, uDim: { value: 0 }, uSmooth: { value: 1 }, px: px(), uFlash: { value: new Vector4(1, 1, 1, 0) }, uEdge: { value: new Vector4(1, 0, 0, 0) } });
    this.grade = this.last.uniforms;
    // drawn small to save time, the picture is stretched to the screen by a soft but not blurry curve (Catmull-Rom in five samples)
    this.stretch = pass(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main() {
        vec2 at = vUv / px, c = floor(at - 0.5) + 0.5, f = at - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (1.5 * f - 2.5), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (0.5 * f - 0.5), w = w1 + w2;
        vec2 a = (c - 1.0) * px, m = (c + w2 / w) * px, b = (c + 2.0) * px; vec4 k = vec4(w.x * w0.y, w0.x * w.y, w3.x * w.y, w.x * w3.y); float mid = w.x * w.y;
        vec3 s = texture2D(t, m).rgb * mid + texture2D(t, vec2(m.x, a.y)).rgb * k.x + texture2D(t, vec2(a.x, m.y)).rgb * k.y + texture2D(t, vec2(b.x, m.y)).rgb * k.z + texture2D(t, vec2(m.x, b.y)).rgb * k.w;
        gl_FragColor = vec4(clamp(s / (mid + k.x + k.y + k.z + k.w), 0.0, 1.0), 1.0); }`, { t: { value: null }, px: px() });
    this.mips = [];
  }
  get passes() { return [this.pick, this.down, this.up, this.last, this.stretch]; }

  /** Size in device pixels. samples: 0, 2 or 4. levels: how far the glow spreads (0 = none). W, H: the canvas's own size, if it's larger. */
  size(w, h, samples, levels, W = w, H = h) {
    this.free();
    const opts = { minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false, depthBuffer: false, type: this.half ? HalfFloatType : UnsignedByteType };
    this.rt = new WebGLRenderTarget(w, h, { ...opts, type: UnsignedByteType, depthBuffer: true, samples });
    if (W !== w || H !== h) this.small = new WebGLRenderTarget(w, h, { ...opts, type: UnsignedByteType });
    for (let i = 0, s = 2; i < levels; i++, s *= 2) {
      const mw = Math.max(2, Math.round(w / s)), mh = Math.max(2, Math.round(h / s));
      this.mips.push({ d: new WebGLRenderTarget(mw, mh, opts), u: i < levels - 1 ? new WebGLRenderTarget(mw, mh, opts) : null });
    }
  }

  run(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  render(scene, camera, time, out = null) {
    const { r, mips } = this;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    if (mips.length) {
      this.pick.uniforms.t.value = this.rt.texture; this.pick.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); this.run(this.pick, mips[0].d);
      for (let i = 1; i < mips.length; i++) { const s = mips[i - 1].d; this.down.uniforms.t.value = s.texture; this.down.uniforms.px.value.set(1 / s.width, 1 / s.height); this.run(this.down, mips[i].d); }
      for (let i = mips.length - 2; i >= 0; i--) {
        const s = i === mips.length - 2 ? mips[i + 1].d : mips[i + 1].u, U = this.up.uniforms;
        U.t.value = s.texture; U.u.value = mips[i].d.texture; U.px.value.set(0.5 / s.width, 0.5 / s.height); this.run(this.up, mips[i].u);
      }
      this.grade.b.value = (mips[0].u || mips[0].d).texture;
    }
    this.grade.uBloom.value = mips.length ? 0.62 : 0; this.grade.uSmooth.value = this.rt.samples ? 0 : 1; this.grade.px.value.set(1 / this.rt.width, 1 / this.rt.height);
    this.grade.t.value = this.rt.texture; this.grade.uTime.value = time % 10;
    if (this.small && !out) {
      this.run(this.last, this.small); this.stretch.uniforms.t.value = this.small.texture; this.stretch.uniforms.px.value.set(1 / this.small.width, 1 / this.small.height); this.run(this.stretch, null);
    } else this.run(this.last, out);
  }

  free() { if (this.rt) this.rt.dispose(); if (this.small) this.small.dispose(); for (const m of this.mips) { m.d.dispose(); if (m.u) m.u.dispose(); } this.mips = []; this.rt = this.small = null; }
  dispose() { this.free(); this.geo.dispose(); for (const m of this.passes) m.dispose(); }
}
