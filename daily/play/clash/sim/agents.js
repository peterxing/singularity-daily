// Agents: the waves that march down the lane. The helpers heroes summon share the list but think for themselves (summons.js).
import { AGES, RULES } from '../data.js';
import { AGENTS, SHOTS } from './tune.js';
import { abs, approach, clamp, rnd, sign } from './math.js';
import { ST, emit, nextId } from './world.js';
import { stageOf, solidAt } from './stage.js';
import { strike } from './combat.js';
import { shoot } from './shots.js';
import { hitStruct, structBox, hittable } from './structs.js';
import { stepSummon, summonHit } from './summons.js';

const pool = [];
export const MAX_AGENTS = 44;

export function spawnAgent(w, type, team, x, y, o = null) {
  const d = AGENTS[type], a = pool.pop() || { hitBy: new Array(8).fill(-1) }, k = w.war ? AGES[w.teams[team].age].power : 1;
  a.id = nextId(w);
  a.type = type;
  a.team = team;
  a.x = a.rx = a.px = x;
  a.y = a.ry = a.py = y;
  a.vx = a.vy = 0;
  a.face = team === 1 ? -1 : 1;
  a.w = d.w;
  a.h = d.h;
  a.hp = a.max = d.hp * k;
  a.dmg = d.dmg * k;
  a.power = 1;
  a.state = 'walk';
  a.owner = -1;
  a.act = null;
  a.actT = 0;
  a.cool = 0.3 + 0.4 * rnd(w);
  a.life = 0;                                          // seconds left, for summons (0 = until destroyed)
  a.stun = 0;
  a.pain = 0;                                          // damage taken this tick, dealt after everyone has moved
  a.by = -1;
  a.lastShot = 0;
  a.on = 0;
  a.sink = 0;                                          // seconds left of dropping through platforms (summons)
  a.dead = a.yes = false;
  a.hitBy.fill(-1);
  if (o) Object.assign(a, o);
  w.agents.push(a);
  return a;
}

/** The enemy structure a side's agents walk towards: the nearest one still standing ahead of them. */
export function frontOf(w, team) {
  const dir = team ? -1 : 1;
  let best = null;
  for (let i = 0; i < w.structs.length; i++) {
    const s = w.structs[i];
    if (s.home === team || s.hp <= 0 || s.type === 'pad') continue;
    if (!best || s.x * dir < best.x * dir) best = s;
  }
  return best;
}

export function stepAgents(w, dt) {
  const list = w.agents, stage = stageOf(w.map), still = w.paused > 0 || w.phase !== 'play';
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.dead) continue;
    a.actT += dt;
    if (a.act && a.act !== 'drop' && a.actT > 0.45) a.act = null;
    if (a.cool > 0) a.cool -= dt;
    if (a.stun > 0) a.stun -= dt;
    if (a.owner >= 0) stepSummon(w, a, dt, still);
    else march(w, a, stage, dt, still);
  }
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (a.pain > 0) {
      a.hp -= a.pain;
      a.pain = 0;
    }
    if (a.hp <= 0 && !a.dead) fall(w, a);
    if (a.dead) pool.push(a);
    else list[n++] = a;
  }
  list.length = n;
}

function fall(w, a) {
  a.dead = true;
  emit(w, { k: 'agentdown', x: a.x, y: a.y, team: a.team, type: a.type, by: a.by });
  if (a.owner >= 0) return;
  w.teams[a.team ^ 1].stats.agents++;
  if (a.by < 0) return;
  const h = w.heroes[a.by], pay = RULES.war.lastHit * AGENTS[a.type].pay * h.m.xlast;
  if (h.team === a.team) return;
  w.stats.heroes[a.by].last++;
  earn(w, h.team, pay);
  if (h.out <= 0) h.ult = Math.min(100, h.ult + 0.9 * AGENTS[a.type].pay * h.m.xult);
}

export function earn(w, team, n) {
  const t = w.teams[team];
  t.compute += n;
  t.earned += n;
  t.stats.earned += n;
}

/** Damage an agent. by is the hero who did it, or -1. */
export function hitAgent(w, a, by, dmg, dir, push) {
  if (a.dead || w.phase !== 'play') return;
  if (a.owner >= 0 && summonHit(w, a, by)) return;
  a.pain += dmg;
  if (by >= 0) {
    a.by = by;
    w.stats.heroes[by].agents += dmg;
  } else if (a.hp <= a.pain) a.by = -1;
  a.vx = clamp(a.vx + (dir * push * 2.2) / AGENTS[a.type].soft, -14, 14);
  a.stun = Math.max(a.stun, 0.12);
  emit(w, { k: 'hit', x: a.x, y: a.y + a.h * 0.6, dmg, power: clamp(dmg / 40, 0.05, 0.5), ang: dir > 0 ? 0.4 : 2.74,
    by, to: a.id, kind: 'blunt', on: 'agent' });
}

/** Agents hit harder beside a hero with the Supervisor card. */
function led(w, a) {
  for (let i = 0; i < w.heroes.length; i++) {
    const h = w.heroes[i];
    if (h.sp.supervisor && h.team === a.team && h.out <= 0 && abs(h.x - a.x) < 10) return 1.6;
  }
  return 1;
}

function march(w, a, stage, dt, still) {
  const d = AGENTS[a.type], dir = a.team ? -1 : 1, over = !solidAt(stage, a.x), ground = over ? 0.7 : 0;
  a.y = approach(a.y, ground, (a.y > ground + 1.2 ? 14 : 3) * dt);   // they float over pits
  if (still || a.stun > 0) {
    a.vx = approach(a.vx, 0, (still ? 40 : 22) * dt);
    a.x += a.vx * dt;
    a.state = still ? 'idle' : 'hit';
    return;
  }
  // what's in front of it: another agent, a rival hero close by, or a structure
  let foe = null, best = d.sight;
  for (let i = 0; i < w.agents.length; i++) {
    const b = w.agents[i];
    if (b.team === a.team || b.dead || abs(b.y - a.y) > 3) continue;
    const g = abs(b.x - a.x);
    if (g < best) {
      best = g;
      foe = b;
    }
  }
  let hero = null, gap = 3.4;
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (v.team === a.team || v.out > 0 || v.st[ST.INVIS] > 0 || abs(v.y - a.y) > 2.2) continue;
    const g = abs(v.x - a.x);
    if (g < gap && (!foe || g < best * 0.6)) {
      gap = g;
      hero = v;
    }
  }
  let wall = null, reach = d.range;
  for (let i = 0; i < w.structs.length; i++) {
    const s = w.structs[i];
    if (s.team === a.team || s.hp <= 0) continue;
    const g = abs(s.x - a.x) - structBox(s)[0];
    if (g < reach && hittable(w, s)) {
      reach = g;
      wall = s;
    }
  }
  const at = hero || foe, away = at ? abs(at.x - a.x) : 99;
  let want = dir * d.speed;
  if (at && away <= d.range + (at.w || 1) * 0.3) {
    want = 0;
    a.face = sign(at.x - a.x) || dir;
  } else if (wall) {
    want = 0;
    a.face = sign(wall.x - a.x) || dir;
  } else if (at) want = sign(at.x - a.x) * d.speed;
  else {
    a.face = dir;
    const front = frontOf(w, a.team);
    if (front && (front.x - a.x) * dir < 0) want = -want;   // pushed past the target: turn round
  }
  if (want) {                                          // keep a little distance from the friend in front
    const way = sign(want);
    for (let i = 0; i < w.agents.length; i++) {
      const b = w.agents[i];
      if (b === a || b.team !== a.team || b.dead || b.owner >= 0) continue;
      const g = (b.x - a.x) * way;
      if (g > 0 && g < (a.w + b.w) * 0.55 && abs(b.y - a.y) < 1.5) {
        want *= g < 0.35 && b.id > a.id ? 0.9 : 0.35;
        break;
      }
    }
    a.face = way;
  }
  a.vx = approach(a.vx, want, 40 * dt);
  const was = a.x;
  a.x += a.vx * dt;
  for (let i = 0; i < w.zones.length; i++) {           // a rival's wall of ore stops them
    const z = w.zones[i];
    if (z.type !== 'wall' || z.team === a.team || a.y > z.box.y || a.y + a.h < z.box.b) continue;
    if (was <= z.box.x0 && a.x > z.box.x0 - 0.4) a.x = z.box.x0 - 0.4;
    else if (was >= z.box.x1 && a.x < z.box.x1 + 0.4) a.x = z.box.x1 + 0.4;
  }
  a.state = want ? (over ? 'hover' : 'walk') : 'fight';

  if (want || a.cool > 0) return;
  a.cool = d.every * (0.92 + 0.16 * rnd(w));
  a.act = a.type === 'shooter' ? 'shoot' : 'hit';
  a.actT = 0;
  const dmg = a.dmg * led(w, a);
  if (a.type === 'shooter') {
    const tx = at ? at.x : wall.x,     ty = at ? at.y + at.h * 0.5 : wall.y + 1.6;
        const dx = tx - a.x, dy = ty - (a.y + 0.7), t = Math.max(abs(dx) / SHOTS.spark.v, 0.05), vx = (sign(dx) || dir) * SHOTS.spark.v;
        shoot(w, 'spark', a.team, -1, a.x + a.face * 0.5, a.y + 0.7, vx, clamp(dy / t, -8, 12), { agentDmg: dmg });
  } else if (hero) {
    PUNCH.dmg = (a.type === 'heavy' ? 4 : 1.8) * (dmg / a.dmg);
    PUNCH.soft = a.type !== 'heavy';
    strike(w, hero, -1, PUNCH, a.face);
  } else if (foe) {
    foe.pain += dmg;
    if (foe.hp <= foe.pain) foe.by = -1;
  } else if (wall) hitStruct(w, wall, -1, dmg, wall.x - a.face * structBox(wall)[0], a.y + 1);
}
const PUNCH = { dmg: 0, base: 9, grow: 0.03, ang: 45, soft: true, kind: 'blunt' };

/** A wave a side, every so often: more agents each age, and heavies for foundries and fallen towers. */
export function stepWaves(w, dt) {
  if (w.mode === 'practice' && w.agents.length > 8) return;   // a few to practise on, never a crowd
  if ((w.waveT -= dt) > 0) return;
  w.waveT = RULES.war.waveEvery;
  w.waveN++;
  const big = w.waveX > 0 ? 2 : 1;
  if (w.waveX > 0) w.waveX--;
  for (let i = 0; i < 2; i++) {
    const team = (w.waveN + i) & 1, age = w.mode === 'practice' ? 0 : w.teams[team].age;
    let heavy = 0;                                     // one a foundry, and one a tower the other side has lost
    for (const s of w.structs) {
      if (s.home === team ? s.build === 'foundry' && s.up >= 1 : s.type === 'tower' && s.hp <= 0) heavy++;
    }
    sendWave(w, team, (3 + Math.ceil(age / 2)) * big, (1 + Math.floor(age / 2)) * big, heavy);
  }
}

/** One side's wave walks out of its base. */
export function sendWave(w, team, runners, shooters, heavies) {
  const dir = team ? -1 : 1, x0 = (team ? 1 : -1) * 76;
  let n = 0;
  const put = type => {
    if (w.agents.length < MAX_AGENTS) spawnAgent(w, type, team, x0 - dir * n++ * 1.5, 0);
  };
  for (let i = 0; i < heavies; i++) put('heavy');
  for (let i = 0; i < runners; i++) put('runner');
  for (let i = 0; i < shooters; i++) put('shooter');
}
