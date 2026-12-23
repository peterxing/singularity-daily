// Everything that flies: hero shots, ability projectiles, tower bolts. A shot's numbers live in SHOTS (tune.js); abilities.js adds
// what the unusual ones do (steer, own, burst).
import { FEEL, SHOTS, SHOT3 } from './tune.js';
import { abs, dist2, sqrt, rnd } from './math.js';
import { emit, nextId } from './world.js';
import { stageOf } from './stage.js';
import { strike, might } from './combat.js';
import { hitAgent } from './agents.js';
import { hitStruct, structBox } from './structs.js';
import { hitBoss } from './boss.js';
import { burst, shotHit, steerShot } from './abilities.js';

const pool = [];

/** Launch a shot. It belongs to `team` and, when a hero fired it, to `owner`. */
export function shoot(w, type, team, owner, x, y, vx, vy, o = null) {
  const sp = SHOTS[type], s = pool.pop() || {};
  s.id = s.tag = nextId(w);
  s.type = type;
  s.team = team;
  s.owner = owner;
  s.x = s.rx = s.px = x;
  s.y = s.ry = s.py = y;
  s.vx = vx;
  s.vy = vy;
  s.r = sp.r;
  s.t = 0;
  s.life = sp.life;
  s.g = sp.g;
  s.dm = s.km = 1;
  s.big = false;                                       // the third shot of a string: hits harder
  s.pierce = !!sp.pierce;
  s.aim = s.aimAgent = -1;                             // the hero or agent it homes on
  s.agentDmg = 0;                                      // fixed damage to agents and structures, instead of the hero's own
  s.mask = s.structs = 0;                              // heroes and structures already hit, as bits
  s.yes = false;
  s.leg = 0;                                           // which part of its flight it is on
  s.legT = 0;
  s.dead = false;
  if (o) Object.assign(s, o);
  w.shots.push(s);
  emit(w, { k: 'shot', type, x, y });
  return s;
}

/** The short-range shot that three heroes have instead of a jab. Holding Up aims it higher. */
export function fireBasic(w, h, big) {
  if (!w.auth && w.quiet) return;                      // a client going over old inputs again has already fired this one
  const type = FEEL[h.hero].shot, sp = SHOTS[type], up = h.aim > 0 ? 0.55 : 0, k = up ? 0.85 : 1;
  shoot(w, type, h.team, h.id, h.x + h.face * 0.8 * h.m.scale, h.y + 1.15 * h.m.scale,
    h.face * sp.v * k + h.vx * 0.2, sp.v * up + (sp.g ? 3 : 0), big ? { big, dm: SHOT3.dmg, r: sp.r * 1.45 } : null);
}

const HEAVY = { dmg: 0, base: SHOT3.base, grow: SHOT3.grow, ang: SHOT3.ang, kind: 'shot', shot: true };
export const GONE = 0, FLYING = 1, STOPPED = 2;

/** Move a shot on by a tick: FLYING, GONE when it has run its course, or STOPPED by something solid. */
export function fly(w, s, dt) {
  const sp = SHOTS[s.type], stage = stageOf(w.map);
  s.t += dt;
  if (sp.steer) steerShot(w, s, dt);
  else if (s.type === 'bolt') home(w, s, dt);
  if (s.dead) return GONE;
  if (s.g) s.vy -= s.g * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
  if (s.t >= s.life || s.x < stage.l || s.x > stage.r || s.y < stage.b || s.y > stage.t + 20) return GONE;
  return !sp.ghost && blocked(stage, w, s, sp) ? STOPPED : FLYING;
}

export function stepShots(w, dt) {
  const list = w.shots;
  for (let i = 0; i < list.length; i++) {
    const s = list[i], sp = SHOTS[s.type];
    if (s.dead) continue;
    const now = fly(w, s, dt);
    if (now === FLYING) collide(w, s, sp);
    else {
      s.dead = true;
      if (now === STOPPED && sp.burst) burst(w, s);
    }
  }
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.dead) pool.push(s);
    else list[n++] = s;
  }
  list.length = n;
}

/** Whether a shot has met something solid. Bursting shots also land on platforms. */
function blocked(stage, w, s, sp) {
  for (let i = 0; i < stage.solids.length; i++) {
    const b = stage.solids[i];
    if (s.x > b.x0 && s.x < b.x1 && s.y - (sp.burst ? s.r * 0.5 : 0) < b.y && s.y > b.b) return true;
  }
  if (sp.burst && s.vy < 0 && s.team >= 0) {
    for (let i = 0; i < stage.plats.length; i++) {
      const p = stage.plats[i];
      if (!p.dy && s.x > p.x0 && s.x < p.x1 && s.py - s.r * 0.5 >= p.y - 0.05 && s.y - s.r * 0.5 < p.y) return true;
    }
  }
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.type === 'wall' && z.team !== s.team && s.x > z.box.x0 && s.x < z.box.x1 && s.y < z.box.y && s.y > z.box.b) return true;
  }
  return false;
}

/** Tower bolts curve towards their target, gently enough that a dodge beats them. */
function home(w, s, dt) {
  let to = s.aim >= 0 ? w.heroes[s.aim] : null;
  if (to && to.out > 0) to = null;
  if (!to && s.aimAgent >= 0) for (let i = 0; i < w.agents.length; i++) if (w.agents[i].id === s.aimAgent) to = w.agents[i];
  if (!to) return;
  const dx = to.x - s.x, dy = to.y + to.h * 0.5 - s.y, d = sqrt(dx * dx + dy * dy) || 1, sp = SHOTS.bolt.v, k = 9 * dt;
  s.vx += (dx / d * sp - s.vx) * k;
  s.vy += (dy / d * sp - s.vy) * k;
}

/** What a shot does when it lands: the third of a string hits harder. */
export function blowFor(s) {
  const sp = SHOTS[s.type];
  if (!s.big) return sp;
  HEAVY.dmg = sp.dmg;
  HEAVY.kind = sp.kind;
  return HEAVY;
}

export const near = (s, x, y, hw, hh) => abs(s.x - x) < hw + s.r && abs(s.y - y) < hh + s.r;

function collide(w, s, sp) {
  const dir = s.vx === 0 ? (w.tick & 1 ? 1 : -1) : s.vx > 0 ? 1 : -1;
  const back = s.owner >= 0 ? w.heroes[s.owner].rewind : 0, at = ((w.tick - back) & 15) * 2;   // online: where its owner saw everyone
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (v.out > 0 || v.team === s.team || s.mask & (1 << i) || (s.type === 'bolt' && s.aim !== i)) continue;
    if (!near(s, back ? v.trail[at] : v.x, (back ? v.trail[at + 1] : v.y) + v.h / 2, v.w / 2, v.h / 2)) continue;
    if (v.sp.phase && rnd(w) < 0.35) {                 // Zero-Knowledge Proof: straight through
      s.mask |= 1 << i;
      continue;
    }
    if (sp.burst) {
      if (v.inv > 0) continue;
      s.dead = true;
      return burst(w, s);
    }
    if (sp.own) {
      if (!shotHit(w, s, v, dir)) continue;
    } else {
      const hit = strike(w, v, s.owner, blowFor(s), dir, s.dm, s.km, s.x, s.y, s.owner >= 0 ? s.type : null);
      if (!hit && v.inv > 0) continue;                 // dodged: it flies on
      if (hit && s.type === 'cursor') shotHit(w, s, v, dir);
    }
    s.mask |= 1 << i;
    if (!s.pierce) {
      s.dead = true;
      return;
    }
  }
  const m = s.agentDmg || (s.owner >= 0 ? might(w, w.heroes[s.owner]) : 1) * sp.dmg * s.dm;
  for (let i = 0; i < w.agents.length; i++) {
    const g = w.agents[i];
    if (g.dead || g.team === s.team || g.lastShot === s.tag || (s.type === 'bolt' && s.aimAgent !== g.id)) continue;
    if (!near(s, g.x, g.y + g.h / 2, g.w / 2, g.h / 2)) continue;
    if (sp.burst) {
      s.dead = true;
      return burst(w, s);
    }
    g.lastShot = s.tag;
    hitAgent(w, g, s.owner, s.agentDmg || m * 2, dir, s.big ? 5 : 2);
    if (!s.pierce && !sp.own) {
      s.dead = true;
      return;
    }
  }
  if (s.owner < 0 && s.type !== 'spark') return;
  for (let i = 0; i < w.structs.length; i++) {
    const b = w.structs[i], z = structBox(b);
    if (b.hp <= 0 || b.team === s.team || s.structs & (1 << i) || !near(s, b.x, b.y + z[1] / 2, z[0], z[1] / 2)) continue;
    if (sp.burst) {
      s.dead = true;
      return burst(w, s);
    }
    s.structs |= 1 << i;
    hitStruct(w, b, s.owner, s.agentDmg || m * 1.3, s.x, s.y);
    if (!s.pierce) {
      s.dead = true;
      return;
    }
  }
  if (w.boss && w.boss.team !== s.team && !(s.mask & 0x400) && dist2(s.x, s.y, w.boss.x, w.boss.y) < (2.5 + s.r) * (2.5 + s.r)) {
    s.mask |= 0x400;
    hitBoss(w, s.owner, m * 1.3, s.x, s.y);
    if (!s.pierce) s.dead = true;
  }
}
