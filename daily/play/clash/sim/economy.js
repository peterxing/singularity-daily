// Compute and what it buys: income, sites, ages, drafts, breakthrough cards and buildings.
import { AGES, BUILDINGS, CARDS, HEROES, IN, PAD_CHOICES, RULES, rarityOf } from '../data.js';
import { abs, approach, rnd, rint } from './math.js';
import { CARD, ST, emit } from './world.js';
import { build } from './structs.js';
import { dots, heal } from './combat.js';
import { ongoing } from './abilities.js';

const USE_TIME = 0.7, DRAFT_TIME = 12, RARE_WEIGHT = [50, 30, 15, 5];
/** Cards that only mean something in a war. */
const WAR_ONLY = new Set(['2026-2', '2028-1', '2036-5', '2036-6', '2040-0', '2030-5', '2031-2', '2033-2', '2032-2', '2039-3', '2032-4']);
export const BRAWL_CARDS = CARDS.filter(c => !WAR_ONLY.has(c.fid));

export const discount = (w, team) => (w.heroes.some(h => h.team === team && h.sp.permit) ? 0.85 : 1);
export const ageCost = (w, team) => (w.teams[team].age < 3 ? Math.round(AGES[w.teams[team].age + 1].cost * discount(w, team)) : 0);
export const buildCost = (w, team, what) => Math.round(BUILDINGS[what].cost * discount(w, team));

/** How far ahead side 0 is (negative: behind), in rough compute: used to say who is behind, never to rig a fight. */
export function lead(w) {
  let n = 0;
  for (const t of w.teams) {
    let v = t.compute + t.stats.spent;
    for (const s of w.structs) if (s.home === t.id) v += s.type === 'tower' ? s.hp * 0.3 : s.type === 'core' ? s.hp * 0.4 : 0;
    n += t.id ? -v : v;
  }
  return n;
}

// ---------------------------------------------------------------- cards
export function refold(h) {
  const m = h.m, d = HEROES[h.hero];
  for (const k in m) m[k] = k[0] === 'x' || k === 'scale' ? 1 : 0;
  h.sp = {};
  for (const fid of h.cards) {
    const c = CARD[fid];
    if (c.special) h.sp[c.special] = true;
    for (const k in c.mod || {}) if (k in m) m[k] = k[0] === 'x' || k === 'scale' ? m[k] * c.mod[k] : m[k] + c.mod[k];
  }
  h.w = m.scale;
  h.h = 1.9 * m.scale;
  h.cdMax[0] = d.s1.cd * m.xcd;
  h.cdMax[1] = d.s2.cd * m.xcd;
  h.cdMax[2] = d.s3.cd * m.xcd;
}

export function giveCard(w, h, fid) {
  if (h.cards.includes(fid)) return;
  h.cards.push(fid);
  refold(h);
  const now = CARD[fid].mod && CARD[fid].mod.now;
  if (now && w.war) {
    w.teams[h.team].compute += now;
    emit(w, { k: 'pay', team: h.team, n: now, x: h.x, y: h.y + 2 });
  }
  emit(w, { k: 'card', id: h.id, fid });
}

export function dropCards(h) {
  h.cards.length = 0;
  h.learn = h.expert = h.grew = 0;
  h.met = 0;
  refold(h);
}

/** Three different cards the hero doesn't have, likelier ones more often. */
function deal(w, h) {
  const opts = [];
  for (let guard = 0; opts.length < 3 && guard < 200; guard++) {
    let r = rnd(w) * 100, tier = 0;
    while (tier < 3 && r >= RARE_WEIGHT[tier]) r -= RARE_WEIGHT[tier++];
    const pool = CARDS.filter(c => rarityOf(c.fid, w.odds) === tier && !h.cards.includes(c.fid) && !opts.includes(c.fid));
    if (pool.length) opts.push(pool[rint(w, pool.length)].fid);
  }
  return opts;
}

export function offer(w, h) {
  if (h.draft) return void h.owed++;
  h.draft = { opts: deal(w, h), left: DRAFT_TIME };
  emit(w, { k: 'draft', id: h.id });
}

function pick(w, h, i) {
  const fid = h.draft.opts[i];
  h.draft = null;
  if (fid) giveCard(w, h, fid);
  if (h.owed > 0) {
    h.owed--;
    offer(w, h);
  }
}

// ---------------------------------------------------------------- ages and buildings
export function ageUp(w, team, by) {
  const t = w.teams[team], cost = ageCost(w, team);
  if (t.age >= 3 || t.compute < cost) return false;
  t.compute -= cost;
  t.stats.spent += cost;
  t.age++;
  t.stats.ages.push(w.time);
  emit(w, { k: 'age', team, age: t.age, by });
  for (const h of w.heroes) if (h.team === team) offer(w, h);
  return true;
}

function buy(w, h, s, what) {
  const cost = buildCost(w, h.team, what), t = w.teams[h.team];
  if (t.compute < cost) return false;
  t.compute -= cost;
  t.stats.spent += cost;
  build(w, s, what, h.team);
  return true;
}

/** What Use, or 1-2-3 at a pad, would do from where this hero stands. */
function look(w, h) {
  const o = h.nearO, t = w.teams[h.team];
  h.near = null;
  if (h.out > 0) return;
  for (const s of w.structs) {
    if (s.home !== h.team || abs(s.y - h.y) > 3) continue;
    const d = abs(s.x - h.x);
    if (s.type === 'core' && s.hp > 0 && d < 5 && t.age < 3) {
      o.type = 'core';
      o.id = s.id;
      o.cost = ageCost(w, h.team);
      o.ok = t.compute >= o.cost;
      h.near = o;
    } else if (s.type === 'pad' && d < 2.6) {
      const grand = s.wonder && t.age === 3 && s.build !== 'wonder' && !t.wonder;
      if (!grand && s.build) continue;
      o.type = grand ? 'wonder' : 'pad';
      o.id = s.id;
      o.cost = grand ? buildCost(w, h.team, 'wonder') : Math.min(...PAD_CHOICES.map(k => buildCost(w, h.team, k)));
      o.ok = t.compute >= o.cost;
      h.near = o;
      return;
    }
  }
  if (h.near) return;
  for (const s of w.sites) {
    if (abs(s.x - h.x) < SITE_X && abs(s.y - h.y) < 2 && s.team !== h.team) {
      o.type = 'site';
      o.id = s.id;
      o.cost = 0;
      o.ok = true;
      h.near = o;
      return;
    }
  }
}
const SITE_X = 4.6;

export function stepHeroEconomy(w, h, dt) {
  const press = h.bits & ~h.was;
  h.was = h.bits;
  const n = press & IN.PICK1 ? 0 : press & IN.PICK2 ? 1 : press & IN.PICK3 ? 2 : -1;
  if (h.draft) {
    if (n >= 0) pick(w, h, n);
    else if ((h.draft.left -= dt) <= 0) pick(w, h, rint(w, h.draft.opts.length));
  }
  if (!w.war) return;
  look(w, h);
  const near = h.near;
  const pad = near && (near.type === 'pad' || near.type === 'wonder') ? w.structs[near.id] : null;
  if (n >= 0 && pad && !h.drafted && !pad.build) buy(w, h, pad, PAD_CHOICES[n]);
  h.drafted = !!h.draft;
  if (h.bits & IN.USE && near && near.ok && (near.type === 'core' || near.type === 'wonder') && h.used <= 0) {
    h.use = Math.min(1, h.use + dt / USE_TIME);
    if (h.use >= 1) {
      h.use = 0;
      h.used = 0.6;
      if (near.type === 'core') ageUp(w, h.team, h.id);
      else buy(w, h, w.structs[near.id], 'wonder');
    }
  } else h.use = approach(h.use, 0, dt * 4);
  if (h.used > 0) h.used -= dt;
}

// ---------------------------------------------------------------- income and sites
export function stepEconomy(w, dt) {
  if (!w.war) return;
  const r = RULES.war, gap = lead(w);
  for (const t of w.teams) {
    let n = r.income;
    for (const s of w.sites) if (s.team === t.id) n += r.site;
    for (const s of w.structs) if (s.home === t.id && s.build === 'datacenter' && s.up >= 1 && s.off <= 0) n += 2.5;
    for (const h of w.heroes) if (h.team === t.id) n += h.m.income;
    for (const m of w.mods) if (m.effect === 'boom' || (m.effect === 'election' && (t.id ? gap > 0 : gap < 0))) n *= 2;
    t.income = n;
    t.compute += n * dt;
    t.earned += n * dt;
    t.stats.earned += n * dt;
  }
  for (const s of w.sites) {
    let a = 0, b = 0;
    for (const h of w.heroes) {
      if (h.out > 0 || h.st[ST.INVIS] > 0 || abs(h.x - s.x) > SITE_X || abs(h.y - s.y) > 2.2) continue;
      if (h.team) b++;
      else a++;
    }
    s.busy = a > 0 && b > 0;
    if (s.busy) continue;
    if (!a && !b) {
      s.cap = approach(s.cap, s.team < 0 ? 0 : s.team ? 1 : -1, dt * 0.12);
      continue;
    }
    const to = b ? 1 : -1, n = a || b, was = s.cap;
    if (s.team === (b ? 1 : 0) && was === to) continue;
    s.busy = true;
    s.cap = approach(was, to, (dt / 3) * (1 + 0.6 * (n - 1)) * (was * to < 0 ? 2 : 1));
    if (s.team >= 0 && was * to < 0 && s.cap * to >= 0) s.team = -1;
    if (s.cap === to && s.team !== (b ? 1 : 0)) {
      s.team = b ? 1 : 0;
      w.teams[s.team].stats.sites++;
      emit(w, { k: 'site', id: s.id, team: s.team });
      for (const h of w.heroes) {
        if (h.team === s.team && h.out <= 0 && abs(h.x - s.x) <= SITE_X && abs(h.y - s.y) <= 2.2) w.stats.heroes[h.id].sites++;
      }
    }
  }
}

/** The slow work of cards and bases: regeneration, auras, timers. */
export function stepPassives(w, h, dt) {
  ongoing(w, h, dt);
  dots(w, h, dt);
  if (h.sp.doubling && (h.growT += dt) >= 25) {
    h.growT = 0;
    h.grew += 0.05;
  }
  if (h.treatyT > 0) h.treatyT -= dt;
  if (h.windT > 0) h.windT -= dt;
  if (h.buoyT > 0) h.buoyT -= dt;
  if (h.cc > 0) h.cc = Math.max(0, h.cc - dt * 0.13);
  if (h.comboT > 0 && (h.comboT -= dt) <= 0) h.combo = 0;
  if (h.hit <= 0 && h.hitstop <= 0 && h.jugT > 0 && (h.jugT -= dt * (h.ground ? 1 : 0.45)) <= 0) h.juggle = 0;
  if (h.out > 0) return;
  const rate = 0.35 * h.m.xult * (w.mode === 'practice' ? 40 : 1);
  h.ult = h.ult + rate * dt > 100 ? 100 : h.ult + rate * dt;
  if (h.m.regen) heal(w, h, h.m.regen * dt);
  if (h.m.aura) {
    for (const o of w.heroes) if (o !== h && o.team === h.team && abs(o.x - h.x) < 9 && abs(o.y - h.y) < 9) heal(w, o, h.m.aura * dt);
  }
  h.solo = false;
  if (h.sp.solo) {
    h.solo = true;
    for (const o of w.heroes) if (o !== h && o.team === h.team && o.out <= 0 && abs(o.x - h.x) < 10) h.solo = false;
  }
  if (w.war && h.pct > 0 && w.time - h.byT > 3.5) {    // resting by your own Core or a standing tower heals you
    for (let i = 0; i < w.structs.length; i++) {
      const s = w.structs[i];
      if (s.home !== h.team || s.team !== h.team || s.hp <= 0 || s.type === 'pad') continue;
      if (abs(s.x - h.x) > (s.type === 'core' ? 10 : 5) || abs(s.y - h.y) > 6) continue;
      heal(w, h, (s.type === 'core' ? 18 : 6) * dt);
      break;
    }
  }
  if (h.sp.repair) {
    for (const s of w.structs) {
      if (s.home !== h.team || s.hp <= 0 || s.hp >= s.max || w.time - (s.lastHit ?? -9) <= 4 || (s.type === 'pad' && s.up < 1)) continue;
      s.hp = Math.min(s.max, s.hp + s.max * 0.008 * dt);
    }
  }
}
