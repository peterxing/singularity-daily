// The host's side of an online match. It runs the one true world, feeds it everyone's buttons, and tells each player what happened
// thirty times a second. A player who goes quiet or leaves is played by a bot until they return.
import { step, slotOf } from '../sim/index.js';
import { DT } from '../sim/math.js';
import { ALL, MSG, Reader, SECTIONS, Writer, readInput, writeEvent, writePing, writeShared, writeSnap } from './codec.js';
import { LocalSession, Ticker } from './session.js';

const EVERY = 2;                                       // ticks between snapshots
const HOLD = 0.25, AWAY = 3;                           // seconds without news before their buttons are let go, and before a bot steps in
const MOST = 24;                                       // more waiting inputs than this and it skips ahead
const REWIND = 13;                                     // ticks an attack may be judged in the past, to match what the attacker saw
const LOG = 256, HIDDEN = 60;

export class HostSession extends LocalSession {
  constructor(opts) {
    super(opts);
    this.kind = 'host';
    this.peers = [];
    this.log = { next: 1, list: [] };
    this.shared = new Writer(6144);
    this.full = new Writer(6144);
    this.out = new Writer(8192);
    this.small = new Writer(64);
    this.parts = SECTIONS.map(() => ({ w: new Writer(512), old: new Uint8Array(512), len: -1, hot: 0 }));
    this.count = 0;
    this.slowT = 0;
    this.bytes = 0;                                    // sent so far, for the tests
    this.ticker = new Ticker(() => this.hidden());
  }

  /** The page isn't drawing: keep the match going for everyone else. */
  hidden() {
    const now = performance.now();
    if (!this.left && this.last >= 0 && now - this.last > HIDDEN) this.advance(now);
  }

  pause() {}                                           // nobody can stop the clock for everyone

  /** Connect a player's link to their slot. */
  attach(slot, link) {
    this.detach(slot);
    const p = {
      slot, link, ring: new Int32Array(64), have: 0, done: 0, bits: 0, silent: 0, low: 0, lowNow: 99, view: 0,
      acked: this.log.next, seen: 0, fresh: 6, in: { bits: new Int32Array(16) }, rtt: 0, pingT: 0,
    };
    this.peers.push(p);
    slotOf(this.world, slot).bot = false;
    return p;
  }

  detach(slot) {
    const i = this.peers.findIndex(p => p.slot === slot);
    if (i < 0) return;
    this.peers.splice(i, 1);
    const h = slotOf(this.world, slot);
    h.bot = true;
    h.rewind = 0;
    this.inputs[slot] = undefined;
  }

  /** A packet from a player: their last few inputs. */
  receive(slot, buf) {
    const p = this.peers.find(q => q.slot === slot);
    if (!p || buf.byteLength > 64) return false;
    const r = new Reader(buf), type = r.u8();
    if (type === MSG.PING) {
      const stamp = r.u32();
      if (!r.bad) this.send(p, writePing(this.small, MSG.PONG, stamp));
      return !r.bad;
    }
    if (type === MSG.PONG) {
      const ms = (performance.now() >>> 0) - r.u32();
      if (r.bad || ms < 0 || ms > 5000) return false;
      p.rtt = p.rtt ? p.rtt + (ms - p.rtt) * 0.25 : ms;
      return true;
    }
    if (type !== MSG.INPUT || !readInput(r, p.in)) return false;
    const m = p.in;
    if (m.seq > p.have + 600 || m.events > this.log.next) return false;   // nobody is ten seconds ahead of themselves
    if (m.seen > p.seen && m.seen <= this.world.tick) p.seen = m.seen;
    if (m.events > p.acked) p.acked = m.events;
    if (m.seq <= p.have) return true;                  // late or repeated: we have it already
    for (let i = Math.min(m.n, m.seq - p.have) - 1; i >= 0; i--) p.ring[(m.seq - i) & 63] = m.bits[i];
    for (let s = Math.max(p.have + 1, m.seq - 63); s <= m.seq - m.n; s++) p.ring[s & 63] = m.bits[m.n - 1];   // lost for good: they held on
    p.have = m.seq;
    p.view = m.view;
    if (p.done < p.have - 63) p.done = p.have - 1;
    return true;
  }

  tick() {
    const w = this.world;
    for (let i = 0; i < this.locals.length; i++) this.inputs[this.locals[i]] = this.take(this.locals[i]);
    for (let i = 0; i < this.peers.length; i++) this.next(this.peers[i], w);
    const n = this.events.length;
    step(w, this.inputs);
    for (let i = n; i < this.events.length; i++) this.note(this.events[i], w.tick);
    if (w.tick % EVERY === 0 && this.peers.length) this.publish();
    if ((this.slowT -= DT) <= 0) {
      this.slowT = 2;
      this.slow();
    }
  }

  /** The next input of a player's for this tick. */
  next(p, w) {
    const h = slotOf(w, p.slot);
    if (p.done < p.have) {
      let bits = p.ring[++p.done & 63];
      while (p.have - p.done > MOST) bits |= p.ring[++p.done & 63];   // far behind: catch up, keeping every press
      p.bits = bits;
      p.silent = 0;
    } else {
      p.silent += DT;
      if (p.silent > HOLD) p.bits = 0;
    }
    p.lowNow = Math.min(p.lowNow, p.have - p.done - (p.silent > 0 ? 1 : 0));
    if (w.tick % 30 === 0) {
      p.low = p.lowNow;
      p.lowNow = 99;
    }
    h.bot = p.silent > AWAY;
    // p.view went with their newest input; the one used now may be a few ticks older
    h.rewind = p.view ? Math.max(0, Math.min(REWIND, w.tick - p.view + p.have - p.done)) : 0;
    this.inputs[p.slot] = h.bot ? undefined : p.bits;
  }

  note(e, tick) {
    const w = this.small.reset();
    if (!writeEvent(w, e)) return;
    this.log.list.push({ tick, bytes: new Uint8Array(w.done()) });
    this.log.next++;
    if (this.log.list.length > LOG) this.log.list.shift();
  }

  /** Which slow sections to send now: the ones that changed lately, and each of them now and then in case it was missed. */
  sections() {
    let mask = 0;
    this.count++;
    for (let i = 0; i < SECTIONS.length; i++) {
      const p = this.parts[i], w = p.w.reset();
      SECTIONS[i].write(w, this.world);
      let same = w.n === p.len;
      for (let k = 0; k < w.n && same; k++) same = w.b[k] === p.old[k];
      if (!same) {
        p.old.set(w.b.subarray(0, w.n));
        p.len = w.n;
        p.hot = 4;
      }
      if (p.hot > 0 || (this.count + i * 6) % 30 === 0) mask |= 1 << i;
      if (p.hot > 0) p.hot--;
    }
    return mask;
  }

  publish() {
    const w = this.world, mask = this.sections();
    writeShared(this.shared.reset(), w, this.count % 2 === 0, mask);
    let full = false;
    for (let i = 0; i < this.peers.length; i++) {
      const p = this.peers[i], h = slotOf(w, p.slot);
      if (p.fresh > 0 && !full) {
        full = true;
        writeShared(this.full.reset(), w, true, ALL);
      }
      this.send(p, writeSnap(this.out, w, h, p.done, p.low, this.log, p.acked, p.fresh > 0 ? this.full : this.shared));
      if (p.fresh > 0 && p.seen) p.fresh--;
      if ((p.pingT -= EVERY * DT) <= 0) {
        p.pingT = 1;
        this.send(p, writePing(this.small, MSG.PING, performance.now() >>> 0));
      }
    }
  }

  send(p, buf) {
    if (!buf) return;
    this.bytes += buf.byteLength;
    p.link.send(buf, false);
  }

  /** What a player needs besides the snapshots to carry on alone if the host goes: the hidden clocks and the score sheet. */
  slow() {
    if (!this.peers.length) return;
    const w = this.world, round = v => Math.round(v * 10) / 10, sheets = w.stats.heroes;
    const side = ({ stats: s }) =>
      [s.kos, s.towers, s.buildings, Math.round(s.earned), Math.round(s.spent), s.sites, s.agents, ...s.ages.map(round)];
    const msg = JSON.stringify({
      t: 'slow', waves: [round(w.waveT), w.waveN, w.waveX, round(w.crateT)],
      stats: sheets.map(s => Object.values(s).filter(v => typeof v === 'number').map(round)),
      calls: sheets.map(s => s.calls.map(c => c.i * 8 + (c.right ? 4 : 0) + c.call)),
      sides: w.teams.map(side),
    });
    for (let i = 0; i < this.peers.length; i++) this.peers[i].link.send(msg, true);
  }

  leave() {
    super.leave();
    this.ticker.stop();
    this.peers.length = 0;
  }
}
