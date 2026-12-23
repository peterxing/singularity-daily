// The picture: one renderer, one scene, one call a frame. Give it a session and it draws the match; give it a posed world and it
// draws a menu. Everything it needs to know is in the world and the events.
import { BufferGeometry, Color, LinearSRGBColorSpace, Mesh, PerspectiveCamera, Scene, Vector3, Vector4, WebGLRenderTarget, WebGLRenderer } from './vendor/three.min.js';
import { FFA_COLORS, MAPS, TEAMS } from '../data.js';
import { G, clamp, dispose, ease, noiseTexture } from './gl.js';
import { Post } from './post.js';
import { faceSheet } from './faces.js';
import { Cast } from './heroes/index.js';
import { PropShop } from './props.js';
import { Stage } from './stage.js';
import { Sky } from './sky.js';
import { lightFor } from './themes.js';
import { Fx } from './fx.js';
import { Crowd } from './crowd.js';
import { Actors } from './actors.js';
import { Things } from './things.js';
import { Director } from './director.js';
import { Eye } from './camera.js';
import { backdrop } from './backdrops.js';

/** What each graphics setting means. px: most drawn pixels a CSS pixel may have; pixels: most drawn a frame; msaa: 0 uses the one-pass smoother,
 *  which breaks thin ink lines into dashes, so it's for slow machines only (it saves about a quarter of a frame). */
const LEVELS = {
  low: { px: 0.8, pixels: 0.75e6, msaa: 0, bloom: 3, fx: 0.4, clouds: 0, ink: 1.25 }, medium: { px: 1.25, pixels: 1.7e6, msaa: 4, bloom: 5, fx: 0.75, clouds: 1, ink: 1.6 },
  high: { px: 2, pixels: 4.2e6, msaa: 4, bloom: 5, fx: 1, clouds: 1, ink: 1.7 }, auto: { px: 2, pixels: 2.4e6, msaa: 4, bloom: 5, fx: 1, clouds: 1, ink: 1.7 },
};
/** What Auto gives up, a step at a time, when frames run long: some sharpness, then clouds and particles, and only then more sharpness. */
const STEPS = [{ scale: 1 }, { scale: 0.86 }, { scale: 0.74 }, { scale: 0.74, fx: 0.6, clouds: 0 }, { scale: 0.64, fx: 0.6, clouds: 0 }, { scale: 0.64, fx: 0.5, clouds: 0, bloom: 3, msaa: 0 }, { scale: 0.54, fx: 0.45, clouds: 0, bloom: 3, msaa: 0 }];
const LAST = STEPS.length - 1, FAR = 4, PATIENCE = 15000; // FAR: the first step that draws less than half the pixels; PATIENCE: milliseconds
const SECOND = new Float32Array(400); // one second of frame times
const V = new Vector3();

export class View {
  /** Throws an Error with code 'nogl' where WebGL2 isn't available. */
  constructor(canvas, { quality = 'auto', reduced = false, shake = 1, markers = false, onLost, onBack } = {}) {
    const attrs = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false };
    const gl = canvas.getContext('webgl2', attrs); if (!gl) throw Object.assign(new Error('WebGL2 is not available'), { code: 'nogl' });
    this.canvas = canvas; this.r = new WebGLRenderer({ canvas, context: gl, ...attrs }); this.r.outputColorSpace = LinearSRGBColorSpace; this.r.autoClear = false; this.r.setClearColor(0, 0); this.r.info.autoReset = false; this.r.debug.checkShaderErrors = false;
    this.lost = e => { e.preventDefault(); this.dark = true; if (onLost) onLost(); }; this.back = () => { this.dark = false; if (onBack) onBack(); }; canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.back);
    this.scene = new Scene(); this.cam = new PerspectiveCamera(32, 1.6, 4, 1600); this.scene.matrixAutoUpdate = false; this.eye = new Eye(this.cam); this.post = new Post(this.r);
    G.uNoise.value = this.noise = noiseTexture(); this.faces = faceSheet(160); this.cast = new Cast(this.faces); this.shop = new PropShop(this.faces);
    this.quality = quality; this.reduced = reduced; this.shake = shake; this.step = this.best = 0; this.from = 0; this.rest = 0; this.patience = PATIENCE; this.tried = false; this.since = this.n = this.span = 0; this.wait = 30; this.past = []; this.ms = 16.7; this.time = 0; this.w = this.h = 0; this.dpr = 1; this.set = null; this.colors = [];
    this.fx = new Fx(1); this.crowd = new Crowd(); this.scene.add(this.fx.group, this.crowd.group);
    this.actors = new Actors(this.cast, this.fx, this.scene); this.things = new Things(this.shop, this.cast, this.fx, this.eye); this.scene.add(this.things.group);
    this.director = new Director({ fx: this.fx, eye: this.eye, actors: this.actors, things: this.things, crowd: this.crowd, reduced }); this.actors.markers = markers; this.setQuality(quality); this.setShake(shake);
    this.flash = 0; this.year = 0;
  }
  setQuality(q) { this.quality = LEVELS[q] ? q : 'auto'; this.step = this.best = 0; this.patience = PATIENCE; this.wait = 30; this.tried = false; this.fx.size = this.level.fx; this.resize(this.w, this.h, this.dpr, true); }
  get level() { return LEVELS[this.quality]; }
  setShake(k) { this.shake = k; this.eye.shake = this.reduced ? 0 : k; }

  /** Lay the picture out for a box of w by h CSS pixels. The canvas keeps its full size; when Auto draws fewer pixels, the last pass scales them up smoothly. */
  resize(w, h, dpr = 1, force = false) {
    if (!w || !h) return; const l = this.level, now = STEPS[this.step], fit = k => Math.min(k, Math.sqrt(Math.max(l.pixels, 1.3e6) / (w * h))), out = fit(Math.min(dpr, Math.max(1, l.px))), px = Math.min(Math.min(dpr, l.px) * now.scale, Math.sqrt(l.pixels / (w * h)) * now.scale), W = Math.max(2, Math.round(w * out)), H = Math.max(2, Math.round(h * out)), SW = Math.max(2, Math.round(w * Math.min(px, out))), SH = Math.max(2, Math.round(h * Math.min(px, out))); this.w = w; this.h = h; this.dpr = dpr;
    if (!force && this.W === W && this.H === H && this.SW === SW && this.SH === SH) return; this.W = W; this.H = H; this.SW = SW; this.SH = SH; this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.post.size(SW, SH, now.msaa ?? l.msaa, now.bloom || l.bloom, W, H); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); G.uRes.value.set(SW, SH); G.uPx.value = Math.max(0.62, SH / 900) * (l.ink / 1.7);
  }
  /**
   * Auto graphics. Each second is judged without its slowest tenth of frames, so a hitch never costs anyone their picture. Something is given up
   * only when even the calmest of the last four seconds was slow: if the picture is too much for a machine every second is, but when other work
   * is hogging it the quiet seconds run at full speed. And if drawing far fewer pixels didn't help much, the picture isn't what's slow: give it
   * back and leave it a while, longer each time.
   */
  tune(ms) {
    if (this.quality !== 'auto' || ms > 200) return; if (this.rest > 0) { this.rest -= ms; return; }
    if (this.n < SECOND.length) SECOND[this.n++] = ms; if ((this.span += ms) < 1000 || this.n < 10) return;
    const list = SECOND.subarray(0, this.n).sort(), keep = this.n - Math.ceil(this.n * 0.1); let sum = 0; for (let i = 0; i < keep; i++) sum += list[i];
    const avg = this.ms = sum / keep, past = this.past; this.n = this.span = 0; past.push(avg); if (past.length > 4) past.shift();
    const calm = Math.min(...past);
    this.since++;                                      // seconds at this step
    if ((past.length > 3 && calm > 18.8) || (past.length > 1 && calm > 32)) {
      if (!this.step) this.from = calm;
      if (this.step >= FAR && calm > this.from * 0.9) { this.best = 0; this.tried = false; this.take(0); this.rest = this.patience; this.patience = Math.min(240000, this.patience * 2); return; }
      if (this.step === LAST) return; if (this.tried) { this.best = this.step + 1; this.tried = false; this.wait = Math.min(240, this.wait * 2); }
      this.take(Math.min(LAST, this.step + (calm > 26 ? 2 : 1))); return;
    }
    // the calm seconds run at full speed: there's room to try better, though what was too much last time is left a while first
    if (this.step && calm < 17.6 && past.length > 3 && this.since >= (this.step > this.best ? 4 : this.wait)) { this.best = Math.min(this.best, this.step - 1); this.tried = true; this.take(this.step - 1); }
  }
  take(step) { this.step = step; this.since = this.n = this.span = 0; this.past.length = 0; this.rest = 250; this.fx.size = STEPS[step].fx ?? this.level.fx; this.resize(this.w, this.h, this.dpr, true); }

  /** Get a map ready. The same map twice in a row is kept. */
  load(mapKey) {
    this.rest = 1800; this.fx.clear(); this.actors.clear(); this.things.clear(); if (this.set && this.set.key === mapKey) return; if (this.set) this.unload();
    const map = MAPS[mapKey], stage = new Stage(mapKey, this.faces), b = backdrop(mapKey), sky = new Sky(b.sky); this.set = { key: mapKey, map, stage, sky, back: b.meshes }; for (const m of [...sky.parts, ...b.meshes, stage.group]) this.scene.add(m); this.eye.snap = true;
  }
  /** Build and compile what a world needs in small slices, so the page behind doesn't stall while the picture gets ready. */
  async warm(world) {
    const rest = () => new Promise(ok => { setTimeout(ok); }), all = new Scene();
    for (const h of world.heroes) { this.actors.get(world, h); await rest(); }
    for (const m of this.post.passes) { const q = new Mesh(this.post.geo, m); q.frustumCulled = false; all.add(q); }
    if (!this.r.compileAsync) return;
    await this.r.compileAsync(all, this.post.cam).catch(() => {}); await this.r.compileAsync(this.scene, this.cam).catch(() => {});
  }
  /** Draw the painted words again, for when the fonts arrive after the stage was built. */
  repaint() { if (!this.set) return; const s = this.set; this.scene.remove(s.stage.group); s.stage.dispose(); s.stage = new Stage(s.key, this.faces); this.scene.add(s.stage.group); }
  unload() { const s = this.set; if (!s) return; for (const m of [...s.sky.parts, ...s.back, s.stage.group]) this.scene.remove(m); s.stage.dispose(); s.sky.dispose(); for (const m of s.back) dispose(m); this.set = null; }

  /** Draw one frame of a world. locals: slots played here. */
  frame(world, events, locals, session, dt) {
    if (this.dark || !this.set || !this.w) return; const { set, eye, fx, post } = this, grade = post.grade; this.time += dt; G.uTime.value = this.time % 3600; G.uTime.value += 0;
    if (Math.abs(world.year - this.year) > 1.5) this.year = world.year; else this.year += (world.year - this.year) * ease(3, dt); lightFor(set.map.theme, this.year);
    this.colorsFor(world); this.director.run(world, events, locals, session, dt); events.length = 0;
    eye.update(dt, world, locals, set.map); if (set.stage.update(world, dt)) this.director.sound('flap', null);
    this.actors.update(world, dt, locals); this.crowd.update(world.agents, this.colors, dt); this.summons(world, dt); this.things.update(world, dt); fx.update(dt); set.sky.update(this.cam, this.year); set.sky.u.uDetail.value = STEPS[this.step].clouds ?? this.level.clouds;
    const pause = world.mods && world.mods.some(m => m.effect === 'pause') ? 0.42 : 0, d = this.director, close = world.closing > 0 && world.phase === 'play' ? 0.24 + 0.14 * Math.sin(this.time * 4) : 0;
    grade.uFreeze.value += (Math.max(this.things.freeze * 0.88, pause) - grade.uFreeze.value) * ease(7, dt); grade.uSat.value += ((this.things.haze > 0 ? 0.5 : 1.05) - grade.uSat.value) * ease(6, dt);
    if (d.edge > 0) { EDGE.set(d.edgeColor); grade.uEdge.value.set(EDGE.r, EDGE.g, EDGE.b, d.edge * (this.reduced ? 0.4 : 1)); } else if (close > 0) grade.uEdge.value.set(0.75, 0.12, 0.05, close); else if (this.things.haze > 0) grade.uEdge.value.set(0.45, 0.25, 0.75, 0.5 * this.things.haze); else grade.uEdge.value.w = 0;
    this.r.info.reset(); post.render(this.scene, this.cam, this.time);
  }
  colorsFor(world) { const war = world.mode === 'war' || world.war; for (let i = 0; i < 8; i++) { const c = this.colors[i] || (this.colors[i] = new Color()); c.set(war ? (TEAMS[i] || TEAMS[0]).color : FFA_COLORS[i % FFA_COLORS.length]); } }

  /** Fork's copies and Clickbait's decoys are whole heroes, so they borrow puppets. */
  summons(world, dt) {
    const live = this.actors.extra; for (const e of live.values()) e.seen = false;
    for (const a of world.agents) {
      if (a.type !== 'copy' && a.type !== 'decoy') continue; let e = live.get(a.id); const own = world.heroes[a.owner];
      if (!e) { const key = a.type === 'copy' ? 'fork' : 'clickbait', p = this.cast.puppet(key, world.mode === 'war' ? TEAMS[a.team] : { color: FFA_COLORS[a.team % 6], deep: '#14181f' }, own ? own.skin : 0); e = { p, o: { state: 'idle', act: null, actT: 0, actD: 0.45, vx: 0, vy: 0, rx: 0, ry: 0, face: 1, h: 1.9, w: 1, fx: 0, hitstop: 0, ground: true }, seen: true }; live.set(a.id, e); this.scene.add(p.view.body); if (a.type === 'copy') { p.view.u.uGlitch.value = 0.05; } }
      e.seen = true; const o = e.o; o.rx = a.rx; o.ry = a.ry; o.vx = a.vx; o.vy = a.vy || 0; o.face = a.face; o.state = a.state === 'walk' ? 'run' : a.state === 'hover' ? 'air' : a.act && a.act !== 'drop' ? 'attack' : 'idle'; o.act = a.act === 'hit' ? 'jab2' : a.act === 'shoot' ? 'jab1' : null; if (o.act) o.state = 'attack'; o.actT = a.actT; e.p.update(dt, o, a.ry); e.p.view.u.uFade.value = a.type === 'copy' ? 0.78 : 1; this.fx.marks.put(0, a.rx, a.ry + 0.03, 0.1, 0.7, '#0a0814', 0.7);
    }
    for (const [id, e] of live) if (!e.seen) { this.scene.remove(e.p.view.body); this.fx.spray(this.fx.light, 'bit', 9, e.o.rx, e.o.ry + 1, 1.57, 6.28, 2, 7, { size: 0.3, to: 0.05, life: 0.4, color: '#c9f8ff' }); e.p.dispose(); live.delete(id); }
  }
  /**
   * A still photograph of the scene as it stands, w units across with (x, y) in the middle, from a lower, closer camera and at a size of its
   * own whatever the graphics setting. Returns a negative { w, h, back, dark, light, ready }: raw RGBA rows, bottom first. `back` is the
   * scene and the sparks without the heroes; `dark` and `light` are the heroes alone, on black and on white, so they can be cut out. The
   * pixels come back a frame or two later (`ready`), so taking one doesn't stall the game.
   */
  photo(x, y, w, neg = null) {
    if (this.dark || !this.set) return null;
    const W = 1120, H = 700, s = this.still || (this.still = { post: new Post(this.r), cam: new PerspectiveCamera(26, W / H, 2, 1600), rt: new WebGLRenderTarget(W, H, { depthBuffer: false }) });
    if (!s.post.rt) s.post.size(W, H, this.r.capabilities.maxSamples >= 4 ? 4 : 0, 4);
    const { cam, post } = s, z = w / 2 / Math.tan(13 * Math.PI / 180) / (W / H), res = G.uRes.value.clone(), line = G.uPx.value, a = this.post.grade, b = post.grade, all = this.scene.children, was = all.map(o => o.visible), rear = new Set([...this.set.sky.parts, ...this.set.back, this.set.stage.group, this.things.group, this.crowd.group, this.fx.group]);
    const n = neg || { w: W, h: H, back: new Uint8Array(W * H * 4), dark: new Uint8Array(W * H * 4), light: new Uint8Array(W * H * 4) }, show = front => all.forEach((o, i) => { o.visible = was[i] && rear.has(o) !== front; }), read = (rt, to) => this.r.readRenderTargetPixelsAsync(rt, 0, 0, W, H, to);
    cam.position.set(x - z * 0.045, y - z * 0.02, z); cam.rotation.set(0.02, -0.045, -0.015, 'YXZ'); cam.updateMatrixWorld();
    for (const k of ['uFreeze', 'uSat']) b[k].value = a[k].value; b.uVig.value = 0; b.uEdge.value.w = 0;
    G.uRes.value.set(W, H); G.uPx.value = 1.9; this.set.sky.update(cam, this.year);
    show(false); post.render(this.scene, cam, this.time, s.rt); const jobs = [read(s.rt, n.back)];
    for (const e of this.actors.list.values()) e.p.view.u.uFlash.value.w = 0; // the white of being hit would wipe out a face
    show(true); for (const [paper, to] of [[0x000000, n.dark], [0xffffff, n.light]]) { this.r.setClearColor(paper, 1); this.r.setRenderTarget(post.rt); this.r.clear(); this.r.render(this.scene, cam); this.r.setRenderTarget(null); jobs.push(read(post.rt, to)); }
    this.r.setClearColor(0, 0); all.forEach((o, i) => { o.visible = was[i]; }); G.uRes.value.copy(res); G.uPx.value = line; this.set.sky.update(this.cam, this.year);
    n.prints = null; n.ready = Promise.all(jobs).then(() => true, () => false); return n;
  }
  /** Where a point on stage is in the box, in CSS pixels. Returns false when it's behind the camera or well outside. */
  project(x, y, z, out) { V.set(x, y, z).project(this.cam); out.x = (V.x * 0.5 + 0.5) * this.w; out.y = (0.5 - V.y * 0.5) * this.h; return V.z < 1 && V.x > -1.3 && V.x < 1.3 && V.y > -1.3 && V.y < 1.3; }
  clear() { this.fx.clear(); this.actors.clear(); this.things.clear(); for (const e of this.actors.extra.values()) { this.scene.remove(e.p.view.body); e.p.dispose(); } this.actors.extra.clear(); }
  dispose() {
    this.clear(); this.unload(); if (this.still) { this.still.post.dispose(); this.still.rt.dispose(); } this.things.dispose(); this.fx.dispose(); this.crowd.dispose(); this.cast.dispose(); this.shop.dispose(); this.noise.dispose(); this.post.dispose(); this.canvas.removeEventListener('webglcontextlost', this.lost); this.canvas.removeEventListener('webglcontextrestored', this.back); this.r.dispose(); this.r.forceContextLoss();
  }
}
const EDGE = new Color();
export { BufferGeometry, Vector4, clamp };
