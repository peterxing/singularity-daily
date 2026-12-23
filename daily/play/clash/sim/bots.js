// Bots: they read the world and press the same buttons a player would. They see a rival as it was one reaction time ago and guess the
// rest, they miss now and then, and they stop for breath: how much of each depends on the level. Nothing here changes the world except
// a bot's own notes (hero.ai), the side's shared plan (world.plans) and what everyone looked like lately (world.past).
import { HEROES, IN } from '../data.js';
import { FEEL, M, MOVES, SHOTS, SMASH_UP } from './tune.js';
import { abs, clamp, rnd, sign } from './math.js';
import { ST, slotOf } from './world.js';
import { floorAt, stageOf } from './stage.js';
import { weightOf } from './combat.js';
import { frontOf } from './agents.js';
import { escorted, hittable, structBox } from './structs.js';
import { choose, forecast, plan } from './minds.js';
import { edgeAhead, glide, groundBelow, travel } from './nav.js';
import { pickCast, rescue } from './tactics.js';

// react: ticks between something happening and the bot seeing it; think: ticks between changes of mind; hit: how often it takes an
// opening; eye: how far out it thinks its blows and shots reach (more than 1 and it swings at air); combo: how often it follows up;
// finish: how often it goes for a smash on someone hurt; rest and more: pauses between exchanges, in ticks; guard: how keen it is to chase
// off the edge; save: how often it uses everything it has to get back; crowd: how much it minds joining in on a person who already has a
// fight on. A brawl is won alone and a war with your side, so the same level needs gentler bots in one than in the other to feel as hard.
const HARD = {
  react: 8, think: 8, hit: 0.96, eye: 1, dodge: 0.7, combo: 0.98, finish: 0.9, cast: 0.9,
  rest: 0, more: 9, di: 1, guard: 1, save: 1, crowd: 0,
};
export const LEVELS = {
  war: [
    { react: 22, think: 26, hit: 0.36, eye: 1.24, dodge: 0.08, combo: 0.26, finish: 0.2, cast: 0.2,
      rest: 32, more: 66, di: 0.2, guard: 0, save: 0.4, crowd: 12 },
    { react: 13, think: 14, hit: 0.8, eye: 1, dodge: 0.43, combo: 0.81, finish: 0.71, cast: 0.76,
      rest: 7, more: 24, di: 0.73, guard: 0.53, save: 0.95, crowd: 2 },
    HARD,
  ],
  brawl: [
    { react: 24, think: 28, hit: 0.31, eye: 1.33, dodge: 0.05, combo: 0.14, finish: 0.12, cast: 0.12,
      rest: 42, more: 90, di: 0.1, guard: 0, save: 0.3, crowd: 16 },
    { react: 19, think: 20, hit: 0.36, eye: 1.21, dodge: 0.1, combo: 0.31, finish: 0.38, cast: 0.27,
      rest: 30, more: 68, di: 0.35, guard: 0.2, save: 0.7, crowd: 14 },
    HARD,
  ],
};
const levelOf = w => LEVELS[w.war ? 'war' : 'brawl'][clamp(w.level | 0, 0, 2)];

// Some heroes are easier to play than others, and in a brawl nobody covers for you. This is how well the bots of the lower levels handle
// each one, so that whoever you meet is about as hard to beat. EVEN (tune.js) makes the heroes themselves fair, for people who know what
// they're doing.
export const KNACK = [
  { overtime: 0.98, fork: 0.68, lace: 1.18, docket: 1.1, divi: 0.94, helia: 0.605, placebo: 1.52, clickbait: 1.32 },
  { overtime: 1.04, fork: 0.57, lace: 1.32, docket: 1.14, divi: 0.855, helia: 0.65, placebo: 1.47, clickbait: 1.23 },
];
function skillOf(w, h) {
  const L = levelOf(w), k = !w.war && KNACK[w.level] ? KNACK[w.level][h.hero] : 1;
  return { ...L, hit: L.hit * k, combo: L.combo * k, cast: L.cast * k, rest: L.rest / k, more: L.more / k };
}

const PAST = 32;
const roll = w => rnd(w, 'rb');
const fresh = (h, bit) => !(h.prev & bit);
const towards = d => (d > 0 ? IN.RIGHT : IN.LEFT);

const snap = () => ({ x: 0, y: 0, vx: 0, vy: 0, act: null, actT: 0, swing: 0, ground: true, stuck: 0, seen: true });
/** Note what everyone looks like this tick, and let each side's bots agree on what to buy. */
export function watch(w) {
  let bots = false;
  for (let i = 0; i < w.heroes.length; i++) bots = bots || w.heroes[i].bot;
  if (!bots) return;
  const first = !w.past;
  if (first) w.past = Array.from({ length: PAST }, () => w.heroes.map(snap));
  for (let k = first ? PAST - 1 : 0; k >= 0; k--) {
    const now = w.past[(w.tick - k) & (PAST - 1)];
    for (let i = 0; i < w.heroes.length; i++) {
      const h = w.heroes[i], s = now[i];
      s.x = h.x;
      s.y = h.y;
      s.vx = h.hitstop > 0 ? h.lvx : h.vx;
      s.vy = h.hitstop > 0 ? h.lvy : h.vy;
      s.act = h.act;
      s.actT = h.actT;
      s.swing = h.swing;
      s.ground = h.ground;
      s.stuck = Math.max(h.hit + h.hitstop, h.st[ST.STUN], h.st[ST.FROZEN], h.state === 'charge' ? 0.3 : h.act ? h.actD - h.actT : 0);
      s.seen = h.out <= 0 && h.st[ST.INVIS] <= 0;
    }
  }
  if (w.war && w.phase === 'play' && w.tick % 20 === 1) plan(w);
}

const newMind = (w, h) => ({
  skill: skillOf(w, h), think: 0, goal: 'lane', gx: h.x, gy: h.y, foe: -1, struct: -1, heal: false, nerve: roll(w), finish: false,
  rest: 0, combo: 0, back: 0, hop: 0, hold: 0, want: 0, wait: 0, swing: -1, judged: false, threat: -1, guard: -1, over: false, slip: false,
  navAt: -1, navGoal: -1, navT: 0, navTo: -1, asked: -1, called: -1, callT: 0,
});

const P = { x: 0, y: 0, vx: 0, vy: 0, w: 1, h: 1.9, act: null, actT: 0, stuck: 0, pct: 0, ground: true, swing: 0 };
/** Where rival f seems to be: what was seen `lag` ticks ago, carried forward. */
function perceive(w, f, lag) {
  const s = w.past[(w.tick - lag) & (PAST - 1)][f.id], old = abs(s.x - f.x) > 14 || !s.seen;
  const t = old ? 0 : lag / 60, g = M.gravity * stageOf(w.map).gravity;
  P.x = (old ? f.x : s.x) + s.vx * t * (s.ground ? 0.75 : 1);
  P.y = old ? f.y : s.ground ? s.y : s.y + s.vy * t - 0.5 * g * t * t * (s.stuck > 0 ? M.launchG : 1);
  if (!s.ground && P.y < 0 && s.y >= 0 && groundBelow(w, P.x, 0.1, 1)) P.y = 0;
  P.vx = s.vx;
  P.vy = s.ground ? 0 : s.vy - g * t;
  P.act = s.act;
  P.actT = s.actT + t;
  P.swing = s.swing;
  P.stuck = Math.max(0, s.stuck - t);
  P.ground = s.ground;
  P.pct = f.pct;
  P.w = f.w;
  P.h = f.h;
  return P;
}

/** The buttons a bot presses this tick. */
export function botInput(w, slot) {
  const h = slotOf(w, slot);
  if (!h) return 0;
  const ai = h.ai || (h.ai = newMind(w, h));
  if (!w.past) watch(w);
  if (w.phase === 'over') return 0;
  const say = forecast(w, h, ai);
  if (w.phase !== 'play') return say;
  if (w.mode === 'practice') return dummy(w, h, ai);
  const pick = say | (h.draft ? draft(w, h, ai) : 0);
  if (h.out > 0) return pick;
  return pick | move(w, h, ai, ai.skill);
}

/** Practice: a rival who stands about, walks back to its spot, and now and then winds up one slow, obvious smash to learn to dodge. */
function dummy(w, h, ai) {
  if (h.out > 0 || h.hit > 0) {
    ai.hold = 0;
    return 0;
  }
  let you = null, near = 6;
  for (let i = 0; i < w.heroes.length; i++) {
    const o = w.heroes[i], d = abs(o.x - h.x);
    if (o.team !== h.team && !o.bot && o.out <= 0 && abs(o.y - h.y) < 2.5 && d < near) {
      near = d;
      you = o;
    }
  }
  const face = you ? towards(you.x - h.x) : 0;
  if (ai.hold > 0) return --ai.hold > 0 ? IN.ATTACK | face : 0;
  if (h.act) return 0;
  const home = w.war ? 6 * (h.team ? 1 : -1) : (h.id % 2 ? 6 : -6) * (1 + (h.id >> 1) * 0.5);
  if (abs(h.x - home) > 3 || !h.ground) return travel(w, h, home, 0, 1);
  if (!you) ai.rest = Math.max(ai.rest, 90);
  else if (--ai.rest <= 0) {
    ai.rest = 330 + Math.floor(roll(w) * 150);
    ai.hold = 66;                                      // 1.1 s of winding up: long enough to see, think and dodge
    return IN.ATTACK | face;
  }
  return 0;
}

function draft(w, h, ai) {
  if (!ai.wait) ai.wait = 40 + Math.floor(roll(w) * 110);
  if (--ai.wait > 1) return 0;
  ai.wait = 0;
  return [IN.PICK1, IN.PICK2, IN.PICK3][choose(w, h)];
}

function move(w, h, ai, L) {
  if (ai.rest > 0) ai.rest--;
  if (ai.combo > 0) ai.combo--;
  if (ai.back > 0) ai.back--;
  if (ai.hop > 0) ai.hop--;
  if (h.hit > 0) {
    ai.hold = 0;
    ai.rest = Math.min(ai.rest, 6);
    return h.hitstop > 0 || roll(w) < 0.5 ? steer(w, h, L) : 0;
  }
  if (h.st[ST.STUN] > 0 || h.st[ST.FROZEN] > 0) return 0;
  if (h.state === 'ledge') return climb(w, h, ai);
  if (--ai.think <= 0) {
    ai.think = Math.floor(L.think * (0.7 + 0.6 * roll(w)));
    think(w, h, ai);
  }
  const pit = !h.ground && !groundBelow(w, h.x, h.y);
  if (!pit) ai.over = false;
  else if (!ai.over) {                                 // over a drop: will it keep its head?
    ai.over = true;
    ai.slip = roll(w) > L.save;
  }
  if (pit && (h.y < 2.5 || h.vy < -14 || h.jumps <= 0)) return save(w, h, ai);
  const f = ai.foe >= 0 ? w.heroes[ai.foe] : null, gap = f && f.out <= 0 ? abs(f.x - h.x) + abs(f.y - h.y) : 99;
  let bits = 0;
  if (gap < 17) bits = fight(w, h, ai, L, f, pit);
  else if (h.state === 'attack' || h.state === 'charge') bits = finish(h, ai);
  else bits = work(w, h, ai, L);
  if (ai.goal === 'spend' && gap > 5) bits |= spend(w, h);
  return bits;
}

/** Holding the direction that lives longest: towards the stage when launched up, up and in when launched sideways. */
function steer(w, h, L) {
  if (roll(w) > L.di) return 0;
  const vx = h.hitstop > 0 ? h.lvx : h.vx, vy = h.hitstop > 0 ? h.lvy : h.vy, home = w.war ? clamp(h.x, -80, 80) : 0;
  if (vy > abs(vx)) return towards(vx || home - h.x);
  return IN.UP | towards(home - h.x);
}

function climb(w, h, ai) {
  if (h.climb > 0) return 0;
  if (!ai.wait) ai.wait = 8 + Math.floor(roll(w) * 22);
  if (--ai.wait > 1) return 0;
  ai.wait = 0;
  return roll(w) < 0.65 ? IN.UP : IN.JUMP | towards(h.face);
}

/** Falling into a pit: get back, with an ability if jumping won't do. */
function save(w, h, ai) {
  const s = stageOf(w.map);
  let home = 0, gap = 1e9;
  for (let i = 0; i < s.solids.length; i++) {
    const b = s.solids[i], x = clamp(h.x, b.x0 + 1, b.x1 - 1), d = abs(x - h.x) - (sign(x - h.x) === sign(h.vx) ? 1.5 : 0);
    if (d < gap) {
      gap = d;
      home = x;
    }
  }
  if (h.state === 'attack' || h.state === 'cast' || h.state === 'dash') return towards(home - h.x);
  if (ai.slip) return glide(w, h, ai.gx, ai.gy) & ~IN.DASH;   // forgets the dodge, and any ability that would have helped
  if (h.jumps <= 0 && (h.adash || h.dash > 0) && h.y < 1) {
    const b = rescue(w, h, home);
    if (b && fresh(h, b & (IN.S1 | IN.S2 | IN.S3))) return b;
  }
  return glide(w, h, ai.gx, ai.gy);
}

// ---------------------------------------------------------------- deciding what to do
/** Whether another bot is already fighting o. */
function taken(w, h, o) {
  for (let i = 0; i < w.heroes.length; i++) {
    const b = w.heroes[i];
    if (b !== h && b.bot && b.ai && b.out <= 0 && b.ai.foe === o.id && b.team !== o.team && abs(b.x - o.x) < 11) return true;
  }
  return false;
}

function think(w, h, ai) {
  const L = ai.skill;
  let best = -1, bs = 1e9;                             // the rival worth watching: close, hurt, and not untouchable
  for (let i = 0; i < w.heroes.length; i++) {
    const o = w.heroes[i];
    if (o.team === h.team || o.out > 0 || (o.st[ST.INVIS] > 0 && w.level < 2)) continue;
    const busy = !o.bot && L.crowd && taken(w, h, o) ? L.crowd : 0;
    const ahead = w.war ? 0 : o.stocks * 4;            // in a brawl, everyone goes for the leader
    const s = abs(o.x - h.x) + abs(o.y - h.y) * 1.4 - o.pct * 0.05 + (o.inv > 0.3 ? 9 : 0) + (i === ai.foe ? -3 : 0) + busy - ahead;
    if (s < bs) {
      bs = s;
      best = i;
    }
  }
  ai.foe = best;
  const ripe = best < 0 ? 0 : clamp((w.heroes[best].pct * (100 / weightOf(w.heroes[best])) - 40) / 60, 0, 1);
  ai.finish = roll(w) < L.finish * ripe;               // whether to go for the big blow until the next change of mind
  if (w.war) warGoal(w, h, ai, best);
  else brawlGoal(w, h, ai, best);
}

function set(ai, goal, x, y) {
  ai.goal = goal;
  ai.gx = x;
  ai.gy = y;
}

function brawlGoal(w, h, ai, foe) {
  let crate = null, d = 16;
  for (let i = 0; i < w.crates.length; i++) {
    const c = w.crates[i], g = abs(c.x - h.x) + abs(c.y - h.y) * 0.8;
    if (g < d && !h.cards.includes(c.fid)) {
      d = g;
      crate = c;
    }
  }
  const f = foe >= 0 ? w.heroes[foe] : null;
  if (crate && (!f || abs(f.x - h.x) + abs(f.y - h.y) > 4)) set(ai, 'crate', crate.x, crate.y);
  else if (f) set(ai, 'hunt', f.x, f.y);
  else set(ai, 'wait', 0, 0);
}

const B = { goal: 'lane', score: 0, x: 0, y: 0, lean: '' };
function offer(goal, score, x, y) {
  if (goal === B.lean) score += 6;
  if (score <= B.score) return;
  B.goal = goal;
  B.score = score;
  B.x = x;
  B.y = y;
}

/** A war gives a bot many things it could do; it takes the one that scores best, with a lean towards what it is already doing. */
function warGoal(w, h, ai, foe) {
  const dir = h.team ? -1 : 1, mine = w.plans ? w.plans[h.team] : null;
  const f = foe >= 0 ? w.heroes[foe] : null, fd = f ? abs(f.x - h.x) + abs(f.y - h.y) : 99;
  B.score = -1e9;
  B.lean = ai.goal;
  if (h.pct > 150 - w.level * 14 + ai.nerve * 45) ai.heal = true;   // rest when badly hurt, until mostly whole
  if (h.pct < 40 || (f && f.pct > h.pct + 10 && fd < 14)) ai.heal = false;
  if (ai.heal) {
    let spot = -82 * dir;                              // the foremost tower that still stands behind us, or the Core
    for (const s of w.structs) {
      const x = s.x - 2.5 * dir;
      if (s.type === 'tower' && s.home === h.team && s.hp > 0 && (h.x - s.x) * dir > -4 && h.pct < 130 && x * dir > spot * dir) spot = x;
    }
    offer('heal', 60 + h.pct * 0.2, spot + (w.time * 0.3 + h.seat * 0.37 & 1 ? 2.6 : -2.6) * dir, 0);   // pacing, not standing
  }
  if (mine && mine.who === h.id) {
    offer('spend', 58 + (abs(mine.x - h.x) < 25 ? 20 : 0), mine.x, 0);
    ai.struct = mine.struct;
  }
  const front = lineOf(w, h.team), theirs = lineOf(w, h.team ^ 1);
  for (const s of w.structs) {                         // the enemy's Singularity, or ours
    if (s.build !== 'wonder') continue;
    const o = w.teams[s.home].wonder, beat = w.time * 0.2 + h.seat * 0.4 & 1 ? 4 : 13;
    if (s.home !== h.team) offer('siege', 88, s.x - dir * 4, 0);
    else if (o && o.contested) offer('guard', 86, s.x, 0);
    else offer('guard', 40, s.x + dir * beat, 0);      // walk up and down in front of it
  }
  let down = 0;                                        // rivals off the stage: time to push
  for (let i = 0; i < w.heroes.length; i++) if (w.heroes[i].team !== h.team && w.heroes[i].out > 1) down++;
  const b = w.boss;
  if (b && b.state !== 'leave' && b.team !== h.team && h.pct < 115) {
    if (b.team < 0) offer('boss', 62 - abs(h.x) * 0.22 + (b.hp < b.max * 0.5 ? 16 : 0) + down * 4, clamp(h.x, -5, 5), 15);
    else offer('boss', 48 - abs(b.x - h.x) * 0.3, b.x, 0);
  }
  for (let i = 0; i < w.sites.length; i++) {
    const s = w.sites[i];
    if (s.team === h.team && s.cap === (h.team ? 1 : -1)) continue;
    let near = 0;
    for (let j = 0; j < w.heroes.length; j++) {
      const o = w.heroes[j];
      if (o !== h && o.out <= 0 && abs(o.x - s.x) + abs(o.y - s.y) < abs(h.x - s.x) + abs(h.y - s.y)) near += o.team === h.team ? 1.2 : 0.6;
    }
    const own = (h.team ? 2 - i : i) === h.seat % 3 ? 6 : 0;   // each has a favourite: its own side's, the middle, the far one
    offer('site', 44 - abs(s.x - h.x) * 0.42 - near * 12 + own + (s.team === (h.team ^ 1) ? 4 : 0), s.x, s.y);
  }
  // the lane: just behind our own agents, or holding theirs at our front structure
  const push = frontOf(w, h.team), wall = frontOf(w, h.team ^ 1), bare = push && push.type === 'core';
  let x = front - dir * 2.5;
  if (wall && (x - wall.x) * dir < -2) x = wall.x + dir * 3;
  if (push && !bare && (push.x - x) * dir < 12.5 && !escorted(w, h.team, push.x)) x = push.x - dir * 13.5;
  offer('lane', 30 + down * 5 - abs(x - h.x) * 0.06, x, 0);
  if (push && hittable(w, push) && (bare || (abs(push.x - h.x) < 46 && escorted(w, h.team, push.x)))) {
    // a tower, behind our own agents; or their Core, once nothing stands in front of it: that ends the war, so everyone goes
    const worth = 46 + down * 12 + (bare ? (w.level ? 14 : 4) : 0) + (push.hp < push.max * 0.35 ? 10 : 0);
    offer('siege', worth - abs(push.x - h.x) * (bare ? 0.1 : 0.15), push.x - dir * (structBox(push)[0] + 1.1), 0);
  }
  const raid = wall && wall.type === 'core' && w.time - wall.lastHit < 4;
  if (wall && (raid || abs(theirs - wall.x) < 13)) {
    offer('defend', 42 - abs(wall.x - h.x) * 0.25 + (wall.type === 'core' ? 12 : 0) + (raid ? 14 : 0), wall.x + dir * 4, 0);
  }
  if (f && fd < 34) {
    const risk = h.pct * 0.1 + (underTower(w, h.team, f.x) ? 16 : 0);
    offer('hunt', 50 - fd * 0.8 + f.pct * 0.12 - risk + (w.level ? 3 : 0), f.x, f.y);
  }
  set(ai, B.goal, B.x, B.y);
}

/** How far a side's agents have marched: the x of its foremost one, or its front structure. */
function lineOf(w, team) {
  const dir = team ? -1 : 1;
  let x = -70 * dir, any = false;
  for (let i = 0; i < w.agents.length; i++) {
    const a = w.agents[i];
    if (a.team === team && a.owner < 0 && !a.dead && (!any || a.x * dir > x * dir)) {
      x = a.x;
      any = true;
    }
  }
  if (any) return x;
  const s = frontOf(w, team ^ 1);
  return s ? s.x + dir * 3 : x;
}

function underTower(w, team, x) {
  for (let i = 0; i < w.structs.length; i++) {
    const s = w.structs[i], shoots = s.team !== team && s.hp > 0 && s.off <= 0 && (s.type === 'tower' || s.build === 'firewall');
    if (shoots && abs(s.x - x) < 11 && !escorted(w, team, s.x)) return true;
  }
  return false;
}

const PADS = { datacenter: IN.PICK1, foundry: IN.PICK2, firewall: IN.PICK3 };
/** At the Core or a pad with something to buy. */
function spend(w, h) {
  const n = h.near, p = w.plans[h.team];
  if (!n || p.who !== h.id || n.id !== p.struct || !n.ok) return 0;
  if (n.type !== 'pad') return IN.USE;
  const bit = PADS[p.what] || 0;
  return bit && !h.draft && fresh(h, bit) ? bit : 0;
}

// ---------------------------------------------------------------- fighting
const WIND = 21;                                       // ticks from pressing attack to letting a quick smash go
const NEXT = { x: 0, y: 0 };
/** Where someone will be in t seconds if they do nothing new: still on their feet, or coming down to whatever is below. */
function later(w, p, t) {
  NEXT.x = p.x + p.vx * t * (p.ground ? 0.7 : 0.95);
  NEXT.y = p.y;
  if (p.ground) return NEXT;
  const g = M.gravity * stageOf(w.map).gravity * (p.stuck > 0 ? M.launchG : 1), y = p.y + p.vy * t - 0.5 * g * t * t;
  NEXT.y = Math.max(y, p.y + (p.vy - M.fall) * 0.5 * t - 1, floorAt(stageOf(w.map), NEXT.x, p.y + 0.2, w.time));
  return NEXT;
}

/** Whether an attack started now (or `wait` ticks from now) would meet p by the time it is dangerous. */
function meets(w, h, act, p, slack = 0.85, wait = 0) {
  const up = act === 'usmash', mv = up ? MOVES.smash : MOVES[act], at = up ? SMASH_UP : mv;
  const t = (mv.on * FEEL[h.hero].tempo + wait) / 60 + 0.02, r = HEROES[h.hero].reach * h.m.scale;
  const face = p.x >= h.x ? 1 : -1, x = h.x + (h.ground ? face * (mv.lunge || 0) * 0.05 : h.vx * t) + face * at.x * r;
  const y = h.y + (h.ground ? 0 : h.vy * t - 0.5 * M.gravity * t * t) + at.y * h.m.scale, to = later(w, p, t);
  return abs(to.x - x) < (at.hw * r + p.w / 2) * slack && abs(to.y + p.h / 2 - y) < (at.hh * h.m.scale + p.h / 2) * slack;
}

function fight(w, h, ai, L, f, pit) {
  const p = perceive(w, f, L.react), dx = p.x - h.x, dy = p.y - h.y, far = abs(dx), face = towards(dx), shot = !!FEEL[h.hero].shot;
  if (h.state === 'charge') {
    const due = meets(w, h, ai.want > 1 ? 'usmash' : 'smash', p, 0.95);
    return (h.actT > 0.1 && (due || h.chg >= 0.95 || far > 7) ? 0 : IN.ATTACK) | (ai.want > 1 ? IN.UP : face);
  }
  if (h.state === 'attack') return follow(w, h, ai, L, p, dx, shot);
  if (h.state === 'dash') return 0;
  if (h.state === 'cast') return (h.again & 1 && pickCast(w, h, p, dx, dy, false)) || face;   // Lace's bolt flies while she still points

  const away = dodge(w, h, ai, L, f, p, dx, dy, pit);
  if (away) return away;
  if (!pit && w.tick % 5 === h.id % 5) {
    const c = pickCast(w, h, p, dx, dy, roll(w) < L.cast * 0.35);
    if (c && fresh(h, c & (IN.S1 | IN.S2 | IN.S3 | IN.ULT))) return c;
  }
  if (ai.hold > 0) {                                   // winding up a smash: keep the button down
    ai.hold--;
    return IN.ATTACK | (ai.want > 1 ? IN.UP : face);
  }
  if (h.lag > 0) return 0;

  const swing = ai.rest <= 0 || ai.combo > 0 ? opening(w, h, ai, L, p, dx, dy, shot, pit) : 0;
  if (swing) return swing;
  if (pit) return h.vy > 2 ? towards(dx) | (h.prev & IN.JUMP) : save(w, h, ai);

  if (ai.combo > 0 && dy > 1 && far < 6) {             // chasing someone just launched
    let b = far > 0.5 ? face : 0;
    if (h.ground ? dy > 2.2 : h.jumps > 0 && h.vy < 6 && dy > 3.4) b |= fresh(h, IN.JUMP) ? IN.JUMP : 0;
    else if (!h.ground && h.vy > 0) b |= IN.JUMP;
    return b;
  }
  if (h.ground && !groundBelow(w, p.x, p.y + 3) && p.y < h.y + 7) {   // someone off the edge: wait for them there
    const room = edgeAhead(w, h, sign(dx));
    if (room < 2 && far < 9 && far > 1.5 && dy > -5 && ai.guard !== f.falls && h.jumps > 1 && roll(w) < L.guard * 0.06) {
      ai.guard = f.falls;                              // one leap after them per fall
      return face | IN.JUMP;
    }
    if (room > 1.1 && room < 14) return face;
    if (room <= 1.1) return room < 0.5 ? towards(-dx) : 0;
  }
  return space(w, h, ai, L, p, dx, dy, far, face, shot);
}

const ERRANDS = ['site', 'siege', 'boss', 'guard'];
/** Footwork: in, out, a hop now and then, and a shooter's distance for shooters. */
function space(w, h, ai, L, p, dx, dy, far, face, shot) {
  if (ai.goal === 'heal' || ai.goal === 'spend' || (far > 5 && ERRANDS.includes(ai.goal))) return work(w, h, ai, L);
  if (h.ground && ai.back <= 0 && ai.rest <= 0 && roll(w) < 0.004) ai.back = 14 + Math.floor(roll(w) * 26);
  const tired = ai.back > 0 || ai.rest > 6 || (h.pct > 110 && ai.combo <= 0 && p.stuck <= 0);
  const keep = shot && far > 2.6 ? 7.5 : tired ? 4.6 : 0.8;
  if (h.ground && !tired && !shot && far > 2.6 && far < 6.5 && abs(dy) < 1.6 && ai.hop <= 0 && roll(w) < 0.05) {
    ai.hop = 34;                                       // a short hop in, attacking on the way down
    return face | (fresh(h, IN.JUMP) ? IN.JUMP : 0);
  }
  if (far < keep - 0.6 && abs(dy) < 3 && h.ground) {   // too close: give ground, unless it runs out
    const room = edgeAhead(w, h, -sign(dx));
    return room > 2.2 ? towards(-dx) : room < 1.2 ? face : 0;
  }
  if (abs(far - keep) < 0.7 && abs(dy) < 1.5) return 0;
  return travel(w, h, p.x - sign(dx) * keep, Math.max(p.y, 0), 0.5) | (!h.ground && h.vy > 2 && dy > 1 ? h.prev & IN.JUMP : 0);
}

/** Take an opening if there is one. */
function opening(w, h, ai, L, p, dx, dy, shot, pit) {
  const face = towards(dx), far = abs(dx);
  if (!fresh(h, IN.ATTACK)) return 0;
  let bits = 0;
  if (h.ground) {
    if (p.stuck > 0.4 && ai.combo <= 0 && meets(w, h, 'smash', p, 0.9, WIND)) return windUp(ai, p.stuck > 0.9 ? 1 : 0.4, face);
    if (ai.finish && ai.combo <= 0) {                  // they're hurt enough: a big blow where they'll be when it lands
      if (meets(w, h, 'usmash', p, 0.85, WIND) && (dy > 0.8 || far < 1.2)) return windUp(ai, 2, IN.UP);
      if (meets(w, h, 'smash', p, 0.9, WIND)) return windUp(ai, 0.5, face);
    }
    if (meets(w, h, 'up', p, 0.85 * L.eye) && (dy > 0.9 || (p.pct < 90 && roll(w) < 0.3))) bits = IN.UP | IN.ATTACK;
    else if (!shot && meets(w, h, 'jab1', p, 0.95 * L.eye)) bits = roll(w) < 0.24 ? IN.DOWN | IN.ATTACK : face | IN.ATTACK;
    else if (shot && far < 2.4 && meets(w, h, 'low', p, 0.95)) bits = (roll(w) < 0.55 ? IN.DOWN : IN.UP) | IN.ATTACK;
    else if (shot) bits = aim(h, face, far, dy, L.eye);
  } else if (!pit || h.jumps > 0 || h.y > 4) {
    const under = dy < -0.9 && (p.stuck > 0.12 || !groundBelow(w, p.x, p.y + 0.3)) && (!pit || (h.jumps > 0 && L.guard > 0));
    if (dy > 0.4 && meets(w, h, 'uair', p, 0.85 * L.eye)) bits = IN.UP | IN.ATTACK;
    else if (under && meets(w, h, 'dair', p, 0.7)) bits = IN.DOWN | IN.ATTACK;
    else if (meets(w, h, 'fair', p, 0.85 * L.eye)) bits = face | IN.ATTACK;
  }
  if (!bits) return 0;
  if (ai.combo <= 0 && roll(w) > L.hit) {              // saw it, didn't take it
    ai.rest = 6 + Math.floor(roll(w) * 16);
    return 0;
  }
  ai.rest = L.rest + Math.floor(roll(w) * L.more);
  return bits;
}

function windUp(ai, want, dir) {
  ai.hold = 15;
  ai.want = want;
  return IN.ATTACK | dir;
}

/** A shooter fires when its shot would get there, straight ahead or angled up. A poor eye fires from too far off, and too high or low. */
function aim(h, face, far, dy, eye) {
  const sp = SHOTS[FEEL[h.hero].shot];
  if (far > sp.v * sp.life * 0.92 * eye) return 0;
  if (abs(dy) < 1.1 * eye) return face | IN.ATTACK;
  return dy > 1.5 && dy < 6 && abs(dy - far * 0.55) < 1.6 * eye ? face | IN.ATTACK | IN.UP : 0;
}

/** In the middle of a swing: carry the string on, or cancel a hit into a jump after them. */
function follow(w, h, ai, L, p, dx, shot) {
  const face = towards(dx), tap = fresh(h, IN.ATTACK) ? IN.ATTACK : 0;
  if (ai.hold > 0) {
    ai.hold--;
    return IN.ATTACK | (ai.want > 1 ? IN.UP : face);
  }
  const shooting = shot && (h.act === 'jab1' || h.act === 'jab2');
  if ((h.landed || shooting) && ai.swing !== h.swing) {
    ai.swing = h.swing;
    ai.judged = roll(w) < L.combo + (shooting ? 0.5 : 0);
    if (ai.judged && !shooting) ai.combo = 46;
  }
  const sure = ai.judged && ai.swing === h.swing;
  if (shooting) return sure ? face | tap : 0;
  if (h.act === 'jab1' || h.act === 'jab2') return sure || (!h.landed && abs(dx) < 2.6 && roll(w) < 0.1) ? face | tap : 0;
  const after = sure && p.y > h.y + 0.8 && (h.ground || h.jumps > 0) && h.act !== 'smash' && h.act !== 'dair';
  if (after) return face | (fresh(h, IN.JUMP) ? IN.JUMP : 0);
  return h.ground ? 0 : face;
}

/** A swing with no rival left to aim at. */
function finish(h, ai) {
  const face = towards(h.face);
  if (h.state === 'charge') return h.chg > 0.5 ? 0 : IN.ATTACK | face;
  if (ai.hold > 0) {
    ai.hold--;
    return IN.ATTACK | face;
  }
  return (h.landed || h.shoots) && (h.act === 'jab1' || h.act === 'jab2') && fresh(h, IN.ATTACK) ? IN.ATTACK : 0;
}

/** See a blow, a shot or the boss's gaze coming and get out of its way. Each one is judged once. */
function dodge(w, h, ai, L, f, p, dx, dy, pit) {
  if (h.dash > 0 || h.adash || h.inv > 0 || !fresh(h, IN.DASH)) return 0;
  let id = -1;
  const m = p.act ? MOVES[p.act] : null;
  if (m && abs(dx) < m.x + m.hw + 1.2 && abs(dy) < 2.6 && p.actT < (m.off * FEEL[f.hero].tempo) / 60) id = f.id * 100000 + p.swing;
  if (id < 0) {
    for (let i = 0; i < w.shots.length; i++) {
      const s = w.shots[i];
      if (s.team === h.team || s.dead || s.t * 60 < L.react * 0.6) continue;
      const gx = h.x - s.x, gy = h.y + 1 - s.y;
      if (gx * s.vx <= 0 && abs(s.vx) > 3) continue;
      if (s.type === 'robot' ? abs(gx) < 2.4 && gy < 0 && gy > -7 : abs(gx) < abs(s.vx) * 0.24 && abs(gy) < 1.6) id = 1000000 + s.id;
    }
  }
  const b = w.boss, gazed = b && b.state === 'charge' && b.team !== h.team && b.t > 0.6 && abs(b.tx - h.x) < 2.4 && abs(b.ty - h.y) < 2.4;
  if (id < 0 && gazed) id = 3000000 + b.shot;
  if (id < 0 || id === ai.threat) return 0;
  ai.threat = id;
  if (roll(w) > L.dodge) return 0;
  if (pit) return IN.DASH | IN.UP;
  const dir = (roll(w) < 0.45 ? 1 : -1) * (sign(dx) || 1);
  if (!h.ground || edgeAhead(w, h, dir) > 5.5) return IN.DASH | towards(dir);
  return IN.DASH | (edgeAhead(w, h, -dir) > 5.5 ? towards(-dir) : 0);
}

// ---------------------------------------------------------------- everything that isn't a duel
function work(w, h, ai, L) {
  if (h.state === 'dash' || h.state === 'cast' || h.lag > 0) return 0;
  if (ai.goal !== 'heal' && ai.goal !== 'spend') {
    const s = target(w, h, ai);
    if (s) return s;
  }
  let x = ai.gx;
  if (ai.goal === 'site' && abs(h.x - x) < 3 && abs(h.y - ai.gy) < 1.5) return 0;
  if (ai.goal === 'heal' && abs(h.x - x) < 1) return 0;
  if (ai.goal === 'lane' || ai.goal === 'defend') {      // side by side, and on the move while there's nothing to hit
    x += (h.seat % 3 - 1) * (h.team ? -1.4 : 1.4) + (w.time * 0.2 + h.seat * 0.4 & 1 ? 1.5 : -1.5);
  }
  const run = travel(w, h, x, ai.gy, 0.9), way = run & IN.RIGHT ? 1 : run & IN.LEFT ? -1 : 0;
  // a dash now and then on a long clear run
  const clear = way && h.ground && h.dash <= 0 && abs(x - h.x) > 16 && edgeAhead(w, h, way) > 8;
  return clear && roll(w) < 0.02 + L.guard * 0.02 && fresh(h, IN.DASH) ? run | IN.DASH : run;
}

const T = { x: 0, y: 0, vx: 0, vy: 0, w: 1, h: 1, ground: true };
/** Hit whatever is in reach: agents first, then the boss, then structures. */
function target(w, h, ai) {
  const tap = fresh(h, IN.ATTACK), shot = FEEL[h.hero].shot;
  let near = null, d = 12;
  for (let i = 0; i < w.agents.length; i++) {
    const a = w.agents[i], g = abs(a.x - h.x) + abs(a.y - h.y);
    if (a.team !== h.team && !a.dead && g < d) {
      d = g;
      near = a;
    }
  }
  if (near) {
    T.x = near.x;
    T.y = near.y;
    T.vx = near.vx;
    T.w = near.w;
    T.h = near.h;
    const face = towards(near.x - h.x), lane = ai.goal === 'lane' || ai.goal === 'defend' || ai.goal === 'siege';
    if (h.ground && meets(w, h, 'jab1', T, 0.95)) return tap ? face | IN.ATTACK : face & h.prev;
    if (shot && h.ground && d < 11 && abs(near.y - h.y) < 1.2) return tap ? face | IN.ATTACK : 0;
    if (!h.ground && meets(w, h, 'fair', T)) return tap ? face | IN.ATTACK : 0;
    if (h.ground && near.y < h.y + 2 && d < 9 && lane && !underTower(w, h.team, near.x)) {
      return travel(w, h, near.x - sign(near.x - h.x) * 1.1, 0, 0.4);
    }
  }
  const b = w.boss;
  if (b && b.team !== h.team && ai.goal === 'boss') {
    const gx = b.x - h.x, gy = b.y - 2.4 - h.y;
    if (h.ground && abs(gx) < 2.4 && gy < 3.4) return tap ? IN.ATTACK | IN.UP : 0;
    if (!h.ground && abs(gx) < 2.8 && gy < 2.6 && gy > -3) return tap ? IN.ATTACK | IN.UP : h.prev & IN.JUMP;
    if (h.ground && abs(gx) < 2.2 && gy < 8 && fresh(h, IN.JUMP)) return IN.JUMP;
    if (abs(h.y - ai.gy) < 1.5 && abs(gx) > 2) return towards(gx);
  }
  for (let i = 0; i < w.structs.length; i++) {
    const s = w.structs[i], z = structBox(s);
    if (s.team === h.team || s.hp <= 0 || abs(s.x - h.x) > 16 || h.y > s.y + z[1] || !hittable(w, s)) continue;
    if (s.build !== 'wonder' && s.type !== 'core' && !escorted(w, h.team, s.x)) continue;
    const face = towards(s.x - h.x);
    if (abs(s.x - h.x) - z[0] < 1.3 && h.ground) {
      if (ai.hold > 0) {
        ai.hold--;
        return IN.ATTACK | face;
      }
      if (!tap) return 0;
      return roll(w) < 0.35 ? windUp(ai, 1, face) : face | IN.ATTACK;
    }
    if (h.ground && (ai.goal === 'siege' || ai.goal === 'lane')) return travel(w, h, s.x - sign(s.x - h.x) * (z[0] + 0.8), 0, 0.3);
  }
  return 0;
}
