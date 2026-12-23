// How bots get around: the stage as a graph of surfaces, the cheapest way from one to another, and the buttons that follow it.
import { HEROES, IN } from '../data.js';
import { M } from './tune.js';
import { abs, clamp, sqrt } from './math.js';
import { stageOf, liftY } from './stage.js';
import { ST } from './world.js';

/** Every place to stand: solid blocks first, then platforms, so index = solids.length + plats index. */
function surfaces(stage) {
  if (!stage.tops) {
    const top = (b, p) => ({ x0: b.x0, x1: b.x1, y: b.y, solid: !p, p });
    stage.tops = [...stage.solids.map(b => top(b, null)), ...stage.plats.map(p => top(p, p))];
  }
  return stage.tops;
}
const topY = (s, time) => (s.p && s.p.dy ? liftY(s.p, time) : s.y);

/** The surface a hero stands on, or -1 in the air. */
export function standing(w, h) {
  if (!h.ground) return -1;
  const stage = stageOf(w.map);
  if (h.on >= 0) return stage.solids.length + h.on;
  for (let i = 0; i < stage.solids.length; i++) if (h.x >= stage.solids[i].x0 - 0.6 && h.x <= stage.solids[i].x1 + 0.6) return i;
  return -1;
}

/** The surface under (x, y), or the closest one to it. */
export function surfaceAt(w, x, y) {
  const tops = surfaces(stageOf(w.map));
  let best = 0, bd = 1e9;
  for (let i = 0; i < tops.length; i++) {
    const s = tops[i], dx = x < s.x0 ? s.x0 - x : x > s.x1 ? x - s.x1 : 0, dy = y - topY(s, w.time);
    const d = dx * 2 + (dy < -0.5 ? -dy * 2 + 2 : dy);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}

const airSpeed = h => HEROES[h.hero].air * h.m.xspeed * (h.st[ST.SLOW] > 0 ? 0.55 : 1);
const grav = w => M.gravity * stageOf(w.map).gravity;
/** Seconds until something at height y with speed vy comes down to `to`, or -1 if it never gets there. */
function fallTime(y, vy, to, g) {
  const q = vy * vy + 2 * g * (y - to);
  return q < 0 ? -1 : (vy + sqrt(q)) / g;
}

/** What it costs to go from surface a to surface b, or -1 if a jump can't make it. */
function hop(w, h, a, b, time) {
  const g = grav(w), rise = topY(b, time) - topY(a, time), gap = Math.max(0, b.x0 - a.x1, a.x0 - b.x1);
  const one = (M.jump * M.jump) / (2 * g), two = one + (M.jump2 * M.jump2) / (2 * g);
  if (rise > two - 0.6) return -1;
  const t = rise > -0.5 ? M.jump / g + fallTime(one, M.jump2, rise, g) : fallTime(0, 0, rise, g) + 0.35;
  const dash = rise > one - 0.5 ? 0 : 3;
  if (gap > airSpeed(h) * t * 0.82 + dash) return -1;
  return gap + abs(rise) * 0.8 + 3 + (rise > one - 0.5 ? 3 : 0);
}

const cost = new Float64Array(32), from = new Int16Array(32), done = new Uint8Array(32);
/** The next surface on the cheapest way from a to b (b itself when they touch), or -1. */
function nextHop(w, h, a, b) {
  if (a === b) return b;
  const tops = surfaces(stageOf(w.map)), n = tops.length;
  for (let i = 0; i < n; i++) {
    cost[i] = 1e9;
    from[i] = -1;
    done[i] = 0;
  }
  cost[a] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && cost[i] < 1e8 && (u < 0 || cost[i] < cost[u])) u = i;
    if (u < 0) return -1;
    if (u === b) break;
    done[u] = 1;
    for (let v = 0; v < n; v++) {
      if (done[v]) continue;
      const c = hop(w, h, tops[u], tops[v], w.time);
      if (c < 0) continue;
      const mid = u === a ? h.x : (tops[u].x0 + tops[u].x1) / 2, x = clamp(mid, tops[v].x0, tops[v].x1);
      const total = cost[u] + c + abs(x - mid) * 0.5;
      if (total < cost[v]) {
        cost[v] = total;
        from[v] = u;
      }
    }
  }
  let at = b;
  while (from[at] !== a) at = from[at];
  return at;
}

/** nextHop, remembered for a few ticks: the way rarely changes and the search isn't free. */
function hopFor(w, h, at, goal) {
  const ai = h.ai;
  if (!ai) return nextHop(w, h, at, goal);
  if (ai.navAt !== at || ai.navGoal !== goal || w.tick >= ai.navT) {
    ai.navAt = at;
    ai.navGoal = goal;
    ai.navT = w.tick + 12;
    ai.navTo = nextHop(w, h, at, goal);
  }
  return ai.navTo;
}

const fresh = (h, bit) => !(h.prev & bit);
const towards = d => (d > 0 ? IN.RIGHT : IN.LEFT);

/** Buttons that take hero h towards (gx, gy). near: how close counts as there. */
export function travel(w, h, gx, gy, near = 0.7) {
  const tops = surfaces(stageOf(w.map)), at = standing(w, h);
  if (at < 0) return glide(w, h, gx, gy);
  const goal = surfaceAt(w, gx, gy), a = tops[at];
  const to = at === goal ? at : hopFor(w, h, at, goal);
  if (to === at || to < 0) return abs(gx - h.x) > near ? step(h, a, gx) : 0;
  const b = tops[to], rise = topY(b, w.time) - topY(a, w.time), dx = clamp(h.x, b.x0 + 0.9, b.x1 - 0.9) - h.x;
  const over = h.x > b.x0 + 0.4 && h.x < b.x1 - 0.4;
  if (rise < -0.5) {                                   // down: drop through, or walk off the end nearer the goal
    if (over && !a.solid) return fresh(h, IN.DOWN) ? IN.DOWN : 0;
    if (over && a.solid) return towards(gx - h.x);
    return towards(dx);
  }
  const g = grav(w), one = (M.jump * M.jump) / (2 * g), tall = rise > one - 0.5, speed = airSpeed(h);
  if (over) return fresh(h, IN.JUMP) ? IN.JUMP : 0;
  const edge = dx > 0 ? a.x1 - h.x : h.x - a.x0, rising = (tall ? 0.75 : 0.42) * speed;
  if (rise > 1.5 && abs(dx) < rising) return towards(dx) | (fresh(h, IN.JUMP) ? IN.JUMP : 0);
  if (edge < 0.9 + abs(h.vx) * 0.04) return towards(dx) | (fresh(h, IN.JUMP) ? IN.JUMP : 0);
  return towards(dx);
}

/** Walk along the surface you're on without stepping off it. */
function step(h, a, gx) {
  const x = clamp(gx, a.x0 + 0.5, a.x1 - 0.5);
  if (abs(x - h.x) < 0.35) return 0;
  const go = towards(x - h.x);
  return go | (h.wall && h.wall === (x > h.x ? 1 : -1) && fresh(h, IN.JUMP) ? IN.JUMP : 0);
}

/** Whether a hero at (x, y) with speed vy, drifting as hard as it can, comes down on surface s; and how much room it has to spare. */
function lands(w, h, s, y, vy, jumps) {
  const g = grav(w), top = topY(s, w.time) - (s.solid ? 1.6 : 0), speed = airSpeed(h);
  const gap = h.x < s.x0 ? s.x0 - h.x : h.x > s.x1 ? h.x - s.x1 : 0;
  let t = fallTime(y, vy, top, g);
  if (jumps > 0) {
    const up = Math.max(vy, 0), apex = y + (up * up) / (2 * g);
    t = Math.max(t, up / g + fallTime(apex, M.jump2, top, g));
  }
  if (t < 0) return -1;
  return speed * t * 0.9 - gap;
}

/** In the air: pick somewhere to come down, steer there, and spend the second jump and the dodge only when they're needed. */
export function glide(w, h, gx, gy) {
  const tops = surfaces(stageOf(w.map)), g = grav(w), goal = surfaceAt(w, gx, gy), dash = h.adash || h.dash > 0 ? 0 : 5.2;
  let to = -1, best = -1e9;
  for (let i = 0; i < tops.length; i++) {
    const s = tops[i], y = topY(s, w.time), free = lands(w, h, s, h.y, h.vy, 0);
    const jump = free >= 0 ? free : lands(w, h, s, h.y, h.vy, h.jumps);
    if (jump < 0 && jump + dash < 0) continue;
    const tx = clamp(gx, s.x0, s.x1);
    const v = (free >= 0 ? 6 : jump >= 0 ? 0 : -9) + (i === goal ? 14 : 0) - abs(tx - gx) * 0.7 - abs(y - gy) * 0.5;
    if (v > best) {
      best = v;
      to = i;
    }
  }
  if (to < 0) {                                        // nothing is in reach: head for the nearest edge anyway
    let gap = 1e9;
    for (let i = 0; i < tops.length; i++) {
      const s = tops[i], d = (h.x < s.x0 ? s.x0 - h.x : h.x > s.x1 ? h.x - s.x1 : 0) + Math.max(0, topY(s, w.time) - h.y) * 0.6;
      if (d < gap) {
        gap = d;
        to = i;
      }
    }
  }
  const s = tops[to], y = topY(s, w.time), out = h.x < s.x0 + 0.3 ? 1 : h.x > s.x1 - 0.3 ? -1 : 0;
  const tx = out ? (out > 0 ? s.x0 + 1.2 : s.x1 - 1.2) : clamp(gx, s.x0 + 0.8, s.x1 - 0.8), dx = tx - h.x;
  let bits = abs(dx) > 0.4 ? towards(dx) : 0;
  const free = lands(w, h, s, h.y, h.vy, 0), high = h.y + (Math.max(h.vy, 0) * Math.max(h.vy, 0)) / (2 * g);
  const pit = tops.every(o => h.x < o.x0 || h.x > o.x1 || topY(o, w.time) > h.y + 0.5);
  if (h.vy > 1) bits |= h.prev & IN.JUMP && (high < y + 6 || out) ? IN.JUMP : 0;
  const short = high < y + 0.2 && gy > h.y + 1;
  if (h.vy < 3 && ((out && free < 0) || short) && (pit || short)) {
    const late = !pit || h.vy < -9 || h.y < y - 1 || lands(w, h, s, h.y - 0.6, h.vy - 3, h.jumps) < 0.6;
    if (h.jumps > 0) {
      if (late && fresh(h, IN.JUMP)) bits |= IN.JUMP;
    } else if (pit && !h.adash && h.dash <= 0 && fresh(h, IN.DASH) && (h.y < y - 0.5 || -free < 5.5)) {
      bits |= IN.DASH | (h.y < y + 0.6 ? IN.UP : 0);
    }
  }
  return bits;
}

/** Whether there is anything solid or a platform under (x, y) within `deep` units. */
export function groundBelow(w, x, y, deep = 40) {
  const tops = surfaces(stageOf(w.map));
  for (let i = 0; i < tops.length; i++) {
    const s = tops[i], top = topY(s, w.time);
    if (x > s.x0 && x < s.x1 && top <= y + 0.2 && top > y - deep) return true;
  }
  return false;
}

/** How far the hero is from the nearest drop on the surface it stands on, in the direction dir. */
export function edgeAhead(w, h, dir) {
  const at = standing(w, h);
  if (at < 0) return 0;
  const s = surfaces(stageOf(w.map))[at];
  return dir > 0 ? s.x1 - h.x : h.x - s.x0;
}
