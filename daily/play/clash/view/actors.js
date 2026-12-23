// The heroes on stage: one puppet each, plus everything that hangs about them: ring, shadow, trails, and a picture for every status.
import { FFA_COLORS, FX, HEROES, TEAMS } from '../data.js';
import { floorAt, stageOf } from '../sim/stage.js';
import { B } from './rig.js';
import { TAU, clamp, ease } from './gl.js';

/** The two colours a hero wears: its side's in a war, its own in a brawl. */
export const sideOf = (world, h) => (world.war || world.mode === 'war' ? TEAMS[h.team] : { color: FFA_COLORS[h.team % FFA_COLORS.length], deep: '#14181f' });
const P = [0, 0, 0], GLOWS = Object.fromEntries(Object.values(HEROES).map(h => [h.key, h.glow]));

export class Actors {
  constructor(cast, fx, group) { this.cast = cast; this.fx = fx; this.group = group; this.list = new Map(); this.extra = new Map(); this.t = 0; this.markers = false; this.quality = 1; }

  /** The puppet for a hero, made (or remade, if it changed) when first needed. */
  get(world, h) {
    let a = this.list.get(h.id); const key = `${h.hero}|${h.skin}|${h.team}`;
    if (a && a.key !== key) { this.drop(a); a = null; }
    if (!a) {
      const side = sideOf(world, h), p = this.cast.puppet(h.hero, side, h.skin); a = { key, p, side, flash: 0, tick: Math.random(), dust: 0, on: true, gone: 0, floor: 0, warm: 0, ghost: 0 };
      this.group.add(p.view.body); this.list.set(h.id, a);
    }
    return a;
  }
  drop(a) { this.group.remove(a.p.view.body); a.p.dispose(); }

  update(world, dt, locals) {
    this.t += dt; const fx = this.fx, stage = stageOf(world.map), time = this.t;
    for (let i = 0; i < world.heroes.length; i++) {
      const h = world.heroes[i], a = this.get(world, h), p = a.p, v = p.view, u = v.u, on = h.out <= 0, mine = locals.includes(h.slot), color = a.side.color, fl = h.fx;
      v.body.visible = on; if (!on) { a.on = false; continue; }
      if (!a.on) { a.on = true; for (const c of p.chains) c.fresh = true; }
      const floor = floorAt(stage, h.rx, h.ry + 0.25, world.time, h.w * 0.4); a.floor = floor; p.update(dt, h, floor > -900 ? floor : -99);
      const s = p.scale, x = h.rx, y = h.ry, mid = y + h.h * 0.5;
      // what shows on the body
      a.flash = Math.max(0, a.flash - dt * 9); const blink = h.inv > 0.05 && h.state !== 'dash' ? 0.22 + 0.22 * Math.sin(time * 26) : 0;
      u.uFlash.value.w = Math.max(a.flash, blink * 0.8, h.state === 'charge' ? (0.12 + 0.2 * clamp(h.actT / 0.8, 0, 1)) * (0.5 + 0.5 * Math.sin(time * 42)) : 0);
      const tone = u.uTone.value, q = ease(12, dt); tone.x += ((fl & FX.FROZEN ? 1 : 0) - tone.x) * q; tone.y += ((fl & FX.BURN ? 1 : 0) - tone.y) * q; tone.z += ((fl & FX.POISON ? 0.8 : 0) - tone.z) * q; tone.w += ((fl & FX.GOLDEN ? 0.75 : 0) - tone.w) * q;
      u.uFade.value += ((fl & FX.INVIS ? (mine || this.ally(world, h, locals) ? 0.4 : 0.05) : 1) - u.uFade.value) * q; u.uGlitch.value = h.hero === 'fork' ? (fl & FX.HASTE ? 0.1 : Math.sin(time * 1.3 + i) > 0.975 ? 0.18 : 0) : fl & FX.STEERED ? 0.12 : 0;
      v.ink.visible = !(fl & FX.INVIS);
      // on the floor
      if (!(fl & FX.INVIS) || mine) {
        const up = clamp((y - floor) / 9, 0, 1), z = h.rz || 0;
        if (floor > -900) { fx.marks.put(0, x, floor + 0.03, 0.1 + z, 0.85 * s * (1 - up * 0.4), '#0a0814', 0.85 * (1 - up)); fx.marks.put(this.markers && h.team % 2 === 1 ? 2 : 1, x, floor + 0.05, 0.12 + z, (mine ? 1.12 : 0.95) * s, color, (mine ? 1 : 0.72) * (1 - up * 0.75)); }
      }
      this.moving(a, h, p, dt, floor, color); this.status(world, a, h, dt, mid, s, color);
    }
    for (const [id, a] of this.list) if (!world.heroes.some(h => h.id === id)) { this.drop(a); this.list.delete(id); }
  }
  ally(world, h, locals) { return world.mode === 'war' && world.heroes.some(o => locals.includes(o.slot) && o.team === h.team); }

  /** Dust, trails and speed lines. */
  moving(a, h, p, dt, floor, color) {
    const fx = this.fx, x = h.rx, y = h.ry, sp = Math.hypot(h.vx, h.vy), mid = y + h.h * 0.5; a.dust -= dt;
    if (h.state === 'run' && Math.abs(h.vx) > 7 && a.dust < 0) { a.dust = 0.13; fx.paint.add('dust', { x: x - h.face * 0.4, y: y + 0.18, z: 0.5, vx: -h.vx * 0.12, vy: 0.7, size: 0.36, to: 0.7, life: 0.32, color: '#efe6da', a: 0.55, fade: 0.8, sx: -h.face }); }
    if (h.state === 'tumble' || (h.state === 'hit' && sp > 16)) {
      fx.trails.feed('t' + h.id, x, mid, -0.2, 1.5, color, 0.85);
      if (a.dust < 0 && sp > 14) { a.dust = 0.035; fx.paint.add(Math.random() < 0.5 ? 'puff' : 'puff2', { x: x + (Math.random() - 0.5) * 0.7, y: mid + (Math.random() - 0.5) * 0.7, z: -0.3, vx: h.vx * 0.06, vy: h.vy * 0.06 + 0.5, size: 0.75, to: 0.2, life: 0.5, rot: Math.random() * TAU, color: '#f3ecdf', a: 0.85, fade: 0.5 }); }
    } else if (h.state === 'dash') { fx.trails.feed('d' + h.id, x, mid, -0.2, 1.5, color, 0.7); }
    else if (h.fx & FX.HASTE) { p.spot(B.CHEST, 0, 0.3, 0, P); fx.trails.feed('h' + h.id, P[0], P[1], -0.2, 0.9, '#35e0ff', 0.6); }
    if (h.vy < -30 && !h.ground && a.dust < 0) { a.dust = 0.05; fx.light.add('streak', { x: x + (Math.random() - 0.5) * 0.9, y: y + 1.8, vy: 6, rot: Math.PI / 2, size: 1.1, life: 0.16, color: '#ffffff', a: 0.5, sy: 0.35 }); }
    const act = h.act; // blades and big swings leave light behind them
    if (h.state === 'attack' && h.actT > h.actD * 0.2 && h.actT < h.actD * 0.6) {
      if (h.hero === 'lace') { p.spot(B.WEP, 0, 1.15, 0, P); fx.trails.feed('w' + h.id, P[0], P[1], 0.3, 0.5, '#d38bff', 1); if (act !== 'jab1' && act !== 'up') { p.spot(B.WEP2, 0, 1.15, 0, P); fx.trails.feed('v' + h.id, P[0], P[1], 0.2, 0.42, '#d38bff', 0.9); } }
      else if (h.hero === 'docket') { p.spot(B.WEP, 0, 1.1, 0.3, P); fx.trails.feed('w' + h.id, P[0], P[1], 0.3, 0.8, '#ff8a4a', 0.75); }
      else if (h.hero === 'placebo') { p.spot(B.WEP, 0, 1.2, 0, P); fx.trails.feed('w' + h.id, P[0], P[1], 0.3, 0.45, '#ffb3c4', 0.9); }
      else if (h.hero === 'overtime') { p.spot(B.HAND_R, 0, -0.1, 0, P); fx.trails.feed('w' + h.id, P[0], P[1], 0.3, 0.85, '#ffd35a', 0.7); }
    }
  }

  /** A picture for each status, small and above or around the hero so it never hides the fight. */
  status(world, a, h, dt, mid, s, color) {
    const fl = h.fx; if (!fl) return; const fx = this.fx, t = this.t, x = h.rx, top = h.ry + h.h + 0.35; a.tick -= dt; const beat = a.tick < 0; if (beat) a.tick = 0.11;
    const r = Math.random, near = (w = 1) => x + (r() - 0.5) * w * s;
    if (fl & FX.STUN || h.state === 'stun' && !(fl & FX.FROZEN)) for (let i = 0; i < 3; i++) { const k = t * 5 + i * TAU / 3; fx.light.put('star', x + Math.cos(k) * 0.62, top + 0.05 + Math.sin(k) * 0.14, Math.sin(k) > 0 ? -0.3 : 0.7, 0.34, t * 3 + i, '#ffe27a'); }
    if (fl & FX.SILENCE) fx.paint.put('lock', x, top + 0.38, 0.7, 0.62 + Math.sin(t * 9) * 0.03, Math.sin(t * 7) * 0.12, '#ff7a45');
    if (fl & FX.REVERSE) fx.paint.put('flip', x, top + 0.4, 0.7, 0.78, 0, '#d38bff', 1, Math.sin(t * 8) > 0 ? 1 : -1);
    if (fl & FX.STEERED) for (const k of [-0.34, 0, 0.34]) fx.beams.put(x + k, h.ry + h.h * 0.8, x + k * 2.2, top + 3.4, 0.09, '#d38bff', 0.7, 0, k);
    if (fl & FX.CHARM && beat) fx.paint.add('heart', { x: near(1.1), y: mid + r() * 0.9, vy: 1.6, size: 0.24, to: 0.46, life: 0.8, spin: r() - 0.5, color: '#ff5fb8' });
    if (fl & FX.BURN && beat) fx.light.add('flame', { x: near(0.9), y: h.ry + 0.3 + r() * 1.2, vy: 2.4, size: 0.5, to: 0.1, life: 0.42, color: r() < 0.5 ? '#ff8a2a' : '#ffc14a', a: 0.9 });
    if (fl & FX.POISON && beat) fx.paint.add('bub', { x: near(1), y: h.ry + 0.4 + r(), vy: 1.5, size: 0.14, to: 0.34, life: 0.7, color: '#9be05a' });
    if (fl & FX.SLOW && beat) fx.paint.add('drip', { x: near(1), y: mid + 0.5, vy: -1.4, size: 0.3, life: 0.45, color: '#7fb2ff', a: 0.8 });
    if (fl & FX.SLOWTIME) { fx.paint.put('clock', x, top + 0.42, 0.7, 0.62, -t * 0.7, '#e9c8ff'); if (beat) fx.arcs.add({ x, y: mid, r0: 0.5, r: 1.5, life: 0.7, thick: 0.1, color: '#d38bff', a: 0.55 }); }
    if (fl & FX.GOLDEN && beat) fx.light.add('spark', { x: near(1.5), y: h.ry + r() * 2, vy: 1.4, size: 0.34, to: 0.05, life: 0.55, spin: 3, color: '#ffd84a' });
    if (fl & FX.FROZEN) { for (let i = 0; i < 4; i++) fx.paint.put('ice', x + [-0.55, 0.5, -0.15, 0.25][i] * s, h.ry + [0.35, 0.5, 1.3, 0.15][i] * s, 0.72, [0.95, 1.05, 0.85, 0.7][i] * s, [0.2, -0.3, 0.1, -0.5][i], '#d6f2ff', 0.5); }
    if (fl & FX.IMMUNE) { fx.light.put('hex', x, mid, 0.7, 2.7 * s, t * 0.7, '#ff9ab0', 0.55); fx.light.put('hex', x, mid, 0.6, 2.3 * s, -t * 0.9, '#ffffff', 0.35); }
    if (fl & FX.COUNTER) { fx.light.put('hoop', x + h.face * 0.55, mid + 0.15, 0.75, 1.7 + Math.sin(t * 30) * 0.06, t * 2, '#ff4fd8', 0.8); fx.light.put('eye', x + h.face * 0.55, mid + 0.15, 0.8, 0.8, 0, '#ffffff', 0.95); }
    if (fl & FX.FLY && beat) { fx.light.add('soft', { x: x - h.face * 0.4, y: h.ry + 0.8, vy: -3, size: 0.8, to: 0.1, life: 0.4, color: '#ffb84a' }); fx.light.add('streak', { x: x - h.face * 0.5 + (r() - 0.5), y: h.ry + 0.4, vy: -7, rot: Math.PI / 2, size: 0.7, life: 0.3, color: '#ffe0a0', sy: 0.5 }); }
    if (h.ult >= 100 && beat && r() < 0.5) fx.light.add('spark', { x: near(1.4), y: h.ry + r() * 1.8, vy: 1.8, size: 0.26, to: 0.04, life: 0.5, color: GLOWS[h.hero] || '#ffffff' });
  }

  /** Somebody was hit. */
  hurt(id, power) { const a = this.list.get(id); if (a) { a.p.hurt(power); a.flash = Math.max(a.flash, 0.4 + 0.6 * Math.min(1, power * 2.4)); } }
  clear() { for (const a of this.list.values()) this.drop(a); this.list.clear(); }
}
