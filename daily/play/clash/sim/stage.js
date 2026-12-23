// The stage as the simulation sees it: solid blocks, one-way platforms and lifts, built once per map from data.js.
import { MAPS } from '../data.js';
import { sin, TAU } from './math.js';

const cache = {};

export function stageOf(key) {
  let s = cache[key];
  if (!s) {
    const m = MAPS[key];
    s = cache[key] = {
      key, mode: m.mode, map: m, l: m.bounds.l, r: m.bounds.r, b: m.bounds.b, t: m.bounds.t, gravity: m.gravity || 1,
      solids: m.blocks.map(b => ({ x0: b.x0, x1: b.x1, y: b.y, b: b.y - b.depth })),
      plats: [...m.plats, ...m.lifts].map(p => ({ x0: p.x0, x1: p.x1, y: p.y, dy: p.dy || 0, period: p.period || 8, phase: p.phase || 0 })),
    };
  }
  return s;
}

/** Where a platform is at `time` (lifts move up and down as a sine wave). */
export const liftY = (p, time) => (p.dy ? p.y + p.dy * sin(TAU * (time / (p.period || 8) + (p.phase || 0))) : p.y);

/** The highest surface at x that is at or below y, or -1000 over a pit. `solid` leaves platforms out. */
export function floorAt(stage, x, y, time, pad = 0, solid = false) {
  let top = -1000;
  for (const b of stage.solids) if (x >= b.x0 - pad && x <= b.x1 + pad && b.y <= y + 0.1 && b.y > top) top = b.y;
  if (solid) return top;
  for (const p of stage.plats) {
    if (x < p.x0 - pad || x > p.x1 + pad) continue;
    const py = liftY(p, time);
    if (py <= y + 0.1 && py > top) top = py;
  }
  return top;
}

/** Whether solid ground (not a platform) lies under x: agents walk there and hover elsewhere. */
export function solidAt(stage, x) {
  for (const b of stage.solids) if (x >= b.x0 && x <= b.x1) return true;
  return false;
}
