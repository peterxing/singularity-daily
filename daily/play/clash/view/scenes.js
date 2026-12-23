// Posed worlds for the menus: the whole cast face to face on the Horizon platform for the title, and one hero on a turntable for the
// hero pick. They have the shape of a match, so the view draws them the way it draws one; nothing here is simulated.
import { MAPS } from '../data.js';
import { FEEL, MOVES } from '../sim/tune.js';
import { clamp, smooth } from './gl.js';

const DECK = 15;                                       // the Horizon's height on the Meridian Line
const YEARS = [2026.95, 2040.6], DRIFT = 40;           // seconds from the first year to the last

const actor = (id, hero, team, o = {}) => ({ id, slot: id, name: '', hero, skin: 0, team, bot: true, x: 0, y: DECK, vx: 0, vy: 0, rx: 0, ry: DECK, rz: 0, face: 1, w: 1, h: 1.9, ground: true,
  state: 'idle', act: null, actT: 0, actD: 0.5, aim: 0, pct: 0, stocks: 0, out: 0, inv: 0, hitstop: 0, cd: [0, 0, 0], cdMax: [1, 1, 1], ult: 0, dash: 0, jumps: 2, fx: 0, cards: [], draft: null,
  near: null, use: 0, roll: null, kos: 0, falls: 0, dmg: 0, combo: 0, ...o });
const world = (heroes, year) => ({ mode: 'war', war: true, map: 'meridian', seed: 1, tick: 0, time: 0, phase: 'menu', ready: 0, year, closing: 0, winner: null, reason: null, heroes,
  teams: [0, 1].map(id => ({ id, compute: 0, income: 0, age: 0, wonder: null, kos: 0 })), agents: [], shots: [], zones: [], tethers: [], structs: [], sites: [], crates: [], boss: null, timeline: [], mods: [] });

/** Moves that look good with nobody on the end of them, and how long each runs. */
const SHOW = {
  overtime: ['s2', 'jab3', 'up', 'smash'], fork: ['s2', 's3', 'jab3', 'ult'], lace: ['jab3', 'up', 'smash', 's1'], docket: ['s1', 'ult', 'jab3', 's2'],
  divi: ['s2', 'up', 's3', 'ult'], helia: ['jab3', 's1', 'ult'], placebo: ['smash', 'jab3', 'ult', 's1'], clickbait: ['jab3', 's1', 'ult', 'smash'],
};
const lengthOf = (hero, act) => (MOVES[act] ? MOVES[act].end * FEEL[hero].tempo / 60 * 1.15 : act === 'ult' ? 1.15 : 0.8);

/** Move one actor's act along; hops come down again. Returns true when it has just finished. */
function run(h, dt) {
  if (h.hop > 0 || h.vy) {
    h.vy -= 52 * dt;
    h.ry = h.y += h.vy * dt;
    h.hop = 0;
    h.ground = false;
    h.state = 'air';
    if (h.y <= DECK) {
      h.ry = h.y = DECK;
      h.vy = 0;
      h.ground = true;
      h.state = 'idle';
    }
    return h.ground;
  }
  if (!h.act) return false;
  h.actT += dt;
  if (h.actT < h.actD) return false;
  h.act = null;
  h.actT = 0;
  h.state = 'idle';
  return true;
}
function start(h, act, events) {
  if (act === 'hop') {
    h.vy = 14;
    h.hop = 1;
    events.push({ k: 'jump', id: h.id, n: 1 });
    return;
  }
  h.act = act;
  h.actT = 0;
  h.actD = lengthOf(h.hero, act);
  h.state = MOVES[act] ? 'attack' : 'cast';
  if (MOVES[act]) events.push({ k: 'swing', id: h.id, act });
}

// ---------------------------------------------------------------- the title
// Two sides across the platform, tall ones at the back. x, depth.
const PLACES = [
  ['docket', 0, -1.35, 0.5], ['lace', 0, -2.75, 1.15], ['helia', 0, -2.55, -1.5], ['placebo', 0, -4.15, 0.1],
  ['overtime', 1, 1.55, 0.55], ['divi', 1, 3.05, 1.15], ['fork', 1, 2.75, -1.4], ['clickbait', 1, 4.4, -0.1],
];

export class Parade {
  constructor() {
    this.world = world(PLACES.map(([key, team, x, z], i) => actor(i, key, team, { x, rx: x, rz: z, face: team ? -1 : 1 })), YEARS[0]);
    this.events = [];
    this.t = 0;
    this.next = 2.4;
    this.last = -1;
    this.still = false;                                // reduced motion: nobody leaps about and the year stays put
  }
  /** Somebody does something every few seconds, and the years drift out and back. */
  update(dt) {
    const w = this.world;
    this.t += dt;
    w.time += dt;
    w.tick++;
    if (this.posed) return;
    const k = (this.t / DRIFT) % 2, there = k < 1 ? k : 2 - k;
    w.year = this.still ? 2034.5 : YEARS[0] + (YEARS[1] - YEARS[0]) * (0.88 * there + 0.12 * smooth(0, 1, there));
    for (const h of w.heroes) run(h, dt);
    if (this.still || (this.next -= dt) > 0) return;
    this.next = 1.5 + Math.random() * 2.2;
    let i = Math.floor(Math.random() * 8);
    if (i === this.last) i = (i + 3) % 8;
    this.last = i;
    const h = w.heroes[i], list = SHOW[h.hero];
    if (!h.act && h.ground) start(h, Math.random() < 0.18 ? 'hop' : list[Math.floor(Math.random() * list.length)], this.events);
  }
  /** Where the camera stands for a box this shape. In a wide one the cast is to the right of the words; in a tall one it's between them. */
  shot(w, h) {
    const a = w / h;
    if (a < 0.85) return { x: 0, y: 16.3, z: 10.6 / (2 * Math.tan(13 * Math.PI / 180) * a), pitch: -3.4, yaw: 0, fov: 26 };
    const span = 11.6, frac = clamp(0.33 + a * 0.13, 0.5, 0.58), fov = 26, half = Math.tan(fov / 2 * Math.PI / 180) * a, z = span / frac / 2 / half;
    return { x: 0.12, y: 15.9, z, pitch: 3.4, yaw: Math.atan(half * (1 - frac) * 0.99) * 180 / Math.PI, fov };
  }

  /** For a poster: the two sides in a knot, some standing and some in mid-air, all held still. */
  gather(list = GROUP, year = 2039.4) {
    this.posed = true;
    this.world.year = year;
    for (const [key, x, y, z, act, k] of list) {
      const h = this.world.heroes.find(o => o.hero === key);
      Object.assign(h, { x, rx: x, y: DECK + y, ry: DECK + y, rz: z, ground: y < 0.05, vy: 0, act, actT: k, actD: 1, state: MOVES[act] ? 'attack' : 'cast' });
    }
  }
  /** Where to stand for it: the knot fills the right of the frame, and the left is clear for a title. */
  card(w, h) {
    const a = w / h, fov = 24, half = Math.tan(fov / 2 / DEG), tall = Math.max(5.95, 7.2 / a), z = tall / 2 / half, across = a > 1.2 ? 0.665 : 0.5;
    return { x: 0, y: DECK + 0.9, z, pitch: Math.atan((tall / 2 - 1.45) / z) * DEG, yaw: Math.atan((across - 0.5) * 2 * half * a) * DEG, fov };
  }
}
/** The poster's knot: who, x, height off the deck, depth, the move they're in and how far through it they are. */
const GROUP = [
  ['placebo', -2.4, 0, 0.3, 'jab3', 0.22], ['docket', -1.05, 0, 1, 'jab3', 0.22], ['overtime', 0.6, 0, 0.5, 'jab3', 0.22], ['divi', 2.05, 0, 1.2, 'up', 0.42],
  ['lace', -1.9, 2.1, 0, 'fair', 0.42], ['helia', -0.4, 2.15, -0.9, 'jab2', 0.42], ['clickbait', 1, 2.05, 0, 'fair', 0.42], ['fork', 2.35, 2.2, -0.4, 'fair', 0.22],
];

// ---------------------------------------------------------------- the hero pick
export class Turntable {
  constructor() {
    this.world = world([], 2033);
    this.events = [];
    this.pan = 30;
    this.kick = 0;
    this.spin = 15;                                    // degrees a second
  }
  /** Put a hero on the turntable. A new one drops in and shows off; the same one in new colours just changes. */
  show(hero, skin = 0, team = 0) {
    const was = this.world.heroes[0];
    if (was && was.hero === hero && was.skin === skin && was.team === team) return;
    const fresh = !was || was.hero !== hero, h = actor(0, hero, team, { skin });
    this.world.heroes = [h];
    if (!fresh) {
      Object.assign(h, { act: was.act, actT: was.actT, actD: was.actD, state: was.state });
      return;
    }
    this.pan = 24;
    this.kick = 0.16;
    h.y = h.ry = DECK + 1.1;
    h.vy = -9;
    this.events.push({ k: 'land', id: 0, speed: 24 });
  }
  /** They've been chosen: a proper move. */
  react() {
    const h = this.world.heroes[0];
    if (h && !h.act) start(h, SHOW[h.hero][0], this.events);
  }
  update(dt) {
    const w = this.world, h = w.heroes[0];
    w.time += dt;
    w.tick++;
    if (!h) return;
    run(h, dt);
    if (this.kick > 0 && (this.kick -= dt) <= 0 && !h.act) start(h, SHOW[h.hero][0], this.events);
    this.pan += this.spin * dt * (h.act ? 0.25 : 1);
    if (this.pan > 180) this.pan -= 360;
    // linger where the face can be seen, and hurry round the back
    const away = Math.abs(this.pan - 20) > 75 ? 5 : 1;
    this.pan += this.spin * dt * (away - 1);
    h.pan = this.pan;
  }
  /** The hero fills the space the page leaves them: the left of a wide box, or the top of a tall one. */
  shot(w, h, shape = 'wide') {
    const a = w / h, fov = 24, t = Math.tan(fov / 2 / DEG), [across, down, tall] = FRAME[shape];
    return { x: 0, y: 15.75, z: 2.5 / tall / 2 / t, pitch: -Math.atan((0.5 - down) * 2 * t) * DEG + (shape === 'tall' ? 0.5 : 1.4), yaw: -Math.atan((0.5 - across) * 2 * t * a) * DEG, fov, rate: 5 };
  }
}
const DEG = 180 / Math.PI;
/** Where the hero stands in each shape of box: across and down from the top left, and how much of the height they take. */
const FRAME = { wide: [0.265, 0.42, 0.6], low: [0.23, 0.42, 0.6], tall: [0.34, 0.155, 0.235], alone: [0.5, 0.5, 0.72], 'right-wide': [0.735, 0.36, 0.56], 'right-low': [0.79, 0.31, 0.46], 'right-tall': [0.5, 0.36, 0.2] };

/** The winners at the end of a match: where to look. */
export function cheer(w, locals) {
  const won = w.heroes.filter(h => h.out <= 0 && (w.war ? h.team === w.winner : h.id === w.winner));
  if (!won.length) return null;
  const mine = won.find(h => locals.includes(h.slot)) || won[0], b = MAPS[w.map].bounds;
  return { x: clamp(mine.rx, b.l + 8, b.r - 8), y: mine.ry + 1.1, w: 15, rate: 3 };
}
