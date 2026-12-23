// When a bot uses each ability. Every rule answers one question: would a sensible player press this button now? `p` is where the bot
// thinks its rival is (what it saw a reaction time ago, carried forward), dx and dy are from the bot to there.
import { IN } from '../data.js';
import { abs } from './math.js';
import { ST } from './world.js';
import { groundBelow } from './nav.js';
import { unlocked } from './abilities.js';

const BTN = [IN.S1, IN.S2, IN.S3, IN.ULT];

/** Rivals and friends within r. */
export function crowd(w, h, r) {
  let foes = 0, friends = 0, hurt = 0, out = 0;
  for (let i = 0; i < w.heroes.length; i++) {
    const o = w.heroes[i];
    if (o === h) continue;
    const mine = o.team === h.team;
    if (o.out > 0) {
      if (mine) out++;
      continue;
    }
    if (mine) hurt += o.pct;
    if (abs(o.x - h.x) + abs(o.y - h.y) > r) continue;
    if (mine) friends++;
    else foes++;
  }
  C.foes = foes;
  C.friends = friends;
  C.hurt = hurt;
  C.out = out;
  return C;
}
const C = { foes: 0, friends: 0, hurt: 0, out: 0 };

function agentsNear(w, h, r) {
  let n = 0;
  for (let i = 0; i < w.agents.length; i++) if (w.agents[i].team !== h.team && w.agents[i].owner < 0 && abs(w.agents[i].x - h.x) < r) n++;
  return n;
}
function shotsComing(w, h, r) {
  for (let i = 0; i < w.shots.length; i++) {
    const s = w.shots[i];
    if (s.team !== h.team && abs(s.x - h.x) < r && abs(s.y - h.y) < 3 && (h.x - s.x) * s.vx > 0) return true;
  }
  return false;
}
const level = dy => abs(dy) < 1.6;
const between = (v, a, b) => abs(v) > a && abs(v) < b;
/** Up or Down to hold so an aimed shot goes towards the rival; null if no angle fits. */
function tilt(dx, dy) {
  const t = dy / Math.max(abs(dx), 0.5);
  return abs(t) < 0.28 ? 0 : t > 0.4 && t < 1 ? IN.UP : t < -0.4 && t > -1 ? IN.DOWN : null;
}
const aimed = (h, dx, dy, a, b) => {
  const t = tilt(dx, dy);
  return between(dx, a, b) && t !== null && !(t === IN.DOWN && h.ground) ? 1 + t : 0;
};

const AILS = [ST.POISON, ST.BURN, ST.SLOW, ST.REVERSE];
// Each rule returns 0 (no), 1 (yes, facing the rival) or 1 + a direction to hold.
const RULES = {
  overtime: [
    (w, h, p, dx, dy) => between(dx, 2.5, 10) && level(dy) && groundBelow(w, h.x + dx, h.y, 3) ? 1 : 0,
    (w, h, p, dx, dy) => {
      if (!h.ground) return abs(dx) < 1.6 && dy < -2.5 && groundBelow(w, h.x, h.y, 20) ? 1 : 0;
      return abs(dx) < 3.2 && dy < 1.8 && dy > -1 ? 1 : 0;
    },
    (w, h, p, dx, dy) => abs(dx) < 13 && groundBelow(w, h.x, h.y, 14) ? 1 : 0,
    (w, h, p, dx) => crowd(w, h, 11).foes >= 2 || (abs(dx) < 7 && p.pct > 45) ? 1 : 0,
  ],
  fork: [
    (w, h, p, dx, dy) => aimed(h, dx, dy, 2, 11),
    (w, h, p, dx, dy) => (h.again & 2 ? (h.pct > 70 && abs(dx) < 2.4 ? 1 : 0) : abs(dx) < 11 && abs(dy) < 5 && h.ground ? 1 : 0),
    (w, h, p, dx) => abs(dx) < 9 && (h.cd[0] > 2 || h.cd[1] > 3) ? 1 : 0,
    (w, h, p, dx, dy) => abs(dx) < 24 && abs(dy) < 3 && h.ground && (p.pct > 40 || crowd(w, h, 22).foes > 1) ? 1 : 0,
  ],
  lace: [
    (w, h, p, dx, dy) => (h.again & 1 ? bolt(w, h, p) : aimed(h, dx, dy, 3, 14)),
    (w, h, p, dx) => { const c = crowd(w, h, 11); return c.foes >= 2 || (c.foes === 1 && abs(dx) < 6) ? 1 : 0; },
    (w, h, p, dx, dy) => abs(dx) < 9 && abs(dy) < 5 ? 1 : 0,
    (w, h, p, dx, dy) => abs(dx) + abs(dy) < 9 ? 1 : 0,
  ],
  docket: [
    (w, h, p, dx, dy) => abs(dx) < 3.6 && level(dy) ? 1 : 0,
    (w, h, p, dx) => shotsComing(w, h, 7) || (h.pct > 55 && abs(dx) < 5) || crowd(w, h, 6).friends > 0 && abs(dx) < 8 ? 1 : 0,
    (w, h, p, dx, dy) => aimed(h, dx, dy, 3, 12.5),
    (w, h, p, dx, dy) => abs(dx) + abs(dy) < 9 && (p.pct > 45 || crowd(w, h, 11).foes > 1) ? 1 : 0,
  ],
  divi: [
    (w, h, p, dx, dy) => between(dx, 5.5, 11) && abs(dy) < 3 ? 1 : 0,
    (w, h) => (h.pct > 32 || crowd(w, h, 9).hurt > 70 ? 1 : 0),
    (w, h, p, dx, dy) => between(dx, 1.4, 4) && level(dy) && h.ground ? 1 : 0,
    (w, h, p, dx) => abs(dx) < 9 ? 1 : 0,
  ],
  helia: [
    (w, h, p, dx, dy) => abs(dx) + abs(dy) < 13 ? 1 : 0,
    (w, h, p, dx, dy) => between(dx, 0.4, 5.6) && dy < 2.4 && dy > -1.4 ? 1 : 0,
    (w, h, p, dx) => h.pct > 60 && abs(dx) < 4 ? 1 : 0,
    (w, h, p, dx) => between(dx, 3, 22) && (p.pct > 35 || crowd(w, h, 24).foes > 1) ? 1 : 0,
  ],
  placebo: [
    (w, h, p, dx, dy) => (between(dx, 5, 11) && abs(dy) < 3 ? 1 : h.pct > 60 && abs(dx) < 4 && h.ground ? 1 + IN.DOWN : 0),
    (w, h, p, dx) => (AILS.some(s => h.st[s] > 0) || (h.pct > 65 && abs(dx) < 5) ? 1 : 0),
    (w, h, p, dx, dy) => between(dx, 6, 15) && abs(dy) < 6 && h.ground ? 1 : 0,
    (w, h) => { const c = crowd(w, h, 99); return h.pct + c.hurt + c.out * 90 > 130 ? 1 : 0; },
  ],
  clickbait: [
    (w, h, p, dx, dy) => between(dx, 3.5, 13) && abs(dy) < 3 ? 1 : 0,
    (w, h, p, dx) => h.pct > 50 && abs(dx) < 6 ? 1 : 0,
    (w, h, p, dx, dy) => abs(dx) < 2.6 && abs(dy) < 2 && p.act && p.act !== 's3' ? 1 : 0,
    (w, h, p, dx, dy) => agentsNear(w, h, 14) >= 3 || abs(dx) + abs(dy) < 8 ? 1 : 0,
  ],
};

/** Lace's bolt is out: appear beside the rival as it passes them. */
function bolt(w, h, p) {
  for (let i = 0; i < w.shots.length; i++) {
    const s = w.shots[i], beside = abs(s.x - p.x) < 2.1 && abs(s.y - p.y - 1) < 2.2;
    if (s.type === 'cursor' && s.owner === h.id && beside && groundBelow(w, s.x, s.y, 12)) return 1;
  }
  return 0;
}

/** The button and direction for the first ability worth using now, or 0. */
export function pickCast(w, h, p, dx, dy, keen) {
  if (h.st[ST.SILENCE] > 0 || h.st[ST.CHARM] > 0) return 0;
  for (let k = 3; k >= 0; k--) {
    const again = h.again >> k & 1;
    if (!again && (!unlocked(w, h, k) || (k < 3 ? h.cd[k] > 0 : h.ult < 100))) continue;
    const r = RULES[h.hero][k](w, h, p, dx, dy);
    if (r && (again || keen)) return BTN[k] | (r - 1) | (r - 1 === IN.DOWN && h.hero === 'placebo' ? 0 : dx > 0 ? IN.RIGHT : IN.LEFT);
  }
  return 0;
}

/** An ability that would help someone falling off the stage get home, or 0. */
export function rescue(w, h, home) {
  const dir = home > h.x ? IN.RIGHT : IN.LEFT, ready = k => unlocked(w, h, k) && h.cd[k] <= 0 && h.st[ST.SILENCE] <= 0;
  switch (h.hero) {
    case 'helia': return ready(2) ? IN.S3 : 0;
    case 'fork': return h.again & 2 ? IN.S2 : 0;
    case 'divi': return ready(2) && h.vy < 0 ? IN.S3 | dir : 0;
    case 'overtime': return ready(0) && h.y > -2 ? IN.S1 | dir : 0;
    case 'placebo': return ready(2) ? IN.S3 | dir : 0;
    default: return 0;
  }
}
