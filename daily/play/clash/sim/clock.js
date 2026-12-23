// The match clock: December 2026 to December 2040. As it passes each forecast's month, that forecast's odds decide whether it happens.
// Until then every player may call it, yes or no, and those who call it right are paid.
import { EVENTS, IN, RULES } from '../data.js';
import { clamp, fate } from './math.js';
import { emit } from './world.js';
import { heal, hurt } from './combat.js';
import { destroy } from './structs.js';
import { sendWave, earn } from './agents.js';
import { bossArrives } from './boss.js';
import { lead } from './economy.js';

export const modOn = (w, effect) => {
  for (let i = 0; i < w.mods.length; i++) if (w.mods[i].effect === effect) return true;
  return false;
};

function setMod(w, effect, left) {
  const m = w.mods.find(o => o.effect === effect);
  if (m) m.left = Math.max(m.left, left);
  else w.mods.push({ effect, left });
}

export function stepClock(w, dt) {
  w.time += dt;
  const r = w.rules;
  if (w.mode !== 'practice') {
    w.year = Math.min(r.end, r.start + ((r.end - r.start) * w.time) / r.seconds);
    for (const e of w.timeline) {
      if (e.at > w.year) break;
      if (e.state === 'next') resolve(w, e);
    }
  }
  let n = 0;
  for (const m of w.mods) if ((m.left -= dt) > 0) w.mods[n++] = m;
  w.mods.length = n;
  w.paused = modOn(w, 'pause') ? 1 : 0;
  w.cdRate = (modOn(w, 'fastcd') ? 2 : 1) * (w.mode === 'practice' ? 3.5 : 1);
  if (modOn(w, 'outbreak')) for (const h of w.heroes) hurt(w, h, -1, 2.2 * dt);
  if (w.war && w.mode !== 'practice' && w.year >= r.end) close(w, dt);
}

// ---------------------------------------------------------------- calling it
export const REOPEN = 0.4;                             // a press this soon after a forecast resolves was meant for that one: ignore it

/** The forecast the clock reaches next, or null. */
export function upNext(w) {
  for (let i = 0; i < w.timeline.length; i++) if (w.timeline[i].state === 'next') return w.timeline[i];
  return null;
}

/** What a right call earns: a fair bet on a chance of p, or of 1 - p for a call of no. */
export const callPay = (p, call) =>
  clamp(Math.round(RULES.call.pay / Math.max(call === 1 ? p : 1 - p, 0.001)), RULES.call.pay, RULES.call.max);

/** A hero has pressed Yes or No. The last press before the clock gets there counts. */
export function makeCall(w, h, press) {
  const call = press & IN.YES ? 1 : 2;
  if (h.call === call || w.phase === 'over' || w.time < w.callFrom || !upNext(w)) return;
  h.call = call;
  emit(w, { k: 'call', id: h.id, yes: call === 1 });
}

/** A forecast's month has come: it happens or it doesn't, and whoever called it right is paid. */
function resolve(w, e) {
  const yes = fate(w.seed, e.i) < e.odds, right = [], pay = [];
  e.state = yes ? 'yes' : 'no';
  for (const h of w.heroes) {
    if (!h.call) continue;
    const won = (h.call === 1) === yes;
    w.stats.heroes[h.id].calls.push({ i: e.i, call: h.call, right: won });
    h.calls[1]++;
    if (won) {
      h.calls[0]++;
      right.push(h.id);
      pay.push(callPay(e.odds, h.call));
    }
    h.call = 0;
  }
  w.callFrom = w.time + REOPEN;
  emit(w, { k: 'world', i: e.i, fid: e.fid, yes, right, pay });
  EFFECTS[EVENTS[e.i].effect](w, yes, EVENTS[e.i].dur, e.i);
  for (let i = 0; i < right.length; i++) {             // after the effect, so a crash can't take the winnings
    const h = w.heroes[right[i]];
    if (w.war) earn(w, h.team, pay[i]);
    else h.ult = Math.min(100, h.ult + pay[i] * RULES.call.ult);
  }
}

/** After December 2040 both Cores decay, faster and faster, until one falls. */
function close(w, dt) {
  if (!w.closing) emit(w, { k: 'closing' });
  w.closing += dt;
  const rate = 6 + 0.9 * w.closing, a = w.structs[0], b = w.structs[1];
  a.hp -= rate * dt;
  b.hp -= rate * dt;
  if (a.hp > 0 && b.hp > 0) return;
  // both at once: the side that built the stronger future outlasts the other
  const loser = a.hp <= 0 && b.hp <= 0 ? (a.hp !== b.hp ? (a.hp < b.hp ? a : b) : lead(w) < 0 ? a : b) : a.hp <= 0 ? a : b;
  const other = loser === a ? b : a;
  if (other.hp <= 0) other.hp = 1;
  destroy(w, loser, -2);
}

const EFFECTS = {
  fastcd: (w, yes, dur) => yes && setMod(w, 'fastcd', dur),
  brownout(w, yes, dur) {
    if (!yes) return;
    setMod(w, 'brownout', dur);
    for (const s of w.structs) if (s.type === 'tower') s.off = Math.max(s.off, dur);
  },
  buildout: (w, yes) => yes && pay(w, 80),
  boss: (w, yes) => yes && bossArrives(w),
  election: (w, yes, dur) => yes && setMod(w, 'election', dur),
  shock(w, yes, dur, i) {
    if (!yes) return;
    for (const t of w.teams) t.compute = fate(w.seed, i, t.id + 1) < 0.5 ? t.compute * 0.5 : t.compute * 1.5 + 30;
  },
  pause: (w, yes, dur) => yes && setMod(w, 'pause', dur),
  waves(w, yes) {
    if (yes) w.waveX = 2;
  },
  boom: (w, yes, dur) => yes && setMod(w, 'boom', dur),
  dividend(w, yes) {
    if (!yes) return;
    for (const h of w.heroes) heal(w, h, 30);
    pay(w, 60);
  },
  biodefence: (w, yes, dur) => !yes && setMod(w, 'outbreak', dur),
  caps(w, yes) {
    if (!yes) return;
    const [a, b] = w.teams;
    if (a.compute !== b.compute) (a.compute > b.compute ? a : b).compute *= 2 / 3;
  },
  swap(w, yes) {
    if (!yes) return;
    for (const a of w.agents) {
      if (a.owner >= 0) continue;
      a.team ^= 1;
      a.face = -a.face;
    }
  },
  heavies: (w, yes) => yes && [0, 1].forEach(t => sendWave(w, t, 0, 0, 3)),
  cures: (w, yes) => yes && w.heroes.forEach(h => heal(w, h, 999)),
  repairs(w, yes) {
    if (yes) for (const s of w.structs) if (s.type !== 'pad' && s.hp > 0) s.hp = Math.min(s.max, s.hp + s.max * 0.3);
  },
  ults: (w, yes) => yes && w.heroes.forEach(h => (h.ult = 100)),
  longwait(w, yes, dur) {
    if (!yes) return;
    setMod(w, 'longwait', dur);
    for (const h of w.heroes) if (h.out > 0) h.out *= 2;
  },
};

function pay(w, n) {
  if (!w.war) return;
  for (const t of w.teams) {
    earn(w, t.id, n);
    emit(w, { k: 'pay', team: t.id, n, x: w.structs[t.id].x, y: 6 });
  }
}
