// The other players' side of an online match. Your own hero runs here at once, on the same code as the host's, and is corrected gently
// when the host disagrees. Everyone else is drawn a moment in the past, between two snapshots, or carried on a little if one is late.
import { slotOf } from '../sim/index.js';
import { flagsOf, stepHero } from '../sim/hero.js';
import { AGENTS, SHOTS } from '../sim/tune.js';
import { DT, abs, clamp } from '../sim/math.js';
import { ST } from '../sim/world.js';
import { REOPEN, makeCall } from '../sim/clock.js';
import { floorAt, stageOf } from '../sim/stage.js';
import { refold } from '../sim/economy.js';
import { IN } from '../data.js';
import { adopt } from './adopt.js';
import { Ahead } from './ahead.js';
import { MSG, Reader, Writer, newSnap, readSnap, writeInput, writePing } from './codec.js';
import { LocalSession, Ticker, trim } from './session.js';

const KEEP = 24;                                       // snapshots held
const JUMP = 4.5;                                      // further than this between two snapshots is a teleport
const FAR = 5;                                         // a correction bigger than this isn't worth hiding
const REPLAY = 45;                                     // never re-run more inputs than this
// What a hero does by itself: already shown when it was predicted.
const MINE = { jump: 1, dodge: 1, swing: 1, land: 1, ledge: 1, cast: 1, roll: 1, call: 1 };

export class ClientSession extends LocalSession {
  /** start: what the host said when the match began; link: the way back to it. */
  constructor(start, link) {
    super({ ...start, players: start.players });
    this.kind = 'client';
    this.link = link;
    this.world.auth = false;
    this.me = slotOf(this.world, start.you);
    this.locals = [start.you];
    this.ring = new Int32Array(64);
    this.seq = 0;
    this.out = new Writer(64);
    this.pool = Array.from({ length: KEEP + 2 }, newSnap);
    this.snaps = [];                                   // oldest first
    this.latest = null;
    this.nextEvent = 1;
    this.queue = [];                                   // events waiting for the drawn clock to reach them
    this.clock = 0;                                    // the host tick everyone else is drawn at
    this.ahead = -1e9;                                 // host ticks at the moment of performance.now() = 0, from the quickest packets
    this.late = 1.5;                                   // how many ticks late packets tend to be
    this.speed = 1;                                    // our own clock runs a touch fast or slow so inputs reach the host just in time
    this.ex = this.ey = 0;                             // the part of the last correction still being smoothed away
    this.off = this.world.heroes.map(() => ({ x: 0, y: 0 }));
    this.called = this.world.heroes.map(() => 0);      // everyone's call on the next forecast, as the host's events tell it
    this.things = new Map();                           // agents and zones being drawn, by id
    this.walls = [];
    this.mine = new Ahead(this.world, this.me);        // our own shots and blows, shown before the host confirms them
    this.pingAt = 0;
    this.heard = 0;
    this.stats = { snaps: 0, bad: 0, errors: [], bytes: 0, sent: 0 };
    this.gone = false;
    this.ticker = new Ticker(() => this.hidden());
  }

  pause() {}

  /** Seconds since the host was last heard: more than one or so and the line is in trouble. */
  get silent() {
    return this.heard && !this.gone ? Math.max(0, performance.now() - this.heard) / 1000 : 0;
  }

  hidden() {
    const now = performance.now();
    if (!this.left && this.last >= 0 && now - this.last > 60) this.advance(now);
  }

  // ---------------------------------------------------------------- from the host
  /** A packet has arrived. now: performance.now(). */
  receive(buf, now = performance.now()) {
    if (this.gone || this.left || buf.byteLength > 8192) return false;
    const r = new Reader(buf), type = r.u8();
    this.stats.bytes += buf.byteLength;
    if (type === MSG.PING) {
      const stamp = r.u32();
      if (!r.bad) this.link.send(writePing(this.out, MSG.PONG, stamp), false);
      return !r.bad;
    }
    if (type === MSG.PONG) {
      const ms = (now >>> 0) - r.u32();
      if (r.bad || ms < 0 || ms > 5000) return false;
      this.ping = this.ping ? this.ping + (ms - this.ping) * 0.25 : ms;
      return true;
    }
    if (type !== MSG.SNAP) return false;
    const s = this.pool.pop() || newSnap();
    if (!readSnap(r, s) || s.nHeroes !== this.world.heroes.length) {
      this.stats.bad++;
      this.pool.push(s);
      return false;
    }
    this.stats.snaps++;
    this.heard = now;
    this.hear(s);
    const newest = !this.latest || s.tick > this.latest.tick;
    if (newest) this.time(s.tick, now);
    if (!newest && (this.snaps.length === 0 || s.tick <= this.snaps[0].tick || this.snaps.some(o => o.tick === s.tick))) {
      this.pool.push(s);
      return true;
    }
    this.insert(s);
    if (newest) {
      this.latest = s;
      this.slowParts(s);
      this.mine.heard(s);
      this.reconcile(s);
    }
    return true;
  }

  /** Learn how the host's clock relates to ours, and how uneven the link is. */
  time(tick, now) {
    const at = tick - (now * 60) / 1000;
    if (this.ahead < -1e8) {
      this.ahead = at;
      this.clock = tick - 4;
    }
    if (at > this.ahead) this.ahead += (at - this.ahead) * 0.3;
    else this.ahead -= 0.004;
    const late = Math.max(0, this.ahead - at);
    this.late = late > this.late ? this.late + (late - this.late) * 0.35 : this.late + (late - this.late) * 0.02;
  }

  insert(s) {
    const old = this.where();                          // where everyone is drawn right now, before the news
    let i = this.snaps.length;
    while (i > 0 && this.snaps[i - 1].tick > s.tick) i--;
    this.snaps.splice(i, 0, s);
    while (this.snaps.length > KEEP) this.pool.push(this.snaps.shift());
    if (!old) return;
    for (let k = 0; k < this.world.heroes.length; k++) {   // and after: the difference fades instead of jumping
      const o = this.off[k];
      spot(this, k, P);
      o.x += old[k * 2] - P.x;
      o.y += old[k * 2 + 1] - P.y;
      if (abs(o.x) + abs(o.y) > FAR) o.x = o.y = 0;
    }
  }
  where() {
    if (!this.snaps.length) return null;
    for (let k = 0; k < this.world.heroes.length; k++) {
      spot(this, k, P);
      WAS[k * 2] = P.x;
      WAS[k * 2 + 1] = P.y;
    }
    return WAS;
  }

  /** New events go in the queue; those about our own hero are shown at once. */
  hear(s) {
    const me = this.me.id;
    for (let i = 0; i < s.events.length; i++) {
      const seq = s.first + i;
      if (seq < this.nextEvent) continue;
      const { tick, e } = s.events[i];
      this.nextEvent = seq + 1;
      if (!real(this.world, e)) continue;
      if (e.k === 'call') this.called[e.id] = e.yes ? 1 : 2;
      else if (e.k === 'world') this.settle(e);
      if ((e.id === me && MINE[e.k] && !(e.k === 'dodge' && e.perfect)) || this.mine.knows(e)) continue;
      const now = e.id === me || (e.k === 'hit' && e.on === 'hero' && e.to === me) || e.k === 'over' || e.k === 'ready';
      if (now) this.events.push(e);
      else this.queue.push({ tick, e });
    }
    if (s.first > this.nextEvent) this.nextEvent = s.first;
  }

  /** A forecast has resolved: write down who had called it, for the end screen. */
  settle(e) {
    const w = this.world;
    for (let i = 0; i < this.called.length; i++) {
      if (this.called[i]) note(w.stats.heroes[i].calls, { i: e.i, call: this.called[i], right: e.right.includes(i) });
      this.called[i] = 0;
    }
    w.callFrom = w.time + REOPEN;
  }

  /** Scores, structures, the timeline: these simply become what the host says. */
  slowParts(s) {
    const w = this.world;
    w.phase = s.phase;
    if (s.sections & 1) {
      for (let i = 0; i < 2; i++) {
        const t = w.teams[i], o = s.teams[i];
        t.compute = o.compute;
        t.income = o.income;
        t.age = o.age;
        t.kos = o.kos;
        t.earned = o.earned;
        t.wonder = o.wonder ? { struct: o.struct, left: o.left, contested: o.contested } : null;
      }
    }
    if (s.sections & 2) {
      for (let i = 0; i < Math.min(s.nStructs, w.structs.length); i++) {
        const t = w.structs[i], o = s.structs[i];
        t.hp = o.hp;
        t.max = o.max;
        t.build = o.build;
        t.team = o.team;
        t.up = o.up;
        t.off = o.off;
        t.conv = o.conv;
      }
    }
    if (s.sections & 4) {
      for (let i = 0; i < Math.min(s.nSites, w.sites.length); i++) Object.assign(w.sites[i], s.sites[i]);
      w.crates.length = 0;
      for (let i = 0; i < s.nCrates; i++) w.crates.push({ ...s.crates[i] });
    }
    if (s.sections & 8) {
      for (let i = 0; i < Math.min(s.nTimeline, w.timeline.length); i++) w.timeline[i].state = s.timeline[i];
      w.mods.length = 0;
      for (let i = 0; i < s.nMods; i++) w.mods.push({ ...s.mods[i] });
      w.closing = s.closing;
      w.reason = s.reason;
      w.winner = s.reason ? s.winner : null;
    }
    if (s.sections & 16) {
      for (let i = 0; i < Math.min(s.nScores, w.heroes.length); i++) {
        const h = w.heroes[i], o = s.scores[i];
        h.stocks = o.stocks;
        h.kos = o.kos;
        h.falls = o.falls;
        h.dmg = o.dmg;
        h.combo = o.combo;
        h.calls[0] = o.right;
        h.calls[1] = o.made;
        if (h !== this.me) h.call = o.call;
        if (h.cards.length !== o.cards.length || o.cards.some((c, k) => c !== h.cards[k])) {
          h.cards = [...o.cards];
          refold(h);
        }
      }
    }
    w.cdRate = (w.mods.some(m => m.effect === 'fastcd') ? 2 : 1) * (w.mode === 'practice' ? 3.5 : 1);
    this.walls.length = 0;
    for (let i = 0; i < s.nZones; i++) {
      const z = s.zones[i], box = { x0: z.x - z.w / 2, x1: z.x + z.w / 2, y: z.y + z.h, b: z.y };
      if (z.type === 'wall') this.walls.push({ type: 'wall', team: z.team, t: z.t, box });
    }
  }

  // ---------------------------------------------------------------- our own hero
  /** Put our hero where the host says it was, then run every input it hasn't seen yet again. */
  reconcile(s) {
    const me = this.me, w = this.world, h = s.heroes[me.id], ox = me.x + this.ex, oy = me.y + this.ey, dead = me.out > 0;
    if (!s.hasOwn) return;
    load(me, s.own, w.time);
    me.pct = h.pct;
    me.out = h.out;
    me.bot = false;
    if (this.seq - s.ack > REPLAY) this.seq = s.ack;   // hopelessly far apart: start again from here
    const lead = this.seq - s.ack;
    w.quiet = true;
    for (let k = 1; k <= lead; k++) this.predict(this.ring[(s.ack + k) & 63], s, k);
    w.quiet = false;
    this.mine.at(this.seq + 1);
    if (!lead) this.setClock(s, 0);
    if (!dead && me.out <= 0 && this.stats.snaps > 3) this.stats.errors.push(Math.hypot(ox - this.ex - me.x, oy - this.ey - me.y));
    if (this.stats.errors.length > 4000) this.stats.errors.shift();
    this.ex = ox - me.x;
    this.ey = oy - me.y;
    if (dead || abs(this.ex) + abs(this.ey) > FAR) this.ex = this.ey = 0;
    // inputs should land with one to spare: run a little faster if they arrive late, slower if they pile up
    this.speed = 1 + clamp((1.25 - s.margin) * 0.02, -0.06, 0.08);
  }

  /** The world's clock k ticks after snapshot s. */
  setClock(s, k) {
    const w = this.world;
    if (s.phase === 'ready') {
      const left = s.clock - k * DT;
      w.ready = Math.max(0, left);
      w.time = Math.max(0, -left);
      w.phase = left > 0 ? 'ready' : 'play';
    } else {
      w.ready = 0;
      w.time = s.clock + (s.phase === 'play' ? k * DT : 0);
      w.phase = s.phase;
    }
    w.tick = s.tick + k;
    const { start, end, seconds } = w.rules;
    if (w.mode !== 'practice') w.year = Math.min(end, start + ((end - start) * w.time) / seconds);
  }

  predict(bits, s, k) {
    const w = this.world, me = this.me, { zones, shots } = w, press = bits & ~this.ring[(s.ack + k - 1) & 63];
    this.setClock(s, k);
    if (press & (IN.YES | IN.NO)) makeCall(w, me, press);
    me.px = me.x;
    me.py = me.y;
    if (me.out > 0) {
      me.out = Math.max(0.02, me.out - DT);
      return;
    }
    if (me.state === 'win') return;
    this.mine.at(s.ack + k);
    w.zones = this.walls;
    w.shots = this.mine.shots;
    stepHero(w, me, bits, DT);
    this.mine.tick(s.ack + k, w.quiet);
    w.zones = zones;
    w.shots = shots;
    if (me.x > stageOf(w.map).r + 3) me.x = stageOf(w.map).r + 3;
    if (me.x < stageOf(w.map).l - 3) me.x = stageOf(w.map).l - 3;
  }

  tick() {
    if (this.gone) return super.tick();
    const s = this.latest;
    if (!s) return;
    const bits = this.take(this.me.slot);
    this.seq++;
    this.ring[this.seq & 63] = bits;
    const buf = writeInput(this.out, this.seq, this.ring, this.seq, Math.max(0, Math.round(this.clock)), s.tick, this.nextEvent);
    this.stats.sent += buf.byteLength;
    this.link.send(buf, false);
    if (this.seq - s.ack <= REPLAY) this.predict(bits, s, this.seq - s.ack);
    const now = this.last;
    if (now - this.pingAt > 1000) {
      this.pingAt = now;
      this.link.send(writePing(this.out, MSG.PING, performance.now() >>> 0), false);
    }
  }

  // ---------------------------------------------------------------- drawing
  frame(now) {
    if (this.left) return;
    if (this.gone) return super.frame(now);
    const gone = this.last < 0 ? 0 : Math.min(0.25, Math.max(0, (now - this.last) / 1000));
    this.rate = this.speed;
    this.advance(now);
    if (!this.latest) return;
    this.drift(now, gone);
    const w = this.world, me = this.me, fade = Math.max(0, 1 - 13 * gone), a = this.acc / DT;
    const dx = me.x - me.px, dy = me.y - me.py, still = abs(dx) + abs(dy) > JUMP;
    this.ex *= fade;
    this.ey *= fade;
    me.rx = (still ? me.x : me.px + dx * a) + this.ex;
    me.ry = (still ? me.y : me.py + dy * a) + this.ey;
    flagsOf(me);
    for (let i = 0; i < w.heroes.length; i++) if (i !== me.id) this.drawHero(w.heroes[i], i, fade);
    this.drawThings();
    this.release();
    trim(this.events);
  }

  /** Keep the clock others are drawn at a steady distance behind the host: just enough to hide the link's unevenness. */
  drift(now, gone) {
    const target = this.ahead + (now * 60) / 1000 - clamp(1.6 + this.late * 1.1, 2.4, 14), gap = target - this.clock;
    if (abs(gap) > 25) this.clock = target;
    else this.clock += gone * 60 * (1 + clamp(gap * 0.06, -0.12, 0.12));
    this.mine.lag = this.ping / 1000 + (this.ahead + (now * 60) / 1000 - this.clock + 3) * DT;
  }

  drawHero(h, i, fade) {
    const o = this.off[i], a = spot(this, i, P);
    if (!a) return;
    o.x *= fade;
    o.y *= fade;
    h.x = P.x;
    h.y = P.y;
    h.rx = P.x + o.x;
    h.ry = P.y + o.y;
    const s = a.heroes[i], gone = Math.max(0, this.clock - a.tick) * DT;
    h.vx = s.vx;
    h.vy = s.vy;
    h.state = s.state;
    h.act = s.act;
    h.actD = s.actD;
    h.actT = s.act && !s.frozen ? Math.min(s.actT + gone, s.state === 'charge' ? 2 : s.actD) : s.actT;
    h.face = s.face;
    h.ground = s.ground;
    h.aim = s.aim;
    h.bot = s.bot;
    h.pct = s.pct;
    h.inv = Math.max(0, s.inv - gone);
    h.out = s.out > 100 ? s.out : Math.max(s.out > 0 ? 0.02 : 0, s.out - gone);
    h.ult = s.ult;
    h.fx = s.fx;
    h.on = s.on;
    h.hitstop = s.frozen ? 0.05 : 0;
    h.chg = s.state === 'charge' ? Math.min(1, h.actT / 0.8) : 0;
    if (s.on >= 0) {                                   // stand on the lift where it is drawn, not where it was
      const p = stageOf(this.world.map).plats[s.on];
      if (p && p.dy) h.ry = floorAt(stageOf(this.world.map), h.rx, P.y + 1.2, this.world.time);
      if (h.ry < -900) h.ry = P.y + o.y;
    }
    const g = this.mine.held(i, s);
    if (!g) return;
    if (g.over) {                                      // let go: glide from where it was held to where it really is
      o.x = g.x - P.x;
      o.y = g.y - P.y;
      if (abs(o.x) + abs(o.y) > FAR) o.x = o.y = 0;
      h.rx = P.x + o.x;
      h.ry = P.y + o.y;
      return;
    }
    h.rx = g.x;
    h.ry = g.y;
    h.state = 'hit';
    h.act = null;
    h.hitstop = 0.05;
  }

  drawThings() {
    const w = this.world, clock = this.clock, a = before(this.snaps, clock, false), b = after(this.snaps, clock, false);
    const g = before(this.snaps, clock, true), n = after(this.snaps, clock, true);
    if (!a) return;
    w.agents.length = 0;
    if (g) {
      const k = n ? (clock - g.tick) / (n.tick - g.tick) : 0;
      for (let i = 0; i < g.nAgents; i++) {
        const s = g.agents[i], o = this.thing(s.id, AGENTS[s.type]), t = n ? find(n.agents, n.nAgents, s.id, i) : null;
        o.type = s.type;
        o.team = s.team;
        o.face = s.face;
        o.state = s.state;
        o.act = s.act;
        o.actT = s.actT + (clock - g.tick) * DT;
        o.max = AGENTS[s.type].hp;
        o.hp = s.hp * o.max;
        o.owner = s.owner;
        o.life = s.life;
        const far = t && abs(t.x - s.x) + abs(t.y - s.y) > JUMP * 1.5;
        o.x = o.rx = t && !far ? s.x + (t.x - s.x) * k : s.x;
        o.y = o.ry = t && !far ? s.y + (t.y - s.y) * k : s.y;
        o.vx = t && !far ? (t.x - s.x) / ((n.tick - g.tick) * DT) : 0;
        w.agents.push(o);
      }
    }
    const dt = clamp((clock - a.tick) * DT, 0, 0.12), k = b ? (clock - a.tick) / (b.tick - a.tick) : 0;
    w.shots.length = 0;
    for (let i = 0; i < a.nShots; i++) {
      const s = a.shots[i];
      if (this.mine.owns(s, a)) continue;              // already flying here, a little further on
      const o = this.thing(s.id, SHOTS[s.type]), t = b ? find(b.shots, b.nShots, s.id, i) : null;
      o.type = s.type;
      o.team = s.team;
      o.owner = s.owner;
      o.r = SHOTS[s.type].r * (s.big ? 1.45 : 1);
      o.vx = s.vx;
      o.vy = s.vy;
      o.t = s.t + dt;
      o.x = o.rx = t ? s.x + (t.x - s.x) * k : s.x + s.vx * dt;
      o.y = o.ry = t ? s.y + (t.y - s.y) * k : s.y + s.vy * dt;
      w.shots.push(o);
    }
    for (const s of this.mine.shots) {
      if (s.ended) continue;
      s.rx = s.px + ((s.x - s.px) * this.acc) / DT;
      s.ry = s.py + ((s.y - s.py) * this.acc) / DT;
      w.shots.push(s);
    }
    w.zones.length = 0;
    for (let i = 0; i < a.nZones; i++) {
      const s = a.zones[i], o = this.thing(s.id, null), t = b ? find(b.zones, b.nZones, s.id, i) : null;
      Object.assign(o, s);
      o.t = s.t + dt;
      o.x = o.rx = t ? s.x + (t.x - s.x) * k : s.x;
      o.y = o.ry = t ? s.y + (t.y - s.y) * k : s.y;
      w.zones.push(o);
    }
    w.tethers.length = 0;
    for (let i = 0; i < a.nTethers; i++) {
      const t = a.tethers[i];
      if (t.a < w.heroes.length && t.b < w.heroes.length) w.tethers.push(t);
    }
    this.drawBoss(a, b);
    if (this.things.size > 300) for (const [id, o] of this.things) if (o.seen < this.world.tick - 120) this.things.delete(id);
  }

  thing(id, size) {
    let o = this.things.get(id);
    if (!o) {
      o = { id, x: 0, y: 0, rx: 0, ry: 0, px: 0, py: 0, vx: 0, w: size ? size.w || 1 : 0, h: size ? size.h || 1 : 0, seen: 0 };
      this.things.set(id, o);
    }
    o.seen = this.world.tick;
    if (size && size.w) {
      o.w = size.w;
      o.h = size.h;
    }
    return o;
  }

  drawBoss(a, b) {
    const w = this.world;
    if (!a.boss) {
      w.boss = null;
      return;
    }
    const s = a.boss, t = b && b.boss, k = t ? (this.clock - a.tick) / (b.tick - a.tick) : 0, o = w.boss || (w.boss = { px: 0, py: 0 });
    Object.assign(o, s);
    o.t = s.t + clamp((this.clock - a.tick) * DT, 0, 0.1);
    o.x = o.rx = t ? s.x + (t.x - s.x) * k : s.x;
    o.y = o.ry = t ? s.y + (t.y - s.y) * k : s.y;
  }

  /** Show the events whose moment has come. */
  release() {
    let n = 0;
    for (let i = 0; i < this.queue.length; i++) {
      const q = this.queue[i];
      if (q.tick <= this.clock || this.clock - q.tick < -90) this.events.push(q.e);
      else this.queue[n++] = q;
    }
    this.queue.length = n;
  }

  // ---------------------------------------------------------------- the host has gone
  /** The hidden clocks and score sheet the host sends every two seconds, already checked by the room. */
  keep(slow) {
    this.slow = slow;
    const w = this.world;
    slow.stats.forEach((row, i) => {
      const s = w.stats.heroes[i];
      if (!s) return;
      Object.keys(s).filter(k => typeof s[k] === 'number').forEach((k, j) => (s[k] = row[j] ?? 0));
      for (const c of slow.calls[i] || []) note(s.calls, c);
    });
    slow.sides.forEach((v, i) => {
      const s = w.teams[i].stats;
      [s.kos, s.towers, s.buildings, s.earned, s.spent, s.sites, s.agents] = v;
      s.ages = v.slice(7);
    });
  }

  /** Play on alone from what we know, with bots for everyone else. */
  carryOn() {
    if (this.gone || this.left) return;
    this.gone = true;
    this.kind = 'local';
    this.ticker.stop();
    this.ex = this.ey = 0;
    this.rate = 1;
    this.acc = 0;
    adopt(this.world, this.me, this.slow);
    this.inputs = new Array(8).fill(undefined);
    this.pause = LocalSession.prototype.pause;
  }

  leave() {
    super.leave();
    this.ticker.stop();
  }
}

const P = { x: 0, y: 0 }, WAS = new Float64Array(16);

/** Add a call to a hero's record, once: it may be heard of twice, from the event and from the host's score sheet. */
function note(calls, c) {
  if (!calls.some(o => o.i === c.i)) calls.push(c);
}

/** Whether everyone and everything an event speaks of is in this match. */
function real(w, e) {
  const n = w.heroes.length;
  if (e.id >= (e.k === 'site' ? w.sites.length : n) || e.by >= n || e.struct >= w.structs.length) return false;
  if (e.k === 'hit' && e.on === 'hero' && e.to >= n) return false;
  return e.k === 'world' ? e.right.every(i => i < n) : e.k !== 'over' || e.winner === null || e.winner < (w.war ? 2 : n);
}

/** The last snapshot at or before the clock (with agents in it, if asked), or the first there is. */
function before(list, clock, agents) {
  let best = null;
  for (let i = list.length - 1; i >= 0; i--) {
    if (agents && list[i].nAgents < 0) continue;
    best = list[i];
    if (best.tick <= clock) return best;
  }
  return best;
}
function after(list, clock, agents) {
  let best = null;
  for (let i = list.length - 1; i >= 0; i--) {
    if (agents && list[i].nAgents < 0) continue;
    if (list[i].tick <= clock) return best;
    best = list[i];
  }
  return list.length && best === before(list, clock, agents) ? null : best;
}
/** The entry with this id in another snapshot; lists keep their order, so it is usually near the same place. */
function find(list, n, id, i) {
  for (let k = Math.max(0, i - 2); k < n; k++) if (list[k].id === id) return list[k];
  for (let k = Math.min(n, i - 2) - 1; k >= 0; k--) if (list[k].id === id) return list[k];
  return null;
}

/** Where hero i is at the drawn clock: between two snapshots, or carried on from the last for a few ticks. Returns the earlier snapshot. */
function spot(c, i, out) {
  const a = before(c.snaps, c.clock, false), b = a ? after(c.snaps, c.clock, false) : null;
  if (!a) return null;
  const s = a.heroes[i];
  out.x = s.x;
  out.y = s.y;
  if (b) {
    const t = b.heroes[i], k = clamp((c.clock - a.tick) / (b.tick - a.tick), 0, 1);
    if (abs(t.x - s.x) + abs(t.y - s.y) < JUMP * (b.tick - a.tick) * 0.5) {
      out.x += (t.x - s.x) * k;
      out.y += (t.y - s.y) * k;
    } else if (k > 0.5) {
      out.x = t.x;
      out.y = t.y;
    }
    return a;
  }
  const dt = clamp(c.clock - a.tick, 0, 7) * DT;
  if (s.out > 0 || s.frozen) return a;
  out.x += s.vx * dt;
  if (s.ground) return a;
  const y = s.y + s.vy * dt - 30 * dt * dt, floor = floorAt(stageOf(c.world.map), out.x, s.y, c.world.time);
  out.y = Math.max(y, floor);
  return a;
}

const PLAIN = [
  'x', 'y', 'vx', 'vy', 'actT', 'actD', 'inv', 'hitstop', 'dash', 'jbuf', 'abuf', 'dbuf', 'sbuf', 'hold', 'coy', 'fastT', 'drop', 'dropT',
  'dashT', 'dashX', 'dashY', 'dashL', 'hit', 'lvx', 'lvy', 'lsp', 'lag', 'lx', 'ly', 'climb', 'regrab', 'chainT', 'nextT', 'chg',
  'cx', 'cy', 'ult', 'ground', 'held', 'jumping', 'fast', 'adash', 'safe', 'tum', 'ledgeInv', 'shoots', 'fired', 'landed', 'cyes',
  'state', 'act', 'prev', 'adir', 'on', 'face', 'jumps', 'chain', 'smashY', 'sslot', 'cslot', 'step', 'luck', 'again', 'casts', 'use',
];
/** The host's word on our own hero. */
function load(h, o) {
  for (let i = 0; i < PLAIN.length; i++) h[PLAIN[i]] = o[PLAIN[i]];
  for (let i = 0; i < 3; i++) h.cd[i] = o.cd[i];
  for (let i = 0; i < h.st.length; i++) h.st[i] = o.st[i];
  h.src[ST.CHARM] = o.charmer;
  h.src[ST.STEERED] = o.steerer;
  h.call = o.call;
  if (o.nearType) {
    const n = h.near || (h.near = h.nearO);
    n.type = o.nearType;
    n.id = o.nearId;
    n.cost = o.nearCost;
    n.ok = o.nearOk;
  } else h.near = null;
  if (o.draft) {
    if (!h.draft || h.draft.opts[0] !== o.opts[0] || h.draft.opts[1] !== o.opts[1]) h.draft = { opts: [...o.opts], left: 0 };
    h.draft.left = o.draftLeft;
  } else h.draft = null;
}
