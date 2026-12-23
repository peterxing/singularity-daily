// One hero, one tick: input buffers, movement, dodges, ledges and the basic attacks' timing. The network client runs this same
// code to predict its own hero, so nothing here may touch another hero or anything only the host decides (see combat.js).
import { FX, IN, HEROES } from '../data.js';
import { M, MOVES, FEEL, SHOT_MOVE } from './tune.js';
import { DEG, abs, approach, clamp, cos, sin } from './math.js';
import { floorAt, stageOf, liftY } from './stage.js';
import { ST, ST_N, emit } from './world.js';
import { tryCast, stepCast } from './abilities.js';
import { fireBasic } from './shots.js';

const F = 1 / 60, EPS = 1e-6;
const MOVE_BITS = IN.LEFT | IN.RIGHT | IN.UP | IN.DOWN | IN.JUMP;
export const dirX = b => (b & IN.RIGHT ? 1 : 0) - (b & IN.LEFT ? 1 : 0);
export const dirY = b => (b & IN.UP ? 1 : 0) - (b & IN.DOWN ? 1 : 0);
export const maxJumps = h => HEROES[h.hero].jumps + h.m.jump;
export const FREE = { idle: true, run: true, air: true, tumble: true };

/** Half the width of the part of a hero that touches walls and floors. */
const footing = h => h.w * 0.4;

export function speedOf(h) {
  const d = HEROES[h.hero];
  return (h.ground ? d.run : d.air) * h.m.xspeed
    * (h.st[ST.SLOW] > 0 ? 0.55 : 1) * (h.st[ST.HASTE] > 0 ? 1.35 : 1) * (h.st[ST.CHARM] > 0 ? 0.6 : 1);
}

/** What the player's buttons mean once charms and scrambled controls have had their say. */
function control(w, h, raw) {
  const st = h.st;
  if (st[ST.FROZEN] > 0 || st[ST.STUN] > 0) return 0;
  if (st[ST.CHARM] > 0) {
    const by = w.heroes[h.src[ST.CHARM]];
    return !by || abs(by.x - h.x) < 1.2 ? 0 : by.x > h.x ? IN.RIGHT : IN.LEFT;
  }
  if (st[ST.STEERED] > 0) {
    const by = w.heroes[h.src[ST.STEERED]];
    return by ? by.bits & MOVE_BITS : 0;
  }
  if (st[ST.REVERSE] > 0) return (raw & ~(IN.LEFT | IN.RIGHT)) | (raw & IN.LEFT ? IN.RIGHT : 0) | (raw & IN.RIGHT ? IN.LEFT : 0);
  return raw;
}

/** Take the hero out of whatever it was doing. */
export function stopAct(h) {
  h.act = null;
  h.actT = h.actD = 0;
  h.chg = 0;
  h.cslot = -1;
  h.climb = 0;
  h.lag = 0;
}

export function stepHero(w, h, raw, dt) {
  const st = h.st, real = dt, play = w.phase === 'play';
  h.bits = raw;
  for (let i = 0; i < ST_N; i++) {
    if (st[i] > 0 && (st[i] -= dt) <= EPS) {
      st[i] = 0;
      if (i === ST.FROZEN && h.lsp > 0) h.hitstop = F;
    }
  }
  const bits = play ? control(w, h, raw) : 0, press = play ? bits & ~h.prev : 0;
  h.prev = play ? bits : raw;
  if (press) buffer(h, bits, press);
  if (!(bits & IN.ATTACK)) h.held = false;
  else if (h.held) h.hold += dt;

  const rate = (st[ST.HASTE] > 0 ? 2 : 1) * w.cdRate;
  for (let i = 0; i < 3; i++) if (h.cd[i] > 0) h.cd[i] = h.cd[i] > dt * rate ? h.cd[i] - dt * rate : 0;
  if (h.dash > 0) h.dash = h.dash > dt ? h.dash - dt : 0;
  if (h.inv > 0 && (h.inv -= dt) <= EPS) h.inv = 0;

  if (h.hitstop > 0) {
    if ((h.hitstop -= dt) > EPS) return;
    h.hitstop = 0;
    if (h.lsp > 0 && st[ST.FROZEN] <= 0) release(w, h, bits);
  }
  if (st[ST.FROZEN] > 0) {
    h.state = 'stun';
    h.vx = h.vy = 0;
    return;
  }
  if (st[ST.SLOWTIME] > 0) dt *= M.slowTime;
  if (h.lag > 0) h.lag -= dt;
  if (h.regrab > 0) h.regrab -= dt;
  if (h.drop > 0) h.drop -= dt;
  if (h.chainT > 0 && (h.chainT -= dt) <= 0) h.chain = 0;

  const dx = dirX(bits), dy = dirY(bits);
  h.aim = dy;
  if (h.state === 'ledge') hang(w, h, bits, press, dx, dt);
  else if (h.hit > 0) reel(w, h, dx, dt);
  else if (st[ST.STUN] > 0) {
    if (h.act) stopAct(h);
    h.state = 'stun';
    drive(w, h, 0, 0, dt, 0, 1);
    move(w, h, dt);
  } else {
    if (h.state === 'stun' || h.state === 'hit') h.state = h.ground ? 'idle' : 'air';
    choose(w, h, bits, dx, dy);
    perform(w, h, bits, press, dx, dy, dt);
  }
  for (const k of BUFFERS) if (h[k] > 0) h[k] -= real;
  if (h.ground) {
    h.coy = M.coyote;
    h.jumping = false;
  } else if (h.coy > 0 && (h.coy -= dt) <= 0) h.jumps = Math.min(h.jumps, maxJumps(h) - 1);
}
const BUFFERS = ['jbuf', 'abuf', 'dbuf', 'sbuf'];

/** Remember fresh presses for a few frames, so an early press still counts. */
function buffer(h, bits, press) {
  if (press & IN.JUMP) h.jbuf = M.jumpBuf;
  if (press & IN.DASH) h.dbuf = M.actBuf;
  if (press & IN.ATTACK) {
    h.abuf = M.actBuf;
    h.held = true;
    h.hold = 0;
  }
  if (press & (IN.ATTACK | IN.DASH)) h.adir = bits & MOVE_BITS;
  const s = press & IN.ULT ? 3 : press & IN.S1 ? 0 : press & IN.S2 ? 1 : press & IN.S3 ? 2 : -1;
  if (s >= 0) {
    h.sbuf = M.castBuf;
    h.sslot = s;
    h.adir = bits & MOVE_BITS;
  }
}

// ---------------------------------------------------------------- choosing what to do
function choose(w, h, bits, dx, dy) {
  const s = h.state, open = FREE[s] && h.lag <= 0, hitCancel = s === 'attack' && h.landed;
  if (h.dbuf > 0 && (open || hitCancel || s === 'charge') && h.dash <= 0 && !h.adash && st0(h)) return startDash(w, h, bits || h.adir);
  const casts = open || hitCancel || s === 'charge' || (s === 'cast' && h.again & (1 << h.sslot));
  if (h.sbuf > 0 && casts && tryCast(w, h, h.sslot, bits)) return;
  if (h.abuf > 0) {
    if (open) return attack(w, h, bits, dx, dy);
    if (s === 'attack' && h.ground && h.actT >= h.nextT - EPS) {
      const up = dy || dirY(h.adir);
      if (h.act === 'jab1' || h.act === 'jab2') {
        return up && h.landed ? attack(w, h, bits, dx, dy) : jab(w, h, bits, h.act === 'jab1' ? 1 : 2);
      }
    }
  }
  if (h.jbuf > 0 && (open || hitCancel || (s === 'attack' && h.jumps > 0 && sinking(w, h)))) jump(w, h, dx);
}
const st0 = h => h.st[ST.CHARM] <= 0 && h.st[ST.STEERED] <= 0;
/** Below the edge of the ground with nothing underneath. */
const sinking = (w, h) => !h.ground && h.y < 0.5 && floorAt(stageOf(w.map), h.x, h.y, w.time) < -900;

function jump(w, h, dx) {
  const full = maxJumps(h), first = h.ground || h.coy > 0;
  if (!first && h.jumps <= 0) {                        // none left: over a drop, the dodge will do, so that Jump always means "get me home"
    if (h.dash > 0 || h.adash || h.vy >= 0 || !st0(h) || !sinking(w, h)) return;
    h.jbuf = 0;
    return startDash(w, h, IN.UP | (dx > 0 ? IN.RIGHT : dx < 0 ? IN.LEFT : 0));
  }
  if (!first && h.jumps >= full) h.jumps = full - 1;
  h.jumps = first ? full - 1 : h.jumps - 1;
  h.vy = first ? M.jump : M.jump2;
  if (h.act) stopAct(h);
  h.state = 'air';
  h.ground = false;
  h.on = -1;
  h.coy = h.jbuf = 0;
  h.fast = false;
  h.jumping = true;
  if (dx) {
    h.face = dx;
    if (!first && h.vx * dx < speedOf(h) * 0.7) h.vx = dx * speedOf(h) * 0.7;   // a mid-air jump turns on a coin
  }
  emit(w, { k: 'jump', id: h.id, n: first ? 1 : full - h.jumps });
}

function attack(w, h, bits, dx, dy) {
  const y = dy || dirY(h.adir);
  if (!h.ground) return startMove(w, h, y > 0 ? 'uair' : y < 0 ? 'dair' : 'fair', bits);
  if (y > 0) return startMove(w, h, 'up', bits);
  if (y < 0) return startMove(w, h, 'low', bits);
  jab(w, h, bits, h.chainT > 0 ? h.chain : 0);
}

const JABS = ['jab1', 'jab2', 'jab3'];
function jab(w, h, bits, n) {
  startMove(w, h, JABS[n], bits);
  h.chain = n < 2 ? n + 1 : 0;
  h.chainT = h.chain ? h.actD + 0.3 : 0;
}

export function startMove(w, h, act, bits) {
  const f = FEEL[h.hero], shot = f.shot && h.ground && (act === 'jab1' || act === 'jab2' || act === 'jab3');
  const mv = shot ? SHOT_MOVE[act] : MOVES[act], dx = dirX(bits) || dirX(h.adir);
  if (dx) h.face = dx;
  h.state = 'attack';
  h.act = act;
  h.actT = 0;
  h.actD = mv.end * f.tempo * F;
  h.nextT = mv.next * f.tempo * F;
  h.swing = (h.swing + 1) & 0xffff;
  h.mask = h.struck = 0;
  h.landed = h.fired = false;
  h.shoots = !!shot;
  h.abuf = 0;
  if (h.ground && mv.lunge) h.vx = h.face * Math.max(mv.lunge, h.vx * h.face * 0.8);
  if (act === 'dair') {                                // a dive kick hangs for a moment, whatever speed you were falling at
    h.fast = false;
    if (h.vy < -9) h.vy = -9;
  }
  if (h.safe) {
    h.inv = 0;
    h.safe = false;
  }
  if (h.st[ST.INVIS] > 0) h.st[ST.INVIS] = 0;          // attacking gives you away
  emit(w, { k: 'swing', id: h.id, act });
}

function startDash(w, h, bits) {
  const dx = dirX(bits);
  let dy = dirY(bits);
  if (h.ground && dy < 0) dy = 0;
  h.dbuf = 0;
  if (h.act) stopAct(h);
  h.state = 'dash';
  h.dashT = 0;
  h.dash = M.dashCd * h.m.xdash;
  const spot = !dx && !dy, k = dx && dy ? 0.7071067811865476 : 1;
  h.dashX = dx * k;
  h.dashY = dy * k;
  h.dashL = spot ? M.spotTime : M.dashTime;
  h.inv = Math.max(h.inv, spot ? M.spotInv : M.dashInv);
  h.safe = h.perfect = false;
  h.fast = false;
  h.jumping = false;
  if (!h.ground || dy > 0) h.adash = true;
  if (dy > 0) {
    h.ground = false;
    h.on = -1;
    h.jumps = Math.min(h.jumps, maxJumps(h) - 1);
  }
  if (dx) h.face = dx;
  emit(w, { k: 'dodge', id: h.id, perfect: false });
}

// ---------------------------------------------------------------- doing it
function perform(w, h, bits, press, dx, dy, dt) {
  let ctl = 1, grav = 1;
  if (h.fastT > 0) h.fastT -= dt;
  if (h.state === 'dash') {
    h.dashT += dt;
    if (h.dashX || h.dashY) {
      h.vx = h.dashX * M.dashSpeed;
      h.vy = h.dashY * M.dashSpeed;
      move(w, h, dt);
    } else {
      drive(w, h, 0, 0, dt, 0, h.vy > 0 ? 1 : 0.35);
      move(w, h, dt);
    }
    if (h.dashT >= h.dashL - EPS) {
      h.state = h.ground ? 'idle' : 'air';
      const top = speedOf(h) * 1.15;
      h.vx = clamp(h.vx, -top, top);
      h.vy = h.dashY > 0 ? 9 : h.dashY < 0 ? -14 : 0;
      h.lag = Math.max(h.lag, 2 * F);
    }
    return;
  }
  if (h.state === 'attack') {
    h.actT += dt;
    ctl = h.ground ? 0 : 0.8;
    const f = FEEL[h.hero];
    if (h.shoots && !h.fired && h.actT >= SHOT_MOVE[h.act].on * f.tempo * F) {
      h.fired = true;
      fireBasic(w, h, h.act === 'jab3');
    }
    if (h.ground && h.held && h.hold >= M.smashHold && h.act !== 'smash' && h.act !== 'jab3') {
      h.state = 'charge';
      h.act = 'smash';
      h.actT = h.chg = 0;
      h.actD = M.charge;
      h.chain = 0;
    } else if (h.actT >= h.actD - EPS) {
      stopAct(h);
      h.state = h.ground ? 'idle' : 'air';
      if (h.held && h.ground && h.hold < M.smashHold) h.abuf = 0;
    }
  } else if (h.state === 'charge') {
    h.actT += dt;
    h.chg = Math.min(1, h.actT / M.charge);
    ctl = 0;
    if (dx) h.face = dx;
    if ((!(bits & IN.ATTACK) && h.actT >= M.chargeMin) || h.actT >= M.chargeMax) {
      const chg = h.chg;
      startMove(w, h, 'smash', bits);
      h.chg = chg;
      h.smashY = dy;
      h.held = false;
    }
  } else if (h.state === 'cast') {
    const g = stepCast(w, h, bits, dx, dt);
    if (g === null) return;                            // the ability moved the hero itself
    ctl = h.ground ? 0 : 0.6;
    grav = g;
  }

  if (h.st[ST.FLY] > 0 && FREE[h.state]) {
    const top = speedOf(h) * 1.25, a = M.airAcc * 1.5 * dt;
    h.ground = false;
    h.on = -1;
    h.vx = approach(h.vx, dx * top, a);
    h.vy = approach(h.vy, (dy || (bits & IN.JUMP ? 1 : 0)) * top * 0.9, a);
    if (dx) h.face = dx;
    move(w, h, dt);
    h.state = h.ground ? 'idle' : 'air';
    return;
  }

  if (press & IN.DOWN) {
    if (!h.ground && h.vy < 9 && h.state !== 'cast') {
      h.fast = true;
      h.fastT = 6 * F;
      h.jumping = false;
      h.vy = -M.fast * 0.85;
    } else if (h.ground && h.on >= 0) h.dropT = M.dropWait;
  }
  if (h.dropT > 0) {
    if (!(bits & IN.DOWN) || h.act) h.dropT = bits & IN.DOWN ? 0 : h.act ? 0 : F / 2;   // a tap still drops; Down plus Attack doesn't
    if ((h.dropT -= dt) <= 0 && h.ground && h.on >= 0 && !h.act) {
      h.drop = M.drop;
      h.ground = false;
      h.on = -1;
      h.vy = -6;
      h.y -= 0.06;
      h.jumps = Math.min(h.jumps, maxJumps(h) - 1);
      h.coy = 0;
    }
  }
  if (FREE[h.state] && dx) h.face = dx;
  const slide = h.lag > 0 ? 0.35 : 1;
  drive(w, h, dx, bits, dt, ctl * slide, grav);
  move(w, h, dt);
  const hands = FREE[h.state] || (h.state === 'attack' && h.actT > h.actD * 0.6);
  if (!h.ground && h.st[ST.CHARM] <= 0 && hands && grab(w, h, dx, bits)) return;
  if (FREE[h.state]) h.state = h.ground ? (dx && h.lag <= 0 ? 'run' : 'idle') : h.state === 'tumble' && !h.act ? 'tumble' : 'air';
}

/** Accelerate towards the held direction and fall. */
function drive(w, h, dx, bits, dt, ctl, grav) {
  const top = speedOf(h);
  if (h.ground) {
    if (dx && ctl > 0) h.vx = approach(h.vx, dx * top * ctl, (h.vx * dx < 0 ? M.turn : abs(h.vx) > top ? M.stop * 0.6 : M.acc) * dt);
    else h.vx = approach(h.vx, 0, M.stop * (h.act ? 0.5 : 1) * dt);
    return;
  }
  if (dx && ctl > 0) h.vx = approach(h.vx, dx * top, (h.vx * dx > top ? M.airOver : M.airAcc * ctl) * dt);
  else h.vx = approach(h.vx, 0, M.airStop * dt);
  if (h.vy <= 0) h.jumping = false;
  const g = M.gravity * stageOf(w.map).gravity * grav * (h.jumping && !(bits & IN.JUMP) ? M.rise : 1), cap = h.fast ? M.fast : M.fall;
  h.vy = h.vy < -cap ? approach(h.vy, -cap, 90 * dt) : Math.max(h.vy - g * dt, -cap);
}

/** Being launched: no control but a little drift, less gravity, bounces off walls and floors. */
function reel(w, h, dx, dt) {
  h.hit -= dt;
  const drag = 1 - M.launchDrag * dt;
  h.vx = h.vx * drag + dx * M.drift * dt;
  if (h.ground) h.vx = approach(h.vx, 0, M.stop * 0.35 * dt);
  else h.vy = Math.max(h.vy * (h.vy > 0 ? drag : 1) - M.gravity * stageOf(w.map).gravity * M.launchG * dt, -M.fast * 1.1);
  h.state = h.tum ? 'tumble' : 'hit';
  move(w, h, dt);
  if (h.hit <= EPS) {
    h.hit = 0;
    h.state = h.ground ? 'idle' : h.tum ? 'tumble' : 'air';
    h.tum = false;
  }
}

/** The freeze of the blow is over: fly, bent up to 15 degrees by whatever direction is held. */
function release(w, h, bits) {
  const dx = dirX(bits), dy = dirY(bits);
  let vx = h.lvx, vy = h.lvy;
  if (h.tum && (dx || dy)) {
    const k = dx && dy ? 0.7071 : 1, cross = (vx * dy * k - vy * dx * k) / h.lsp, a = cross * M.di * DEG, c = cos(a), s = sin(a), x = vx;
    vx = x * c - vy * s;
    vy = x * s + vy * c;
  }
  h.vx = vx;
  h.vy = vy;
  if (vy > 0) {
    h.ground = false;
    h.on = -1;
  }
  h.lsp = h.lvx = h.lvy = 0;
}

// ---------------------------------------------------------------- ledges
function grab(w, h, dx, bits) {
  if (h.regrab > 0 || h.vy > 3 || bits & IN.DOWN || h.st[ST.FLY] > 0) return false;
  for (const b of stageOf(w.map).solids) {
    if (h.y > b.y - 0.45 || h.y < b.y - h.h - 1.3) continue;
    const s = h.x < b.x0 && h.x > b.x0 - M.ledgeX && dx >= 0 ? 1 : h.x > b.x1 && h.x < b.x1 + M.ledgeX && dx <= 0 ? -1 : 0;
    if (!s) continue;
    if (h.act) stopAct(h);
    h.state = 'ledge';
    h.actT = h.climb = 0;
    h.lx = s > 0 ? b.x0 : b.x1;
    h.ly = b.y;
    h.face = s;
    h.x = h.lx - s * (footing(h) + 0.05);
    h.y = b.y - h.h + 0.15;
    h.vx = h.vy = 0;
    h.fast = h.jumping = h.adash = false;
    h.jumps = maxJumps(h) - 1;
    if (h.ledgeInv) h.inv = Math.max(h.inv, M.ledgeInv);
    h.ledgeInv = false;
    emit(w, { k: 'ledge', id: h.id });
    return true;
  }
  return false;
}

function hang(w, h, bits, press, dx, dt) {
  h.actT += dt;
  if (h.climb > 0) {
    h.climb += dt;
    const t = clamp((h.climb - F) / M.ledgeUp, 0, 1), up = clamp(t * 1.7, 0, 1), over = clamp(t * 2 - 1, 0, 1);
    h.y = h.ly - (h.h - 0.15) * (1 - up);
    h.x = h.lx + h.face * (-(footing(h) + 0.05) + (footing(h) + 0.9) * over);
    if (t >= 1) {
      h.y = h.ly;
      land(w, h, 0, -1);
      h.climb = 0;
      h.state = 'idle';
      h.jbuf = 0;
    }
    return;
  }
  if (h.actT < 5 * F) return;
  if (press & IN.DOWN || (press & (IN.LEFT | IN.RIGHT) && dx === -h.face) || h.actT > M.ledgeHold) {
    h.state = 'air';
    h.regrab = M.regrab;
    h.x -= h.face * 0.1;
    h.vy = -4;
  } else if (h.jbuf > 0) {
    h.state = 'air';
    h.regrab = M.regrab;
    h.coy = F;
    h.x = h.lx - h.face * (footing(h) + 0.02);
    jump(w, h, dx);
  } else if (press & IN.UP || h.abuf > 0 || h.dbuf > 0 || (dx === h.face && h.actT > 8 * F)) {
    h.climb = F;
    h.abuf = h.dbuf = 0;
  }
}

// ---------------------------------------------------------------- moving through the stage
const STEP = 0.5;

export function land(w, h, speed, on) {
  h.vy = 0;
  h.ground = true;
  h.on = on;
  h.jumps = maxJumps(h);
  h.adash = h.fast = h.jumping = false;
  h.ledgeInv = true;
  if (speed > 4) emit(w, { k: 'land', id: h.id, speed });
  if (h.state === 'attack' && (h.act === 'fair' || h.act === 'uair' || h.act === 'dair')) {
    const lag = MOVES[h.act].land * FEEL[h.hero].tempo * F;
    stopAct(h);
    h.lag = lag;
    h.state = 'idle';
  }
}

export function move(w, h, dt) {
  const s = stageOf(w.map), hw = footing(h), px = h.x;
  if (h.ground && h.on >= 0 && s.plats[h.on].dy) h.y = liftY(s.plats[h.on], w.time);
  h.wall = 0;
  let nx = px + h.vx * dt;
  for (let i = 0, n = s.solids.length; i < n; i++) nx = side(h, s.solids[i], px, nx, hw);
  for (let i = 0; i < w.zones.length; i++) {
    const z = w.zones[i];
    if (z.type === 'wall' && z.t > 0.12) nx = side(h, z.box, px, nx, hw);
  }
  h.x = nx;

  const y = h.y, ny = y + h.vy * dt, was = h.ground;
  h.ground = false;
  if (h.vy <= 0) {
    let top = -1e9, on = -1;
    const near = was ? 0.1 : 0;
    for (let i = 0; i < s.solids.length; i++) {
      const b = s.solids[i];
      if (nx + hw > b.x0 && nx - hw < b.x1 && y >= b.y - 0.03 && ny <= b.y + near && b.y > top) top = b.y;
    }
    for (let i = 0; i < w.zones.length; i++) {
      const z = w.zones[i];
      if (z.type !== 'wall' || z.t <= 0.12 || nx + hw <= z.box.x0 || nx - hw >= z.box.x1) continue;
      if (y >= z.box.y - 0.2 && ny <= z.box.y + near && z.box.y > top) top = z.box.y;
    }
    if (h.drop <= 0) {
      for (let i = 0; i < s.plats.length; i++) {
        const p = s.plats[i];
        if (nx + hw <= p.x0 || nx - hw >= p.x1) continue;
        const at = liftY(p, w.time), slack = p.dy ? 0.12 : 0;
        if (y >= at - 0.03 - slack && ny <= at + (was && h.on === i ? 0.1 + slack : 0) && at > top) {
          top = at;
          on = i;
        }
      }
    }
    if (top > -1e8) {
      const speed = -h.vy;
      h.y = top;
      if (h.hit > 0 && speed > 15) {                   // launched into the floor: bounce
        h.vy = speed * M.bounce;
        emit(w, { k: 'land', id: h.id, speed });
        return;
      }
      if (was) {
        h.vy = 0;
        h.ground = true;
        h.on = on;
      } else land(w, h, speed, on);
      return;
    }
    h.on = -1;
  } else {
    for (let i = 0; i < s.solids.length; i++) {
      const b = s.solids[i];
      if (nx + hw > b.x0 && nx - hw < b.x1 && y + h.h <= b.b + 0.03 && ny + h.h > b.b) {
        h.y = b.b - h.h;
        h.vy = 0;
        return;
      }
    }
  }
  h.y = ny;
}

/** Stop at (or bounce off) the side of a solid block; feet just under the lip step up onto it. */
function side(h, b, px, nx, hw) {
  if (h.y >= b.y - 0.001 || h.y + h.h <= b.b || nx + hw <= b.x0 || nx - hw >= b.x1) return nx;
  if (b.y - h.y <= STEP && h.vy <= 2 && h.hit <= 0) {
    h.y = b.y;
    return nx;
  }
  const left = px < (b.x0 + b.x1) / 2;
  h.wall = left ? 1 : -1;
  if (h.hit > 0 && abs(h.vx) > 12) h.vx *= -M.bounce;
  else if (h.vx > 0 === left) h.vx = 0;
  return left ? b.x0 - hw : b.x1 + hw;
}

/** The status bits the view draws, from the status clocks. */
export function flagsOf(h) {
  let fx = h.m.scale > 1.01 ? FX.BIG : h.m.scale < 0.99 ? FX.SMALL : 0;
  for (let s = 0; s < ST_N; s++) if (h.st[s] > 0) fx |= 1 << s;
  h.fx = fx;
}
