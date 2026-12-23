// The director: reads the match's events and decides what you see, hear and feel. One place for every effect's timing and size.
import { AGES, EVENTS, HEROES, MAPS } from '../data.js';
import { MOVES, FEEL } from '../sim/tune.js';
import { TAU, clamp } from './gl.js';
import { sideOf } from './actors.js';
import { SIDE } from './things.js';

const KIND = { // spark colour, second colour, how it looks
  blunt: ['#ffe3a0', '#fff6dc', 'pow'], slash: ['#e6c8ff', '#ffffff', 'flash'], shot: ['#c9f8ff', '#ffffff', 'flash'], heat: ['#ffae4a', '#fff1c9', 'pow'], stamp: ['#ff6a3a', '#ffd9c4', 'pow'],
  coin: ['#ffd23f', '#fff4c4', 'pow'], bio: ['#ff9ab0', '#e4ffd0', 'flash'], psi: ['#c58bff', '#f3ddff', 'flash'], loud: ['#ff6ae0', '#ffe0f8', 'pow'],
};
// How each swing reads: centre ahead and up, radius, start angle and sweep in degrees (for somebody facing right), thickness.
const SWING = {
  jab1: [0.5, 1.15, 1.15, 40, -80, 0.42], jab2: [0.55, 1.15, 1.25, -45, 90, 0.45], jab3: [0.55, 1.1, 1.65, -80, 150, 0.5], up: [0.15, 1.5, 1.75, -30, 190, 0.5], low: [0.5, 0.45, 1.6, -150, 140, 0.42],
  fair: [0.45, 1.1, 1.6, 95, -150, 0.48], uair: [0, 1.5, 1.6, 0, 180, 0.48], dair: [0, 0.6, 1.5, 200, 140, 0.5], smash: [0.6, 1.1, 2.15, 100, -190, 0.58],
};
const LINE = Object.fromEntries(Object.values(HEROES).map(h => [h.key, h]));
const R = Math.PI / 180, rnd = Math.random;

export class Director {
  constructor(o) { Object.assign(this, o); this.t = 0; this.flash = null; this.hud = null; this.audio = null; this.slow = 0; this.edge = 0; this.shown = 0; }
  sound(name, x, o) { if (this.audio) this.audio.play(name, x == null ? 0 : clamp((x - this.eye.x) / (this.eye.w * 0.6), -1, 1), { far: x == null ? 0 : Math.max(0, Math.abs(x - this.eye.x) - this.eye.w * 0.55), ...o }); }
  mine(id, world, locals) { const h = world.heroes[id]; return !!h && locals.includes(h.slot); }
  /** Slow the match for a moment (only where the match runs here). */
  ease(session, rate, secs) { if (session && session.kind === 'local' && !this.reduced) { this.slow = secs; this.rate = rate; session.rate = rate; } }

  run(world, events, locals, session, dt) {
    this.t += dt; if (this.slow > 0 && (this.slow -= dt) <= 0 && session) session.rate = 1; this.edge = Math.max(0, this.edge - dt * 1.7);
    for (let i = 0; i < events.length; i++) { const e = events[i], f = this[e.k]; if (typeof f === 'function') f.call(this, e, world, locals, session); if (this.hud) this.hud.event(e, world, locals); }
  }

  // ---------------------------------------------------------------- blows
  hit(e, world, locals) {
    const { fx, eye } = this, K = KIND[e.kind] || KIND.blunt, p = e.power, x = e.x, y = e.y, a = e.ang, hero = e.on === 'hero' || e.on === undefined; if (!eye.sees(x, y, 4)) return;
    if (e.on === 'agent') this.crowd.hit(e.to); else if (hero) this.actors.hurt(e.to, p); else if (e.on === 'boss' && this.things.boss) this.things.boss.flash = 1; else if (e.on === 'struct') { const s = this.things.structs.get(e.to); if (s) s.flash = Math.max(s.flash, 0.5); }
    const small = p < 0.07, k = e.on === 'agent' ? 0.6 : 1;
    const rot = rnd() * 6, size = (0.75 + p * 2.6) * k, life = 0.1 + p * 0.1, shape = K[2] === 'pow' ? 'pow' : 'flash'; fx.paint.add(shape, { x, y, z: 0.9, size, to: size * 1.25, life, rot, color: K[0], fade: 0.3 }); fx.paint.add(shape, { x, y, z: 0.95, size: size * 0.55, to: size * 0.4, life: life * 0.8, rot, color: '#ffffff', fade: 0.3 });
    if (small) { fx.spray(fx.light, 'streak', 2, x, y, a, 1.6, 5, 9, { size: 0.45, life: 0.16, color: K[0], stretch: 0.03, sy: 0.6 }); if (hero) this.sound('tick', x, { k: 0.4 }); return; }
    fx.spray(fx.paint, 'streak', 4 + p * 8, x, y, a, 1.3, 9, 13 + p * 24, { size: 0.5 + p * 0.45, to: 0.2, life: 0.2 + p * 0.14, color: rnd() < 0.5 ? K[0] : K[1], stretch: 0.035, sy: 0.55, drag: 4 });
    if (p > 0.18) fx.arcs.add({ x, y, r0: 0.4, r: (1.2 + p * 2.4) * k, life: 0.24, thick: 0.16, color: K[0], squash: 0.5, tilt: a + Math.PI / 2, a: 0.9 });
    if (e.kind === 'stamp') { fx.paint.add('ink', { x, y, z: 0.85, size: 0.6, to: 1.5 + p, life: 0.55, rot: rnd() * 6, color: '#ff4a24', a: 0.95, fade: 0.5 }); fx.spray(fx.paint, 'dot', 4, x, y, a, 2, 4, 9, { size: 0.2, to: 0.06, life: 0.5, color: '#ff4a24', g: 16 }); }
    else if (e.kind === 'coin') fx.spray(fx.paint, 'coin', 2 + p * 5, x, y, 1.57, 2.4, 5, 10, { size: 0.34, life: 0.6, color: '#ffd23f', g: 24, spin: 8 });
    else if (e.kind === 'bio') fx.spray(fx.paint, 'plus', 2 + p * 4, x, y, a, 2.2, 3, 7, { size: 0.24, life: 0.5, color: '#ffd9e1' });
    else if (e.kind === 'heat') fx.spray(fx.light, 'flame', 3 + p * 7, x, y, a, 1.8, 3, 9, { size: 0.7, to: 0.1, life: 0.35, color: '#ff9d2e' });
    else if (e.kind === 'loud') fx.spray(fx.paint, 'note', 2 + p * 4, x, y, a, 2.2, 4, 8, { size: 0.32, life: 0.5, color: '#ff8ae6', g: 6 });
    else if (e.kind === 'psi') fx.light.add('zig', { x: x + 0.3, y: y + 0.4, size: 0.8, life: 0.16, color: '#e6c8ff', rot: rnd() });
    else fx.spray(fx.paint, 'puff', 1 + p * 4, x, y, a, 2.4, 1, 5, { size: 0.3, to: 0.75, life: 0.34, color: '#f6efe2', a: 0.8, fade: 0.7 });
    if (e.on === 'struct') fx.spray(fx.paint, 'bit', 2 + p * 5, x, y, 1.57, 2.6, 4, 10, { size: 0.16, life: 0.6, color: '#b9b4c4', g: 26, spin: 6 });
    const near = this.mine(e.to, world, locals) && hero ? 1 : this.mine(e.by, world, locals) ? 0.75 : 0.35; eye.hit(clamp((p - 0.12) * 0.75, 0, 0.55) * near);
    this.sound(hero ? 'hit' : 'thud', x, { k: p, kind: e.kind, mine: near > 0.5 }); if (this.pad && near > 0.5 && p > 0.15) this.pad(p * (near === 1 ? 1 : 0.6));
  }
  launch(e, world, locals) { const h = world.heroes[e.id], k = clamp((e.speed - 26) / 40, 0, 1); if (!h || !this.eye.sees(h.rx, h.ry, 6)) return; const { fx } = this; fx.arcs.add({ x: h.rx, y: h.ry + 1, r0: 0.6, r: 3 + k * 2.6, life: 0.34, thick: 0.12, color: '#ffffff', squash: 0.4, tilt: e.ang + Math.PI / 2, a: 0.85 }); fx.spray(fx.paint, 'streak', 6 + k * 7, h.rx, h.ry + 1, e.ang, 0.5, 18, 42, { size: 1.2, life: 0.22, color: '#ffffff', stretch: 0.03, sy: 0.32, a: 0.9 }); this.eye.hit(0.16 + k * 0.3); this.sound('launch', h.rx, { k, mine: this.mine(e.id, world, locals) }); }
  block(e, world, locals) { if (!this.eye.sees(e.x, e.y, 3)) return; const { fx } = this, c = e.id < 0 ? '#cfd4e4' : '#8fc0ff'; fx.light.add('hexa', { x: e.x, y: e.y, z: 0.9, size: 1.5, to: 0.8, life: 0.16, color: c, a: 0.75 }); fx.light.add('hex', { x: e.x, y: e.y, z: 0.9, size: 1.2, to: 2.3, life: 0.3, color: c }); this.sound('block', e.x, { k: e.id < 0 ? 0.4 : 1, mine: this.mine(e.id, world, locals) }); }

  /** A knockout: colour erupts from the edge they left by, and the ones that matter to you stop time for a beat. */
  ko(e, world, locals, session) {
    const { fx, eye } = this, h = world.heroes[e.id], by = world.heroes[e.by], b = MAPS[world.map].bounds, c = h ? sideOf(world, h).color : '#ffffff', c2 = by ? sideOf(world, by).color : '#ffd23f', me = this.mine(e.id, world, locals), got = this.mine(e.by, world, locals);
    const x = clamp(e.x, b.l, b.r), y = clamp(e.y, b.b + 3, b.t), sx = clamp(x, eye.x - eye.w * 0.5, eye.x + eye.w * 0.5), hh = eye.w / eye.cam.aspect * 0.5, sy = clamp(y, eye.y - hh, eye.y + hh), a = e.edge === 'l' ? 0 : e.edge === 'r' ? Math.PI : e.edge === 't' ? -Math.PI / 2 : Math.PI / 2, dx = Math.cos(a), dy = Math.sin(a);
    for (const [w, col, l] of [[9, c, 0.7], [5.4, c2, 0.62], [2.4, '#ffffff', 0.5]]) fx.beams.flash(sx - dx * 4, sy - dy * 4, sx + dx * 26, sy + dy * 26, w, col, l, 0);
    fx.spray(fx.light, 'streak', 20, sx, sy, a, 1.0, 14, 52, { size: 2.2, life: 0.5, color: c, stretch: 0.02, sy: 0.7, drag: 1.4 }); fx.spray(fx.paint, 'shard', 14, sx, sy, a, 1.5, 8, 30, { size: 0.7, to: 0.3, life: 0.9, color: c, spin: 9, g: 12, drag: 1 }); fx.spray(fx.paint, 'star', 7, sx, sy, a, 1.7, 8, 22, { size: 0.9, to: 0.4, life: 0.9, color: '#fff3c4', spin: 6, g: 10 });
    fx.arcs.add({ x: sx, y: sy, r0: 1, r: 13, life: 0.6, thick: 0.13, color: c }); fx.arcs.add({ x: sx, y: sy, r0: 1, r: 8, life: 0.42, thick: 0.16, color: '#ffffff' });
    if (h) fx.paint.add('soft', { x: sx, y: sy, z: -0.5, size: 12, to: 18, life: 0.7, color: c, a: 0.5 });
    const last = !world.war && world.mode === 'brawl' && h && h.stocks <= 0; eye.hit(me || got || last ? 0.85 : 0.35); if (got || me || last) { this.edgeColor = c2; this.edge = got ? 0.5 : 0.7; }
    if (last || ((got || me) && locals.length < 2)) this.ease(session, last ? 0.22 : 0.4, last ? 0.2 : 0.09); this.sound('ko', sx, { mine: me || got, last }); if (got || me) { if (this.audio) this.audio.duck(0.55, 0.5); if (this.pad) this.pad(1); }
  }

  // ---------------------------------------------------------------- moving
  jump(e, world, locals) { const h = world.heroes[e.id], a = this.actors.list.get(e.id); if (!h || !a) return; a.p.jump(e.n); const { fx } = this, mine = this.mine(e.id, world, locals); if (e.n > 1) { fx.arcs.add({ x: h.rx, y: h.ry - 0.1, r0: 0.4, r: 1.25, life: 0.3, thick: 0.28, color: '#ffffff', squash: 0.28, a: 0.8 }); this.sound('jump2', h.rx, { mine }); } else { fx.spray(fx.paint, 'puff', 3, h.rx, h.ry + 0.1, 1.57, 3.4, 1, 3.4, { size: 0.3, to: 0.7, life: 0.34, color: '#f3ecdf', a: 0.7 }); this.sound('jump', h.rx, { mine }); } }
  land(e, world, locals) { const h = world.heroes[e.id], a = this.actors.list.get(e.id); if (!h || !a) return; a.p.land(e.speed); if (e.speed < 9) return; const k = clamp((e.speed - 9) / 30, 0, 1), { fx } = this; for (const s of [-1, 1]) fx.paint.add('dust', { x: h.rx + s * 0.5, y: h.ry + 0.2, vx: s * (2.5 + k * 4), vy: 0.5, size: 0.5 + k * 0.4, to: 1 + k * 0.9, life: 0.36, sx: s, color: '#f3ecdf', a: 0.75, fade: 0.7 }); if (e.speed > 32) { fx.paint.add('crack', { x: h.rx, y: h.ry + 0.04, z: 1.4, size: 2.4, life: 0.8, sy: 0.24, color: '#2a2433', a: 0.7 }); this.eye.hit(0.14); } this.sound('land', h.rx, { k, mine: this.mine(e.id, world, locals) }); }
  dodge(e, world, locals) { const h = world.heroes[e.id]; if (!h) return; const { fx } = this; if (e.perfect) { fx.light.add('spark', { x: h.rx, y: h.ry + 1, z: 1, size: 3.6, to: 0.2, life: 0.32, spin: 5, color: '#ffffff' }); fx.arcs.add({ x: h.rx, y: h.ry + 1, r0: 0.6, r: 3, life: 0.4, thick: 0.16, color: '#8ee6ff' }); this.sound('perfect', h.rx, { mine: this.mine(e.id, world, locals) }); } else { fx.spray(fx.paint, 'puff', 3, h.rx, h.ry + 0.4, Math.atan2(-h.vy, -h.vx || -h.face), 0.9, 2, 6, { size: 0.35, to: 0.8, life: 0.3, color: '#eef3ff', a: 0.7 }); this.sound('dodge', h.rx, { mine: this.mine(e.id, world, locals) }); } }
  ledge(e, world, locals) { const h = world.heroes[e.id]; if (h) { this.fx.spray(this.fx.light, 'spark', 4, h.rx + h.face * 0.5, h.ry + 1.9, 1.57, 3, 2, 5, { size: 0.3, life: 0.3, color: '#ffe9a8' }); this.sound('ledge', h.rx, { mine: this.mine(e.id, world, locals) }); } }
  spawn(e, world) { const h = world.heroes[e.id]; if (!h) return; const c = sideOf(world, h).color, { fx } = this; fx.beams.flash(h.rx, h.ry - 1, h.rx, h.ry + 26, 2.6, c, 0.6, 2); fx.beams.flash(h.rx, h.ry - 1, h.rx, h.ry + 26, 1.1, '#ffffff', 0.4, 0); fx.arcs.add({ x: h.rx, y: h.ry + 0.1, r0: 0.4, r: 2.8, life: 0.5, thick: 0.26, color: c, squash: 0.3 }); fx.spray(fx.light, 'shard', 9, h.rx, h.ry + 0.4, 1.57, 1, 4, 13, { size: 0.35, to: 0.1, life: 0.7, color: c }); this.sound('spawn', h.rx); }

  /** A swing's arc of light, timed to land with the blow. */
  swing(e, world, locals) {
    const h = world.heroes[e.id], s = SWING[e.act]; if (!h || !s || !this.eye.sees(h.rx, h.ry, 4)) return; const d = LINE[h.hero], f = FEEL[h.hero], shot = f.shot && h.ground && e.act.startsWith('jab'); if (shot) return; const mv = MOVES[e.act], on = Math.max(0, (mv.on - 1.5) * f.tempo / 60), big = h.h / 1.9 * d.reach, F = h.face, col = d.glow;
    const from = F > 0 ? s[3] * R : (180 - s[3]) * R, sweep = s[4] * R * F, life = 0.2 + (e.act === 'smash' ? 0.12 : 0), x = h.rx + s[0] * F * big, y = h.ry + s[1] * h.h / 1.9, base = { x, y, from, sweep, delay: on, vx: h.vx * 0.5, vy: h.vy * 0.5 };
    this.fx.arcs.add({ ...base, r: s[2] * big, life, thick: s[5], color: h.hero === 'docket' ? '#ff9a5a' : h.hero === 'overtime' ? '#ffd35a' : d.color, a: 0.8 }); if (e.act === 'smash' || e.act === 'jab3') this.fx.arcs.add({ ...base, r: s[2] * big * 0.72, life: life * 0.8, thick: s[5] * 0.7, color: col, a: 0.7 });
    if (h.hero === 'clickbait' && e.act !== 'jab1') for (let i = 0; i < 2; i++) this.fx.arcs.add({ x: h.rx + F * 1.1, y: h.ry + 1.2, r0: 0.2, r: 1.3 + i * 0.6, from: F > 0 ? -0.6 : Math.PI - 0.6, sweep: 1.2, life: 0.24, delay: on + i * 0.04, thick: 0.18, color: '#ff8ae6', vx: F * 9 });
    if (h.hero === 'overtime' && (e.act === 'smash' || e.act === 'jab3')) this.fx.light.add('flame', { x: h.rx - F * 0.4, y: h.ry + 1.2, vx: -F * 8, size: 1, to: 0.2, life: 0.25, delay: on, color: '#ffc21a', rot: F * 1.57 });
    this.sound('swing', h.rx, { k: e.act === 'smash' ? 1 : e.act === 'jab1' || e.act === 'jab2' ? 0.25 : 0.55, delay: on * 0.6, hero: h.hero, mine: this.mine(e.id, world, locals) });
  }
  shot(e, world) { const { fx } = this; if (!this.eye.sees(e.x, e.y, 3)) return; if (e.type === 'bolt') { this.things.fired(e.x, e.y); fx.light.add('flash', { x: e.x, y: e.y, z: 0.8, size: 2, to: 0.6, life: 0.12, color: '#ffffff' }); this.sound('bolt', e.x); return; } if (e.type === 'spark') { this.sound('pew', e.x, { k: 0.3 }); return; } if (e.type === 'robot') { this.sound('whistle', e.x, { k: 0.5 }); return; }
    const c = { token: '#35e0ff', coin: '#ffd23f', pulse: '#ff9d2e', orb: '#35e0ff', cursor: '#d38bff', tape: '#ff5a3a', bag: '#4fe0a2', vial: '#ff9ab0', post: '#ff4fd8', satshot: '#ffb84a', flare: '#ff9d2e' }[e.type] || '#ffffff', big = /orb|cursor|post|tape/.test(e.type); fx.light.add('flash', { x: e.x, y: e.y, z: 0.8, size: big ? 1.9 : 1.1, to: 0.4, life: 0.11, color: c, rot: rnd() * 6 }); this.sound(big || e.type === 'bag' || e.type === 'vial' ? 'throw' : 'pew', e.x, { k: big ? 1 : 0.6, type: e.type }); }

  // ---------------------------------------------------------------- abilities
  cast(e, world, locals) {
    const h = world.heroes[e.id]; if (!h) return; const d = LINE[h.hero], { fx } = this, y = h.ry + 1, ult = e.slot === 3, mine = this.mine(e.id, world, locals), a = this.actors.list.get(e.id);
    if (a && ult) a.p.express(7, 1); if (this.eye.sees(h.rx, h.ry, 5)) {
      fx.arcs.add({ x: h.rx, y, r0: 2, r: 0.5, life: 0.2, thick: 0.12, color: d.color, a: 0.9 }); fx.light.add('soft', { x: h.rx, y, size: ult ? 6 : 2.6, to: 1, life: 0.26, color: d.color, a: 0.6 });
      if (e.yes) { fx.arcs.add({ x: h.rx, y, r0: 0.6, r: ult ? 5.5 : 2.7, life: 0.42, thick: 0.11, color: '#ffd84a', delay: 0.05 }); fx.spray(fx.light, 'spark', ult ? 16 : 9, h.rx, y, 1.57, TAU, 5, 13, { size: 0.7, to: 0.1, life: 0.5, color: d.glow, drag: 2, spin: 4 }); }
      if (ult) { fx.beams.flash(h.rx, h.ry - 0.5, h.rx, h.ry + 60, 2.6, d.color, 0.5, 2); fx.spray(fx.paint, 'streak', 12, h.rx, y, 0, TAU, 12, 30, { size: 1.3, life: 0.36, color: d.color, stretch: 0.02, sy: 0.5 }); }
    }
    if (ult) { this.eye.hit(0.3); if (mine) this.eye.lean(h.rx, h.ry + 2, 0.9); this.sound('ult', h.rx, { hero: h.hero, mine }); if (this.audio) this.audio.duck(0.4, 0.5); } else this.sound('cast', h.rx, { hero: h.hero, slot: e.slot, yes: e.yes, mine });
  }
  /** The forecast's roll. When it comes true you must notice; when it doesn't, nobody makes a fuss. */
  roll(e, world, locals, session) {
    const h = world.heroes[e.id]; if (!h || !e.yes) return; const o = world.odds ? (world.odds[e.fid] || {}).odds : null, long = o != null && o < 0.4, mine = this.mine(e.id, world, locals); if (!this.eye.sees(h.rx, h.ry, 2)) return;
    const { fx } = this; fx.light.add('star', { x: h.rx, y: h.ry + 2.9, z: 1, vy: 1.2, size: long ? 2.4 : 1.2, to: 0.3, life: 0.6, spin: 4, color: '#ffe27a' }); if (mine || long) this.sound('true', h.rx, { k: long ? 1 : 0.4, mine });
    if (long) { fx.spray(fx.paint, 'star', 12, h.rx, h.ry + 1.6, 1.57, TAU, 5, 15, { size: 0.5, to: 0.2, life: 0.9, color: '#ffd23f', g: 9, spin: 7 }); fx.arcs.add({ x: h.rx, y: h.ry + 1, r0: 0.6, r: 8, life: 0.7, thick: 0.07, color: '#ffd84a' }); if (mine) { this.eye.lean(h.rx, h.ry + 1.6, 1.1); if (locals.length < 2) this.ease(session, 0.35, 0.16); } }
  }
  boom(e) {
    const { fx, eye } = this, { x, y, r, kind } = e; if (!eye.sees(x, y, r + 4)) return; const K = KIND[kind] || KIND.blunt, n = clamp(r * 2.2, 4, 22); fx.arcs.add({ x, y, r0: r * 0.3, r: r * 1.04, life: 0.32 + r * 0.012, thick: Math.min(0.2, 0.42 / r + 0.05), color: K[0], a: 0.9 }); fx.light.add('soft', { x, y, size: Math.min(8, r * 1.8), to: r * 0.7, life: 0.2, color: K[0], a: 0.5 });
    if (kind === 'blunt') { fx.arcs.add({ x, y: y + 0.1, r0: 0.5, r: r * 1.12, life: 0.36, thick: 0.18, color: '#fff3d4', squash: 0.2 }); fx.spray(fx.paint, 'puff', n, x, y, 1.57, 3.0, 3, 5 + r * 1.7, { size: 0.7, to: 1.6, life: 0.55, color: '#efe6d6', a: 0.85, drag: 3, fade: 0.7 }); fx.spray(fx.paint, 'bit', n * 0.8, x, y, 1.57, 1.9, 7, 16, { size: 0.24, life: 0.8, color: '#6d6780', g: 34, spin: 8 }); if (r > 2.4) fx.paint.add('crack', { x, y: y + 0.02, z: 1.5, size: Math.min(5.5, r * 1.3), life: 1.2, sy: 0.16, color: '#3a3346', a: 0.6, fade: 0.5 }); }
    else if (kind === 'heat') { fx.light.add('pow', { x, y, z: 1, size: r * 1.7, to: r * 2.3, life: 0.2, color: '#fff1c9', rot: rnd() }); fx.spray(fx.light, 'flame', n, x, y, 1.57, TAU, 2, r * 3, { size: 1.3, to: 0.2, life: 0.5, color: '#ff9d2e', drag: 2 }); fx.spray(fx.paint, 'puff2', n * 0.5, x, y, 1.57, TAU, 1, r * 2, { size: 0.9, to: 2, life: 0.8, color: '#6a5a62', a: 0.6 }); }
    else if (kind === 'coin') fx.spray(fx.paint, 'coin', n, x, y, 1.57, 2.8, 5, 8 + r * 1.2, { size: 0.42, life: 0.9, color: '#ffd23f', g: 22, spin: 9, floor: y - 1.2 });
    else if (kind === 'bio') { fx.spray(fx.paint, 'plus', n * 0.8, x, y, 1.57, TAU, 2, r * 1.6, { size: 0.42, to: 0.2, life: 0.8, color: '#ffffff', drag: 2 }); fx.spray(fx.paint, 'heart', n * 0.4, x, y, 1.57, TAU, 2, r * 1.3, { size: 0.36, life: 0.8, color: '#ff8aa4', drag: 2 }); }
    else if (kind === 'psi') { fx.arcs.add({ x, y, r0: r * 0.1, r: r * 0.7, life: 0.36, thick: 0.08, color: '#ffffff', delay: 0.06 }); fx.spray(fx.light, 'bit', n * 0.7, x, y, 1.57, TAU, 2, r * 2.4, { size: 0.26, to: 0.05, life: 0.45, color: '#d38bff', drag: 2 }); }
    else if (kind === 'slash') for (const s of [-0.7, 0.7]) fx.beams.flash(x - Math.cos(s) * r, y - Math.sin(s) * r, x + Math.cos(s) * r, y + Math.sin(s) * r, 0.7, '#d38bff', 0.24, 0);
    else if (kind === 'loud') { for (let i = 1; i < 3; i++) fx.arcs.add({ x, y, r0: 0.4, r: r * (0.4 + i * 0.24), life: 0.45, delay: i * 0.07, thick: 0.06, color: '#ff6ae0' }); fx.spray(fx.paint, rnd() < 0.5 ? 'bubble' : 'bell', clamp(r, 3, 8), x, y, 1.57, 2.6, 4, 10, { size: 0.55, life: 0.8, color: '#ff8ae6', g: 8 }); fx.spray(fx.paint, 'smile', 3, x, y, 1.57, 2, 5, 9, { size: 0.5, life: 0.8, color: '#ffd23f', g: 10, spin: 2 }); }
    if (r > 1.5) eye.hit(clamp(r * 0.035, 0.05, 0.34)); this.sound('boom', x, { k: clamp(r / 8, 0.12, 1), kind });
  }

  // ---------------------------------------------------------------- the war around you
  agentdown(e, world, locals) {
    const { fx } = this, c = SIDE(e.team), by = world.heroes[e.by]; if (!this.eye.sees(e.x, e.y, 2)) return; fx.paint.add('puff', { x: e.x, y: e.y + 0.6, size: 0.7, to: 1.5, life: 0.36, color: '#f3ecdf', a: 0.85, fade: 0.7 }); fx.spray(fx.paint, 'bit', e.type === 'heavy' ? 9 : 5, e.x, e.y + 0.6, 1.57, 2.6, 4, 10, { size: 0.2, life: 0.6, color: c, g: 28, spin: 8, floor: 0.1 }); fx.light.add('flash', { x: e.x, y: e.y + 0.6, size: 1.4, to: 0.3, life: 0.12, color: '#ffffff' });
    if (by && by.team !== e.team && world.war !== false) fx.spray(fx.paint, 'shard', this.mine(e.by, world, locals) ? 4 : 2, e.x, e.y + 0.7, 1.57, 2.2, 5, 9, { size: 0.36, to: 0.16, life: 0.85, color: '#9ff2ff', homeId: e.by, g: 4, spin: 5, fade: 0.15 }); this.sound('pop', e.x, { mine: this.mine(e.by, world, locals), k: e.type === 'heavy' ? 1 : 0.4 });
  }
  pay(e, world, locals) { const near = this.eye.sees(e.x, e.y, 0); if (near) this.fx.spray(this.fx.paint, 'shard', clamp(e.n / 8, 3, 12), e.x, e.y, 1.57, 2.4, 4, 10, { size: 0.42, to: 0.14, life: 0.9, color: '#9ff2ff', g: 9, spin: 6 }); if (world.heroes.some(h => locals.includes(h.slot) && h.team === e.team)) this.sound('pay', e.x, { k: clamp(e.n / 90, 0.2, 1) }); }
  age(e, world, locals) {
    const c = SIDE(e.team), core = world.structs.find(s => s.type === 'core' && (s.home ?? s.team) === e.team), { fx } = this, us = world.heroes.some(h => locals.includes(h.slot) && h.team === e.team); if (core) { for (let i = 0; i < 3; i++) fx.arcs.add({ x: core.x, y: 3, r0: 1, r: 14 + i * 9, life: 0.9, delay: i * 0.12, thick: 0.12, color: c }); fx.beams.flash(core.x, 0, core.x, 46, 6, c, 1.1, 2); }
    for (const h of world.heroes) if (h.team === e.team && h.out <= 0) { fx.beams.flash(h.rx, h.ry, h.rx, h.ry + 16, 1.8, c, 0.7, 2); fx.spray(fx.light, 'spark', 7, h.rx, h.ry + 1, 1.57, TAU, 3, 8, { size: 0.5, to: 0.1, life: 0.7, color: c }); } if (us) this.eye.hit(0.2); this.sound('age', null, { us, k: e.age / (AGES.length - 1) });
  }
  draft(e, world, locals) { if (this.mine(e.id, world, locals)) this.sound('draft'); }
  card(e, world, locals) { const h = world.heroes[e.id]; if (!h) return; const { fx } = this; fx.paint.add('sheet', { x: h.rx, y: h.ry + 2.6, z: 1, vy: 1, size: 1.1, to: 0.3, life: 0.6, spin: 6, color: '#fff7e4' }); fx.spray(fx.light, 'spark', 8, h.rx, h.ry + 1, 1.57, TAU, 3, 9, { size: 0.5, to: 0.1, life: 0.6, color: '#ffe27a' }); this.sound('card', h.rx, { mine: this.mine(e.id, world, locals) }); }
  build(e, world) { const s = world.structs.find(o => o.id === e.struct); if (s) { this.fx.spray(this.fx.paint, 'puff', 7, s.x, s.y + 0.3, 1.57, 3, 2, 6, { size: 0.6, to: 1.3, life: 0.5, color: '#efe6d6', a: 0.8 }); this.sound('build', s.x); } }
  built(e, world) { const s = world.structs.find(o => o.id === e.struct); if (s) { const c = SIDE(e.team); this.fx.arcs.add({ x: s.x, y: s.y + 1.4, r0: 1, r: 4.5, life: 0.5, thick: 0.2, color: c }); this.fx.spray(this.fx.light, 'spark', 10, s.x, s.y + 1.5, 1.57, TAU, 4, 10, { size: 0.6, to: 0.1, life: 0.6, color: c }); this.sound('built', s.x); } }
  destroy(e, world) {
    const s = world.structs.find(o => o.id === e.struct); if (!s) return; const { fx } = this, c = SIDE(e.team), big = e.what === 'core' ? 2 : e.what === 'tower' || e.what === 'wonder' ? 1.3 : 0.8; const y = s.y + 2.6;
    for (let i = 0; i < 4 * big; i++) { const x = s.x + (rnd() - 0.5) * 4 * big, yy = s.y + rnd() * 5 * big; fx.light.add('pow', { x, y: yy, z: 1, size: 2.4 * big, to: 3.4 * big, life: 0.2, delay: i * 0.08, color: '#fff1c9', rot: rnd() * 6 }); fx.paint.add('puff', { x, y: yy, z: 0.8, vy: 2, size: 1.2 * big, to: 3.6 * big, life: 1.1, delay: i * 0.08, rot: rnd() * 6, color: '#5d5666', a: 0.85, fade: 0.7 }); }
    fx.spray(fx.paint, 'bit', 26 * big, s.x, y, 1.57, 2.6, 8, 24, { size: 0.42, life: 1.4, color: '#8d8a9c', g: 30, spin: 9, floor: s.y + 0.15 }); fx.spray(fx.light, 'flame', 14 * big, s.x, y, 1.57, TAU, 3, 14, { size: 1.8, to: 0.2, life: 0.7, color: '#ff9d2e', drag: 2 }); fx.spray(fx.paint, 'shard', 10 * big, s.x, y, 1.57, 2, 8, 18, { size: 0.5, life: 1.1, color: c, g: 20, spin: 8 }); fx.arcs.add({ x: s.x, y, r0: 1, r: 12 * big, life: 0.7, thick: 0.16, color: c });
    this.eye.hit(this.eye.sees(s.x, s.y, 8) ? 0.6 * big : 0.1); this.sound('destroy', s.x, { k: big / 2 });
  }
  site(e, world, locals) { const s = world.sites.find(o => o.id === e.id); if (!s) return; const c = SIDE(e.team); this.fx.arcs.add({ x: s.x, y: s.y + 0.4, r0: 1, r: 7, life: 0.6, thick: 0.2, color: c }); this.fx.beams.flash(s.x, s.y, s.x, s.y + 20, 3, c, 0.7, 2); this.fx.spray(this.fx.light, 'spark', 14, s.x, s.y + 1, 1.57, TAU, 4, 12, { size: 0.6, to: 0.1, life: 0.7, color: c }); this.sound('site', s.x, { us: world.heroes.some(h => locals.includes(h.slot) && h.team === e.team) }); }

  /** The clock has passed a forecast's month. */
  world(e, world) {
    const ev = EVENTS[e.i], was = world.timeline.find(t => t.i === e.i); this.sound(e.yes ? 'worldyes' : 'worldno', null, { settle: 0.34, k: 1 - (was ? was.odds : 0.5), effect: e.yes && ev ? ev.effect : null }); if (!ev || !e.yes) { if (ev && ev.effect === 'biodefence') this.sweep('#9be05a', 'bub'); return; } const all = { fastcd: ['#35e0ff', 'zig'], brownout: ['#ffd23f', 'zig'], buildout: ['#9ff2ff', 'shard'], election: ['#ffffff', 'tick'], shock: ['#ff7a45', 'shard'], pause: ['#bfe8ff', 'ice'], waves: ['#ffffff', 'bot'], boom: ['#ffd23f', 'coin'], dividend: ['#3ddc97', 'coin'], caps: ['#ff7a45', 'lock'], swap: ['#ff4fd8', 'flip'], heavies: ['#ffc21a', 'bot'], cures: ['#ff9ab0', 'heart'], repairs: ['#4cc9f0', 'plus'], ults: ['#ffe27a', 'star'], longwait: ['#d38bff', 'clock'], biodefence: ['#8fe0c0', 'plus'] }[ev.effect]; if (all) this.sweep(...all); this.eye.hit(0.22);
  }
  /** Something for everyone: it falls across the whole view. */
  sweep(color, shape) { const { fx, eye } = this, h = eye.w / eye.cam.aspect; for (let i = 0; i < 26; i++) fx.paint.add(shape, { x: eye.x + (rnd() - 0.5) * eye.w * 1.1, y: eye.y + h * (0.5 + rnd() * 0.3), z: rnd() * 3 - 2, vy: -5 - rnd() * 6, vx: (rnd() - 0.5) * 2, size: 0.45 + rnd() * 0.4, life: 1.8 + rnd(), delay: rnd() * 0.6, spin: (rnd() - 0.5) * 6, rot: rnd() * 6, color, a: 0.9, fade: 0.3 }); fx.arcs.add({ x: eye.x, y: eye.y, r0: 2, r: eye.w * 0.75, life: 0.9, thick: 0.07, color }); }
  boss(e, world) { const b = world.boss, x = b ? b.rx : 0, y = b ? b.ry : 21, { fx, eye } = this; if (e.what === 'arrive') { fx.beams.flash(x, y + 24, x, 15, 9, '#ffcf6a', 1.6, 2); for (let i = 0; i < 4; i++) fx.arcs.add({ x, y: 21, r0: 20 + i * 5, r: 2, life: 1.1, delay: i * 0.12, thick: 0.08, color: '#ffe9b8' }); } if (e.what === 'claim' || e.what === 'down') { const c = SIDE(e.team); for (let i = 0; i < 4; i++) fx.arcs.add({ x, y, r0: 1, r: 12 + i * 7, life: 0.9, delay: i * 0.08, thick: 0.14, color: c }); fx.spray(fx.light, 'spark', 26, x, y, 0, TAU, 8, 26, { size: 1.1, to: 0.1, life: 0.9, color: c, drag: 1.5 }); eye.hit(0.6); } eye.hit(0.25); this.sound('boss' + e.what, x); }
  wonder(e, world) { this.sound('wonder' + e.what, null); const t = world.structs.find(s => s.build === 'wonder' && (s.home ?? s.team) === e.team); if (t && e.what === 'done') { const c = SIDE(e.team); this.fx.beams.flash(t.x, 3, t.x, 46, 5, c, 1.6, 2); for (let i = 0; i < 4; i++) this.fx.arcs.add({ x: t.x, y: 4, r0: 1, r: 10 + i * 8, life: 1, delay: i * 0.12, thick: 0.1, color: c }); } this.eye.hit(0.3); }
  ready(e) { this.sound(e.n > 0 ? 'count' : 'go'); }
  closing() { this.sound('closing'); this.eye.hit(0.4); }
  ping(e, world) { const h = world.heroes[e.id]; if (h) { for (let i = 0; i < 3; i++) this.fx.arcs.add({ x: h.rx, y: h.ry + 1, r0: 0.5, r: 5, life: 0.7, delay: i * 0.16, thick: 0.1, color: sideOf(world, h).color }); this.sound('ping', h.rx); } }
  over(e, world, locals, session) { this.ease(session, 0.3, 0.35); const c = world.mode === 'war' ? SIDE(e.winner) : world.heroes[e.winner] ? sideOf(world, world.heroes[e.winner]).color : '#ffffff'; this.sweep(c, 'star'); this.sweep('#ffffff', 'bit'); this.eye.hit(0.5); const won = world.heroes.some(h => locals.includes(h.slot) && (world.mode === 'war' ? h.team === e.winner : h.id === e.winner)); this.sound(won ? 'win' : 'lose'); }
}
