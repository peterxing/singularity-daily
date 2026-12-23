// Hits: who a blow touches, what it does to them, and what it earns. Only the host (or a local match) runs this.
import { HEROES } from '../data.js';
import { M, MOVES, FEEL, SMASH_UP, SMASH_LOW, STRUCTS, TO_AGENTS } from './tune.js';
import { DEG, PI, abs, clamp, cos, sin, rnd } from './math.js';
import { ST, emit, foes } from './world.js';
import { maxJumps, stopAct } from './hero.js';
import { hitAgent } from './agents.js';
import { hitStruct, structBox } from './structs.js';
import { hitBoss } from './boss.js';
import { onCounter } from './abilities.js';

/** How much harder each age makes heroes hit each other (agents and structures use the full AGES power). A brawl picks up as it goes on. */
const AGE_MIGHT = [1, 1.08, 1.18, 1.3], BRAWL_MIGHT = 1.2, BRAWL_RISE = 0.4;

export const weightOf = h => HEROES[h.hero].weight + h.m.weight;
/** How far a blow sends this hero, next to one of weight 100. */
const lightness = h => (150 / (weightOf(h) + 50)) * h.m.xkbin;
/** A hero's percent as launches feel it. */
const felt = pct => pct + (pct > M.steepAt ? (pct - M.steepAt) * M.steep : 0);

/** Everything that makes this hero's blows stronger or weaker right now. */
export function might(w, h) {
  let k = HEROES[h.hero].dmg * h.even * h.m.xdmg * (1 + h.learn + h.expert + h.grew);
  if (w.war) k *= AGE_MIGHT[w.teams[h.team].age];
  else k *= BRAWL_MIGHT + (w.mode === 'practice' ? 0 : BRAWL_RISE * Math.min(1, w.time / w.rules.seconds));
  if (h.st[ST.GOLDEN] > 0) k *= 1.25;
  if (h.solo) k *= 1.18;
  return k;
}

export function addUlt(h, n) {
  if (h.out <= 0) h.ult = Math.min(100, h.ult + n * h.m.xult);
}

export function heal(w, h, n) {
  if (h.out > 0 || h.pct <= 0) return;
  const was = h.pct;
  h.pct = Math.max(0, h.pct - n);
  w.stats.heroes[h.id].healed += was - h.pct;
}

/** Percent without a blow: burns, poison, a linked rival's pain. */
export function hurt(w, v, by, dmg, kind = null) {
  if (v.out > 0 || v.inv > 0 || w.phase !== 'play') return;
  dmg *= (v.m.xtaken * v.guard) / v.even;
  if (dmg <= 0) return;
  v.pct = Math.min(999, v.pct + dmg);
  score(w, v, by, dmg, false);
  if (kind) emit(w, { k: 'hit', x: v.x, y: v.y + v.h * 0.55, dmg, power: 0.05, ang: PI / 2, by, to: v.id, kind, on: 'hero' });
}

function score(w, v, by, dmg, ult) {
  w.stats.heroes[v.id].taken += dmg;
  addUlt(v, dmg * 0.16);
  if (by < 0 || by === v.id) return;
  const a = w.heroes[by];
  a.dmg += dmg;
  w.stats.heroes[by].dmg += dmg;
  if (!ult) addUlt(a, dmg * 0.4);                      // an ultimate doesn't pay for the next one
  v.by = by;
  v.byT = w.time;
  v.byX = v.x;
  v.byY = v.y;
}

/** Burning and poison, four times a second. */
export function dots(w, h, dt) {
  const burn = h.st[ST.BURN] > 0, poison = h.st[ST.POISON] > 0;
  if (!burn && !poison) {
    h.dotT = 0;
    return;
  }
  if ((h.dotT += dt) < 0.25) return;
  h.dotT -= 0.25;
  if (burn) hurt(w, h, h.src[ST.BURN], 0.8, 'heat');
  if (poison) hurt(w, h, h.src[ST.POISON], h.toxin * 0.25, 'bio');
}

/** Stun, silence, slow and the rest. Losing control again and again wears off, so nobody is locked down. */
const HARD = 1 << ST.STUN | 1 << ST.CHARM | 1 << ST.STEERED | 1 << ST.REVERSE | 1 << ST.SILENCE;
const HALTS = 1 << ST.STUN | 1 << ST.CHARM | 1 << ST.FROZEN;
export function afflict(w, v, what, secs, by) {
  if (v.out > 0 || v.inv > 0 || v.st[ST.IMMUNE] > 0 || v.guard === 0 || w.phase !== 'play') return false;
  if (HARD >> what & 1) {
    secs *= 1 - Math.min(0.65, v.cc);
    v.cc += secs * 0.3;
  }
  if (v.st[what] < secs) v.st[what] = secs;
  v.src[what] = by;
  if (by >= 0) {
    v.by = by;
    v.byT = w.time;
    v.byX = v.x;
    v.byY = v.y;
  }
  if (HALTS >> what & 1) {
    if (v.act) stopAct(v);
    if (v.state !== 'hit' && v.state !== 'tumble') v.state = 'stun';
  } else if (what === ST.SILENCE && v.state === 'cast') {
    stopAct(v);
    v.state = 'air';
  }
  return true;
}

const BAD = [ST.STUN, ST.SILENCE, ST.SLOW, ST.BURN, ST.POISON, ST.CHARM, ST.REVERSE, ST.FROZEN, ST.STEERED, ST.SLOWTIME];
/** Shake off everything a rival put on this hero. */
export function cleanse(h) {
  for (let i = 0; i < BAD.length; i++) h.st[BAD[i]] = 0;
  h.cc = 0;
}

/** Hold a hero still in someone's grip: no launch, no control. */
export function hold(v, secs) {
  if (v.act) stopAct(v);
  v.hit = Math.max(v.hit, secs);
  v.state = 'hit';
  v.tum = v.fast = v.jumping = false;
  v.vx = v.vy = v.hitstop = v.lsp = 0;
}

/**
 * One blow lands on hero v. sp is the blow (see tune.js), dir which way it sends them, dm and km scale its damage and launch.
 * Returns 1 if it landed, 0 if it was dodged, shielded or answered.
 */
export function strike(w, v, by, sp, dir, dm = 1, km = 1, x = v.x, y = v.y + v.h * 0.55, act = null) {
  if (v.out > 0 || w.phase !== 'play') return 0;
  const a = by >= 0 ? w.heroes[by] : null;
  if (v.inv > 0) {
    if (v.state === 'dash' && v.dashT <= M.perfect && !v.perfect && !sp.soft) {
      v.perfect = true;
      v.dash = 0;
      v.adash = false;
      addUlt(v, M.perfectUlt);
      w.stats.heroes[v.id].perfect++;
      emit(w, { k: 'dodge', id: v.id, perfect: true });
    }
    return 0;
  }
  if (a && v.st[ST.COUNTER] > 0 && !sp.soft && foes(a, v)) {
    onCounter(w, v, a, sp.dmg * dm * might(w, a));
    return 0;
  }
  if (v.guard === 0 || (v.sp.treaty && v.treatyT <= 0 && !sp.soft)) {
    if (v.guard !== 0) v.treatyT = 12;
    emit(w, { k: 'block', x, y, id: v.id });
    return 0;
  }

  let dmg = (sp.dmg * dm * v.m.xtaken * v.guard) / v.even;
  if (a) {
    dmg *= might(w, a);
    if (a.sp.volatile) dmg *= 0.7 + 0.85 * rnd(w);
    if (a.sp.expert && !(a.met & (1 << v.id))) {
      a.met |= 1 << v.id;
      a.expert += 0.03;
    }
  }
  const frozen = v.st[ST.FROZEN] > 0;
  if (frozen) dmg *= 0.6;
  v.pct = Math.min(999, v.pct + dmg);
  score(w, v, by, dmg, sp.ult);
  if (a) landed(w, a, v, dmg);
  for (let i = 0; i < w.tethers.length; i++) {
    const t = w.tethers[i], o = t.a === v.id ? t.b : t.b === v.id ? t.a : -1;
    if (o < 0) continue;
    if (!t.own) hurt(w, w.heroes[o], by, dmg * 0.5, 'psi');
    else if (o === by) hurt(w, v, by, dmg * 0.3, 'psi');
  }
  if (v.st[ST.INVIS] > 0) v.st[ST.INVIS] = 0;

  if (sp.soft) {
    v.vx += dir * 1.2;
    emit(w, { k: 'hit', x, y, dmg, power: 0.08, ang: dir > 0 ? 0.5 : 2.64, by, to: v.id, kind: sp.kind, on: 'hero' });
    return 1;
  }
  let speed = (sp.base + sp.grow * felt(v.pct)) * km * lightness(v) * (v.guard < 1 ? 0.6 : 1), ang = sp.ang;
  if (a && act) speed *= stale(a, act);
  if (v.juggle > 6) speed *= 1 + 0.12 * (v.juggle - 6);
  if (sp.spike && v.ground) {
    ang = 74;
    speed *= 0.8;
  }
  if (v.ground && speed < M.tumbleAt && ang < 35) ang = 0;
  const vx = cos(ang * DEG) * speed * dir, vy = sin(ang * DEG) * speed;
  const power = clamp(speed / 52, 0.05, 1), out = dir > 0 ? ang * DEG : PI - ang * DEG;
  const stop = clamp(2 + speed * 0.11 + dmg * 0.14, 3, 9) / 60;
  emit(w, { k: 'hit', x, y, dmg, power, ang: out, by, to: v.id, kind: sp.kind, on: 'hero' });
  if (a && act && !sp.shot) {
    a.hitstop = Math.max(a.hitstop, stop);
    if (!a.ground && a.vy < 0) a.vy *= 0.4;            // a hit in mid-air holds you up for a moment
  }
  if (a && act) a.landed = true;
  if (v.st[ST.IMMUNE] > 0) return 1;
  if (frozen) {                                        // what hits a frozen hero waits until they thaw
    if (speed > v.lsp) setLaunch(v, vx, vy, speed, sp);
    return 1;
  }
  stopAct(v);
  setLaunch(v, vx, vy, speed, sp);
  v.hitstop = stop;
  v.vx = v.vy = 0;
  v.state = v.tum ? 'tumble' : 'hit';
  if (speed > 27) emit(w, { k: 'launch', id: v.id, speed, ang: out });
  return 1;
}

function setLaunch(v, vx, vy, speed, sp) {
  v.lvx = vx;
  v.lvy = vy;
  v.lsp = Math.max(speed, 0.01);
  v.hit = sp.stun ?? clamp(M.stunBase + speed * M.stunPer, 0.18, 0.95);
  v.tum = speed >= M.tumbleAt;
  v.jumping = v.fast = false;
  if (v.tum) {                                         // every launch gives back one jump and the dodge: there is always a way home
    v.adash = false;
    v.jumps = Math.max(v.jumps, maxJumps(v) - 1);
  }
}

/** What a hero gets for landing a blow on a rival. */
function landed(w, a, v, dmg) {
  a.combo = a.comboOn === v.id && v.juggle > 0 && a.comboT > 0 ? a.combo + 1 : 1;
  a.comboOn = v.id;
  a.comboT = 1.3;
  v.juggle++;
  v.jugT = 0.4;
  a.aggT = w.time;
  const s = w.stats.heroes[a.id];
  if (a.combo > s.combo) s.combo = a.combo;
  if (!w.war) return;
  const pay = a.m.hit + (a.st[ST.GOLDEN] > 0 ? 2 : 0);
  if (pay && dmg > 1) {
    const t = w.teams[a.team];
    t.compute += pay;
    t.earned += pay;
    t.stats.earned += pay;
  }
}

/** Repeating the same move weakens it a little. */
function stale(a, act) {
  let n = 0;
  for (let i = 0; i < a.stale.length; i++) if (a.stale[i] === act) n++;
  a.stale.push(act);
  if (a.stale.length > 6) a.stale.shift();
  return Math.max(0.76, 1 - 0.06 * n);
}

// ---------------------------------------------------------------- basic attacks
const box = { x: 0, y: 0, hw: 0, hh: 0 };
const MAX = 64, hitA = new Int16Array(MAX), hitV = new Int16Array(MAX), hitAct = new Array(MAX);
const hitChg = new Float64Array(MAX), hitAim = new Int8Array(MAX);

/** Where hero a's current attack reaches, or null when it isn't dangerous. */
export function reachOf(a, out = box) {
  if (a.state !== 'attack' || a.shoots || a.hitstop > 0) return null;
  const mv = MOVES[a.act], t = FEEL[a.hero].tempo / 60;
  if (!mv || a.actT < mv.on * t || a.actT >= mv.off * t) return null;
  const at = a.act === 'smash' && a.smashY ? (a.smashY > 0 ? SMASH_UP : SMASH_LOW) : mv, r = HEROES[a.hero].reach * a.m.scale;
  out.x = a.x + a.face * at.x * r;
  out.y = a.y + at.y * a.m.scale;
  out.hw = at.hw * r;
  out.hh = at.hh * a.m.scale;
  return out;
}

export const touches = (b, x, y, hw, hh) => abs(b.x - x) < b.hw + hw && abs(b.y - y) < b.hh + hh;

/** Whether a's attack box touches v, as a saw it: online, an attacker's screen runs a few ticks behind the host's. */
function reaches(w, a, v) {
  if (!a.rewind) return touches(box, v.x, v.y + v.h / 2, v.w / 2, v.h / 2);
  const i = ((w.tick - a.rewind) & 15) * 2;
  return touches(box, v.trail[i], v.trail[i + 1] + v.h / 2, v.w / 2, v.h / 2);
}

/** Every melee attack this tick. Rivals' blows are gathered first and dealt after, so two that land together both land. */
export function melee(w) {
  const hs = w.heroes;
  let n = 0;
  for (let i = 0; i < hs.length; i++) {
    const a = hs[i];
    if (a.out > 0 || !reachOf(a)) continue;
    const m = might(w, a) * MOVES[a.act].dmg * (1 + 0.4 * a.chg);
    for (let j = 0; j < hs.length; j++) {
      const v = hs[j];
      if (v.out > 0 || a.mask & (1 << j) || !foes(a, v) || n >= MAX || !reaches(w, a, v)) continue;
      hitA[n] = i;
      hitV[n] = j;
      hitAct[n] = a.act;
      hitChg[n] = a.chg;
      hitAim[n++] = a.smashY;
    }
    for (let j = 0; j < w.agents.length; j++) {
      const g = w.agents[j];
      if (g.dead || g.team === a.team || g.hitBy[i] === a.swing || !touches(box, g.x, g.y + g.h / 2, g.w / 2, g.h / 2)) continue;
      g.hitBy[i] = a.swing;
      hitAgent(w, g, i, m * TO_AGENTS, a.face, a.act === 'smash' ? 9 : a.act === 'jab3' || a.act === 'up' ? 6 : 3);
      a.landed = true;
      a.hitstop = Math.max(a.hitstop, 2 / 60);
    }
    for (let j = 0; j < w.structs.length; j++) {
      const s = w.structs[j];
      if (a.struck & (1 << j) || s.hp <= 0 || s.team === a.team) continue;
      const z = structBox(s);
      if (!touches(box, s.x, s.y + z[1] / 2, z[0], z[1] / 2)) continue;
      a.struck |= 1 << j;
      if (hitStruct(w, s, i, m * STRUCTS.hero, clamp(box.x, s.x - z[0], s.x + z[0]), clamp(box.y, s.y, s.y + z[1]))) {
        a.landed = true;
        a.hitstop = Math.max(a.hitstop, 3 / 60);
      }
    }
    if (w.boss && !(a.struck & 0x40000000) && touches(box, w.boss.x, w.boss.y, 2.6, 2.6)) {
      a.struck |= 0x40000000;
      if (hitBoss(w, i, m * STRUCTS.hero, clamp(box.x, w.boss.x - 2.6, w.boss.x + 2.6), box.y)) {
        a.landed = true;
        a.hitstop = Math.max(a.hitstop, 3 / 60);
      }
    }
  }
  for (let i = 0; i < n; i++) {                        // by now an earlier blow may have stopped this attacker: what it threw still lands
    const a = hs[hitA[i]], v = hs[hitV[i]], act = hitAct[i], chg = hitChg[i];
    a.mask |= 1 << hitV[i];
    const sp = blowOf(a, act, hitAim[i]), way = wayOf(a, v, act, hitAim[i]), y = clamp(a.y + MOVES[act].y, v.y, v.y + v.h);
    strike(w, v, a.id, sp, way, 1 + 0.4 * chg, 1 + 0.28 * chg, (v.x + a.x + a.face) / 2, y, act);
  }
}

const BLOW = { dmg: 0, base: 0, grow: 0, ang: 0, stun: undefined, spike: false, kind: 'blunt', shot: false };
/** The blow of a hero's basic attack. aim: which way a smash was pointed. */
export function blowOf(a, act = a.act, aim = a.smashY) {
  const mv = MOVES[act];
  BLOW.dmg = mv.dmg;
  BLOW.base = mv.base;
  BLOW.grow = mv.grow;
  BLOW.ang = act !== 'smash' || !aim ? mv.ang : aim > 0 ? SMASH_UP.ang : SMASH_LOW.ang;
  BLOW.stun = mv.stun;
  BLOW.spike = mv.spike;
  BLOW.kind = FEEL[a.hero].kind;
  return BLOW;
}
/** The side it sends v to: attacks that go up or down send people outwards, the rest send them ahead. */
export function wayOf(a, v, act = a.act, aim = a.smashY) {
  const out = act === 'uair' || act === 'up' || act === 'dair' || (act === 'smash' && aim > 0);
  return !out || v.x === a.x ? a.face : v.x > a.x ? 1 : -1;
}

/**
 * What a blow would do to v, as numbers, changing nothing: a network client shows its own blows before the host confirms them. sp, dm, km
 * and dir are what strike() takes.
 */
export function preview(w, a, v, sp, dm, km, dir, out) {
  const dmg = (sp.dmg * dm * might(w, a) * v.m.xtaken) / v.even, speed = (sp.base + sp.grow * felt(v.pct + dmg)) * km * lightness(v);
  const ang = v.ground && speed < M.tumbleAt && sp.ang < 35 ? 0 : sp.ang;
  out.x = (v.x + a.x + a.face) / 2;
  out.y = clamp(a.y + 1.1, v.y, v.y + v.h);
  out.dmg = dmg;
  out.power = clamp(speed / 52, 0.05, 1);
  out.ang = dir > 0 ? ang * DEG : PI - ang * DEG;
  out.stop = clamp(2 + speed * 0.11 + dmg * 0.14, 3, 9) / 60;
  out.kind = sp.kind;
  return out;
}

// ---------------------------------------------------------------- blows to an area
const area = { x: 0, y: 0, r: 0, hw: 0, hh: 0 };
function inArea(x, y, hw, hh) {
  const dx = abs(x - area.x) - hw, dy = abs(y - area.y) - hh;
  if (area.r <= 0) return dx < area.hw && dy < area.hh;
  return (dx > 0 ? dx * dx : 0) + (dy > 0 ? dy * dy : 0) < area.r * area.r;
}

/**
 * A blow to everything of another side in a circle. o: dir (a fixed direction, else outwards), dm and km (damage and launch), agents and
 * structs (what it does to those, times sp.dmg), skip (hero bits to leave alone). Returns the heroes hit, as bits.
 */
export function blast(w, x, y, r, by, team, sp, o = NONE) {
  area.x = x;
  area.y = y;
  area.r = r;
  return deal(w, by, team, sp, o);
}
/** The same in a box, hw and hh being half its size. */
export function swipe(w, x, y, hw, hh, by, team, sp, o = NONE) {
  area.x = x;
  area.y = y;
  area.r = 0;
  area.hw = hw;
  area.hh = hh;
  return deal(w, by, team, sp, o);
}
const NONE = {};

function deal(w, by, team, sp, o) {
  const { x, y, r, hw, hh } = area, dm = o.dm || 1, skip = o.skip || 0;
  let got = 0;
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (v.out > 0 || v.team === team || skip & (1 << i) || !inArea(v.x, v.y + v.h / 2, v.w / 2, v.h / 2)) continue;
    if (strike(w, v, by, sp, o.dir || (v.x >= x ? 1 : -1), dm, o.km || 1, v.x, v.y + v.h / 2)) got |= 1 << v.id;
    area.x = x;                                        // a death blast or a counter may have used the area meanwhile
    area.y = y;
    area.r = r;
    area.hw = hw;
    area.hh = hh;
  }
  const m = (by >= 0 ? might(w, w.heroes[by]) : 1) * sp.dmg * dm;
  if (o.agents !== 0) {
    for (let i = 0; i < w.agents.length; i++) {
      const g = w.agents[i];
      if (g.dead || g.team === team || !inArea(g.x, g.y + g.h / 2, g.w / 2, g.h / 2)) continue;
      hitAgent(w, g, by, m * (o.agents || 2), o.dir || (g.x >= x ? 1 : -1), 6);
    }
  }
  if (o.structs !== 0) {
    for (let i = 0; i < w.structs.length; i++) {
      const s = w.structs[i], z = structBox(s);
      if (s.hp <= 0 || s.team === team || !inArea(s.x, s.y + z[1] / 2, z[0], z[1] / 2)) continue;
      hitStruct(w, s, by, m * (o.structs || 1.4), clamp(x, s.x - z[0], s.x + z[0]), clamp(y, s.y, s.y + z[1]));
    }
  }
  const b = w.boss;
  if (b && b.team !== team && inArea(b.x, b.y, 2.4, 2.4)) hitBoss(w, by, m * 1.4, clamp(x, b.x - 2, b.x + 2), clamp(y, b.y - 2, b.y + 2));
  return got;
}

/** Heroes standing in each other push apart a little, so nobody hides inside a rival. */
export function shove(w, dt) {
  const hs = w.heroes;
  for (let i = 0; i < hs.length; i++) {
    const a = hs[i];
    if (a.out > 0 || !a.ground || a.state === 'dash') continue;
    for (let j = i + 1; j < hs.length; j++) {
      const b = hs[j];
      if (b.out > 0 || !b.ground || b.state === 'dash' || a.team === b.team || abs(a.y - b.y) > 1) continue;
      const d = b.x - a.x, gap = (a.w + b.w) * 0.42;
      if (abs(d) >= gap) continue;
      const push = (d === 0 ? (w.tick & 1 ? 1 : -1) : d > 0 ? 1 : -1) * Math.min(3.2 * dt, (gap - abs(d)) / 2);
      a.x -= push;
      b.x += push;
    }
  }
}
