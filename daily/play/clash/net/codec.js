// What goes over the wire, in as few bytes as it takes. Everything read here may come from a stranger: reads never run past the end,
// every list has a limit, every index is checked, and anything that doesn't add up makes the whole message null.
import { CARDS, EVENTS, USED_FIDS } from '../data.js';
import { SHOTS } from '../sim/tune.js';
import { ST_N } from '../sim/world.js';

export const PROTO = 4;                                // both sides must match
export const MSG = { INPUT: 1, SNAP: 2, PING: 3, PONG: 4 };
export const HISTORY = 12;                             // inputs per packet: a lost packet costs nothing unless a dozen go in a row

const STATES = ['idle', 'run', 'air', 'dash', 'attack', 'charge', 'cast', 'hit', 'tumble', 'stun', 'ledge', 'out', 'win'];
const ACTS = [null, 'jab1', 'jab2', 'jab3', 'up', 'low', 'fair', 'uair', 'dair', 'smash', 's1', 's2', 's3', 'ult'];
const AGENTS = ['runner', 'shooter', 'heavy', 'worker', 'copy', 'decoy', 'sat'];
const WALKS = ['walk', 'hover', 'fight', 'idle', 'hit'];
const DEEDS = [null, 'hit', 'shoot', 'drop'];
const SHOT = Object.keys(SHOTS);
const ZONES = ['dome', 'cloud', 'wall', 'beam', 'stampede', 'heat', 'slow', 'freeze', 'golden', 'blast'];
const BUILDS = [null, 'datacenter', 'foundry', 'firewall', 'wonder'];
const PHASES = ['ready', 'play', 'over'];
const REASONS = [null, 'core', 'wonder', 'closing', 'stocks', 'time'];
const EDGES = ['l', 'r', 't', 'b'];
const KINDS = ['blunt', 'slash', 'shot', 'heat', 'stamp', 'coin', 'bio', 'psi', 'loud'];
const TARGETS = ['hero', 'agent', 'struct', 'boss'];
const WHATS = [
  'core', 'tower', 'datacenter', 'foundry', 'firewall', 'wonder', 'arrive', 'claim', 'leave', 'down', 'start', 'done', 'broken',
];
const EYES = ['arrive', 'watch', 'charge', 'gaze', 'march', 'leave'];
const NEARS = ['core', 'pad', 'site', 'wonder'];
const TALLY = ['next', 'yes', 'no'];
const MODS = ['fastcd', 'brownout', 'election', 'pause', 'boom', 'longwait', 'outbreak'];
const CARD_FIDS = CARDS.map(c => c.fid);

const POS = 200;                                       // positions in half centimetres
const clip = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

// ---------------------------------------------------------------- bytes
export class Writer {
  constructor(size = 4096) {
    this.buf = new ArrayBuffer(size);
    this.v = new DataView(this.buf);
    this.b = new Uint8Array(this.buf);
    this.n = 0;
  }
  reset() {
    this.n = 0;
    return this;
  }
  room(k) {
    return this.n + k <= this.b.length;
  }
  u8(x) {
    if (this.room(1)) this.v.setUint8(this.n, x);
    this.n++;
  }
  i8(x) {
    this.u8(x & 255);
  }
  u16(x) {
    if (this.room(2)) this.v.setUint16(this.n, x, true);
    this.n += 2;
  }
  u32(x) {
    if (this.room(4)) this.v.setUint32(this.n, x >>> 0, true);
    this.n += 4;
  }
  f32(x) {
    if (this.room(4)) this.v.setFloat32(this.n, x, true);
    this.n += 4;
  }
  pos(x) {
    this.u16(Math.round(clip(x, -163, 163) * POS) & 65535);
  }
  unit(x) {
    this.u8(Math.round(clip(x, 0, 1) * 255));
  }
  /** Seconds, to a twentieth, up to 12.7. */
  secs(x) {
    this.u8(Math.ceil(clip(x, 0, 12.7) * 20));
  }
  ticks(x) {
    this.u8(Math.round(clip(x * 60, 0, 255)));
  }
  vel(x) {
    this.i8(Math.round(clip(x * 1.6, -127, 127)));
  }
  bytes(src, len) {
    if (this.room(len)) this.b.set(src.subarray(0, len), this.n);
    this.n += len;
  }
  /** What has been written, as its own copy; null if it didn't fit. */
  done() {
    return this.n <= this.b.length ? this.buf.slice(0, this.n) : null;
  }
}

export class Reader {
  constructor(buf) {
    this.v = buf instanceof ArrayBuffer ? new DataView(buf) : new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    this.n = 0;
    this.bad = false;
  }
  need(k) {
    if (this.n + k <= this.v.byteLength) return true;
    this.bad = true;
    this.n = this.v.byteLength;
    return false;
  }
  get left() {
    return this.v.byteLength - this.n;
  }
  u8() {
    return this.need(1) ? this.v.getUint8(this.n++) : 0;
  }
  i8() {
    return (this.u8() << 24) >> 24;
  }
  u16() {
    if (!this.need(2)) return 0;
    this.n += 2;
    return this.v.getUint16(this.n - 2, true);
  }
  u32() {
    if (!this.need(4)) return 0;
    this.n += 4;
    return this.v.getUint32(this.n - 4, true);
  }
  f32() {
    if (!this.need(4)) return 0;
    this.n += 4;
    const x = this.v.getFloat32(this.n - 4, true);
    if (x > -1e6 && x < 1e6) return x;
    this.bad = true;                                   // also catches NaN
    return 0;
  }
  pos() {
    return ((this.u16() << 16) >> 16) / POS;
  }
  unit() {
    return this.u8() / 255;
  }
  secs() {
    return this.u8() / 20;
  }
  ticks() {
    return this.u8() / 60;
  }
  vel() {
    return this.i8() / 1.6;
  }
  /** One of a list, by index. */
  of(list, i = this.u8()) {
    if (i < list.length) return list[i];
    this.bad = true;
    return list[0];
  }
  /** A count that must not exceed `most`. */
  count(most) {
    const n = this.u8();
    if (n <= most) return n;
    this.bad = true;
    return 0;
  }
}
const at = (list, x) => Math.max(0, list.indexOf(x));

// ---------------------------------------------------------------- events
const T = {
  pos: [(w, x) => w.pos(x), r => r.pos()],
  u8: [(w, x) => w.u8(clip(Math.round(x), 0, 255)), r => r.u8()],
  u16: [(w, x) => w.u16(clip(Math.round(x), 0, 65535)), r => r.u16()],
  i8: [(w, x) => w.i8(x ?? -1), r => r.i8()],
  half: [(w, x) => w.u8(clip(Math.round(x * 2), 0, 255)), r => r.u8() / 2],
  unit: [(w, x) => w.unit(x), r => r.unit()],
  ang: [(w, x) => w.u8(Math.round((((x % 6.2831853) + 6.2831853) % 6.2831853) * 40.58)), r => r.u8() / 40.58],
  yes: [(w, x) => w.u8(x ? 1 : 0), r => r.u8() === 1],
  fid: [(w, x) => w.u8(at(USED_FIDS, x)), r => r.of(USED_FIDS)],
  who: [(w, x) => w.u8(x.reduce((m, id) => m | 1 << id, 0)), r => {   // hero ids in rising order, as bits
    const m = r.u8(), ids = [];
    for (let i = 0; i < 8; i++) if (m & (1 << i)) ids.push(i);
    return ids;
  }],
  sums: [(w, x) => {
    w.u8(x.length);
    for (const n of x) w.u8(clip(n, 0, 255));
  }, r => {
    const out = [];
    for (let n = r.count(8); n > 0; n--) out.push(r.u8());
    return out;
  }],
};
const one = list => [(w, x) => w.u8(at(list, x)), r => r.of(list)];
const EV = {
  hit: { x: T.pos, y: T.pos, dmg: T.half, power: T.unit, ang: T.ang, by: T.i8, to: T.u16, kind: one(KINDS), on: one(TARGETS) },
  launch: { id: T.u8, speed: T.u8, ang: T.ang },
  block: { x: T.pos, y: T.pos, id: T.i8 },
  ko: { id: T.u8, by: T.i8, x: T.pos, y: T.pos, edge: one(EDGES) },
  cast: { id: T.u8, slot: T.u8, yes: T.yes },
  roll: { id: T.u8, fid: T.fid, yes: T.yes },
  jump: { id: T.u8, n: T.u8 },
  land: { id: T.u8, speed: T.u8 },
  dodge: { id: T.u8, perfect: T.yes },
  ledge: { id: T.u8 },
  swing: { id: T.u8, act: one(ACTS) },
  shot: { type: one(SHOT), x: T.pos, y: T.pos },
  boom: { x: T.pos, y: T.pos, r: T.half, kind: one(KINDS) },
  spawn: { id: T.u8 },
  agentdown: { x: T.pos, y: T.pos, team: T.u8, type: one(AGENTS), by: T.i8 },
  age: { team: T.u8, age: T.u8, by: T.i8 },
  draft: { id: T.u8 },
  card: { id: T.u8, fid: T.fid },
  build: { team: T.u8, struct: T.u8, what: one(WHATS) },
  built: { team: T.u8, struct: T.u8, what: one(WHATS) },
  destroy: { team: T.u8, struct: T.u8, what: one(WHATS) },
  site: { id: T.u8, team: T.i8 },
  world: { i: T.u8, fid: T.fid, yes: T.yes, right: T.who, pay: T.sums },
  call: { id: T.u8, yes: T.yes },
  boss: { what: one(WHATS), team: T.i8 },
  wonder: { team: T.u8, what: one(WHATS) },
  pay: { team: T.u8, n: T.u16, x: T.pos, y: T.pos },
  ready: { n: T.u8 },
  closing: {},
  ping: { id: T.u8 },
  over: { winner: T.i8, reason: one(REASONS) },
};
const EV_KEYS = Object.keys(EV), EV_FIELDS = EV_KEYS.map(k => Object.entries(EV[k]));
/** Events that index world.heroes, structs, sites or EVENTS must stay in range. */
const LIMIT = { id: 8, by: 8, struct: 16, slot: 4, team: 8, i: EVENTS.length };

export function writeEvent(w, e) {
  const k = EV_KEYS.indexOf(e.k);
  if (k < 0) return false;
  w.u8(k);
  for (const [f, t] of EV_FIELDS[k]) t[0](w, e[f]);
  return true;
}
export function readEvent(r) {
  const k = r.u8();
  if (k >= EV_KEYS.length) {
    r.bad = true;
    return null;
  }
  const e = { k: EV_KEYS[k] };
  for (const [f, t] of EV_FIELDS[k]) {
    e[f] = t[1](r);
    if (LIMIT[f] && e[f] >= LIMIT[f]) r.bad = true;
  }
  if (e.k === 'over' && e.winner < 0) e.winner = null;
  if (e.k === 'world' && e.right.length !== e.pay.length) r.bad = true;
  return r.bad ? null : e;
}

// ---------------------------------------------------------------- inputs, client to host
/** seq: the newest input's number. bits: a ring of the last inputs, indexed by seq & 63. view: the host tick its screen was showing. */
export function writeInput(w, seq, bits, count, view, seen, events) {
  w.reset();
  w.u8(MSG.INPUT);
  w.u32(seq);
  w.u32(view);
  w.u32(seen);
  w.u32(events);
  const n = Math.min(count, HISTORY);
  w.u8(n);
  for (let i = 0; i < n; i++) w.u16(bits[(seq - i) & 63]);
  for (let i = 0; i < n; i += 4) {                     // the two bits that don't fit in sixteen, four inputs to a byte
    let hi = 0;
    for (let k = i; k < Math.min(n, i + 4); k++) hi |= (bits[(seq - k) & 63] >> 16 & 3) << (k - i) * 2;
    w.u8(hi);
  }
  return w.done();
}
export function readInput(r, out) {
  out.seq = r.u32();
  out.view = r.u32();
  out.seen = r.u32();
  out.events = r.u32();
  out.n = r.count(HISTORY);
  for (let i = 0; i < out.n; i++) out.bits[i] = r.u16();
  for (let i = 0; i < out.n; i += 4) {
    const hi = r.u8();
    for (let k = i; k < Math.min(out.n, i + 4); k++) out.bits[k] |= (hi >> (k - i) * 2 & 3) << 16;
  }
  return !r.bad && r.left === 0 && out.n > 0;
}

export function writePing(w, type, stamp) {
  w.reset();
  w.u8(type);
  w.u32(stamp);
  return w.done();
}

// ---------------------------------------------------------------- the owner's hero in full, so its device can predict it exactly
const OWN = [
  'x', 'y', 'vx', 'vy', 'actT', 'actD', 'inv', 'hitstop', 'dash', 'jbuf', 'abuf', 'dbuf', 'sbuf', 'hold', 'coy', 'fastT', 'drop', 'dropT',
  'dashT', 'dashX', 'dashY', 'dashL', 'hit', 'lvx', 'lvy', 'lsp', 'lag', 'lx', 'ly', 'climb', 'regrab', 'chainT', 'nextT', 'chg',
  'cx', 'cy', 'ult',
];
const FLAGS = ['ground', 'held', 'jumping', 'fast', 'adash', 'safe', 'tum', 'ledgeInv', 'shoots', 'fired', 'landed', 'cyes'];
const N_OWN = OWN.length + 3 + ST_N;                   // the fields above, three cooldowns, the status clocks
const ownValue = (h, i) => (i < OWN.length ? h[OWN[i]] : i < OWN.length + 3 ? h.cd[i - OWN.length] : h.st[i - OWN.length - 3]);

export function writeOwn(w, h) {
  let lo = 0, hi = 0;
  for (let i = 0; i < N_OWN; i++) if (ownValue(h, i) !== 0) i < 32 ? (lo |= 1 << i) : (hi |= 1 << (i - 32));
  w.u32(lo);
  w.u32(hi);
  for (let i = 0; i < N_OWN; i++) if (i < 32 ? lo & (1 << i) : hi & (1 << (i - 32))) w.f32(ownValue(h, i));
  let f = 0;
  for (let i = 0; i < FLAGS.length; i++) if (h[FLAGS[i]]) f |= 1 << i;
  w.u16(f);
  w.u8(at(STATES, h.state) | at(ACTS, h.act) << 4);
  w.u16(h.prev & 65535);                               // calls (the bits above) never matter to movement
  w.u16(h.adir);
  w.i8(h.on);
  w.u8((h.face > 0 ? 1 : 0) | (h.jumps & 7) << 1 | (h.chain & 3) << 4 | (h.smashY + 1) << 6);
  w.u8((h.sslot & 3) | (h.cslot + 1) << 2 | (h.step & 3) << 5);
  w.u8((h.luck & 15) | (h.again & 7) << 4);
  w.u8(h.casts % 252);
  w.u8((h.src[6] + 1) | (h.src[16] + 1) << 4);         // who charmed or steers it
  // what only its owner needs to see
  const n = h.near, d = h.draft;
  w.u8((n ? 1 + at(NEARS, n.type) : 0) | (n && n.ok ? 8 : 0) | (d ? 16 : 0) | h.call << 5);
  if (n) {
    w.u8(n.id);
    w.u16(n.cost);
  }
  if (d) {
    for (let i = 0; i < 3; i++) w.u8(at(CARD_FIDS, d.opts[i]));
    w.secs(d.left);
  }
  w.unit(h.use);
}

export function readOwn(r, o) {
  const lo = r.u32(), hi = r.u32();
  for (let i = 0; i < N_OWN; i++) {
    const v = (i < 32 ? lo & (1 << i) : hi & (1 << (i - 32))) ? r.f32() : 0;
    if (i < OWN.length) o[OWN[i]] = v;
    else if (i < OWN.length + 3) o.cd[i - OWN.length] = v;
    else o.st[i - OWN.length - 3] = v;
  }
  const f = r.u16();
  for (let i = 0; i < FLAGS.length; i++) o[FLAGS[i]] = (f & (1 << i)) !== 0;
  const s = r.u8();
  o.state = r.of(STATES, s & 15);
  o.act = r.of(ACTS, s >> 4);
  o.prev = r.u16();
  o.adir = r.u16();
  o.on = r.i8();
  const a = r.u8(), b = r.u8(), c = r.u8();
  o.face = a & 1 ? 1 : -1;
  o.jumps = a >> 1 & 7;
  o.chain = a >> 4 & 3;
  o.smashY = (a >> 6) - 1;
  o.sslot = b & 3;
  o.cslot = (b >> 2 & 7) - 1;
  o.step = b >> 5 & 3;
  o.luck = c & 15;
  o.again = c >> 4 & 7;
  o.casts = r.u8();
  const src = r.u8();
  o.charmer = (src & 15) - 1;
  o.steerer = (src >> 4) - 1;
  const casting = o.act && o.act[0] === 's' && o.act.length === 2;
  if (o.cslot > 3 || (casting && o.cslot < 0) || o.on > 30 || o.on < -1 || o.charmer > 7 || o.steerer > 7) r.bad = true;
  const n = r.u8();
  o.nearType = n & 7 ? r.of(NEARS, (n & 7) - 1) : null;
  o.nearOk = (n & 8) !== 0;
  o.nearId = o.nearType ? r.u8() : 0;
  o.nearCost = o.nearType ? r.u16() : 0;
  o.draft = (n & 16) !== 0;
  o.call = n >> 5;
  if (o.call > 2) r.bad = true;
  if (o.draft) {
    for (let i = 0; i < 3; i++) o.opts[i] = r.of(CARD_FIDS);
    o.draftLeft = r.secs();
  }
  o.use = r.unit();
  return !r.bad;
}

// ---------------------------------------------------------------- snapshots, host to client
/** The part every client gets alike: everyone's fast state, then whichever slow sections `with` asks for. */
export function writeShared(w, world, agents, sections) {
  const { heroes, shots, zones, boss } = world;
  w.u8(heroes.length);
  for (let i = 0; i < heroes.length; i++) {
    const h = heroes[i], lift = h.ground && h.on >= 0;
    w.u8(at(STATES, h.state) | at(ACTS, h.act) << 4);
    w.u8((h.face > 0 ? 1 : 0) | (h.ground ? 2 : 0) | (h.aim + 1) << 2 | (h.bot ? 16 : 0) | (h.fx ? 32 : 0) | (lift ? 64 : 0)
      | (h.hitstop > 0 ? 128 : 0));
    w.pos(h.x);
    w.pos(h.y);
    w.vel(h.vx);
    w.vel(h.vy);
    w.u16(Math.round(h.pct * 10));
    w.ticks(h.actT);
    w.ticks(h.actD);
    w.secs(h.inv);
    w.u8(h.out > 100 ? 255 : Math.ceil(clip(h.out, 0, 25) * 10));
    w.unit(h.ult / 100);
    if (h.fx) w.u32(h.fx);
    if (lift) w.u8(h.on);
  }
  const n = agents ? Math.min(world.agents.length, 60) : 255;
  w.u8(n);
  for (let i = 0; i < n && agents; i++) {
    const a = world.agents[i];
    w.u16(a.id);
    w.u8(at(AGENTS, a.type) | (a.team & 7) << 3 | (a.face > 0 ? 64 : 0) | (a.owner >= 0 ? 128 : 0));
    w.u8(at(WALKS, a.state) | at(DEEDS, a.act) << 3 | Math.min(7, Math.round(a.actT * 15)) << 5);
    w.unit(a.hp / a.max);
    w.pos(a.x);
    w.pos(a.y);
    if (a.owner >= 0) w.u8(a.owner | Math.min(15, Math.ceil(a.life)) << 4);
  }
  const m = Math.min(shots.length, 50);
  w.u8(m);
  for (let i = 0; i < m; i++) {
    const s = shots[i];
    w.u16(s.id);
    w.u8(at(SHOT, s.type) | (s.team & 7) << 4 | (s.big ? 128 : 0));
    w.i8(s.owner);
    w.pos(s.x);
    w.pos(s.y);
    w.vel(s.vx);
    w.vel(s.vy);
    w.ticks(s.t);
  }
  const k = Math.min(zones.length, 16);
  w.u8(k);
  for (let i = 0; i < k; i++) {
    const z = zones[i];
    w.u16(z.id);
    w.u8(at(ZONES, z.type) | (z.dir > 0 ? 16 : 0) | (z.yes ? 32 : 0));
    w.i8(z.owner);
    w.i8(z.team);
    w.pos(z.x);
    w.pos(z.y);
    w.u8(clip(Math.round(z.r * 4), 0, 255));
    w.u8(clip(Math.round(z.w * 4), 0, 255));
    w.u8(clip(Math.round(z.h * 2.5), 0, 255));
    w.secs(z.t);
    w.secs(z.d);
  }
  w.u8(boss ? 1 : 0);
  if (boss) {
    w.u8(at(EYES, boss.state) | (boss.team + 1) << 4);
    w.pos(boss.x);
    w.pos(boss.y);
    w.pos(boss.tx);
    w.pos(boss.ty);
    w.u16(Math.max(0, Math.round(boss.hp)));
    w.u16(Math.round(boss.max));
    w.ticks(Math.min(boss.t, 4));
    w.secs(boss.left / 5);
  }
  w.u8(world.tethers.length);
  for (const t of world.tethers) {
    w.u8(t.a | t.b << 3 | (t.own ? 64 : 0));
    w.secs(t.left);
  }
  w.u8(sections);
  for (let i = 0; i < SECTIONS.length; i++) if (sections & (1 << i)) SECTIONS[i].write(w, world);
}

/** Things that change now and then. Each is sent for a few snapshots after it changes, and every second or so regardless. */
export const SECTIONS = [
  { // sides
    write(w, g) {
      for (const t of g.teams) {
        w.u16(clip(Math.floor(t.compute), 0, 65535));
        w.u8(clip(Math.round(t.income * 4), 0, 255));
        w.u8(t.age | (t.wonder ? 4 : 0) | (t.wonder && t.wonder.contested ? 8 : 0));
        w.u8(Math.min(t.kos, 255));
        w.u16(clip(Math.floor(t.earned), 0, 65535));
        if (t.wonder) {
          w.u8(t.wonder.struct);
          w.u16(Math.round(clip(t.wonder.left, 0, 600) * 60));
        }
      }
    },
    read(r, s) {
      for (const t of s.teams) {
        t.compute = r.u16();
        t.income = r.u8() / 4;
        const a = r.u8();
        t.age = a & 3;
        t.kos = r.u8();
        t.earned = r.u16();
        t.wonder = (a & 4) !== 0;
        t.contested = (a & 8) !== 0;
        t.struct = t.wonder ? r.count(15) : 0;
        t.left = t.wonder ? r.u16() / 60 : 0;
      }
    },
  },
  { // towers, Cores and pads
    write(w, g) {
      w.u8(g.structs.length);
      for (const s of g.structs) {
        w.u16(clip(Math.ceil(s.hp), 0, 65535));
        w.u16(clip(Math.round(s.max), 0, 65535));
        w.u8(at(BUILDS, s.build) | (s.team ? 8 : 0) | (s.off > 0 ? 16 : 0) | (s.conv > 0 ? 32 : 0));
        w.unit(s.up);
        if (s.off > 0) w.secs(s.off);
        if (s.conv > 0) w.secs(s.conv);
      }
    },
    read(r, s) {
      s.nStructs = r.count(16);
      for (let i = 0; i < s.nStructs; i++) {
        const o = s.structs[i];
        o.hp = r.u16();
        o.max = r.u16();
        const f = r.u8();
        o.build = r.of(BUILDS, f & 7);
        o.team = f & 8 ? 1 : 0;
        o.up = r.unit();
        o.off = f & 16 ? r.secs() : 0;
        o.conv = f & 32 ? r.secs() : 0;
      }
    },
  },
  { // sites and crates
    write(w, g) {
      w.u8(g.sites.length);
      for (const s of g.sites) {
        w.i8(Math.round(s.cap * 100));
        w.u8(s.team + 1 | (s.busy ? 4 : 0));
      }
      w.u8(g.crates.length);
      for (const c of g.crates) {
        w.u16(c.id);
        w.pos(c.x);
        w.pos(c.y);
        w.u8(at(CARD_FIDS, c.fid));
      }
    },
    read(r, s) {
      s.nSites = r.count(4);
      for (let i = 0; i < s.nSites; i++) {
        s.sites[i].cap = clip(r.i8() / 100, -1, 1);
        const f = r.u8();
        s.sites[i].team = Math.min(1, (f & 3) - 1);
        s.sites[i].busy = (f & 4) !== 0;
      }
      s.nCrates = r.count(6);
      for (let i = 0; i < s.nCrates; i++) {
        const c = s.crates[i];
        c.id = r.u16();
        c.x = r.pos();
        c.y = r.pos();
        c.fid = r.of(CARD_FIDS);
      }
    },
  },
  { // the timeline, what's in force, and how it ended
    write(w, g) {
      w.u8(g.timeline.length);
      for (let i = 0; i < g.timeline.length; i++) w.u8(at(TALLY, g.timeline[i].state));
      w.u8(g.mods.length);
      for (const m of g.mods) {
        w.u8(at(MODS, m.effect));
        w.u16(Math.round(clip(m.left, 0, 600) * 60));
      }
      w.f32(g.closing);
      w.i8(g.winner ?? -1);
      w.u8(at(REASONS, g.reason));
    },
    read(r, s) {
      s.nTimeline = r.count(EVENTS.length);
      for (let i = 0; i < s.nTimeline; i++) s.timeline[i] = r.of(TALLY);
      s.nMods = r.count(MODS.length);
      for (let i = 0; i < s.nMods; i++) {
        s.mods[i].effect = r.of(MODS);
        s.mods[i].left = r.u16() / 60;
      }
      s.closing = r.f32();
      s.winner = r.i8();
      s.reason = r.of(REASONS);
      if (s.winner > 7) r.bad = true;
    },
  },
  { // everyone's score, calls and cards
    write(w, g) {
      w.u8(g.heroes.length);
      for (const h of g.heroes) {
        w.u8(h.stocks);
        w.u8(Math.min(h.kos, 255));
        w.u8(Math.min(h.falls, 255));
        w.u16(clip(Math.round(h.dmg), 0, 65535));
        w.u8(Math.min(h.combo, 255));
        w.u16(h.call | h.calls[0] << 2 | h.calls[1] << 8);
        w.u8(h.cards.length);
        for (const c of h.cards) w.u8(at(CARD_FIDS, c));
      }
    },
    read(r, s) {
      s.nScores = r.count(8);
      for (let i = 0; i < s.nScores; i++) {
        const o = s.scores[i];
        o.stocks = r.u8();
        o.kos = r.u8();
        o.falls = r.u8();
        o.dmg = r.u16();
        o.combo = r.u8();
        const c = r.u16();
        o.call = c & 3;
        o.right = c >> 2 & 63;
        o.made = c >> 8 & 63;
        if (o.call > 2 || o.right > o.made) r.bad = true;
        o.cards.length = 0;
        for (let n = r.count(CARD_FIDS.length); n > 0; n--) o.cards.push(r.of(CARD_FIDS));
      }
    },
  },
];
export const ALL = (1 << SECTIONS.length) - 1;

/** One client's snapshot: the header, its own hero, the events it hasn't acknowledged, and the shared part. */
export function writeSnap(w, world, me, ack, margin, log, from, shared) {
  w.reset();
  w.u8(MSG.SNAP);
  w.u32(world.tick);
  w.u32(ack);
  w.i8(clip(Math.round(margin * 4), -127, 127));
  w.u8(at(PHASES, world.phase) | (me ? 4 : 0));
  w.f32(world.phase === 'ready' ? world.ready : world.time);
  if (me) writeOwn(w, me);
  const first = Math.max(from, log.next - log.list.length), n = Math.min(log.next - first, 48);
  w.u32(first);
  w.u8(n);
  for (let i = 0; i < n; i++) {
    const e = log.list[log.list.length - (log.next - first) + i];
    w.u8(clip(world.tick - e.tick, 0, 255));
    w.bytes(e.bytes, e.bytes.length);
  }
  w.bytes(shared.b, shared.n);
  return w.done();
}

const hero = () => ({
  state: 'idle', act: null, face: 1, ground: true, aim: 0, bot: false, x: 0, y: 0, vx: 0, vy: 0, pct: 0, actT: 0, actD: 0, inv: 0, out: 0,
  ult: 0, fx: 0, on: -1, frozen: false,
});
const agent = () => ({ id: 0, type: 'runner', team: 0, face: 1, state: 'walk', act: null, actT: 0, hp: 1, x: 0, y: 0, owner: -1, life: 0 });
const shot = () => ({ id: 0, type: 'token', team: 0, big: false, owner: -1, x: 0, y: 0, vx: 0, vy: 0, t: 0 });
const zone = () => ({ id: 0, type: 'dome', dir: 1, yes: false, owner: -1, team: 0, x: 0, y: 0, r: 0, w: 0, h: 0, t: 0, d: 1 });
const tether = () => ({ a: 0, b: 0, own: false, left: 0 });
const thing = () => ({});
const list = (n, f) => Array.from({ length: n }, f);

/** An empty snapshot to read into: made once and used again and again. */
export const newSnap = () => ({
  tick: 0, ack: 0, margin: 0, phase: 'ready', clock: 0, events: [], first: 0, timeline: [],
  sections: 0, closing: 0, winner: -1, reason: null,
  hasOwn: false, own: { cd: [0, 0, 0], st: new Array(ST_N).fill(0), opts: [null, null, null] },
  boss: null, eye: { state: 'watch', team: -1, x: 0, y: 0, tx: 0, ty: 0, hp: 0, max: 1, t: 0, left: 0 },
  nHeroes: 0, nAgents: -1, nShots: 0, nZones: 0, nTethers: 0, nStructs: 0, nSites: 0, nCrates: 0, nTimeline: 0, nMods: 0, nScores: 0,
  heroes: list(8, hero), agents: list(60, agent), shots: list(50, shot), zones: list(16, zone), tethers: list(28, tether),
  teams: list(2, thing), structs: list(16, thing), sites: list(4, thing), crates: list(6, thing), mods: list(MODS.length, thing),
  scores: list(8, () => ({ cards: [] })),
});

/** Read a snapshot into s. False if anything about it is wrong. */
export function readSnap(r, s) {
  s.tick = r.u32();
  s.ack = r.u32();
  s.margin = r.i8() / 4;
  const p = r.u8();
  s.phase = r.of(PHASES, p & 3);
  s.hasOwn = (p & 4) !== 0;
  s.clock = r.f32();
  if (s.hasOwn && !readOwn(r, s.own)) return false;
  s.first = r.u32();
  s.events.length = 0;
  for (let n = r.count(48); n > 0 && !r.bad; n--) {
    const tick = s.tick - r.u8(), e = readEvent(r);
    if (e) s.events.push({ tick, e });
  }
  s.nHeroes = r.count(8);
  for (let i = 0; i < s.nHeroes; i++) {
    const h = s.heroes[i], a = r.u8(), f = r.u8();
    h.state = r.of(STATES, a & 15);
    h.act = r.of(ACTS, a >> 4);
    h.face = f & 1 ? 1 : -1;
    h.ground = (f & 2) !== 0;
    h.aim = Math.min(1, (f >> 2 & 3) - 1);
    h.bot = (f & 16) !== 0;
    h.frozen = (f & 128) !== 0;
    h.x = r.pos();
    h.y = r.pos();
    h.vx = r.vel();
    h.vy = r.vel();
    h.pct = r.u16() / 10;
    h.actT = r.ticks();
    h.actD = r.ticks();
    h.inv = r.secs();
    const out = r.u8();
    h.out = out === 255 ? 9999 : out / 10;
    h.ult = r.unit() * 100;
    h.fx = f & 32 ? r.u32() & 0xfffff : 0;
    h.on = f & 64 ? r.count(30) : -1;
  }
  const n = r.u8();
  s.nAgents = n === 255 ? -1 : n;
  if (s.nAgents > 60) return false;
  for (let i = 0; i < s.nAgents; i++) {
    const a = s.agents[i];
    a.id = r.u16();
    const f = r.u8(), g = r.u8();
    a.type = r.of(AGENTS, f & 7);
    a.team = f >> 3 & 7;
    a.face = f & 64 ? 1 : -1;
    a.state = r.of(WALKS, g & 7);
    a.act = r.of(DEEDS, g >> 3 & 3);
    a.actT = (g >> 5) / 15;
    a.hp = r.unit();
    a.x = r.pos();
    a.y = r.pos();
    const o = f & 128 ? r.u8() : 255;
    a.owner = o === 255 ? -1 : o & 7;
    a.life = o === 255 ? 0 : o >> 4;
  }
  s.nShots = r.count(50);
  for (let i = 0; i < s.nShots; i++) {
    const o = s.shots[i];
    o.id = r.u16();
    const f = r.u8();
    o.type = r.of(SHOT, f & 15);
    o.team = f >> 4 & 7;
    o.big = (f & 128) !== 0;
    o.owner = clip(r.i8(), -1, 7);
    o.x = r.pos();
    o.y = r.pos();
    o.vx = r.vel();
    o.vy = r.vel();
    o.t = r.ticks();
  }
  s.nZones = r.count(16);
  for (let i = 0; i < s.nZones; i++) {
    const z = s.zones[i];
    z.id = r.u16();
    const f = r.u8();
    z.type = r.of(ZONES, f & 15);
    z.dir = f & 16 ? 1 : -1;
    z.yes = (f & 32) !== 0;
    z.owner = clip(r.i8(), -1, 7);
    z.team = clip(r.i8(), -1, 7);
    z.x = r.pos();
    z.y = r.pos();
    const q = r.u8();
    z.r = q === 255 ? 220 : q / 4;
    z.w = r.u8() / 4;
    z.h = r.u8() / 2.5;
    z.t = r.secs();
    z.d = Math.max(0.05, r.secs());
  }
  s.boss = r.u8() ? s.eye : null;
  if (s.boss) {
    const b = s.eye, f = r.u8();
    b.state = r.of(EYES, f & 15);
    b.team = Math.min(1, (f >> 4) - 1);
    b.x = r.pos();
    b.y = r.pos();
    b.tx = r.pos();
    b.ty = r.pos();
    b.hp = r.u16();
    b.max = Math.max(1, r.u16());
    b.t = r.ticks();
    b.left = r.secs() * 5;
  }
  s.nTethers = r.count(28);
  for (let i = 0; i < s.nTethers; i++) {
    const t = s.tethers[i], f = r.u8();
    t.a = f & 7;
    t.b = f >> 3 & 7;
    t.own = (f & 64) !== 0;
    t.left = r.secs();
  }
  s.sections = r.u8();
  if (s.sections > ALL) return false;
  for (let i = 0; i < SECTIONS.length && !r.bad; i++) if (s.sections & (1 << i)) SECTIONS[i].read(r, s);
  return !r.bad && r.left === 0;
}
