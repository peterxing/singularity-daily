// Everything on stage that isn't a hero or an agent: structures, sites, crates, the boss, shots in flight and the areas abilities leave.
import { Group, Mesh } from './vendor/three.min.js';
import { FX, HEROES, MAPS, TEAMS } from '../data.js';
import { floorAt, stageOf } from '../sim/stage.js';
import { GLOW, LIGHT, OVER, TAU, clamp, ease, shader } from './gl.js';
import { ball, gem, rock } from './geo.js';
import { C, M, RigBuilder, RigView, ghostMesh } from './rig.js';
import { MOVES, dress, moveBoss } from './props.js';
import { rest } from './stage.js';
import { place } from './puppet.js';

const GREY = '#e9e4da', SIDE = i => (TEAMS[i] ? TEAMS[i].color : GREY), HEAD = { tower: 5.3, firewall: 2.6 };
/** How far behind the fighting plane each thing stands: heroes are always in front of what's built, never hidden inside it. */
const BEHIND = { core: -3.5, tower: -2, pad: 0, wonder: -3.3, built: -2.1, crate: -0.8, boss: -3 };
const DOME = { vert: 'varying vec3 vN, vW; varying vec2 vUv; void main() { vN = normalize(mat3(modelMatrix) * normal); vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
  frag: `uniform vec3 uTint; uniform float uShow, uStrong, uTime; varying vec3 vN, vW; varying vec2 vUv;
  float hexes(vec2 p) { p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
  void main() { vec3 e = normalize(cameraPosition - vW); float f = 1.0 - abs(dot(normalize(vN), e)), line = smoothstep(0.09, 0.03, hexes(vUv * vec2(26.0, 13.0))), rim = smoothstep(0.62, 0.95, f), wave = smoothstep(0.1, 0.0, abs(fract(vUv.y * 1.5 - uTime * 0.6) - 0.5));
    float a = (0.05 + 0.2 * line * (0.4 + f) + 0.75 * rim + 0.12 * wave * line) * uShow * (1.0 + 0.6 * uStrong); gl_FragColor = vec4(mix(uTint, vec3(1.0), rim * 0.45) * a, a * 0.35); }` };

export class Things {
  constructor(shop, cast, fx, eye) { this.shop = shop; this.cast = cast; this.fx = fx; this.eye = eye; this.group = new Group(); this.structs = new Map(); this.sites = new Map(); this.crates = new Map(); this.zones = new Map(); this.boss = null; this.shots = new Map(); this.reels = []; this.t = 0; this.freeze = 0; this.haze = 0; this.stamp = 0; }
  add(view, x, y) { const g = new Group(); g.position.set(x, y, 0); this.group.add(view.body); return g; }
  /** Put a prop's bones where it stands: its model is built around the origin. */
  stand(v, x, y, z = 0, s = 1) { const b = v.bones; for (let i = 0; i < b.length; i += 12) { for (let k = 0; k < 12; k++) if ((k + 1) % 4) b[i + k] *= s; b[i + 3] = b[i + 3] * s + x; b[i + 7] = b[i + 7] * s + y; b[i + 11] = b[i + 11] * s + z; } }
  base(v) { place(v.bones, 0, 0, 0, 0, 0, 0, 0); }

  // ---------------------------------------------------------------- structures
  struct(world, s, dt) {
    let e = this.structs.get(s.id); const team = s.home ?? s.team;
    if (!e) {
      const name = s.type === 'core' ? 'core' + team : s.type === 'tower' ? 'tower' + team : 'pad', pad = s.type === 'pad' && MAPS[world.map].pads.find(p => Math.abs(p.x - s.x) < 1);
      e = { v: this.shop.view(name), name, team, home: s.x < 0 ? 0 : 1, t: s.id * 1.3, busy: 0, aim: 0, side: s.x < 0 ? 1 : -1, flash: 0, puff: 0, b: null, what: null, wonder: !!(pad && pad.wonder), shown: -9, power: 1, x: s.x, y: s.y, fallen: false };
      this.group.add(e.v.body); this.structs.set(s.id, e);
    }
    const fx = this.fx, dead = s.hp <= 0 && s.type !== 'pad', off = s.off > 0 || (world.paused > 0 && s.type === 'tower'), now = s.team;
    if (e.shown !== now) { dress(e.v, now, e.home); if (e.b) dress(e.b, now, e.home); e.shown = now; }
    e.power += ((dead || off ? 0.05 : 1) - e.power) * ease(6, dt); e.t += dt * (dead ? 0 : 0.1 + 0.9 * e.power); e.busy = Math.max(0, e.busy - dt * 3.4); e.flash = Math.max(0, e.flash - dt * 8);
    if (HEAD[s.type] || s.build === 'firewall') { // turn the lens or the barrel to whoever it's watching
      const y = s.y + (HEAD[s.type] || HEAD.firewall); let to = s.aim >= 0 ? world.heroes[s.aim] : null, best = 12; if (!to) for (const h of world.heroes) if (h.out <= 0 && h.team !== now && Math.abs(h.rx - s.x) < best) { best = Math.abs(h.rx - s.x); to = h; }
      if (!to) for (const a of world.agents) if (a.team !== now && Math.abs(a.rx - s.x) < best) { best = Math.abs(a.rx - s.x); to = a; }
      const want = to ? clamp(Math.atan2(to.ry + 1 - y, Math.abs(to.rx - s.x)) * 57.3, -60, 60) : 0, sd = to ? Math.sign(to.rx - s.x) || 1 : e.home ? -1 : 1; e.aim += (want - e.aim) * ease(9, dt); e.side += (sd - e.side) * ease(9, dt);
    }
    const o = { x: s.x, y: s.y, aim: e.aim, side: e.side, busy: s.type === 'pad' ? (s.build ? 1 : 0) : e.busy, grown: 1 };
    const u = e.v.u; this.base(e.v); MOVES[e.name](e.v, e.t, o); this.stand(e.v, s.x, s.y, BEHIND[s.type] || 0); u.uFlash.value.w = e.flash; u.uGlowMul.value = e.power; u.uCut.value = dead ? s.y + (s.type === 'core' ? 2.0 : 1.5) : 999;
    if (dead && !e.fallen) { e.fallen = true; const p = e.v.pal; for (const k of [C.MAIN, C.LIGHT, C.METAL]) p[k].multiplyScalar(0.55); }
    if (s.type === 'pad') this.building(world, s, e, dt, now);
    const hurt = s.max > 0 ? 1 - s.hp / s.max : 0; e.puff -= dt;
    if (!dead && hurt > 0.4 && e.puff < 0 && (s.type !== 'pad' || s.up >= 1)) { // damage shows
      e.puff = 0.26 - hurt * 0.16; const w = s.type === 'core' ? 2.2 : 0.9, h = s.type === 'pad' ? 2.4 : 4.2; fx.paint.add('puff', { x: s.x + (Math.random() - 0.5) * w * 2, y: s.y + 1 + Math.random() * h, z: 0.6, vy: 2.2, vx: (Math.random() - 0.5), size: 0.5, to: 1.7, life: 1.2, rot: Math.random() * 6, color: hurt > 0.7 ? '#4a4452' : '#8a8494', a: 0.7, fade: 0.7 });
      if (hurt > 0.7) fx.light.add('flame', { x: s.x + (Math.random() - 0.5) * w * 2, y: s.y + 0.8 + Math.random() * h * 0.8, vy: 2, size: 0.8, to: 0.2, life: 0.5, color: '#ff9a3a' });
    }
    if (dead && e.puff < 0) { e.puff = 0.7; fx.paint.add('puff2', { x: s.x + (Math.random() - 0.5) * 2, y: s.y + 1.4, z: 0.2, vy: 1.6, size: 0.7, to: 2.2, life: 2, color: '#5a5462', a: 0.55, fade: 0.8 }); }
    if (!dead && s.hp > 0 && (s.type !== 'pad' || s.build)) { const y = s.y + (s.type === 'pad' ? (s.build === 'wonder' ? 7.4 : 3.7) : s.type === 'core' ? 7.4 : 7.0), w = s.type === 'core' ? 2.5 : 1.6; if (hurt > 0.01) fx.marks.put(4, s.x, y, 1.3, w, SIDE(now), 1, clamp(s.hp / s.max, 0, 1), 1); if (off && !dead) fx.paint.put('zig', s.x, y + 0.75, 1.3, 0.7, 0, '#ffd23f', 0.55 + 0.45 * Math.sin(this.t * 8)); }
  }
  building(world, s, e, dt, team) {
    if (e.what !== s.build) { if (e.b) { this.group.remove(e.b.body); e.b.dispose(); e.b = null; } e.what = s.build; if (s.build) { e.b = this.shop.view(s.build); dress(e.b, team, e.home); this.group.add(e.b.body); e.t = 0; } }
    if (!e.b) { if (e.wonder && world.teams[e.home].age >= 3) { this.fx.light.put('star', s.x, s.y + 1.2 + Math.sin(this.t * 2) * 0.1, -0.4, 1.0, this.t, '#ffd84a', 0.8); } return; }
    const v = e.b, tall = s.build === 'wonder' ? 6.6 : 3.4, up = clamp(s.up, 0, 1); this.base(v); MOVES[s.build](v, e.t, { aim: e.aim, side: e.side, busy: e.busy, grown: up >= 1 ? 1 : 0.2 }); this.stand(v, s.x, s.y, BEHIND[s.build] || BEHIND.built);
    v.u.uRise.value = up < 1 ? s.y + up * tall : 999; v.u.uFlash.value.w = e.flash; v.u.uGlowMul.value = up < 1 ? 0.4 : e.power;
    if (up < 1) { if (Math.random() < dt * 14) this.fx.light.add('spark', { x: s.x + (Math.random() - 0.5) * 3, y: s.y + up * tall, z: 0.9, vx: (Math.random() - 0.5) * 5, vy: 3, g: 14, size: 0.4, to: 0.05, life: 0.4, color: '#ffe9a8' }); }
    else if (s.build === 'wonder') { const k = this.t * 1.4; for (let i = 0; i < 3; i++) this.fx.light.put('soft', s.x + Math.cos(k + i * 2.1) * 2.1, s.y + 3.6 + Math.sin(k + i * 2.1) * 0.5, -0.6, 0.7, 0, SIDE(team), 0.8); }
    else if (s.build === 'foundry' && Math.random() < dt * 2.2 && e.power > 0.5) this.fx.paint.add('puff', { x: s.x - 1.25, y: s.y + 3.5, z: -0.6, vy: 1.6, vx: 0.4, size: 0.35, to: 1.1, life: 1.5, color: '#d9d2da', a: 0.6, fade: 0.8 });
  }

  // ---------------------------------------------------------------- sites and crates
  site(s, dt) {
    let e = this.sites.get(s.id); if (!e) { e = { v: this.shop.view(s.kind === 'orbital' ? 'site1' : 'site0'), name: s.kind === 'orbital' ? 'site1' : 'site0', t: s.id * 2, held: 0, flag: 0, team: -9 }; this.group.add(e.v.body); this.sites.set(s.id, e); }
    if (e.team !== s.team) { e.team = s.team; e.flag = 0; dress(e.v, s.team, 0); } const own = s.team >= 0;
    e.t += dt; e.held += ((own ? 1 : 0) - e.held) * ease(3, dt); e.flag += ((own ? 1 : 0) - e.flag) * ease(4, dt); this.base(e.v); MOVES[e.name](e.v, e.t, e); this.stand(e.v, s.x, s.y); e.v.u.uGlowMul.value = own ? 1 : 0.4;
    const c = s.cap < -0.02 ? SIDE(0) : s.cap > 0.02 ? SIDE(1) : GREY; this.fx.marks.put(3, s.x, s.y + 0.06, 0.3, 2.5, c, 0.95, Math.abs(s.cap));
    if (Math.abs(s.cap) > 0.02 && Math.abs(s.cap) < 0.99) this.fx.marks.put(4, s.x, s.y + 4.6, 0.9, 1.5, c, 1, Math.abs(s.cap), 1);
  }
  crate(world, c, dt) {
    let e = this.crates.get(c.id); if (!e) { e = { v: this.shop.view('crate'), t: c.id, y: c.y, seen: 0 }; dress(e.v, -1); e.v.pal[C.TEAM].set('#ff5a1f'); e.v.pal[C.GLOW].set('#ffd84a'); this.group.add(e.v.body); this.crates.set(c.id, e); }
    e.t += dt; e.seen = this.stamp; const air = c.y < e.y - 0.004; e.y = c.y; this.base(e.v); MOVES.crate(e.v, e.t, { air }); this.stand(e.v, c.x, c.y, BEHIND.crate); this.fx.light.put('soft', c.x, c.y + 0.5, -0.6, 2.4, 0, '#ffb02e', 0.35 + 0.15 * Math.sin(e.t * 4));
  }

  // ---------------------------------------------------------------- the boss
  drawBoss(world, dt) {
    const b = world.boss, fx = this.fx; if (!b) { if (this.boss) { this.group.remove(this.boss.v.body); this.boss.v.dispose(); this.boss = null; } return; }
    let e = this.boss; if (!e) { e = this.boss = { v: this.shop.view('boss'), t: 0, look: [0, 0], open: 0, team: -9, flash: 0 }; this.group.add(e.v.body); }
    if (e.team !== b.team) { e.team = b.team; dress(e.v, b.team, 0); if (b.team < 0) { e.v.pal[C.TEAM].set('#ffcf6a'); e.v.pal[C.GLOW].set('#fff1c4'); } }
    e.t += dt; e.flash = Math.max(0, e.flash - dt * 8); let tx = b.tx, ty = b.ty; const hot = b.state === 'charge' || b.state === 'gaze';
    if (!hot) { let best = 60; for (const h of world.heroes) if (h.out <= 0) { const d = Math.abs(h.rx - b.rx) + Math.abs(h.ry - b.ry); if (d < best) { best = d; tx = h.rx; ty = h.ry + 1; } } }
    const lx = clamp((tx - b.rx) / 12, -1, 1), ly = clamp((ty - b.ry) / 12, -1, 1), q = ease(hot ? 9 : 2.4, dt); e.look[0] += (lx - e.look[0]) * q; e.look[1] += (ly - e.look[1]) * q; e.open += ((b.state === 'gaze' ? -0.6 : b.state === 'charge' ? 1.2 : 0.2) - e.open) * ease(7, dt);
    this.base(e.v); moveBoss(e.v, e.t, b, e.look, clamp(e.open, -0.6, 1.2)); this.stand(e.v, b.rx, b.ry, BEHIND.boss); e.v.u.uFlash.value.w = e.flash * 0.6;
    const color = b.team < 0 ? '#ffcf6a' : SIDE(b.team), ex = b.rx + e.look[0] * 1.5, ey = b.ry + e.look[1] * 1.4; fx.light.put('soft', b.rx, b.ry, -2.5, 11 + Math.sin(e.t * 1.6) * 0.5, 0, color, 0.34);
    if (b.state === 'charge') { const k = clamp(b.t / 0.95, 0, 1); fx.beams.put(ex, ey, b.tx, b.ty, 0.5 + k * 0.4, k > 0.5 ? '#ff5a3a' : '#ffd84a', 0.6 + 0.4 * k, 3); fx.light.put('ring', b.tx, b.ty, 0.8, 4.6 - k * 2.6, e.t * 2, k > 0.5 ? '#ff5a3a' : '#ffd84a', 0.9); fx.light.put('soft', ex, ey, 1.4, 1 + k * 3, 0, '#ffffff', k); }
    if (b.state === 'gaze') { const k = Math.sin(clamp(b.t / 0.45, 0, 1) * Math.PI); fx.beams.put(ex, ey, b.tx, b.ty, 2.9 * k + 0.4, color, 1, 0); fx.beams.put(ex, ey, b.tx, b.ty, 5.4 * k, color, 0.35, 2, 3); fx.light.put('soft', b.tx, b.ty, 1, 7 * k, 0, '#ffffff', 0.9); if (Math.random() < 0.7) fx.spray(fx.light, 'streak', 2, b.tx, b.ty, 1.57, 2.6, 8, 18, { size: 0.8, life: 0.3, color, stretch: 0.03, g: 20 }); }
    fx.marks.put(4, b.rx, b.ry + 5.3, 1.5, 3.4, color, 1, clamp(b.hp / b.max, 0, 1), 1);
  }

  // ---------------------------------------------------------------- shots
  shot(world, s) {
    const fx = this.fx, L = fx.light, Q = fx.paint, x = s.rx, y = s.ry, t = this.t, side = world.heroes[s.owner] && world.mode === 'brawl' ? null : SIDE(s.team), a = Math.atan2(s.vy, s.vx), big = clamp(s.r / 0.36, 0.8, 1.6), own = s.owner >= 0 ? world.heroes[s.owner] : null;
    let e = this.shots.get(s.id); if (!e) { e = { seen: 0, type: s.type, owner: s.owner, x, y, near: null }; this.shots.set(s.id, e); } e.seen = this.stamp; e.x = x; e.y = y;
    switch (s.type) {
      case 'token': L.put('soft', x, y, 0.4, 1.5 * big, 0, '#35e0ff', 0.6); L.put('bit', x, y, 0.6, 0.46 * big, t * 14, '#c9f8ff'); L.put('streak', x - Math.cos(a) * 0.6, y - Math.sin(a) * 0.6, 0.5, 1.3 * big, a, '#35e0ff', 0.8, 1, 0.8); break;
      case 'coin': Q.put('coin', x, y, 0.6, 0.72 * big, 0.2, '#ffc93c', 1, Math.max(0.14, Math.abs(Math.cos(t * 17 + s.id))), 1); L.put('soft', x, y, 0.3, 1.2 * big, 0, '#3ddc97', 0.4); break;
      case 'pulse': L.put('soft', x, y, 0.4, 1.9 * big, 0, '#ff9d2e', 0.75); L.put('dot', x, y, 0.6, 0.42 * big, 0, '#fff1c9'); L.put('streak', x - Math.cos(a) * 0.7, y - Math.sin(a) * 0.7, 0.5, 1.7 * big, a, '#ff9d2e', 0.8, 1, 1); break;
      case 'orb': L.put('soft', x, y, 0.3, 3.4, 0, '#35e0ff', 0.6); L.put('dot', x, y, 0.6, 1.05, 0, '#e9fdff'); L.put('hoop', x, y, 0.65, 1.65, t * 6, '#35e0ff', 0.9, 1, 0.42); L.put('hoop', x, y, 0.65, 1.65, -t * 5, '#35e0ff', 0.7, 0.42, 1); fx.trails.feed('o' + s.id, x, y, 0.1, 0.95, '#35e0ff', 0.8); break;
      case 'cursor': L.put('soft', x, y, 0.3, 2.0, 0, '#d38bff', 0.6); Q.put('arrow', x, y, 0.7, 1.05, a - 0.95 + Math.PI / 2 - 0.4, '#ffffff'); fx.trails.feed('o' + s.id, x, y, 0.1, 0.55, '#d38bff', 0.9); break;
      case 'tape': if (own) this.ribbon(own.rx + own.face * 0.6, own.ry + 1.1, x, y); break;
      case 'bag': Q.put('bag', x, y, 0.6, 1.15, -t * 6 * Math.sign(s.vx || 1), '#4fe0a2'); L.put('soft', x, y, 0.2, 1.6, 0, '#ffc93c', 0.35); break;
      case 'vial': Q.put('vial', x, y, 0.6, 1.1, -t * 9 * Math.sign(s.vx || 1), '#ff7a98'); L.put('soft', x, y, 0.2, 1.7, 0, '#9be05a', 0.45); break;
      case 'post': Q.put('post', x, y, 0.6, 1.25, Math.sin(t * 7) * 0.18, '#ff5fdc'); L.put('soft', x, y, 0.2, 2.2, 0, '#ff4fd8', 0.5); if (Math.random() < 0.25) Q.add('heart', { x, y, vy: 1, size: 0.2, to: 0.34, life: 0.5, color: '#ff9ae8' }); break;
      case 'robot': { Q.put('bot', x, y + 0.6, 0.6, 2.1, Math.sin(t * 3 + s.id) * 0.25, '#ffc93c'); L.put('streak', x, y + 2.4, 0.3, 2.8, Math.PI / 2, '#ffe9a8', 0.6, 1, 1.4); const f = floorAt(stageOf(world.map), x, y, world.time); if (f > -900) fx.marks.put(1, x, f + 0.05, 0.3, 1.7, '#ffc21a', clamp(1 - (y - f) / 26, 0.15, 0.9)); break; }
      case 'flare': L.put('flame', x, y, 0.5, 1.1, Math.atan2(-s.vy, -s.vx) - Math.PI / 2, '#ffae4a'); L.put('soft', x, y, 0.3, 1.8, 0, '#ff9d2e', 0.6); break;
      case 'satshot': L.put('streak', x, y, 0.6, 1.5, a, '#ffd08a', 1, 1, 1.3); L.put('soft', x, y, 0.4, 0.9, 0, '#ff9d2e', 0.6); break;
      case 'bolt': L.put('soft', x, y, 0.4, 2.1 * big, 0, side || '#ffffff', 0.7); L.put('dot', x, y, 0.6, 0.55 * big, 0, '#ffffff'); fx.trails.feed('o' + s.id, x, y, 0.1, 0.55, side || '#ffffff', 0.85); break;
      default: L.put('streak', x, y, 0.5, 0.95, a, side || '#ffffff', 1, 1, 1.3); L.put('soft', x, y, 0.3, 0.7, 0, side || '#ffffff', 0.5);
    }
    if (e.type === 'tape') { e.near = null; for (const h of world.heroes) if (h.out <= 0 && own && h.team !== own.team && Math.abs(h.rx - x) < 1.6 && Math.abs(h.ry + 1 - y) < 1.8) e.near = h.id; }
  }
  /** Red tape between two points, printed with stripes. */
  ribbon(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.min(18, Math.ceil(d / 0.8)), a = Math.atan2(y1 - y0, x1 - x0); if (!n) return;
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; this.fx.paint.put('tape', x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * 9 + this.t * 20) * 0.07, 0.65, 0.92, a, '#ff4a3a', 1, d / n / 0.92 + 0.02, 1); }
    this.fx.light.put('soft', x1, y1, 0.5, 1.5, 0, '#ff5a3a', 0.6);
  }

  // ---------------------------------------------------------------- areas
  zone(world, z, dt) {
    const fx = this.fx, L = fx.light, Q = fx.paint, t = this.t, k = clamp(z.t / 0.25, 0, 1), out = clamp((z.d - z.t) / 0.3, 0, 1), show = Math.min(k, out), x = z.rx ?? z.x, y = z.ry ?? z.y; let e = this.zones.get(z.id); const fresh = !e;
    if (!e) { e = { type: z.type, seen: 0, view: null, tick: 0 }; this.zones.set(z.id, e); } e.seen = this.stamp; e.tick -= dt; const beat = e.tick < 0;
    if (z.type === 'dome') {
      if (!e.view) { const m = new Mesh(this.domeGeo || (this.domeGeo = ball(1, 40, 26)), shader({ uniforms: { uTint: { value: { r: 0.36, g: 0.6, b: 1 } }, uShow: { value: 0 }, uStrong: { value: z.yes ? 1 : 0 } }, vertexShader: DOME.vert, fragmentShader: DOME.frag, ...GLOW })); m.renderOrder = 27; m.frustumCulled = false; e.view = m; this.group.add(m); if (z.yes) m.material.uniforms.uTint.value = { r: 0.75, g: 0.86, b: 1 }; }
      e.view.position.set(x, y, 0); e.view.scale.setScalar(z.r * (0.6 + 0.4 * (1 - Math.pow(1 - k, 3)))); e.view.material.uniforms.uShow.value = show; fx.marks.put(1, x, y - 0.75, 0.4, z.r * 0.86, z.yes ? '#d6e2ff' : '#5b8cff', 0.6 * show);
    } else if (z.type === 'cloud') {
      const c = z.team === 0 || z.team === 1 ? ['#ff9ab0', '#9be05a'] : ['#ff9ab0', '#9be05a']; for (let i = 0; i < 11; i++) { const a = i * 2.4 + t * 0.4 * (i % 2 ? 1 : -1), r = z.r * (0.25 + 0.65 * ((i * 0.37) % 1)); Q.put(i % 2 ? 'puff' : 'puff2', x + Math.cos(a) * r, y + Math.sin(a) * r * 0.62 + 0.2, i % 3 ? -0.4 : 0.8, (1.7 + 0.35 * Math.sin(t * 2 + i)) * (z.yes ? 1.2 : 1) * show, a * 0.3, c[i % 2], (i % 3 ? 0.6 : 0.3) * show); }
      if (beat) { e.tick = z.yes ? 0.07 : 0.13; Q.add(Math.random() < 0.5 ? 'plus' : 'bub', { x: x + (Math.random() - 0.5) * z.r * 1.6, y: y + (Math.random() - 0.5) * z.r, vy: 1.6, size: 0.26, to: 0.4, life: 0.8, color: Math.random() < 0.5 ? '#ffffff' : '#c8f59a' }); }
    } else if (z.type === 'wall') this.wall(z, e, x, y);
    else if (z.type === 'beam') {
      const st = stageOf(world.map), top = y + z.h, w = z.w * (0.5 + 0.5 * show), f = Math.max(floorAt(st, x, 30, world.time, 0, true), y); // it goes through the platforms, as its blows do, and lights each one on the way
      for (const p of st.plats) if (x > p.x0 && x < p.x1) { const d = floorAt(st, x, p.y + p.dy + 0.5, world.time); L.put('soft', x, d + 0.2, 0.9, w * 1.7, 0, '#ffd873', 0.6 * show, 1.4, 0.4); fx.marks.put(1, x, d + 0.05, 0.4, w * 0.7, '#ffe9b0', 0.8 * show); }
      fx.beams.put(x, top + 8, x, f, w * 1.7, '#ffb03a', 0.6 * show, 2, z.id); fx.beams.put(x, top + 8, x, f, w * 0.8, '#ffd873', 0.9 * show, 0); L.put('soft', x, f + 0.3, 0.9, w * 2.4, 0, '#ffd873', 0.7 * show, 1.5, 0.5); fx.marks.put(1, x, f + 0.05, 0.4, w * 0.8, '#ffe9b0', show);
      if (beat) { e.tick = 0.03; fx.spray(L, 'flame', 1, x + (Math.random() - 0.5) * w, f + 0.2, 1.57, 1.2, 4, 11, { size: 0.9, to: 0.1, life: 0.45, color: '#ffb84a' }); fx.spray(L, 'spark', 1, x, f + 0.5, 1.57, 2.8, 8, 16, { size: 0.5, life: 0.4, color: '#fff1c9', g: 16 }); } this.eye.hit(0.02);
    } else if (z.type === 'stampede') this.stampede(world, z, e, dt, x, y, show);
    else if (z.type === 'heat') {
      if (fresh) { const n = z.yes ? 34 : 18, a = z.dir > 0 ? 0 : Math.PI; const ox = x - z.dir * z.w * 0.46, oy = y + z.h * 0.42; for (const [c, k, s] of [['#ff6a1f', 1, 1], ['#ffa53a', 0.86, 0.8], ['#ffe9b0', 0.66, 0.5]]) fx.spray(Q, 'flame', n * 0.6, ox, oy, a, z.yes ? 0.9 : 0.7, z.w * 1.5 * k, z.w * 5 * k, { size: (z.yes ? 2.3 : 1.6) * s, to: 0.4, life: 0.44, color: c, drag: 3.4, spin: 3 }); for (let i = 0; i < 3; i++) fx.arcs.add({ x: ox, y: oy, r0: z.w * 0.2, r: z.w * (0.5 + i * 0.24), from: a - 0.55, sweep: 1.1, life: 0.34, delay: i * 0.05, thick: 0.1, color: i ? '#ffb84a' : '#fff1c9' }); }
    } else if (z.type === 'freeze' || z.type === 'slow') {
      const cold = z.type === 'freeze', whole = z.r > 100, c = cold ? '#bfe8ff' : '#d38bff'; if (whole) { if (cold) this.freeze = Math.max(this.freeze, show); else this.haze = Math.max(this.haze, show); } else fx.marks.put(1, x, y - 1, 0.4, z.r * 0.9, c, 0.5 * show);
      if (fresh) { for (let i = 0; i < 3; i++) fx.arcs.add({ x, y, r0: 0.5, r: whole ? 46 : z.r, life: 0.6 + i * 0.16, delay: i * 0.09, thick: whole ? 0.03 : 0.07, color: c }); L.add('flash', { x, y, z: 1, size: 9, to: 2, life: 0.25, color: c }); }
      if (beat) { e.tick = 0.05; const R = whole ? this.eye.w * 0.5 : z.r, cx = whole ? this.eye.x : x, cy = whole ? this.eye.y : y; (cold ? Q : L).add(cold ? 'ice' : 'spark', { x: cx + (Math.random() - 0.5) * 2 * R, y: cy + (Math.random() - 0.5) * R, vy: cold ? -0.8 : 0.8, size: cold ? 0.3 : 0.4, to: 0.1, life: 0.9, spin: 1, color: cold ? '#e6f7ff' : '#e9c8ff', a: 0.8 }); }
    } else if (z.type === 'golden') {
      L.put('soft', x, y, -0.8, 5.4, 0, '#ffd84a', 0.4 * show); L.put('ring', x, y, -0.3, 4.4 + Math.sin(t * 5) * 0.3, t, '#ffd84a', 0.6 * show); if (beat) { e.tick = 0.12; Q.add('coin', { x: x + (Math.random() - 0.5) * 5, y: y + 3.6, vy: -4, spin: 5, size: 0.42, life: 0.9, color: '#ffd23f', fade: 0.3 }); }
    }
  }
  wall(z, e, x, y) {
    if (!e.view) {
      if (!this.ore) { const b = new RigBuilder(); for (let i = 0; i < 9; i++) b.add(0, rock(0.62 + (i * 7 % 4) * 0.12, 0), i % 3 ? C.MAIN : C.SECOND, M.MATTE, [((i * 5) % 3 - 1) * 0.55, 0.45 + i * 0.44, ((i * 3) % 3 - 1) * 0.35], [i * 40, i * 77, 0], [1, 0.95, 1]); for (let i = 0; i < 6; i++) b.add(0, gem(0.42), i % 2 ? C.GLOW : C.METAL, i % 2 ? M.GLOW : M.METAL, [((i * 7) % 3 - 1) * 0.7, 0.7 + i * 0.66, 0.6], [20 * i, 30 * i, 15], [0.6, 1.2, 0.6]); this.ore = b.build(); }
      const v = e.view = rest(new RigView(this.ore, this.shop.faces)); v.pal[C.MAIN].set('#7d8a86'); v.pal[C.SECOND].set('#5d6a70'); v.pal[C.METAL].set('#ffc93c'); v.pal[C.GLOW].set(z.yes ? '#ffb84a' : '#7dffc8'); this.group.add(v.body);
      this.fx.spray(this.fx.paint, 'puff', 9, x, y + 0.3, 1.57, 2.8, 3, 9, { size: 0.8, to: 1.4, life: 0.5, color: '#e6ddcc', a: 0.8, g: 6 }); this.eye.hit(0.2);
    }
    const up = clamp(z.t / 0.14, 0, 1), down = clamp((z.d - z.t) / 0.25, 0, 1), s = up < 1 ? up * (1.35 - 0.35 * up) : down, v = e.view, near = z.yes ? clamp((z.t - z.d + 1.2) / 1.2, 0, 1) : 0, j = near * 0.06 * Math.sin(this.t * 70); place(v.bones, 0, x + j, y - 0.1 - (1 - s) * 3.4, 0, 0, 0, 0, 1, 0.4 + 0.6 * s, 1); v.u.uGlowMul.value = 0.7 + near * 1.5 * (0.5 + 0.5 * Math.sin(this.t * 26)); v.u.uFlash.value.w = near * 0.3 * (0.5 + 0.5 * Math.sin(this.t * 26));
  }
  /** Fork's workforce: one runner's pose, printed ten times over. */
  stampede(world, z, e, dt, x, y, show) {
    const fork = this.cast.model('fork');
    if (!e.view) { e.view = []; e.runner = [0, 1].map(i => { const p = this.cast.puppet('fork', TEAMS[0], 0); p.phase = i * 1.8; return p; }); for (let i = 0; i < 11; i++) { const g = ghostMesh(fork.geometry); g.u.uInk.value.set(i % 3 ? '#35e0ff' : '#c9f8ff'); this.group.add(g); e.view.push(g); } }
    const h = { state: 'run', act: null, actT: 0, actD: 0, vx: z.dir * 24, vy: 0, rx: 0, ry: 0, face: z.dir, h: 1.9, fx: 0, hitstop: 0, ground: true }; for (const p of e.runner) p.update(dt, h, -99);
    e.view.forEach((g, i) => {
      const src = e.runner[i % 2].view.bones, b = g.u.uBones.value, ox = x + ((i * 0.618) % 1 - 0.5) * z.w * 1.35, row = i % 3, oy = y + (row === 0 ? 0 : row === 1 ? 1.75 : 3.4) + Math.abs(Math.sin(this.t * 13 + i * 2)) * 0.5, oz = (i % 4 - 1.5) * 0.6; b.set(src); for (let j = 0; j < b.length; j += 12) { b[j + 3] += ox; b[j + 7] += oy; b[j + 11] += oz; }
      g.u.uFade.value = 0.62 * show; g.scale.x = z.dir < 0 ? -1 : 1;
    });
    if (e.tick < 0) { e.tick = 0.04; this.fx.paint.add('puff', { x: x - z.dir * z.w * 0.5, y: y + 0.4, vx: -z.dir * 3, vy: 1.6, size: 0.9, to: 1.7, life: 0.5, rot: Math.random() * 6, color: '#dff6fb', a: 0.6 }); this.fx.light.add('streak', { x: x + (Math.random() - 0.5) * z.w, y: y + Math.random() * z.h, vx: z.dir * 20, size: 2, life: 0.2, color: '#35e0ff', rot: 0, a: 0.8, sy: 0.6 }); } this.eye.hit(0.03);
  }
  drop(e) { if (!e.view) return; if (Array.isArray(e.view)) { for (const g of e.view) { this.group.remove(g); g.material.dispose(); } for (const p of e.runner) p.dispose(); } else if (e.view.body) { this.group.remove(e.view.body); e.view.dispose(); } else { this.group.remove(e.view); e.view.material.dispose(); } }

  update(world, dt) {
    this.t += dt; this.stamp++; this.freeze = this.haze = 0; const fx = this.fx;
    for (const s of world.structs) this.struct(world, s, dt); for (const s of world.sites) this.site(s, dt); for (const c of world.crates) this.crate(world, c, dt); this.drawBoss(world, dt);
    for (const s of world.shots) this.shot(world, s); for (const z of world.zones) this.zone(world, z, dt);
    for (const l of world.tethers) { const a = world.heroes[l.a], b = world.heroes[l.b]; if (!a || !b || a.out > 0 || b.out > 0) continue; for (let i = 0; i < 2; i++) fx.beams.put(a.rx, a.ry + 1.1, b.rx, b.ry + 1.1, 0.75, '#d38bff', 0.9, 1, i * 3.1); fx.paint.put('ring', a.rx, a.ry + 1.1, 0.6, 0.7, 0, '#d38bff'); fx.paint.put('ring', b.rx, b.ry + 1.1, 0.6, 0.7, 0, '#d38bff'); }
    for (const [id, e] of this.shots) if (e.seen !== this.stamp) { if (e.type === 'tape' && e.near != null) this.reels.push({ a: e.owner, b: e.near, t: 0.34 }); this.shots.delete(id); }
    for (let i = this.reels.length - 1; i >= 0; i--) { const r = this.reels[i], a = world.heroes[r.a], b = world.heroes[r.b]; if ((r.t -= dt) <= 0 || !a || !b || b.out > 0) { this.reels.splice(i, 1); continue; } this.ribbon(a.rx + a.face * 0.5, a.ry + 1.1, b.rx, b.ry + 1); }
    for (const [id, e] of this.zones) if (e.seen !== this.stamp) { this.drop(e); this.zones.delete(id); }
    for (const [id, e] of this.crates) if (e.seen !== this.stamp) { this.group.remove(e.v.body); e.v.dispose(); this.crates.delete(id); }
  }
  /** The structure nearest a point, for recoil when it fires. */
  fired(x, y) { let best = null, d = 3; for (const e of this.structs.values()) { const k = Math.abs(e.x - x) + Math.abs(e.y + 3 - y) * 0.2; if (k < d) { d = k; best = e; } } if (best) best.busy = 1; return best; }
  clear() {
    for (const e of this.structs.values()) { this.group.remove(e.v.body); e.v.dispose(); if (e.b) { this.group.remove(e.b.body); e.b.dispose(); } }
    for (const m of [this.sites, this.crates]) { for (const e of m.values()) { this.group.remove(e.v.body); e.v.dispose(); } m.clear(); }
    for (const e of this.zones.values()) this.drop(e); if (this.boss) { this.group.remove(this.boss.v.body); this.boss.v.dispose(); this.boss = null; } this.structs.clear(); this.zones.clear(); this.shots.clear(); this.reels.length = 0;
  }
  dispose() { this.clear(); if (this.domeGeo) this.domeGeo.dispose(); if (this.ore) this.ore.dispose(); }
}
export { FX, HEROES, LIGHT, OVER, SIDE };
