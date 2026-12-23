// The feel of the game in numbers: movement, basic attacks, shots, ability blows, agents, structures. Attack times are in frames
// (60 a second); everything else is in seconds and units.

export const M = {
  gravity: 68, rise: 3.2,              // rise: extra gravity while going up with the jump button released, so a tap is a short hop
  jump: 28.2, jump2: 25.4, fall: 27, fast: 42,
  acc: 100, turn: 165, stop: 90,       // on the ground
  airAcc: 62, airStop: 9, airOver: 26, // airOver: how fast speed above your maximum bleeds off
  coyote: 6 / 60, jumpBuf: 7 / 60, actBuf: 6 / 60, castBuf: 8 / 60, drop: 0.2, dropWait: 4 / 60,
  dashTime: 0.2, dashSpeed: 26, dashInv: 0.18, dashCd: 1.1, spotTime: 0.28, spotInv: 0.24, perfect: 6 / 60, perfectUlt: 8,
  ledgeX: 1.15, ledgeInv: 0.7, ledgeHold: 2.6, ledgeUp: 0.26, regrab: 0.35,
  smashHold: 0.22, charge: 0.8, chargeMin: 0.1, chargeMax: 1.15,
  launchG: 0.55, launchDrag: 0.6, drift: 13, tumbleAt: 13, di: 15, bounce: 0.5,
  steepAt: 60, steep: 0.6,             // past 60% every point counts for more in a launch: strings when fresh, knockouts when hurt
  stunBase: 0.12, stunPer: 0.0118,     // hitstun = base + per * launch speed
  respawnInv: 1.2, slowTime: 1 / 3, creditTime: 7,
};

// on..off: active frames; end: total; next: when a jab can chain; land: landing lag. The hit box sits at (x, y) from the feet,
// mirrored by facing, hw and hh half its size. ang is degrees above straight ahead; stun fixes the hitstun in seconds.
export const MOVES = {
  jab1: { on: 4, off: 7, end: 17, next: 9, lunge: 5, stun: 0.28, dmg: 3.6, base: 6, grow: 0.01, ang: 22,
    x: 1.2, y: 1.15, hw: 1.05, hh: 0.65 },
  jab2: { on: 4, off: 7, end: 18, next: 10, lunge: 6, stun: 0.3, dmg: 3.8, base: 6.5, grow: 0.01, ang: 22,
    x: 1.25, y: 1.15, hw: 1.1, hh: 0.65 },
  jab3: { on: 6, off: 10, end: 28, next: 99, lunge: 7, dmg: 6.6, base: 13, grow: 0.31, ang: 42, x: 1.4, y: 1.15, hw: 1.25, hh: 0.8 },
  up: { on: 5, off: 11, end: 25, next: 99, lunge: 1, dmg: 6.8, base: 17, grow: 0.19, ang: 86, x: 0.45, y: 2.2, hw: 1.35, hh: 1.35 },
  low: { on: 5, off: 9, end: 21, next: 99, lunge: 4, dmg: 5.4, base: 10.5, grow: 0.08, ang: 66, x: 1.25, y: 0.4, hw: 1.35, hh: 0.5 },
  fair: { on: 5, off: 10, end: 24, next: 99, land: 5, dmg: 6.8, base: 10, grow: 0.31, ang: 44, x: 1.15, y: 1.0, hw: 1.15, hh: 0.85 },
  uair: { on: 4, off: 9, end: 22, next: 99, land: 4, dmg: 6.2, base: 12, grow: 0.23, ang: 84, x: 0.1, y: 2.35, hw: 1.35, hh: 0.9 },
  dair: { on: 8, off: 15, end: 31, next: 99, land: 9, spike: true, dmg: 8.6, base: 13, grow: 0.17, ang: -82,
    x: 0.1, y: -0.3, hw: 0.95, hh: 0.9 },
  smash: { on: 7, off: 11, end: 33, next: 99, lunge: 9, dmg: 13, base: 18, grow: 0.33, ang: 45, x: 1.55, y: 1.1, hw: 1.4, hh: 0.95 },
};
// Heroes with a shot fire it instead of the three jabs: on is the frame it leaves.
export const SHOT_MOVE = {
  jab1: { on: 4, end: 17, next: 12, lunge: 0 },
  jab2: { on: 4, end: 17, next: 12, lunge: 0 },
  jab3: { on: 7, end: 27, next: 99, lunge: 0 },
};
// A charged attack aimed up or down
export const SMASH_UP = { ang: 82, x: 0.3, y: 2.6, hw: 1.5, hh: 1.45 };
export const SMASH_LOW = { ang: 24, x: 1.5, y: 0.5, hw: 1.6, hh: 0.6 };

// How each hero handles: tempo stretches every attack's frames, kind is the spark its blows make, shot replaces the jab.
export const FEEL = {
  overtime: { tempo: 1.1, kind: 'blunt' },
  fork: { tempo: 0.95, kind: 'slash', shot: 'token' },
  lace: { tempo: 0.85, kind: 'slash' },
  docket: { tempo: 1.12, kind: 'stamp' },
  divi: { tempo: 1, kind: 'coin', shot: 'coin' },
  helia: { tempo: 1.02, kind: 'heat', shot: 'pulse' },
  placebo: { tempo: 1, kind: 'bio' },
  clickbait: { tempo: 0.92, kind: 'loud' },
};

// A small edge or handicap for each hero in each mode: it hits this much harder and takes this much less. A brawl has no lane, towers or
// allies, so some kits need a hand there and others need holding back. Found by playing thousands of bot matches (balance.mjs).
export const EVEN = {
  war: { overtime: 0.93, fork: 1.08, lace: 1.038, docket: 1.105, divi: 1.018, helia: 1.082, placebo: 0.96, clickbait: 0.832 },
  brawl: { overtime: 0.905, fork: 0.965, lace: 1.045, docket: 1.066, divi: 1.05, helia: 0.985, placebo: 0.862, clickbait: 1.145 },
};

// Everything that flies: v speed, life, r radius, g gravity; the rest is the hit it makes (shot: true, so its owner isn't frozen by it).
// soft: a nudge, not a blow. ghost: flies through walls. pierce: carries on through whoever it hits. burst: goes off (abilities.js) where
// it lands. own: abilities.js decides what a hit does. steer: abilities.js steers it. solid ones break on the ground.
export const SHOTS = {
  token: { v: 30, life: 0.44, r: 0.34, g: 0, dmg: 2.1, base: 4.5, grow: 0.015, ang: 18, stun: 0.16, kind: 'shot', shot: true },
  coin: { v: 25, life: 0.52, r: 0.4, g: 9, dmg: 2.7, base: 5, grow: 0.015, ang: 25, stun: 0.17, kind: 'coin', shot: true },
  pulse: { v: 27, life: 0.5, r: 0.42, g: 0, dmg: 2.6, base: 5, grow: 0.015, ang: 18, stun: 0.16, kind: 'heat', shot: true },
  bolt: { v: 24, life: 1.4, r: 0.4, g: 0, dmg: 7, base: 9, grow: 0.03, ang: 40, stun: 0.2, kind: 'shot', shot: true },
  spark: { v: 17, life: 0.75, r: 0.3, g: 0, dmg: 1.6, base: 0, grow: 0, ang: 0, soft: true, kind: 'shot', shot: true },
  orb: { v: 25, life: 7, r: 0.8, g: 0, dmg: 4.8, base: 10, grow: 0.05, ang: 48, kind: 'slash', shot: true,
    ghost: true, pierce: true, steer: true },
  cursor: { v: 33, life: 0.5, r: 0.5, g: 0, dmg: 5, base: 6, grow: 0.02, ang: 24, stun: 0.34, kind: 'psi', shot: true, pierce: true },
  tape: { v: 36, life: 0.38, r: 0.65, g: 0, dmg: 5, base: 0, grow: 0, ang: 0, stun: 0.3, kind: 'stamp', shot: true, own: true },
  bag: { v: 14, life: 2.5, r: 0.55, g: 34, dmg: 9, base: 13, grow: 0.05, ang: 62, kind: 'coin', shot: true, burst: true },
  vial: { v: 14, life: 2.5, r: 0.45, g: 34, dmg: 4, base: 7, grow: 0.02, ang: 60, stun: 0.2, kind: 'bio', shot: true, burst: true },
  post: { v: 16, life: 1.15, r: 0.7, g: 0, dmg: 6, base: 0, grow: 0, ang: 0, kind: 'loud', shot: true, own: true, steer: true },
  robot: { v: 30, life: 3, r: 0.9, g: 26, dmg: 5.2, base: 14, grow: 0.09, ang: 72, kind: 'blunt', shot: true, burst: true, ult: true },
  flare: { v: 6, life: 1.8, r: 0.45, g: 22, dmg: 4, base: 8, grow: 0.04, ang: 60, stun: 0.24, kind: 'heat', shot: true },
  satshot: { v: 27, life: 0.7, r: 0.35, g: 0, dmg: 3.2, base: 4.5, grow: 0.015, ang: 25, stun: 0.14, kind: 'heat', shot: true },
};
// The third shot in a string hits harder and knocks back
export const SHOT3 = { dmg: 1.7, base: 11, grow: 0.17, ang: 38 };

// The blows of abilities, summons, zones and the boss
export const BLOWS = {
  shift: { dmg: 12, base: 18, grow: 0.12, ang: 38, kind: 'blunt' },
  pound: { dmg: 10, base: 19, grow: 0.05, ang: 86, kind: 'blunt' },
  drop: { dmg: 6, base: 14, grow: 0.05, ang: 62, kind: 'blunt' },
  slash: { dmg: 9, base: 15, grow: 0.11, ang: 46, kind: 'slash' },
  link: { dmg: 3, base: 5, grow: 0, ang: 60, stun: 0.2, kind: 'psi' },
  stamp: { dmg: 9, base: 12, grow: 0.06, ang: 34, kind: 'stamp' },
  ore: { dmg: 8, base: 20, grow: 0.07, ang: 80, kind: 'blunt' },
  erupt: { dmg: 12, base: 19, grow: 0.12, ang: 58, kind: 'blunt' },
  heat: { dmg: 9, base: 19, grow: 0.09, ang: 28, kind: 'heat' },
  stampede: { dmg: 15, base: 24, grow: 0.17, ang: 50, kind: 'slash', ult: true },
  beam: { dmg: 9, base: 18, grow: 0.13, ang: 72, kind: 'heat', ult: true },
  decoy: { dmg: 12, base: 14, grow: 0.12, ang: 55, kind: 'loud' },
  worker: { dmg: 1.8, base: 9, grow: 0.04, ang: 42, kind: 'blunt' },
  copy: { dmg: 3, base: 7, grow: 0.04, ang: 40, kind: 'slash' },
  gaze: { dmg: 14, base: 21, grow: 0.09, ang: 60, kind: 'heat' },
  last: { dmg: 16, base: 20, grow: 0.16, ang: 50, kind: 'heat' },
};

// The waves. sight: how far they notice an agent; soft: how easily a blow pushes them; pay: times RULES.war.lastHit
export const AGENTS = {
  runner: { hp: 27, dmg: 5, every: 0.8, range: 1.5, sight: 7, speed: 5.6, w: 0.9, h: 1.05, soft: 1.3, pay: 1 },
  shooter: { hp: 19, dmg: 5, every: 1.25, range: 7.5, sight: 9, speed: 5.2, w: 0.9, h: 1.1, soft: 1.6, pay: 1 },
  heavy: { hp: 95, dmg: 15, every: 1.35, range: 2, sight: 7, speed: 4.4, w: 1.6, h: 2, soft: 3, pay: 2 },
  worker: { hp: 70, dmg: 12, every: 1, range: 1.7, sight: 13, speed: 9.5, w: 1.1, h: 1.6, soft: 2, pay: 1, life: 12, summon: true },
  copy: { hp: 42, dmg: 6, every: 0.62, range: 7, sight: 14, speed: 10, w: 0.9, h: 1.8, soft: 1.6, pay: 1, life: 9, summon: true },
  decoy: { hp: 1, dmg: 0, every: 9, range: 0, sight: 0, speed: 8.5, w: 1, h: 1.9, soft: 1, pay: 0, life: 3.4, summon: true },
  sat: { hp: 34, dmg: 5, every: 0.62, range: 14, sight: 14, speed: 7, w: 1.1, h: 0.8, soft: 2, pay: 1, life: 6, summon: true },
};
export const TO_AGENTS = 1.7;          // what a hero's basic attacks do to agents, times their damage
export const BRAWL_HELP = 0.65;        // how hard helpers that fight by themselves hit in a brawl, where someone is always in their reach

export const STRUCTS = {
  towerRange: 11.5, towerEvery: 1.15, towerDmg: 15, ramp: 0.22, rampMax: 2.1,   // towerDmg is to agents; heroes take SHOTS.bolt
  allyRange: 10, alone: 0.35, aloneCore: 0.65,   // a hero's blows count for this much with no allied agent near the target
  wear: 0.5, wearTime: 270,            // what's built wears faster and faster: damage counts for wear + (time / wearTime) squared
  hero: 1.75,                          // hero damage to structures, before the age's power
  size: { core: [2.6, 6], tower: [1.6, 6.5], pad: [1.7, 2.8], wonder: [2.6, 6.5] },   // half width, height
};

export const BOSS = {
  hp: 110, perHero: 31, grow: 1 / 280, // grow: how much more it can take for every second into the match (heroes hit harder by then)
  stay: 60, claim: 0.7, march: 45, speed: 4.6, every: 3, charge: 0.95, gaze: 0.45, width: 1.1, range: 24, toAgents: 90, toStructs: 105,
};
