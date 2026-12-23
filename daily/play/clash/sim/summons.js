// The helpers heroes make: Overtime's workers, Fork's copies, Clickbait's decoys, Helia's satellite. They live in world.agents but
// follow their maker, jump between platforms and vanish when their time is up.
import { AGENTS, BLOWS, SHOTS } from './tune.js';
import { abs, approach, clamp, dist2, rnd, sign, sqrt } from './math.js';
import { ST, emit, foes } from './world.js';
import { floorAt, stageOf } from './stage.js';
import { afflict, blast, strike } from './combat.js';
import { shoot } from './shots.js';
import { hitStruct, hittable, structBox, escorted } from './structs.js';

const GRAVITY = 58;

export function stepSummon(w, a, dt, still) {
  const o = w.heroes[a.owner];
  if ((a.life -= dt) <= 0 || (o.out > 0 && a.type !== 'worker')) {
    a.dead = true;
    if (a.life <= 0) emit(w, { k: 'boom', x: a.x, y: a.y + 0.8, r: 0.8, kind: 'psi' });
    return;
  }
  if (a.type === 'sat') return satellite(w, a, o, dt, still);
  if (a.type === 'decoy') {
    a.vx = approach(a.vx, a.face * AGENTS.decoy.speed, 60 * dt);
    if (w.tick % 40 === a.id % 40 && a.on) jump(a, 20);
    return walk(w, a, dt);
  }
  fighter(w, a, o, dt, still);
}

const jump = (a, v) => {
  a.vy = v;
  a.on = 0;
  a.state = 'hover';
};

/** Fall, land on whatever is below, and keep out of pits. on is 1 while standing. They drop through platforms to reach something lower. */
function walk(w, a, dt, goal = a.y) {
  const s = stageOf(w.map), was = a.y;
  if (a.on && goal < a.y - 2) a.sink = 0.3;
  const sinking = a.sink > 0 || (a.act === 'drop' && a.y > goal + 2);
  if (a.sink > 0) a.sink -= dt;
  a.x = clamp(a.x + a.vx * dt, s.l + 2, s.r - 2);
  a.vy = Math.max(a.vy - GRAVITY * dt, -26);
  a.y += a.vy * dt;
  let floor = floorAt(s, a.x, Math.max(was, a.y) + (a.on ? 0.3 : 0.05), w.time, 0, sinking);
  if (floor < -900) floor = a.y < 0.6 ? 0.5 : floor;   // over a pit they hover
  if (a.vy <= 0 && a.y <= floor) {
    a.y = floor;
    a.vy = 0;
    if (!a.on && a.act === 'drop') {                   // a worker lands with a thump
      a.act = null;
      emit(w, { k: 'boom', x: a.x, y: a.y, r: 2, kind: 'blunt' });
      blast(w, a.x, a.y + 0.6, 2, a.owner, a.team, BLOWS.worker);
    }
    a.on = 1;
  } else a.on = 0;
}

const seen = v => v.out <= 0 && v.st[ST.INVIS] <= 0;

function fighter(w, a, o, dt, still) {
  const d = AGENTS[a.type], copy = a.type === 'copy';
  let to = null, best = d.sight, hero = null;
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (v.team === a.team || !seen(v) || dist2(v.x, v.y, o.x, o.y) > 900) continue;
    const g = abs(v.x - a.x) + abs(v.y - a.y) * 1.3;
    if (g < best) {
      best = g;
      to = hero = v;
    }
  }
  if (!to || best > 6) {
    for (let i = 0; i < w.agents.length; i++) {
      const b = w.agents[i];
      if (b.team === a.team || b.dead || b.type === 'sat') continue;
      const g = abs(b.x - a.x) + abs(b.y - a.y) * 1.3 + 2;
      if (g < best) {
        best = g;
        to = b;
        hero = null;
      }
    }
  }
  let wall = null;
  if (!to) {
    for (let i = 0; i < w.structs.length; i++) {
      const s = w.structs[i];
      if (s.team !== a.team && s.hp > 0 && abs(s.x - a.x) < 7 && hittable(w, s) && escorted(w, a.team, s.x)) wall = s;
    }
  }
  const at = to || wall, gx = at ? at.x - a.x : o.x - o.face * 1.6 - a.x, gy = (at ? at.y : o.y) - a.y;
  const reach = wall ? structBox(wall)[0] + d.range * 0.5 : copy ? (abs(gy) < 1.4 ? 6 : 1.4) : d.range;
  let want = 0;
  if (!still && a.stun <= 0) {
    if (abs(gx) > reach * 0.85) want = sign(gx) * d.speed * (at ? 1 : clamp(abs(gx) / 3, 0.2, 1));
    if (gy > 2.4 && a.on && abs(gx) < 6 && w.tick % 12 === a.id % 12) jump(a, 25);
  }
  if (at) a.face = sign(gx) || a.face;
  else if (want) a.face = sign(want);
  a.vx = approach(a.vx, want, 70 * dt);
  walk(w, a, dt, a.y + gy);
  a.state = a.stun > 0 ? 'hit' : want ? (a.on ? 'walk' : 'hover') : at ? 'fight' : 'idle';
  if (!at || still || a.stun > 0 || a.cool > 0 || a.act === 'drop' || abs(gx) > reach + 0.6 || abs(gy) > 2.2) return;
  a.cool = d.every * (0.9 + 0.2 * rnd(w));
  a.actT = 0;
  const near = abs(gx) < 2.2;
  if (copy && !near && !wall) {
    a.act = 'shoot';
    shoot(w, 'token', a.team, a.owner, a.x + a.face * 0.6, a.y + 1.1, a.face * SHOTS.token.v, clamp(gy * 3, -8, 8), { dm: 0.5 * a.power });
    return;
  }
  a.act = 'hit';
  if (hero) strike(w, hero, a.owner, copy ? BLOWS.copy : BLOWS.worker, a.face, a.power);
  else if (to) {
    to.pain += d.dmg * a.power * (1 + 0.25 * (w.war ? w.teams[a.team].age : 0));
    to.by = a.owner;
  } else hitStruct(w, wall, a.owner, d.dmg * a.power, wall.x - a.face * structBox(wall)[0], a.y + 1);
}

/** Helia's satellite hangs above her and picks off the nearest rival. */
function satellite(w, a, o, dt, still) {
  const tx = o.x - o.face * 1.2, ty = o.y + 4.3, d = AGENTS.sat;
  a.vx = approach(a.vx, clamp((tx - a.x) * 3, -d.speed, d.speed), 30 * dt);
  a.vy = approach(a.vy, clamp((ty - a.y) * 3, -d.speed, d.speed), 30 * dt);
  a.x += a.vx * dt;
  a.y += a.vy * dt;
  a.state = 'hover';
  if (still || a.cool > 0) return;
  let to = null, best = d.range;
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (!foes(v, o) || !seen(v)) continue;
    const g = sqrt(dist2(v.x, v.y + 1, a.x, a.y));
    if (g < best) {
      best = g;
      to = v;
    }
  }
  if (!to) {
    for (let i = 0; i < w.agents.length; i++) {
      const b = w.agents[i];
      if (b.team === a.team || b.dead) continue;
      const g = sqrt(dist2(b.x, b.y, a.x, a.y)) + 3;
      if (g < best) {
        best = g;
        to = b;
      }
    }
  }
  if (!to) return;
  a.cool = d.every;
  a.act = 'shoot';
  a.actT = 0;
  const dx = to.x - a.x, dy = to.y + to.h * 0.5 - a.y, k = SHOTS.satshot.v / (sqrt(dx * dx + dy * dy) || 1);
  a.face = sign(dx) || a.face;
  shoot(w, 'satshot', a.team, a.owner, a.x, a.y, dx * k, dy * k, { pierce: a.yes, dm: a.power });
}

/** A blow lands on a helper. True if that was all there is to it. */
export function summonHit(w, a, by) {
  if (a.type !== 'decoy') return false;
  a.dead = true;
  emit(w, { k: 'boom', x: a.x, y: a.y + 1, r: 3.2, kind: 'loud' });
  const got = blast(w, a.x, a.y + 1, 3.3, a.owner, a.team, BLOWS.decoy, { dm: a.power });
  for (let i = 0; i < w.heroes.length; i++) if (got & (1 << i)) afflict(w, w.heroes[i], ST.STUN, 0.8, a.owner);
  if (by >= 0 && !(got & (1 << by))) afflict(w, w.heroes[by], ST.SLOW, 1, a.owner);
  return true;
}
