// The Superintelligence. It arrives over the Horizon, watches, and turns its gaze on whoever fights it. The side that lands the last
// blow wins it over: it marches on the enemy's front structure for a while, then leaves.
import { MAPS } from '../data.js';
import { BLOWS, BOSS } from './tune.js';
import { abs, approach, clamp, sin, sqrt } from './math.js';
import { emit } from './world.js';
import { strike, touches } from './combat.js';
import { earn, frontOf, hitAgent } from './agents.js';
import { hitStruct, structBox } from './structs.js';

export function bossArrives(w) {
  if (w.boss) {
    w.boss.hp = w.boss.max;
    w.boss.left = Math.max(w.boss.left, BOSS.stay);
    return;
  }
  const p = MAPS[w.map].boss, max = Math.round((BOSS.hp + BOSS.perHero * w.heroes.length) * (1 + w.time * BOSS.grow));
  w.boss = { x: p.x, y: p.y + 24, rx: p.x, ry: p.y + 24, px: p.x, py: p.y + 24, hp: max, max,
    team: -1, state: 'arrive', t: 0, tx: p.x, ty: 0,
    left: BOSS.stay, cool: 2.2, mask: 0, shot: 0, hot: new Array(8).fill(-99) };
  emit(w, { k: 'boss', what: 'arrive', team: -1 });
}

const turn = (b, state) => {
  b.state = state;
  b.t = 0;
};

export function stepBoss(w, dt) {
  const b = w.boss;
  if (!b) return;
  b.t += dt;
  const home = MAPS[w.map].boss;
  if (b.state === 'arrive') {
    b.y = approach(b.y, home.y, (4 + (b.y - home.y) * 2.2) * dt);
    if (b.y <= home.y + 0.01) turn(b, 'watch');
    return;
  }
  if (b.state === 'leave') {
    b.y += (3 + b.t * 14) * dt;
    if (b.t > 2.4) w.boss = null;
    return;
  }
  b.left -= dt;
  if (b.left <= 0 && b.state !== 'gaze') {
    emit(w, { k: 'boss', what: 'leave', team: b.team });
    return turn(b, 'leave');
  }
  if (b.state === 'gaze') {
    burn(w, b);
    if (b.t >= BOSS.gaze) {
      b.cool = BOSS.every;
      turn(b, b.team < 0 ? 'watch' : 'march');
    }
    return;
  }
  if (b.team < 0) {
    b.x = home.x + sin(w.time * 0.7) * 2.4;
    b.y = home.y + sin(w.time * 1.3) * 0.7;
  } else {
    const front = frontOf(w, b.team), dir = b.team ? -1 : 1;
    const x = front ? front.x - dir * 7.5 : b.x;
    b.x += clamp((x - b.x) * 0.8, -BOSS.speed, BOSS.speed) * dt;
    b.y = approach(b.y, 8.5 + sin(w.time * 1.3) * 0.5, 3.4 * dt);
  }
  if (b.state === 'charge') {
    if (b.t < BOSS.charge * 0.5) aim(w, b);            // it follows you, then it commits: move
    if (b.t >= BOSS.charge) {
      b.mask = 0;
      b.shot++;
      turn(b, 'gaze');
      emit(w, { k: 'boom', x: b.tx, y: b.ty, r: 2.4, kind: 'heat' });
    }
    return;
  }
  if ((b.cool -= dt) <= 0) {
    if (aim(w, b)) turn(b, 'charge');
    else b.cool = 0.3;
  }
}

/** Point at whoever fights it (or, once won over, at the enemy's front line). False if there is nobody to look at. */
function aim(w, b) {
  let to = null, best = BOSS.range;
  for (let i = 0; i < w.heroes.length; i++) {
    const h = w.heroes[i];
    if (h.out > 0 || h.team === b.team || h.st[9] > 0 || (b.team < 0 && w.time - b.hot[i] > 8)) continue;
    const d = abs(h.x - b.x) + abs(h.y - b.y) * 0.6 - (w.time - b.hot[i] < 2.5 ? 6 : 0);
    if (d < best) {
      best = d;
      to = h;
    }
  }
  if (b.team >= 0) {
    const s = frontOf(w, b.team);
    if (s && abs(s.x - b.x) < 13 && (!to || w.tick % 3)) {
      b.tx = s.x;
      b.ty = s.y + 1.5;
      return true;
    }
    if (!to) {
      for (let i = 0; i < w.agents.length; i++) {
        const a = w.agents[i];
        if (a.dead || a.team === b.team || abs(a.x - b.x) > 14) continue;
        b.tx = a.x;
        b.ty = a.y;
        return true;
      }
    }
  }
  if (!to) return false;
  b.tx = to.x;
  b.ty = to.y + 0.6;
  return true;
}

const SPOT = { x: 0, y: 0, hw: 0, hh: 0 };
/** The beam: everything between the eye and where it looks, once each. */
function burn(w, b) {
  const dx = b.tx - b.x, dy = b.ty - b.y, len = sqrt(dx * dx + dy * dy) || 1, n = Math.ceil(len / 0.8);
  for (let k = 3; k <= n + 1; k++) {
    SPOT.x = b.x + (dx * k) / n;
    SPOT.y = b.y + (dy * k) / n;
    SPOT.hw = SPOT.hh = BOSS.width * (k >= n ? 1.9 : 1);
    for (let i = 0; i < w.heroes.length; i++) {
      const h = w.heroes[i];
      if (h.out > 0 || h.team === b.team || b.mask & (1 << i) || !touches(SPOT, h.x, h.y + h.h / 2, h.w / 2, h.h / 2)) continue;
      if (strike(w, h, -1, BLOWS.gaze, dx === 0 ? h.face : dx > 0 ? 1 : -1, 1, 1, h.x, h.y + 1)) b.mask |= 1 << i;
    }
    for (let i = 0; i < w.agents.length; i++) {
      const a = w.agents[i];
      if (a.dead || a.team === b.team || a.lastShot === -b.shot || !touches(SPOT, a.x, a.y + a.h / 2, a.w / 2, a.h / 2)) continue;
      a.lastShot = -b.shot;
      hitAgent(w, a, -1, BOSS.toAgents, dx > 0 ? 1 : -1, 8);
    }
    if (b.team < 0 || b.mask & 0x100) continue;
    for (let i = 0; i < w.structs.length; i++) {
      const s = w.structs[i], z = structBox(s);
      if (s.hp <= 0 || s.team === b.team || !touches(SPOT, s.x, s.y + z[1] / 2, z[0], z[1] / 2)) continue;
      b.mask |= 0x100;
      hitStruct(w, s, -1, BOSS.toStructs, clamp(SPOT.x, s.x - z[0], s.x + z[0]), clamp(SPOT.y, s.y, s.y + z[1]));
      break;
    }
  }
}

/** Damage the Superintelligence. True if it counted. */
export function hitBoss(w, by, dmg, x, y) {
  const b = w.boss;
  if (!b || w.phase !== 'play' || b.state === 'arrive' || b.state === 'leave') return false;
  const team = by >= 0 ? w.heroes[by].team : -1;
  if (team === b.team) return false;
  b.hp -= dmg;
  if (by >= 0) {
    b.hot[by] = w.time;
    w.stats.heroes[by].boss += dmg;
  }
  emit(w, { k: 'hit', x, y, dmg, power: clamp(dmg / 45, 0.05, 0.6), ang: 1.57, by, to: 0, kind: 'psi', on: 'boss' });
  if (b.hp > 0) return true;
  if (b.team < 0 && team >= 0) {                       // won over
    b.team = team;
    b.hp = b.max * BOSS.claim;
    b.left = BOSS.march;
    b.cool = 1.6;
    turn(b, 'march');
    emit(w, { k: 'boss', what: 'claim', team });
  } else {
    emit(w, { k: 'boss', what: 'down', team: b.team });
    if (b.team >= 0) earn(w, b.team ^ 1, 60);
    w.boss = null;
  }
  return true;
}
