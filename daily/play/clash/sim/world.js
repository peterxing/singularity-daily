// The world: everything the view reads and the simulation writes, as plain data (it can be cloned, hashed and sent).
import { HEROES, HERO_KEYS, EVENTS, RULES, CARDS, MAPS, buildOdds } from '../data.js';
import { FALLBACK } from '../odds-fallback.js';
import { prdConstant, rnd } from './math.js';
import { EVEN } from './tune.js';

export const SLOT = ['s1', 's2', 's3', 'ult'];
export const CARD = Object.fromEntries(CARDS.map(c => [c.fid, c]));

/** Index of each status clock in hero.st; its bit in hero.fx is 1 << index. */
export const ST = {
  STUN: 0, SILENCE: 1, SLOW: 2, HASTE: 3, BURN: 4, POISON: 5, CHARM: 6, REVERSE: 7, TETHER: 8, INVIS: 9, GOLDEN: 10, FROZEN: 11,
  IMMUNE: 12, SHIELDED: 13, FLY: 14, COUNTER: 15, STEERED: 16, SLOWTIME: 17,
};
export const ST_N = 18;

/** World events that make sense without bases, agents or compute. */
const BRAWL_EFFECTS = new Set(['fastcd', 'dividend', 'biodefence', 'cures', 'ults', 'longwait']);

const prdCache = new Map();
const prdOf = p => {
  if (!prdCache.has(p)) prdCache.set(p, prdConstant(p));
  return prdCache.get(p);
};

export function emit(w, e) {
  if (!w.quiet) w.events.push(e);
}
export const nextId = w => (w.nid = (w.nid % 65535) + 1);

const noMods = () => ({ xcd: 1, xdmg: 1, xspeed: 1, xtaken: 1, xsummon: 1, xstruct: 1, xlast: 1, xult: 1, xdash: 1, xkbin: 1, scale: 1,
  regen: 0, aura: 0, hit: 0, jump: 0, weight: 0, income: 0 });

function makeHero(w, id, p) {
  const d = HEROES[p.hero] || HEROES[HERO_KEYS[id % HERO_KEYS.length]];
  return {
    id, slot: p.slot ?? id, name: String(p.name ?? d.name), hero: d.key, skin: p.skin | 0, bot: !!p.bot,
    team: w.war ? (p.team === 1 ? 1 : 0) : id,
    x: 0, y: 0, vx: 0, vy: 0, rx: 0, ry: 0, px: 0, py: 0, face: 1, w: 1, h: 1.9, ground: true,
    state: 'idle', act: null, actT: 0, actD: 0, aim: 0,
    pct: 0, stocks: w.war ? 0 : w.rules.stocks, out: 0, outMax: 0, inv: 0, hitstop: 0,
    cd: [0, 0, 0], cdMax: [d.s1.cd, d.s2.cd, d.s3.cd], ult: 0, again: 0, dash: 0, jumps: d.jumps,
    fx: 0, cards: [], draft: null, near: null, use: 0, roll: null,
    call: 0, calls: [0, 0],                            // the next forecast: 0 no call, 1 yes, 2 no; and how many were right, of how many
    kos: 0, falls: 0, dmg: 0, combo: 0,

    // ---- moving and acting: with the fields above, all a client needs to predict its own hero
    st: new Array(ST_N).fill(0), src: new Array(ST_N).fill(-1), m: noMods(), sp: {},
    prev: 0, jbuf: 0, abuf: 0, dbuf: 0, sbuf: 0, sslot: 0, adir: 0, held: false, hold: 0,
    on: -1, wall: 0, coy: 0, jumping: false, fast: false, fastT: 0, drop: 0, dropT: 0,
    adash: false, dashT: 0, dashX: 0, dashY: 0, dashL: 0, safe: false,
    hit: 0, tum: false, lvx: 0, lvy: 0, lsp: 0, lag: 0,
    lx: 0, ly: 0, climb: 0, regrab: 0, ledgeInv: true,
    chain: 0, chainT: 0, nextT: 0, chg: 0, smashY: 0, shoots: false, fired: false, landed: false,
    cslot: -1, cyes: false, step: 0, cx: 0, cy: 0, luck: 0, casts: 0,

    // ---- only the host knows these
    bits: 0, was: 0, pressed: 0, rewind: 0, seat: 0, even: EVEN[w.war ? 'war' : 'brawl'][d.key], trail: new Array(32).fill(0),
    mask: 0, struck: 0, swing: 0, perfect: false, stale: [],
    by: -1, byT: -99, byX: 0, byY: 0, aggT: -99, juggle: 0, jugT: 0, comboT: 0, comboOn: -1, cc: 0, guard: 1, toxin: 0,
    prd: SLOT.map(s => prdOf((w.odds[d[s].fid] || { p: 0.5 }).p)), miss: [0, 0, 0, 0],
    learn: 0, expert: 0, met: 0, grew: 0, growT: 0, solo: false, windT: 0, treatyT: 0, buoyT: 0, dotT: 0,
    owed: 0, used: 0, drafted: false, nearO: { type: 'core', id: 0, cost: 0, ok: false },
    rainT: 0, rainYes: false, rainC: 0, flareC: 0, ai: null,
  };
}

/** Decide now whether the hero's next use of an ability comes true, so its owner sees the answer the moment they press it. */
export function drawLuck(w, h, slot) {
  const c = h.prd[slot], yes = c >= 1 || (c > 0 && rnd(w) < c * (h.miss[slot] + 1));
  h.miss[slot] = yes ? 0 : h.miss[slot] + 1;
  h.luck = yes ? h.luck | (1 << slot) : h.luck & ~(1 << slot);
}

function makeStructs(m) {
  const list = [];
  const add = (type, o, hp, up) => list.push({
    id: list.length, type, team: o.team, x: o.x, y: o.y, hp, max: hp, build: null, up, off: 0, conv: 0,
    tier: o.tier || 0, wonder: !!o.wonder, home: o.team, cool: 0, aim: -1, ramp: 1, took: 4, by: -1, lastHit: -99,
  });
  for (const c of m.cores || []) add('core', c, RULES.war.coreHp, 1);
  for (const t of m.towers || []) add('tower', t, RULES.war.towerHp, 1);
  for (const p of m.pads || []) add('pad', p, 0, 0);
  return list;
}

/** Start a match. players: [{ slot, name, hero, skin, team, bot }]; odds: buildOdds()'s result; level: 0 chill, 1 sharp, 2 superhuman. */
export function createWorld({ mode = 'war', map, seed = 1, odds, players = [], level = 1 } = {}) {
  const key = MAPS[map] ? map : mode === 'brawl' ? 'rooftop' : 'meridian';
  const m = MAPS[key], war = m.mode === 'war', rules = RULES[war ? 'war' : 'brawl'], practice = mode === 'practice';
  const book = odds && Object.keys(odds).length ? odds : buildOdds(null, null, FALLBACK);
  const w = {
    mode, map: key, war, seed: seed >>> 0, rs: seed | 0, rb: Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995, tick: 0, time: 0,
    phase: 'ready', ready: 3.2, year: rules.start, closing: 0, winner: null, reason: null, level, rules, odds: book,
    teams: [0, 1].map(id => ({
      id, compute: practice ? 999 : war ? rules.compute : 0, income: war ? rules.income : 0, age: war && !practice ? 0 : 3, wonder: null,
      kos: 0, earned: 0, stats: { kos: 0, towers: 0, buildings: 0, earned: 0, spent: 0, ages: [], sites: 0, agents: 0 },
    })),
    heroes: [], agents: [], shots: [], zones: [], tethers: [], structs: war ? makeStructs(m) : [],
    sites: (m.sites || []).map(s => ({ id: s.id, x: s.x, y: s.y, kind: s.kind, name: s.name, team: -1, cap: 0, busy: false })),
    crates: [], boss: null, timeline: [], mods: [],
    stats: { heroes: [], length: 0 },
    events: [], auth: true, quiet: false, nid: 0, waveT: 0, waveN: 0, waveX: 0, crateT: 5, overT: 0, readyN: 4, cdRate: 1, paused: 0,
    fallen: null, callFrom: 0,                         // callFrom: world.time from which the next forecast can be called
  };
  if (!practice) {
    const entry = (e, i) => {
      const odds = book[e.fid] || {};
      return { i, fid: e.fid, at: Math.max(rules.start + 0.04, odds.at ?? 2035), odds: odds.p ?? 0.5, state: 'next' };
    };
    w.timeline = EVENTS.map(entry)
      .filter(e => e.at < rules.end && (war || BRAWL_EFFECTS.has(EVENTS[e.i].effect)))
      .sort((a, b) => a.at - b.at || a.i - b.i);
  }
  const list = players.length ? players : [
    { slot: 0, name: 'You', hero: 'overtime', team: 0 }, { slot: 1, name: 'Bot', hero: 'fork', team: 1, bot: true },
  ];
  list.slice(0, 8).forEach((p, i) => {
    const h = makeHero(w, i, p);
    w.heroes.push(h);
    for (let s = 0; s < 4; s++) drawLuck(w, h, s);
    w.stats.heroes.push({
      id: i, dmg: 0, taken: 0, kos: 0, falls: 0, pits: 0, last: 0, struct: 0, agents: 0, healed: 0, casts: 0, came: 0, combo: 0,
      perfect: 0, sites: 0, boss: 0, calls: [],
    });
  });
  const count = [0, 0];
  for (const h of w.heroes) {
    const spots = m.spawns[war ? h.team : 0];
    h.seat = war ? count[h.team]++ : h.id;             // its place on its side: both sides line up the same way
    const s = practice && war ? { x: (h.team ? 6 : -6) * (1 + h.seat * 0.4), y: 1 } : spots[h.seat % spots.length];
    if (practice) h.ult = 100;
    h.x = h.px = h.rx = s.x;
    h.y = h.py = h.ry = s.y - 1;
    h.face = war ? (h.team ? -1 : 1) : s.x > 0 ? -1 : 1;
  }
  return w;
}

/** Whether two heroes are on opposite sides. */
export const foes = (a, b) => a.team !== b.team;
export function slotOf(w, slot) {
  for (let i = 0; i < w.heroes.length; i++) if (w.heroes[i].slot === slot) return w.heroes[i];
  return null;
}
