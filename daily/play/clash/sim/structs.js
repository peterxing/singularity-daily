// Towers, Cores and what stands on the pads.
import { AGES, BUILDINGS, RULES } from '../data.js';
import { STRUCTS, SHOTS } from './tune.js';
import { abs, clamp } from './math.js';
import { emit } from './world.js';
import { shoot } from './shots.js';
import { earn } from './agents.js';

const SIZE = STRUCTS.size;
/** [half width, height] of a structure. */
export const structBox = s => (s.type === 'pad' ? (s.build === 'wonder' ? SIZE.wonder : SIZE.pad) : SIZE[s.type]);

/** The next structure stays shut until the one in front of it falls; what's on a pad can always be hit. */
export function hittable(w, s) {
  if (s.hp <= 0) return false;
  if (s.type === 'pad') return !!s.build;
  for (const t of w.structs) {
    if (t.type === 'tower' && t.home === s.home && t.hp > 0 && (s.type === 'core' || t.tier < s.tier)) return false;
  }
  return true;
}

/** Damage a structure. by is a hero's id, or -1 for agents and the boss. True if it did anything. */
export function hitStruct(w, s, by, dmg, x, y) {
  if (s.hp <= 0 || w.phase !== 'play') return false;
  if (!hittable(w, s)) {
    emit(w, { k: 'block', x, y, id: -1 });
    return false;
  }
  if (by >= 0) {
    const h = w.heroes[by];
    dmg *= h.m.xstruct * (AGES[w.teams[h.team].age].power / (1 + 0.1 * w.teams[h.team].age));
    if (s.build !== 'wonder' && !escorted(w, h.team, s.x)) dmg *= s.type === 'core' ? STRUCTS.aloneCore : STRUCTS.alone;
    w.stats.heroes[by].struct += dmg;
    s.hitT = w.time;
  }
  const age = w.time / STRUCTS.wearTime;
  dmg *= STRUCTS.wear + age * age;
  s.hp -= dmg;
  s.by = by;
  s.lastHit = w.time;
  emit(w, { k: 'hit', x, y, dmg, power: clamp(dmg / 45, 0.05, 0.6), ang: 1.57, by, to: s.id, kind: 'blunt', on: 'struct' });
  if (s.hp <= 0) destroy(w, s, by);
  return true;
}

/** Whether one of the side's agents is close enough to a structure for heroes to hurt it properly. */
export function escorted(w, team, x) {
  for (const a of w.agents) if (a.team === team && !a.dead && a.owner < 0 && abs(a.x - x) < STRUCTS.allyRange) return true;
  return !!w.boss && w.boss.team === team && abs(w.boss.x - x) < STRUCTS.allyRange * 1.5;
}

export function destroy(w, s, by) {
  s.hp = 0;
  const foe = s.home ^ 1, what = s.type === 'pad' ? s.build : s.type;
  emit(w, { k: 'destroy', team: s.home, struct: s.id, what });
  if (s.type === 'tower') {
    earn(w, foe, RULES.war.tower);
    w.teams[foe].stats.towers++;
    emit(w, { k: 'pay', team: foe, n: RULES.war.tower, x: s.x, y: s.y + 4 });
  } else if (s.type === 'pad') {
    if (s.build === 'wonder') {
      w.teams[s.home].wonder = null;
      emit(w, { k: 'wonder', team: s.home, what: 'broken' });
    }
    w.teams[foe].stats.buildings++;
    s.build = null;
    s.up = 0;
    s.max = 0;
    s.team = s.home;
  } else if (s.type === 'core') w.fallen = by === -2 ? 'closing' : 'core';
}

/** Start building on a pad. */
export function build(w, s, what, team) {
  const b = BUILDINGS[what];
  s.build = what;
  s.up = 0;
  s.max = b.hp * (1 + 0.15 * w.teams[team].age);
  s.hp = s.max * 0.35;
  s.cool = 0;
  s.took = what === 'wonder' ? 6 : 4;
  emit(w, { k: 'build', team, struct: s.id, what });
}

export function stepStructs(w, dt) {
  for (const s of w.structs) {
    if (s.off > 0) s.off = Math.max(0, s.off - dt);
    if (s.conv > 0 && (s.conv -= dt) <= 0) {
      s.conv = 0;
      s.team = s.home;
    }
    if (s.hp <= 0) {
      if (w.mode === 'practice' && s.type !== 'pad' && w.time - s.lastHit > 6) s.hp = s.max;   // back up, to knock down again
      continue;
    }
    if (s.type === 'pad') {
      if (!s.build) continue;
      if (s.up < 1) {
        s.up = Math.min(1, s.up + dt / s.took);
        s.hp = Math.min(s.max, s.hp + (s.max * 0.65 * dt) / s.took);
        if (s.up >= 1) {
          emit(w, { k: 'built', team: s.home, struct: s.id, what: s.build });
          if (s.build === 'wonder') {
            w.teams[s.home].wonder = { struct: s.id, left: BUILDINGS.wonder.time, contested: false };
            emit(w, { k: 'wonder', team: s.home, what: 'done' });
          }
        }
        continue;
      }
      if (s.build === 'firewall') guard(w, s, dt, 10, 0.95, 10, 0.55);
    } else if (s.type === 'tower') guard(w, s, dt, STRUCTS.towerRange, STRUCTS.towerEvery, STRUCTS.towerDmg, 1);
  }
}

/** Shoot: first a rival hero who has just hit one of ours here, then the nearest agent, then any rival hero in range. */
function guard(w, s, dt, range, every, agentDmg, dm) {
  if (s.cool > 0) s.cool -= dt;
  if (s.off > 0 || w.paused > 0 || s.cool > 0) return;
  const top = s.type === 'tower' ? 5.6 : 2.4;
  let hero = null, agent = null, bh = range, ba = range, angry = false;
  for (const h of w.heroes) {
    if (h.team === s.team || h.out > 0 || h.inv > 0 || h.st[9] > 0) continue;
    const d = Math.max(abs(h.x - s.x), abs(h.y - s.y) * 0.8), mad = w.time - h.aggT < 1.6;
    if (d < range && (mad && !angry ? true : mad === angry && d < bh)) {
      hero = h;
      bh = d;
      angry = angry || mad;
    }
  }
  for (const a of w.agents) {
    if (a.team === s.team || a.dead) continue;
    const d = abs(a.x - s.x);
    if (d < ba && abs(a.y - s.y) < 9) {
      ba = d;
      agent = a;
    }
  }
  const to = s.type === 'pad' ? hero || agent : angry ? hero : agent || hero;
  if (!to) {
    s.ramp = 1;
    s.aim = -1;
    return;
  }
  s.cool = every;
  const y = s.y + top, dx = to.x - s.x, dy = to.y + to.h / 2 - y, k = SHOTS.bolt.v / Math.sqrt(dx * dx + dy * dy || 1);
  if (to === hero) {
    s.ramp = s.aim === hero.id ? Math.min(STRUCTS.rampMax, s.ramp + STRUCTS.ramp) : 1;
    s.aim = hero.id;
    shoot(w, 'bolt', s.team, -1, s.x, y, dx * k, dy * k, { aim: hero.id, dm: dm * s.ramp });
  } else {
    s.aim = -1;
    s.ramp = 1;
    shoot(w, 'bolt', s.team, -1, s.x, y, dx * k, dy * k, { aimAgent: agent.id, agentDmg: agentDmg * AGES[w.teams[s.home].age].power });
  }
}
