// Knockouts, respawns and how a match ends.
import { MAPS } from '../data.js';
import { M, BLOWS } from './tune.js';
import { clamp, lerp } from './math.js';
import { ST, emit, foes } from './world.js';
import { stageOf } from './stage.js';
import { maxJumps, stopAct } from './hero.js';
import { blast, heal } from './combat.js';
import { dropCards } from './economy.js';
import { earn } from './agents.js';
import { modOn } from './clock.js';

/** Check a hero against the edges of the map. Flying off the top only counts when launched there. */
export function bounds(w, h) {
  const s = stageOf(w.map);
  if (h.y < s.b) return knockOut(w, h, 'b');
  if (h.x < s.l) return knockOut(w, h, 'l');
  if (h.x > s.r) return knockOut(w, h, 'r');
  if (h.y > s.t) {
    if (h.hit > 0 || h.state === 'tumble') return knockOut(w, h, 't');
    h.y = s.t;
    h.vy = Math.min(0, h.vy);
  }
}

function knockOut(w, h, edge) {
  if (w.phase !== 'play') return;
  if (h.sp.buoy && edge === 'b' && h.buoyT <= 0) {     // Flag of Convenience: the pit throws you back
    h.buoyT = 20;
    h.y = stageOf(w.map).b + 1;
    h.vy = 48;
    h.vx = clamp(-h.x * 0.6, -8, 8);
    h.hit = 0;
    h.state = 'air';
    h.jumps = Math.max(h.jumps, 1);
    h.fast = h.jumping = false;
    h.inv = Math.max(h.inv, 0.6);
    emit(w, { k: 'boom', x: h.x, y: h.y, r: 2, kind: 'coin' });
    return;
  }
  if (h.sp.secondwind && h.windT <= 0) {               // Legal Person: back on stage instead
    h.windT = 60;
    place(w, h, spotFor(w, h, true));
    h.inv = 1.5;
    emit(w, { k: 'spawn', id: h.id });
    return;
  }
  const by = w.time - h.byT < M.creditTime && h.by >= 0 && h.by !== h.id ? h.by : -1, a = by >= 0 ? w.heroes[by] : null;
  emit(w, { k: 'ko', id: h.id, by, x: h.x, y: h.y, edge });
  h.falls++;
  w.stats.heroes[h.id].falls++;
  if (by < 0) w.stats.heroes[h.id].pits++;
  if (a && foes(a, h)) {
    a.kos++;
    w.stats.heroes[by].kos++;
    a.ult = Math.min(100, a.ult + 8 * a.m.xult);
    if (a.sp.learning) a.learn += 0.05;
    if (a.sp.shareko) for (const o of w.heroes) if (o.team === a.team && o !== a) heal(w, o, 20);
  }
  if (w.war) {
    const foe = h.team ^ 1;
    w.teams[foe].kos++;
    w.teams[foe].stats.kos++;
    if (a) {
      earn(w, foe, w.rules.ko);
      emit(w, { k: 'pay', team: foe, n: w.rules.ko, x: h.byX, y: h.byY + 2 });
    }
  }
  if (h.sp.deathblast) {
    const bx = by >= 0 ? h.byX : h.x, byy = by >= 0 ? h.byY : h.y;
    emit(w, { k: 'boom', x: bx, y: byy + 1, r: 6.5, kind: 'heat' });
    blast(w, bx, byy + 1, 6.5, h.id, h.team, BLOWS.last);
  }
  if (h.sp.learning) h.learn *= 0.5;
  if (!h.sp.upload) h.ult *= 0.75;
  clearHero(h);
  h.state = 'out';
  const [r0, r1] = w.rules.respawn;
  h.out = h.outMax = w.mode === 'practice' ? 1
    : lerp(r0, r1, clamp(w.time / w.rules.seconds, 0, 1)) * (h.sp.upload ? 0.5 : 1) * (modOn(w, 'longwait') ? 2 : 1);
  if (!w.war && w.mode !== 'practice') {
    dropCards(h);
    if (--h.stocks <= 0) h.out = h.outMax = 9999;
  }
}

/** Wipe everything a knockout ends: motion, statuses, combos. */
export function clearHero(h) {
  stopAct(h);
  h.st.fill(0);
  h.src.fill(-1);
  h.vx = h.vy = h.hit = h.hitstop = h.lsp = h.lvx = h.lvy = h.inv = h.pct = h.combo = h.comboT = h.juggle = h.use = 0;
  h.dash = h.again = h.lag = h.cc = h.chainT = h.drop = h.dropT = h.rainT = h.flareC = 0;
  h.tum = h.fast = h.jumping = h.adash = h.ground = false;
  h.on = h.by = -1;
  h.byT = -99;
  h.guard = 1;
  h.stale.length = 0;
}

function spotFor(w, h, back) {
  const m = MAPS[w.map];
  if (w.war) {
    if (w.mode === 'practice') return { x: (h.team ? 6 : -6) * (1 + h.seat * 0.4), y: 1 };   // by the middle, close to each other
    const spots = m.spawns[h.team];
    return spots[h.seat % spots.length];
  }
  // brawl: come back where the fewest rivals are
  let best = m.spawns[0][0], far = -1;
  for (const s of m.spawns[0]) {
    let d = 99;
    for (const o of w.heroes) if (o !== h && o.out <= 0) d = Math.min(d, Math.abs(o.x - s.x) + Math.abs(o.y - s.y));
    if (d > far) {
      far = d;
      best = s;
    }
  }
  return back ? best : { x: best.x, y: best.y + 7 };
}

function place(w, h, s) {
  clearHero(h);
  h.x = h.rx = h.px = s.x;
  h.y = h.ry = h.py = s.y;
  h.face = w.war ? (h.team ? -1 : 1) : s.x > 0 ? -1 : 1;
  h.jumps = maxJumps(h);
  h.state = 'air';
  h.out = 0;
}

export function respawn(w, h) {
  place(w, h, spotFor(w, h, false));
  h.inv = M.respawnInv;
  h.safe = 1;
  emit(w, { k: 'spawn', id: h.id });
}

// ---------------------------------------------------------------- the end
export function finish(w, winner, reason) {
  if (w.phase === 'over') return;
  w.phase = 'over';
  w.winner = winner;
  w.reason = reason;
  w.stats.length = w.time;
  emit(w, { k: 'over', winner, reason });
  for (const h of w.heroes) {
    h.near = h.draft = null;
    if (h.out <= 0 && (w.war ? h.team === winner : h.id === winner)) h.state = 'win';
  }
}

export function checkEnd(w, dt) {
  if (w.phase !== 'play' || w.mode === 'practice') return;
  if (w.war) {
    for (let i = 0; i < 2; i++) if (w.structs[i].hp <= 0) return finish(w, i ^ 1, w.fallen || 'core');
    let done = -1;
    for (const t of w.teams) {
      const o = t.wonder;
      if (!o) continue;
      o.contested = rivalAt(w, w.structs[o.struct], t.id);   // held means held: the count stops while a rival stands at it
      if (!o.contested && (o.left -= dt) <= 0) done = t.id;
    }
    if (done >= 0) {
      w.teams[done].wonder.left = 0;
      finish(w, done, 'wonder');
    }
    return;
  }
  const alive = w.heroes.filter(h => h.stocks > 0);
  if (alive.length <= 1 && w.heroes.length > 1) return finish(w, alive.length ? alive[0].id : lastOut(w), 'stocks');
  if (w.time >= w.rules.seconds) finish(w, rank(w)[0].id, 'time');
}

const lastOut = w => rank(w)[0].id;
const CONTEST = 5.5;                                   // this close to a Singularity, a rival stops its count
const rivalAt = (w, s, team) => {
  for (const h of w.heroes) {
    const near = Math.abs(h.x - s.x) < CONTEST && Math.abs(h.y - s.y) < CONTEST;
    if (near && h.team !== team && h.out <= 0 && h.st[ST.INVIS] <= 0) return true;
  }
  return false;
};
/** Brawl standings: stocks left, then knockouts, then who has taken less. */
export const rank = w =>
  [...w.heroes].sort((a, b) => b.stocks - a.stocks || b.kos - a.kos || a.pct - b.pct || b.dmg - a.dmg || a.id - b.id);
