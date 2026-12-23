// The simulation's front door. createWorld builds a match, step moves it on by a sixtieth of a second, botInput plays a slot.
import { IN } from '../data.js';
import { DT } from './math.js';
import { emit } from './world.js';
import { flagsOf, stepHero } from './hero.js';
import { FEEL, MOVES, SHOT_MOVE } from './tune.js';
import { melee, shove } from './combat.js';
import { stepAgents, stepWaves } from './agents.js';
import { stepShots } from './shots.js';
import { stepStructs } from './structs.js';
import { stepZones, stepTethers } from './zones.js';
import { stepEconomy, stepHeroEconomy, stepPassives } from './economy.js';
import { makeCall, stepClock } from './clock.js';
import { stepBoss } from './boss.js';
import { stepCrates } from './crates.js';
import { bounds, checkEnd, respawn } from './match.js';
import { botInput, watch } from './bots.js';

export { createWorld, slotOf } from './world.js';
export { liftY, stageOf, floorAt } from './stage.js';
export { ageCost, buildCost } from './economy.js';
export { callPay, upNext } from './clock.js';
export { botInput };

const BITS = new Int32Array(8);

/** Move the world on one tick. inputs[slot] is that slot's IN bits; bots play the slots that have none. */
export function step(w, inputs = []) {
  const dt = DT, hs = w.heroes, n = hs.length;
  w.tick++;
  remember(w);
  watch(w);
  for (let i = 0; i < n; i++) {
    const h = hs[i], given = inputs[h.slot];
    const bits = typeof given === 'number' ? given | 0 : h.bot ? botInput(w, h.slot) : 0, press = bits & ~h.pressed;
    BITS[i] = h.pressed = bits;
    if (press & IN.PING) emit(w, { k: 'ping', id: h.id });
    if (press & (IN.YES | IN.NO)) makeCall(w, h, press);
  }
  if (w.phase === 'ready') countdown(w, dt);
  else if (w.phase === 'play') stepClock(w, dt);
  else w.overT += dt;
  for (let j = 0; j < n; j++) {
    const i = w.tick & 1 ? n - 1 - j : j, h = hs[i];   // take turns going first, so no seat has an edge
    if (h.out > 0) {
      h.bits = BITS[i];
      if (w.phase === 'play' && (w.war || w.mode === 'practice' || h.stocks > 0) && (h.out -= dt) <= 0) respawn(w, h);
    } else if (h.state !== 'win') stepHero(w, h, BITS[i], dt);
  }
  if (w.phase === 'play') {
    shove(w, dt);
    melee(w);
    if (w.war) stepWaves(w, dt);
  }
  stepAgents(w, dt);
  stepShots(w, dt);
  stepZones(w, dt);
  if (w.phase === 'play') {
    stepTethers(w, dt);
    stepStructs(w, dt);
    stepBoss(w, dt);
    stepCrates(w, dt);
    stepEconomy(w, dt);
    for (let i = 0; i < n; i++) {
      const h = hs[i];
      stepHeroEconomy(w, h, dt);
      stepPassives(w, h, dt);
      if (h.out <= 0) bounds(w, h);
    }
    checkEnd(w, dt);
  }
  for (let i = 0; i < n; i++) flagsOf(hs[i]);
}

/** Where everything was before this tick, so a frame drawn between two ticks can sit between them. */
function remember(w) {
  const at = (w.tick & 15) * 2;
  for (let i = 0; i < w.heroes.length; i++) {
    const h = w.heroes[i];
    keep(h);
    h.trail[at] = h.x;                                 // the last 16 ticks, so an online attack can be judged by what its owner saw
    h.trail[at + 1] = h.y;
  }
  for (let i = 0; i < w.agents.length; i++) keep(w.agents[i]);
  for (let i = 0; i < w.shots.length; i++) keep(w.shots[i]);
  for (let i = 0; i < w.zones.length; i++) keep(w.zones[i]);
  if (w.boss) keep(w.boss);
}
function keep(o) {
  o.px = o.x;
  o.py = o.y;
}

function countdown(w, dt) {
  w.ready = Math.max(0, w.ready - dt);
  const n = Math.min(3, Math.ceil(w.ready - 1e-9));
  if (n !== w.readyN) {
    w.readyN = n;
    emit(w, { k: 'ready', n });
  }
  if (w.ready <= 0) w.phase = 'play';
}

/** When a hero's basic attack is dangerous, in seconds from its start: { on, off, end }. For matching swings to blows. */
export function timing(hero, act) {
  const f = FEEL[hero], shot = f.shot && SHOT_MOVE[act], m = shot || MOVES[act], k = f.tempo / 60;
  return m ? { on: m.on * k, off: (m.off || m.on + 1) * k, end: m.end * k } : null;
}
