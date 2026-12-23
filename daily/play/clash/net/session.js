// A match on this device: a fixed 60 steps a second whatever the screen does, and smooth positions to draw in between.
import { createWorld, step } from '../sim/index.js';
import { DT } from '../sim/math.js';

const MAX_STEPS = 8;
const SNAP = 4;                                        // anything that moves further than this in a tick has teleported
const MAX_EVENTS = 400;                                // if nobody reads them, the oldest go

/** Draw positions a fraction `a` of the way from the last tick to this one. */
export function blend(w, a) {
  for (let i = 0; i < w.heroes.length; i++) mix(w.heroes[i], a);
  for (let i = 0; i < w.agents.length; i++) mix(w.agents[i], a);
  for (let i = 0; i < w.shots.length; i++) mix(w.shots[i], a);
  for (let i = 0; i < w.zones.length; i++) mix(w.zones[i], a);
  if (w.boss) mix(w.boss, a);
}
function mix(o, a) {
  const dx = o.x - o.px, dy = o.y - o.py;
  if (dx > SNAP || dx < -SNAP || dy > SNAP || dy < -SNAP) a = 1;
  o.rx = o.px + dx * a;
  o.ry = o.py + dy * a;
}

export function trim(events) {
  if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
}

export class LocalSession {
  constructor(opts) {
    this.kind = 'local';
    this.world = createWorld(opts);
    this.events = this.world.events;
    this.locals = this.world.heroes.filter(h => !h.bot).map(h => h.slot);
    this.ping = 0;
    this.rate = 1;                                     // time runs this fast: the view may slow it for a moment (not online)
    this.held = new Int32Array(8);
    this.taps = new Int32Array(8);
    this.inputs = new Array(8).fill(undefined);
    this.paused = this.left = false;
    this.last = -1;
    this.acc = 0;
  }

  /** The latest buttons for a slot played here. A tap shorter than a tick still counts. */
  input(slot, bits) {
    if (!this.locals.includes(slot)) return;
    this.held[slot] = bits;
    this.taps[slot] |= bits;
  }

  /** The buttons to use for this tick. */
  take(slot) {
    const bits = this.held[slot] | this.taps[slot];
    this.taps[slot] = 0;
    return bits;
  }

  pause(on) {
    this.paused = !!on;
    this.last = -1;
  }

  /** Once a frame: run the steps that are due, then set rx and ry. */
  frame(now) {
    if (this.left) return;
    this.advance(now);
    blend(this.world, this.acc / DT);
    trim(this.events);
  }

  /** Run the steps that are due by `now` (milliseconds). */
  advance(now) {
    const gone = this.last < 0 ? 0 : Math.min(0.25, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (this.paused) return;
    this.acc += gone * this.rate;
    let n = 0;
    while (this.acc >= DT) {
      if (++n > MAX_STEPS) {                           // too slow to keep up: slow down rather than spiral
        this.acc = 0;
        break;
      }
      this.acc -= DT;
      this.tick();
    }
  }

  tick() {
    for (let i = 0; i < this.locals.length; i++) this.inputs[this.locals[i]] = this.take(this.locals[i]);
    step(this.world, this.inputs);
  }

  leave() {
    this.left = true;
  }
}

export const localSession = opts => new LocalSession(opts);

/** Calls `tick` sixty times a second from a worker, whose timers keep running when the tab is hidden. */
export class Ticker {
  constructor(tick) {
    this.worker = null;
    if (typeof Worker === 'undefined') return;
    try {
      this.worker = new Worker(new URL('./ticker.js', import.meta.url));
      this.worker.onmessage = tick;
      this.worker.onerror = () => this.stop();
    } catch {
      this.worker = null;                              // the page still runs, only slower when hidden
    }
  }
  stop() {
    if (this.worker) this.worker.terminate();
    this.worker = null;
  }
}
