// Every hero's three abilities and ultimate. A cast always works; when its forecast's roll comes true (`yes`) it does its stronger version.
// Each ability: dur, how long the cast lasts; at, when it goes off; air, how much gravity pulls during it. `self` is what it does to the
// caster and runs on the caster's own device too (the network client predicts it); `go` is what it does to everyone else, and only the
// host runs it, unless it only sends a shot on its way (`flies`). `tick` replaces ordinary movement (return null) or adds to it; `again`
// is a second press while hero.again allows one.
import { HEROES } from '../data.js';
import { AGENTS, BLOWS, BRAWL_HELP, SHOTS } from './tune.js';
import { abs, approach, clamp, cos, dist2, rnd, rrange, sign, sin, sqrt } from './math.js';
import { SLOT, ST, drawLuck, emit, foes } from './world.js';
import { floorAt, stageOf } from './stage.js';
import { dirX, move, stopAct } from './hero.js';
import { afflict, blast, cleanse, heal, hold, hurt, might, strike, swipe } from './combat.js';
import { hitAgent, spawnAgent } from './agents.js';
import { shoot } from './shots.js';
import { addZone } from './zones.js';
import { hitStruct, structBox } from './structs.js';
import { earn } from './agents.js';
import { respawn } from './match.js';

const EPS = 1e-6;

/** Your third ability comes with the AGI Age and the ultimate with the Robot Age. A brawl has everything from the start. */
export const unlocked = (w, h, slot) => !w.war || slot < 2 || w.teams[h.team].age >= slot - 1;

export function tryCast(w, h, slot, bits) {
  const k = KIT[h.hero][slot], dx = dirX(bits) || dirX(h.adir);
  if (h.st[ST.SILENCE] > 0) return false;
  if (h.again & (1 << slot)) {
    if (!k.again(w, h, dx)) return false;
    h.sbuf = 0;
    return true;
  }
  if (h.state === 'cast' || !unlocked(w, h, slot) || (slot < 3 ? h.cd[slot] > 0 : h.ult < 100)) return false;
  const sure = h.sp.insight && h.casts % 3 === 2, yes = sure || (h.luck >> slot & 1) === 1;
  if (dx) h.face = dx;
  if (slot < 3) h.cd[slot] = h.cdMax[slot];
  else {
    h.ult = h.sp.kardashev ? 50 : 0;
    h.inv = Math.max(h.inv, 0.35);
  }
  h.casts++;
  begin(h, slot, k.dur);
  h.cyes = yes;
  h.sbuf = 0;
  h.safe = false;
  if (h.st[ST.INVIS] > 0) h.st[ST.INVIS] = 0;
  if (!h.ground && h.vy < 0) h.vy *= 0.35;
  h.roll = { fid: HEROES[h.hero][SLOT[slot]].fid, yes, slot, at: w.time };
  emit(w, { k: 'cast', id: h.id, slot, yes });
  emit(w, { k: 'roll', id: h.id, fid: h.roll.fid, yes });
  if (k.at === 0) fire(w, h, k);
  if (!w.auth) return true;
  if (!sure) drawLuck(w, h, slot);
  const s = w.stats.heroes[h.id];
  s.casts++;
  if (yes) s.came++;
  if (h.sp.ruliad) {                                   // Ruliad: somebody's first ability goes off as well
    const keys = Object.keys(ECHO);
    ECHO[keys[Math.floor(rnd(w) * keys.length)]](w, h, yes);
  }
  return true;
}

function begin(h, slot, dur) {
  h.state = 'cast';
  h.act = SLOT[slot];
  h.actT = 0;
  h.actD = dur;
  h.cslot = slot;
  h.step = h.mask = h.struck = h.chg = h.chain = 0;
  h.swing = (h.swing + 1) & 0xffff;
  h.fired = h.landed = h.fast = h.jumping = false;
}

function fire(w, h, k) {
  h.fired = true;
  if (k.self) k.self(w, h, h.cyes);
  if (k.go && (w.auth || (k.flies && !w.quiet))) k.go(w, h, h.cyes);   // a client may send its own shot on its way at once
}

/** One tick of a cast. Returns how much gravity applies, or null if the ability moved the hero itself. */
export function stepCast(w, h, bits, dx, dt) {
  const k = KIT[h.hero][h.cslot];
  h.actT += dt;
  let g = k.air ?? 0.4;
  if (k.tick) g = k.tick(w, h, bits, dx, dt) === null ? null : g;
  if (h.state !== 'cast') return g;
  if (!h.fired && h.actT >= k.at - EPS) fire(w, h, k);
  if (h.state === 'cast' && h.actT >= h.actD - EPS) {
    if (k.end && w.auth) k.end(w, h);
    stopAct(h);
    h.state = h.ground ? 'idle' : 'air';
  }
  return g;
}

// ---------------------------------------------------------------- small helpers
const A = { vx: 0, vy: 0 };
/** Ahead, or tilted by a held Up or Down. */
function aimed(h, v) {
  const up = h.ground && h.aim < 0 ? 0 : h.aim;
  A.vx = h.face * v * (up ? 0.82 : 1);
  A.vy = v * 0.57 * up;
  return A;
}
const mid = h => h.y + h.h * 0.55;
const boom = (w, x, y, r, kind) => emit(w, { k: 'boom', x, y, r, kind });
const near2 = (a, b, r) => dist2(a.x, a.y, b.x, b.y) < r * r;
const seen = o => o.out <= 0 && o.st[ST.INVIS] <= 0;

/** The closest rival a hero can see within r, preferring those ahead. */
function closest(w, h, r, ahead = 0) {
  let best = null, bd = r;
  for (let i = 0; i < w.heroes.length; i++) {
    const o = w.heroes[i];
    if (!foes(o, h) || !seen(o)) continue;
    const dx = o.x - h.x, dy = o.y - h.y, d = sqrt(dx * dx + dy * dy) + (dx * h.face < -0.5 ? ahead : 0);
    if (d < bd) {
      bd = d;
      best = o;
    }
  }
  return best;
}
const rivals = (w, h, f) => {
  for (let i = 0; i < w.heroes.length; i++) if (foes(w.heroes[i], h) && w.heroes[i].out <= 0) f(w.heroes[i]);
};
const allies = (w, h, f) => {
  for (let i = 0; i < w.heroes.length; i++) if (!foes(w.heroes[i], h)) f(w.heroes[i]);
};
/** Put a hero somewhere else at once. */
export function warp(h, x, y) {
  h.x = h.px = x;
  h.y = h.py = y;
  h.ground = false;
  h.on = -1;
}
/** A lob: further when aimed up, at your feet when aimed down. */
function lob(w, h, type, yes) {
  const up = h.aim, sp = SHOTS[type];
  shoot(w, type, h.team, h.id, h.x + h.face * 0.7, h.y + 1.5, h.face * (up < 0 ? 5 : sp.v) + h.vx * 0.3,
    up > 0 ? 19 : up < 0 ? 2 : 11, { yes });
}
const summon = (w, h, type, x, y, o) => {
  const k = h.m.xsummon, hp = AGENTS[type].hp * k * (w.war ? 1 + 0.25 * w.teams[h.team].age : 1.2);
  const power = w.war || type === 'decoy' ? k : k * BRAWL_HELP;
  return spawnAgent(w, type, h.team, x, y, { owner: h.id, life: AGENTS[type].life, hp, max: hp, power, face: h.face, ...o });
};

// ---------------------------------------------------------------- first abilities that can also go off by themselves (the Ruliad card)
const ECHO = {
  overtime(w, h) {
    boom(w, h.x + h.face * 2.2, mid(h), 2, 'blunt');
    swipe(w, h.x + h.face * 2.2, mid(h), 2.2, 1.3, h.id, h.team, BLOWS.shift, { dir: h.face });
  },
  fork(w, h, yes) {
    const a = aimed(h, SHOTS.orb.v);
    shoot(w, 'orb', h.team, h.id, h.x + h.face * 0.8, mid(h), a.vx, a.vy, { yes });
  },
  lace(w, h, yes) {
    const a = aimed(h, SHOTS.cursor.v);
    shoot(w, 'cursor', h.team, h.id, h.x + h.face * 0.8, mid(h), a.vx, a.vy, { yes });
  },
  docket(w, h, yes) {
    const got = swipe(w, h.x + h.face * 1.8, mid(h), 1.9, 1.5, h.id, h.team, BLOWS.stamp, { dir: h.face });
    for (let i = 0; i < w.heroes.length; i++) {
      if (!(got & (1 << i))) continue;
      afflict(w, w.heroes[i], ST.SILENCE, yes ? 3 : 1.5, h.id);
      if (yes) w.heroes[i].ult = Math.max(0, w.heroes[i].ult - 30);
    }
  },
  divi: (w, h, yes) => lob(w, h, 'bag', yes),
  helia: (w, h, yes) => summon(w, h, 'sat', h.x - h.face * 0.6, h.y + 2.4, { yes }),
  placebo: (w, h, yes) => lob(w, h, 'vial', yes),
  clickbait(w, h, yes) {
    const a = aimed(h, SHOTS.post.v);
    shoot(w, 'post', h.team, h.id, h.x + h.face * 0.8, mid(h), a.vx, a.vy, { yes });
  },
};

// ---------------------------------------------------------------- the kits
const KIT = {
  overtime: [
    { // Line Shift: a charge that slams the first rival, or carries everyone to the end of it
      dur: 0.52, at: 9, air: 0,
      tick(w, h, bits, dx, dt) {
        const go = h.actT > 0.08 && h.actT < 0.42 && h.step === 0;
        if (go) {
          h.vx = h.face * 27;
          h.vy = 0;
        } else {
          h.vx = approach(h.vx, 0, (h.step ? 220 : 130) * dt);
          if (h.step || h.actT > 0.42) h.vy = Math.max(h.vy - 40 * dt, -12);
          else h.vy = 0;
        }
        move(w, h, dt);
        if (go && h.wall === h.face) h.step = 1;
        if (go && w.auth) ram(w, h);
        return null;
      },
      end(w, h) {
        if (h.cyes) unload(w, h);
      },
    },
    { // Heavy Lifting: a pound where you stand, or a dive that ends in one
      dur: 0.5, at: 9, air: 1,
      tick(w, h, bits, dx, dt) {
        if (h.actT <= dt + EPS) h.step = h.ground ? 1 : 0;
        if (h.step === 0) {                            // diving
          const wind = h.actT < 0.1;
          h.vx = wind ? h.vx * 0.8 : dx * 5;
          h.vy = wind ? 3 : -46;
          h.actD = h.actT + 0.3;
          move(w, h, dt);
          if (!wind && w.auth) dive(w, h);
          if (h.ground) {
            h.step = 2;
            h.actT = 0.16;
            h.actD = 0.44;
            if (w.auth) pound(w, h);
          } else if (h.actT > 0.75) {                  // nothing below: let go in time to jump back
            h.vy = -8;
            h.actD = h.actT;
          }
          return null;
        }
        if (h.step === 1 && h.actT >= 0.16) {
          h.step = 2;
          h.fired = true;
          if (w.auth) pound(w, h);
        }
        return 1;
      },
    },
    { // Robot Boom
      dur: 0.36, at: 0.14,
      go(w, h, yes) {
        for (let i = 0; i < (yes ? 2 : 1); i++) summon(w, h, 'worker', h.x + h.face * (i ? -2.2 : 2.2), h.y + 9, { act: 'drop' });
      },
    },
    { // Two Billion Strong
      dur: 0.6, at: 0.3,
      go(w, h, yes) {
        h.rainT = 5;
        h.rainYes = yes;
        h.rainC = 0;
      },
    },
  ],
  fork: [
    { dur: 0.3, at: 0.1, flies: true, go: ECHO.fork },   // Long Task
    { // Million Copies: press again to trade places with one
      dur: 0.3, at: 0.1,
      go(w, h, yes) {
        summon(w, h, 'copy', h.x - h.face * 1.2, h.y);
        if (yes) summon(w, h, 'copy', h.x + h.face * 1.6, h.y);
        h.again |= 2;
      },
      again(w, h) {
        let to = null, far = -1;
        for (let i = 0; i < w.agents.length; i++) {
          const a = w.agents[i];
          if (a.type !== 'copy' || a.owner !== h.id || a.dead) continue;
          const d = abs(a.x - h.x) + abs(a.y - h.y);
          if (d > far) {
            far = d;
            to = a;
          }
        }
        if (!to) return false;
        const x = h.x, y = h.y;
        warp(h, to.x, Math.max(to.y, floorAt(stageOf(w.map), to.x, to.y + 0.6, w.time)));
        h.vx *= 0.3;
        h.vy = Math.max(h.vy, 0);
        h.inv = Math.max(h.inv, 0.15);
        h.again &= ~2;
        if (!w.auth) return true;
        to.x = to.px = x;
        to.y = to.py = y;
        to.vx = to.vy = 0;
        boom(w, x, y + 1, 1, 'psi');
        boom(w, h.x, h.y + 1, 1, 'psi');
        return true;
      },
    },
    { // 10x Research
      dur: 0.22, at: 0.08,
      self(w, h, yes) {
        h.st[ST.HASTE] = 4;
        if (yes) h.cd[0] = h.cd[1] = 0;
      },
    },
    { // Virtual Workforce
      dur: 0.5, at: 0.2,
      go(w, h, yes) {
        const y = Math.max(0, floorAt(stageOf(w.map), h.x, h.y, w.time));
        for (let i = 0; i < (yes ? 2 : 1); i++) {
          const dir = i ? -h.face : h.face;
          addZone(w, 'stampede', h, h.x - dir * 16, y, { w: 7, h: 5.2, dir, d: 2.6, yes });
        }
      },
    },
  ],
  lace: [
    { // Thought Cursor: press again to appear where the bolt is
      dur: 0.24, at: 0.07, flies: true, go: ECHO.lace,
      self(w, h) {
        h.again |= 1;
      },
      again(w, h) {
        let bolt = null;
        for (const s of w.shots) if (s.type === 'cursor' && s.owner === h.id && !s.dead) bolt = s;
        if (!bolt) return false;
        const yes = h.cyes, face = bolt.vx < 0 ? -1 : 1;
        warp(h, bolt.x, Math.max(bolt.y - 1, floorAt(stageOf(w.map), bolt.x, bolt.y, w.time)));
        h.face = face;
        h.vx = face * 7;
        h.vy = 2;
        h.again &= ~1;
        begin(h, 0, 0.3);
        h.cyes = yes;
        h.fired = true;                                // the bolt itself has already gone
        h.step = 1;
        h.inv = Math.max(h.inv, 0.12);
        if (w.auth) bolt.dead = true;
        return true;
      },
      tick(w, h) {
        if (h.step !== 1 || h.actT < 0.05) return;
        h.step = 2;
        emit(w, { k: 'swing', id: h.id, act: 's1' });
        if (!w.auth) return;
        boom(w, h.x + h.face * 0.8, mid(h), 2.3, 'slash');
        blast(w, h.x + h.face * 0.8, mid(h), 2.4, h.id, h.team, BLOWS.slash);
      },
    },
    { // Connectome
      dur: 0.32, at: 0.12,
      go(w, h, yes) {
        const list = [];
        rivals(w, h, o => {
          if (near2(o, h, 13) && o.inv <= 0) list.push(o);
        });
        list.sort((a, b) => dist2(a.x, a.y, h.x, h.y) - dist2(b.x, b.y, h.x, h.y) || a.id - b.id);
        boom(w, h.x, mid(h), 3, 'psi');
        const n = yes ? list.length : Math.min(2, list.length);
        for (let i = 0; i < n; i++) {
          strike(w, list[i], h.id, BLOWS.link, list[i].x >= h.x ? 1 : -1);
          if (yes) afflict(w, list[i], ST.STUN, 0.7, h.id);
          if (i > 0) w.tethers.push({ a: list[i - 1].id, b: list[i].id, left: 5, own: false });
        }
        if (n === 1) w.tethers.push({ a: h.id, b: list[0].id, left: 5, own: true });
      },
    },
    { // Read/Write
      dur: 0.3, at: 0.14,
      go(w, h, yes) {
        const o = closest(w, h, 12, 5);
        if (!o) return;
        boom(w, o.x, mid(o), 1.6, 'psi');
        if (!afflict(w, o, yes ? ST.STEERED : ST.REVERSE, 2, h.id)) return;
        hurt(w, o, h.id, 5 * might(w, h), 'psi');
      },
    },
    { // Symbiosis
      dur: 0.5, at: 0.2,
      go(w, h, yes) {
        const d = yes ? 5 : 3, r = yes ? 220 : 13;
        addZone(w, 'slow', h, h.x, mid(h), { r, d, yes });
        rivals(w, h, o => {
          if (yes || near2(o, h, r)) afflict(w, o, ST.SLOWTIME, d, h.id);
        });
      },
    },
  ],
  docket: [
    { dur: 0.42, at: 0.16, go: ECHO.docket },          // Under Review
    { // Safety Case
      dur: 0.34, at: 0.12,
      go: (w, h, yes) => addZone(w, 'dome', h, h.x, h.y + 0.8, { r: 4.6, d: 4, yes }),
    },
    { // Compute Tracking
      dur: 0.46, at: 0.14, flies: true,
      go(w, h, yes) {
        const a = aimed(h, SHOTS.tape.v);
        shoot(w, 'tape', h.team, h.id, h.x + h.face, mid(h), a.vx, a.vy, { yes, pierce: yes });
      },
    },
    { // The Pause
      dur: 0.55, at: 0.25,
      go(w, h, yes) {
        const d = yes ? 5 : 2, r = yes ? 220 : 12;
        addZone(w, 'freeze', h, h.x, mid(h), { r, d, yes });
        rivals(w, h, o => {
          if (yes || near2(o, h, r)) afflict(w, o, ST.FROZEN, d, h.id);
        });
      },
    },
  ],
  divi: [
    { dur: 0.32, at: 0.12, go: ECHO.divi },            // Compute Rent
    { // Citizen's Dividend
      dur: 0.34, at: 0.14,
      go(w, h, yes) {
        boom(w, h.x, mid(h), yes ? 12 : 8, 'coin');
        allies(w, h, o => {
          if (yes || near2(o, h, 9)) heal(w, o, yes ? 28 : 14);
        });
        if (!w.war) return;
        earn(w, h.team, 15);
        emit(w, { k: 'pay', team: h.team, n: 15, x: h.x, y: h.y + 2 });
      },
    },
    { // Raw Materials
      dur: 0.36, at: 0.12,
      go(w, h, yes) {
        const s = stageOf(w.map), hw = 0.9, tall = 4.2;
        let x = h.x + h.face * 2.6, y = floorAt(s, x, h.y + 1.5, w.time);
        if (y < h.y - 6) {                             // over a pit: use the edge if it's close, else hang in the air
          x = h.x + h.face * 1.9;
          y = h.ground ? h.y : h.y - 2.4;
        }
        const z = addZone(w, 'wall', h, x, y, { w: hw * 2, h: tall, d: 4.5, yes });
        z.box.x0 = x - hw;
        z.box.x1 = x + hw;
        z.box.y = y + tall;
        z.box.b = y;
        swipe(w, x, y + tall / 2, hw + 0.3, tall / 2, h.id, h.team, BLOWS.ore, { dir: h.face });
        for (const o of w.heroes) {
          if (!foes(o, h) && o.out <= 0 && abs(o.x - x) < hw + o.w * 0.4 && o.y > y - 1 && o.y < y + tall) warp(o, o.x, y + tall);
        }
      },
    },
    { // High Income
      dur: 0.45, at: 0.18,
      go(w, h, yes) {
        const d = yes ? 10 : 6;
        addZone(w, 'golden', h, h.x, mid(h), { r: 6, d, yes });
        allies(w, h, o => {
          if (o.out <= 0) o.st[ST.GOLDEN] = Math.max(o.st[ST.GOLDEN], d);
        });
      },
    },
  ],
  helia: [
    { dur: 0.3, at: 0.12, go: ECHO.helia },            // Demonstrator
    { // One Megawatt
      dur: 0.42, at: 0.16, air: 0.15,
      self(w, h, yes) {
        if (!yes) return;
        h.vx = -h.face * 19;
        h.vy = 13;
        h.ground = false;
        h.on = -1;
        h.actD = h.actT + 0.12;
      },
      go(w, h, yes) {
        const l = yes ? 11 : 6, t = yes ? 6 : 3.6;
        addZone(w, 'heat', h, h.x + h.face * (l / 2 + 0.4), h.y - (yes ? 0.6 : 0), { w: l, h: t, dir: h.face, d: 0.5, yes });
        const got = swipe(w, h.x + h.face * (l / 2 + 0.4), h.y + t / 2 - (yes ? 0.6 : 0), l / 2, t / 2, h.id, h.team, BLOWS.heat,
          { dir: h.face, dm: yes ? 1.5 : 1, km: yes ? 1.3 : 1, agents: 2.6 });
        for (let i = 0; i < w.heroes.length; i++) if (got & (1 << i)) afflict(w, w.heroes[i], ST.BURN, 2.2, h.id);
      },
    },
    { // Terawatt Drift
      dur: 0.16, at: 0.05,
      self(w, h, yes) {
        h.st[ST.FLY] = yes ? 4 : 2.5;
        h.vy = Math.max(h.vy, 9);
        h.ground = h.adash = false;
        h.on = -1;
        h.jumps = Math.max(h.jumps, 1);
      },
      go(w, h, yes) {
        h.flareC = yes ? 0.3 : 0;
      },
    },
    { // Proto-Dyson
      dur: 0.6, at: 0.25, air: 0.1,
      go(w, h, yes) {
        const s = stageOf(w.map);
        for (let i = 0; i < (yes ? 2 : 1); i++) {
          const dir = i ? -h.face : h.face;
          addZone(w, 'beam', h, h.x + dir * 3, s.b, { w: 3.6, h: s.t - s.b, dir, d: 2.4, yes });
        }
      },
    },
  ],
  placebo: [
    { dur: 0.32, at: 0.12, go: ECHO.placebo },         // First Approval
    { // Biodefence
      dur: 0.3, at: 0.08,
      go(w, h, yes) {
        boom(w, h.x, mid(h), 7, 'bio');
        allies(w, h, o => {
          if (o.out > 0 || !near2(o, h, 9)) return;
          cleanse(o);
          o.st[ST.IMMUNE] = yes ? 4 : 2;
        });
      },
    },
    { // Paradigm Shift: trade places with whoever is ahead
      dur: 0.32, at: 0.14,
      go(w, h, yes) {
        let to = null, best = 17;
        for (let i = 0; i < w.heroes.length; i++) {
          const o = w.heroes[i], dx = (o.x - h.x) * h.face, d = abs(dx) + abs(o.y - h.y) * 0.8 + (foes(o, h) ? 0 : 5);
          if (o === h || !seen(o) || dx < -1 || d >= best || o.inv > 0) continue;
          best = d;
          to = o;
        }
        if (!to) {
          h.cd[2] *= 0.4;
          return;
        }
        const x = h.x, y = h.y;
        boom(w, x, y + 1, 1.4, 'bio');
        boom(w, to.x, to.y + 1, 1.4, 'bio');
        warp(h, to.x, to.y);
        warp(to, x, y);
        h.vy = Math.max(h.vy, 0);
        if (!foes(to, h)) return;
        hurt(w, to, h.id, 6 * might(w, h), 'bio');
        to.vx *= 0.3;
        if (yes) afflict(w, to, ST.STUN, 1, h.id);
      },
    },
    { // Cured
      dur: 0.55, at: 0.25,
      go(w, h, yes) {
        boom(w, h.x, mid(h), 14, 'bio');
        allies(w, h, o => {
          if (o.out > 0) {
            if (w.war || o.stocks > 0) respawn(w, o);
          } else heal(w, o, 999);
          if (yes) o.inv = Math.max(o.inv, 3);
          if (yes) o.safe = false;
        });
      },
    },
  ],
  clickbait: [
    { dur: 0.3, at: 0.12, go: ECHO.clickbait },        // Targeted Influence
    { // For You Feed
      dur: 0.18, at: 0.05,
      self(w, h) {
        h.st[ST.INVIS] = 2.5;
        h.vx = dirX(h.bits) * 13;
      },
      go(w, h, yes) {
        summon(w, h, 'decoy', h.x, h.y, { face: h.face });
        if (yes) summon(w, h, 'decoy', h.x, h.y, { face: -h.face });
      },
    },
    { // Lie Detector
      dur: 0.8, at: 0,
      self(w, h) {
        h.st[ST.COUNTER] = 0.62;
      },
      tick(w, h) {
        if (h.ground) h.vx *= 0.8;
      },
    },
    { // Superpersuasion
      dur: 0.5, at: 0.22,
      go(w, h, yes) {
        boom(w, h.x, mid(h), 13, 'loud');
        for (let i = 0; i < w.agents.length; i++) {
          const a = w.agents[i];
          if (a.team === h.team || a.owner >= 0 || !near2(a, h, 13)) continue;
          a.team = h.team;
          a.face = -a.face;
        }
        rivals(w, h, o => {
          if (near2(o, h, 12)) afflict(w, o, ST.CHARM, 2.2, h.id);
        });
        if (!yes) return;
        for (const s of w.structs) {
          if (s.home === h.team || s.hp <= 0 || s.type === 'core' || s.build === 'wonder' || (s.type === 'pad' && !s.build)) continue;
          s.team = h.team;
          s.conv = 6;
        }
      },
    },
  ],
};

// ---------------------------------------------------------------- Overtime's charge
function ram(w, h) {
  const x = h.x + h.face * 0.8, y = mid(h), dmg = BLOWS.shift.dmg * might(w, h);
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (v.out > 0 || !foes(v, h)) continue;
    if (h.mask & (1 << i)) {                           // carried along
      if (v.out > 0 || v.inv > 0) continue;
      warp(v, h.x + h.face * 1.15, h.y + 0.05);
      hold(v, 0.12);
      continue;
    }
    if (abs(v.x - x) > 1.1 + v.w / 2 || abs(v.y + v.h / 2 - y) > 1 + v.h / 2) continue;
    if (!h.cyes) {
      h.mask |= 1 << i;
      if (strike(w, v, h.id, BLOWS.shift, h.face, 1, 1, v.x, mid(v), 's1')) {
        h.step = 1;
        h.actT = 0.42;
        h.actD = 0.56;
        return;
      }
    } else if (v.inv <= 0 && v.guard > 0 && v.st[ST.IMMUNE] <= 0) {
      h.mask |= 1 << i;
      hurt(w, v, h.id, 3, 'blunt');
      hold(v, 0.12);
    }
  }
  for (let i = 0; i < w.agents.length; i++) {
    const g = w.agents[i];
    if (g.dead || g.team === h.team || g.hitBy[h.id] === h.swing) continue;
    if (abs(g.x - x) > 1.1 + g.w / 2 || abs(g.y + g.h / 2 - y) > 1.2 + g.h / 2) continue;
    g.hitBy[h.id] = h.swing;
    hitAgent(w, g, h.id, dmg * 2, h.face, 8);
  }
  for (let i = 0; i < w.structs.length; i++) {
    const s = w.structs[i], z = structBox(s);
    if (s.hp <= 0 || s.team === h.team || abs(s.x - x) > 0.8 + z[0] || h.y > s.y + z[1] || h.step) continue;
    hitStruct(w, s, h.id, dmg * 2, x, y);
    h.step = 1;
    h.actD = h.actT + 0.2;
    if (h.cyes) unload(w, h);
  }
}

/** The end of a charge that came true: everyone aboard is thrown off. */
function unload(w, h) {
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (!(h.mask & (1 << i)) || !foes(v, h) || !near2(v, h, 3.5)) continue;
    v.hit = 0;
    strike(w, v, h.id, BLOWS.shift, h.face, 1, 1.1, v.x, mid(v), 's1');
  }
  h.mask = 0;
}

function dive(w, h) {
  for (let i = 0; i < w.heroes.length; i++) {
    const v = w.heroes[i];
    if (v.out > 0 || !foes(v, h) || h.mask & (1 << i) || abs(v.x - h.x) > 1.2 || abs(v.y + v.h / 2 - h.y) > 1.5) continue;
    h.mask |= 1 << i;
    strike(w, v, h.id, BLOWS.drop, v.x >= h.x ? 1 : -1, 1, 1, v.x, mid(v));
  }
}

function pound(w, h) {
  const r = h.cyes ? 7.2 : 3.6;
  boom(w, h.x, h.y + 0.2, r, 'blunt');
  const got = swipe(w, h.x, h.y + 0.8, r, 1.5, h.id, h.team, BLOWS.pound, { agents: 2.2, structs: 2 });
  if (h.cyes) for (let i = 0; i < w.heroes.length; i++) if (got & (1 << i)) afflict(w, w.heroes[i], ST.STUN, 1, h.id);
}

// ---------------------------------------------------------------- shots that do something of their own
/** A tape or a post has reached a rival. True if it took hold. */
export function shotHit(w, s, v, dir) {
  const a = s.owner >= 0 ? w.heroes[s.owner] : null;
  if (s.type === 'cursor') {
    if (s.yes && a) a.cd[0] = Math.max(0, a.cd[0] - a.cdMax[0] * 0.5);
    s.yes = false;
    return true;
  }
  if (!strike(w, v, s.owner, SHOTS[s.type], dir, s.dm, 1, s.x, s.y, s.type)) return v.inv <= 0;
  if (v.st[ST.IMMUNE] > 0) return true;
  if (s.type === 'tape') {
    if (!a || a.out > 0) return true;
    const t = 0.3, vx = clamp((a.x + a.face * 1.5 - v.x) / t, -46, 46), vy = clamp((a.y + 0.2 - v.y) / t + 5.5, -40, 40);
    v.lvx = vx;
    v.lvy = vy;
    v.lsp = sqrt(vx * vx + vy * vy) || 1;
    v.hit = t + 0.1;
    v.tum = false;
    v.state = 'hit';
    v.face = vx > 0 ? -1 : 1;
  } else if (s.type === 'post') {
    afflict(w, v, ST.CHARM, s.yes ? 2.2 : 1.3, s.owner);
    if (s.yes) {
      for (let i = 0; i < w.heroes.length; i++) {
        const o = w.heroes[i];
        if (o !== v && o.team !== s.team && o.out <= 0 && near2(o, v, 7)) afflict(w, o, ST.CHARM, 1.6, s.owner);
      }
      boom(w, v.x, mid(v), 6, 'loud');
    }
  }
  return true;
}

/** A bag, a vial or a falling robot has landed. */
export function burst(w, s) {
  const by = s.owner, a = by >= 0 ? w.heroes[by] : null;
  if (s.type === 'vial') {
    const power = a ? a.m.xsummon : 1;
    boom(w, s.x, s.y, 2, 'bio');
    blast(w, s.x, s.y, 2.4, by, s.team, SHOTS.vial);
    const z = addZone(w, 'cloud', a, s.x, s.y, { r: 3.4, d: 4, yes: s.yes });
    z.team = s.team;
    z.power = (s.yes ? 2 : 1) * power;
  } else if (s.type === 'robot') {
    boom(w, s.x, s.y, 2.3, 'blunt');
    blast(w, s.x, s.y, 2.5, by, s.team, SHOTS.robot, { agents: 2.4 });
  } else if (s.type === 'bag') {
    boom(w, s.x, s.y, 3, 'coin');
    const got = blast(w, s.x, s.y, 3.1, by, s.team, SHOTS.bag);
    if (!got || !a) return;
    if (s.yes) for (let i = 0; i < w.heroes.length; i++) if (got & (1 << i)) afflict(w, w.heroes[i], ST.STUN, 0.9, by);
    if (w.war) {
      const from = w.teams[a.team ^ 1], n = Math.min(from.compute, s.yes ? 25 : 10);
      from.compute -= n;
      earn(w, a.team, n);
      emit(w, { k: 'pay', team: a.team, n, x: s.x, y: s.y + 1 });
    } else {                                           // no compute in a brawl: it takes some ultimate instead
      for (let i = 0; i < w.heroes.length; i++) {
        if (!(got & (1 << i))) continue;
        const n = Math.min(w.heroes[i].ult, s.yes ? 15 : 6);
        w.heroes[i].ult -= n;
        a.ult = Math.min(100, a.ult + n);
      }
    }
  }
}

/** Shots that turn in flight: Fork's orb goes out, comes back and may circle; Clickbait's post leans towards a rival. */
export function steerShot(w, s, dt) {
  const a = w.heroes[s.owner];
  s.legT += dt;
  if (s.type === 'orb') {
    if (!a || a.out > 0) {
      s.dead = true;
      return;
    }
    const tx = a.x - s.x, ty = mid(a) - s.y, d = sqrt(tx * tx + ty * ty) || 1;
    if (s.leg === 0) {
      s.vx *= 1 - 1.5 * dt;
      s.vy *= 1 - 1.5 * dt;
      if (s.legT > 0.5) {
        s.leg = 1;
        s.legT = s.mask = s.structs = 0;
        s.tag += 0.25;                                 // agents can be hit again on the way back
      }
    } else if (s.leg === 1) {
      const v = 18 + 30 * s.legT, k = Math.min(1, 9 * dt);
      s.vx += (tx / d * v - s.vx) * k;
      s.vy += (ty / d * v - s.vy) * k;
      if (d < 1.3 || s.legT > 2) {
        if (!s.yes) {
          s.dead = true;
          return;
        }
        s.leg = 2;
        s.legT = s.mask = 0;
        s.life = s.t + 3;
        s.ang = 0;
      }
    } else {                                           // circling its owner, hitting again every 0.45 s
      if (s.legT > 0.45) {
        s.legT = s.mask = s.structs = 0;
        s.tag += 0.01;
      }
      s.ang += 7.5 * dt;
      const x = a.x + cos(s.ang) * 2.7, y = mid(a) + sin(s.ang) * 1.9;
      s.vx = (x - s.x) / dt * 0.5;
      s.vy = (y - s.y) / dt * 0.5;
    }
  } else if (s.type === 'post') {
    let to = null, best = 11;
    for (let i = 0; i < w.heroes.length; i++) {
      const o = w.heroes[i], dx = (o.x - s.x) * sign(s.vx);
      if (o.team === s.team || !seen(o) || dx < 0 || dx > best || s.mask & (1 << i)) continue;
      best = dx;
      to = o;
    }
    if (to) s.vy = approach(s.vy, clamp((mid(to) - s.y) * 5, -8, 8), 40 * dt);
  }
}

/** Somebody hit a bracing Clickbait. */
export function onCounter(w, v, a, dmg) {
  v.st[ST.COUNTER] = 0;
  v.inv = Math.max(v.inv, 0.4);
  v.actD = v.actT;
  boom(w, v.x, mid(v), v.cyes ? 6.5 : 2.4, 'loud');
  emit(w, { k: 'block', x: v.x, y: mid(v), id: v.id });
  hurt(w, a, v.id, dmg * 1.25, 'loud');
  afflict(w, a, ST.STUN, 1.1, v.id);
  if (v.cyes) rivals(w, v, o => o !== a && near2(o, v, 6.5) && afflict(w, o, ST.STUN, 1.1, v.id));
}

/** What carries on after a cast: falling robots, flares, a golden side's healing. Host only, every tick. */
export function ongoing(w, h, dt) {
  if (h.again) {
    let left = 0;
    if (h.again & 1) for (let i = 0; i < w.shots.length; i++) if (w.shots[i].type === 'cursor' && w.shots[i].owner === h.id) left |= 1;
    if (h.again & 2) for (const g of w.agents) if (g.type === 'copy' && g.owner === h.id && !g.dead) left |= 2;
    if (h.state !== 'cast') h.again &= left;
  }
  if (h.st[ST.GOLDEN] > 0) heal(w, h, 4 * dt);
  if (h.rainT > 0) {
    h.rainT -= dt;
    h.rainC -= dt;
    if (h.rainC <= 0) {
      const s = stageOf(w.map);
      h.rainC = h.rainYes ? 0.06 : 0.23;
      const x = h.rainYes ? rrange(w, s.l + 12, s.r - 12) : h.x + rrange(w, -9, 9);
      shoot(w, 'robot', h.team, h.id, clamp(x, s.l, s.r), Math.min(s.t + 8, (h.rainYes ? 0 : h.y) + 24),
        rrange(w, -2, 2), -SHOTS.robot.v, { yes: h.rainYes, dm: h.m.xsummon });
    }
  }
  if (h.flareC > 0) {
    if (h.st[ST.FLY] <= 0) h.flareC = 0;
    else if ((h.flareC -= dt) <= 0) {
      h.flareC = 0.24;
      shoot(w, 'flare', h.team, h.id, h.x, h.y, h.vx * 0.4, -SHOTS.flare.v, { yes: true });
    }
  }
}
