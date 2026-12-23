// What this device shows before the host confirms it: your own shots leave at once, and your own blows are felt at once. The host still
// decides what really happened. When its word arrives, what was already shown isn't shown again, and what it denies quietly fades.
import { FX } from '../data.js';
import { blowOf, preview, reachOf, touches, wayOf } from '../sim/combat.js';
import { FLYING, blowFor, fly, near } from '../sim/shots.js';
import { hittable, structBox } from '../sim/structs.js';
import { DT, PI, abs, clamp } from '../sim/math.js';
import { SHOTS } from '../sim/tune.js';

const WAIT = 0.7;                                      // seconds a blow waits for the host's word
const ASK = FX.COUNTER | FX.SHIELDED | FX.IMMUNE;      // blows at these may be answered or shrugged off: let the host say
const BOX = { x: 0, y: 0, hw: 0, hh: 0 }, OUT = { x: 0, y: 0, dmg: 0, power: 0, ang: 0, stop: 0, kind: '' };

export class Ahead {
  constructor(world, me) {
    this.w = world;
    this.me = me;
    this.shots = [];                                   // ours, flying now; those that have ended stay a while, to hide the host's copy
    this.n = 0;
    // what each input's blow did to us, to go over again
    this.felt = Array.from({ length: 64 }, () => ({ seq: -1, stop: 0, air: false }));
    this.shown = [];                                   // blows and launches shown and not yet confirmed
    this.grips = new Map();                            // rivals we've just hit, held where they stood until the host says where they went
    this.act = null;
    this.actT = 0;
    this.mask = 0;
    this.struck = new Set();
    this.time = 0;
    this.lag = 0.2;                                    // seconds from our blow to seeing its result
    this.count = { shown: 0, confirmed: 0, denied: 0, news: 0 };
  }

  /** Our hero has just been moved on by input `seq`: for the first time, or again after a correction. */
  tick(seq, again) {
    const f = this.felt[seq & 63];
    if (again) {
      if (f.seq === seq) feel(this.me, f);
      return;
    }
    this.time += DT;
    f.seq = -1;
    f.stop = 0;
    f.air = false;
    this.blows(seq, f);
    this.flights(seq, f);
    if (f.seq === seq) feel(this.me, f);
    while (this.shown.length && this.time - this.shown[0].at > WAIT) if (this.shown.shift().k === 'hit') this.count.denied++;
  }

  // ---------------------------------------------------------------- shots
  /** Put Lace's bolts where they were when input `seq` was pressed: a second press takes her to one, and may be gone over again. */
  at(seq) {
    for (const s of this.shots) {
      if (s.type !== 'cursor' || s.born === undefined || s.ended) continue;
      s.x = s.fx + s.vx * DT * (seq - s.born);
      s.y = s.fy + s.vy * DT * (seq - s.born);
    }
  }

  flights(seq, f) {
    let n = 0;
    const there = this.me.hero === 'lace' && this.me.act === 's1' && this.me.step > 0;
    for (const s of this.shots) {
      if (s.born === undefined) {                      // fired this very tick
        s.born = seq;
        s.host = -1;
        s.ended = 0;
        s.met = -1;
        s.fx = s.x;
        s.fy = s.y;
        s.id = 70000 + (this.n = (this.n + 1) % 5000);  // out of the way of the host's sixteen-bit ids
        this.shown.push({ k: 'shot', type: s.type, x: s.x, y: s.y, at: this.time });
      }
      s.px = s.x;
      s.py = s.y;
      if (s.ended) s.ended += DT;
      else if ((there && s.type === 'cursor') || fly(this.w, s, DT) !== FLYING || this.reaches(s, seq, f)) s.ended = DT;
      if (s.ended < 1) this.shots[n++] = s;
    }
    this.shots.length = n;
  }

  /** See what a shot of ours touches. True if that ends it. */
  reaches(s, seq, f) {
    const { w, me } = this, sp = SHOTS[s.type], dir = s.vx < 0 ? -1 : 1;
    for (let i = 0; i < w.heroes.length; i++) {
      const v = w.heroes[i];
      if (s.mask & (1 << i) || !fair(me, v) || !near(s, v.x, v.y + v.h / 2, v.w / 2, v.h / 2)) continue;
      s.mask |= 1 << i;
      preview(w, me, v, blowFor(s), s.dm, s.km, dir, OUT);
      this.hit('hero', v.id, s.x, s.y, OUT, seq, f, 0);
      this.grip(v, 0.05);
      if (!s.pierce) return true;
    }
    const m = sp.dmg * s.dm * 1.6;
    for (const a of w.agents) {
      if (a.team === me.team || s.met === a.id || !near(s, a.x, a.y + a.h / 2, a.w / 2, a.h / 2)) continue;
      s.met = a.id;
      this.hit('agent', a.id, a.x, a.y + a.h * 0.6, small(m * 2, dir), seq, f, 0);
      if (!s.pierce && !sp.own) return true;
    }
    for (let i = 0; i < w.structs.length; i++) {
      const b = w.structs[i], z = structBox(b);
      if (b.hp <= 0 || b.team === me.team || s.structs & (1 << i) || !near(s, b.x, b.y + z[1] / 2, z[0], z[1] / 2)) continue;
      s.structs |= 1 << i;
      if (hittable(w, b)) this.hit('struct', b.id, s.x, s.y, small(m, 0), seq, f, 0);
      if (!s.pierce) return true;
    }
    return false;
  }

  /** Whether a shot in one of the host's snapshots is one that is already flying here. */
  owns(s, snap) {
    const mine = s.owner === this.me.id, born = snap.ack - Math.round(s.t * 60) + 1;
    let best = null, gap = 6;
    for (const g of this.shots) {
      if (g.host === s.id) {
        if (!mine && !g.ended) g.ended = DT;           // a dome has turned it round: it's theirs now
        return mine;
      }
      const d = abs(g.born - born);
      if (mine && g.host < 0 && g.type === s.type && d < gap) {
        gap = d;
        best = g;
      }
    }
    if (best) best.host = s.id;
    return !!best;
  }

  /** The newest snapshot is in: a shot of ours that's no longer in it has met something. */
  heard(snap) {
    for (const g of this.shots) {
      if (g.ended || !(g.host >= 0)) continue;
      let there = false;
      for (let i = 0; i < snap.nShots && !there; i++) there = snap.shots[i].id === g.host;
      if (!there) g.ended = DT;
    }
  }

  // ---------------------------------------------------------------- blows
  blows(seq, f) {
    const { w, me } = this;
    if (me.act !== this.act || me.actT < this.actT) {
      this.mask = 0;
      this.struck.clear();
    }
    this.act = me.act;
    this.actT = me.actT;
    if (me.out > 0 || !reachOf(me, BOX)) return;
    for (let i = 0; i < w.heroes.length; i++) {
      const v = w.heroes[i];
      if (this.mask & (1 << i) || !fair(me, v) || !touches(BOX, v.x, v.y + v.h / 2, v.w / 2, v.h / 2)) continue;
      this.mask |= 1 << i;
      preview(w, me, v, blowOf(me), 1 + 0.4 * me.chg, 1 + 0.28 * me.chg, wayOf(me, v), OUT);
      this.hit('hero', v.id, OUT.x, OUT.y, OUT, seq, f, OUT.stop);
      f.air = true;
      this.grip(v, OUT.stop);
    }
    const m = blowOf(me).dmg * (1 + 0.4 * me.chg);
    for (const a of w.agents) {
      if (a.team === me.team || this.struck.has(a.id) || !touches(BOX, a.x, a.y + a.h / 2, a.w / 2, a.h / 2)) continue;
      this.struck.add(a.id);
      this.hit('agent', a.id, a.x, a.y + a.h * 0.6, small(m * 2, me.face), seq, f, 2 / 60);
    }
    for (const s of w.structs) {
      const z = structBox(s);
      if (s.hp <= 0 || s.team === me.team || this.struck.has(-1 - s.id) || !hittable(w, s)) continue;
      if (!touches(BOX, s.x, s.y + z[1] / 2, z[0], z[1] / 2)) continue;
      this.struck.add(-1 - s.id);
      this.hit('struct', s.id, clamp(BOX.x, s.x - z[0], s.x + z[0]), clamp(BOX.y, s.y, s.y + z[1]), small(m * 2, 0), seq, f, 3 / 60);
    }
    const b = w.boss, open = b && b.team !== me.team && b.state !== 'arrive' && b.state !== 'leave';
    if (open && !this.struck.has('boss') && touches(BOX, b.x, b.y, 2.6, 2.6)) {
      this.struck.add('boss');
      this.hit('boss', 0, clamp(BOX.x, b.x - 2.6, b.x + 2.6), BOX.y, small(m * 2, 0), seq, f, 3 / 60);
    }
  }

  /** Show a blow, and remember it for when the host speaks of it. */
  hit(on, to, x, y, o, seq, f, stop) {
    const kind = on === 'boss' ? 'psi' : on === 'hero' ? o.kind : 'blunt';
    this.w.events.push({ k: 'hit', x, y, dmg: o.dmg, power: o.power, ang: o.ang, by: this.me.id, to, kind, on });
    this.shown.push({ k: 'hit', on, to, kind, at: this.time });
    this.count.shown++;
    f.seq = seq;
    f.stop = Math.max(f.stop, stop);
  }

  /** Hold a rival where it is drawn until we're told where it flew. */
  grip(v, stop) {
    if (v.state !== 'hit' && v.state !== 'tumble') this.grips.set(v.id, { x: v.rx, y: v.ry, until: this.time + this.lag + stop });
  }

  /** Where rival i is being held, or null once the snapshot being drawn has it reeling (or it turns out it never was hit). */
  held(i, s) {
    const g = this.grips.get(i);
    if (!g) return null;
    if (this.time < g.until && s.out <= 0 && !s.frozen && s.state !== 'hit' && s.state !== 'tumble' && s.state !== 'stun') return g;
    this.grips.delete(i);
    g.over = true;
    return g;
  }

  // ---------------------------------------------------------------- the host's word
  /** Whether an event from the host is one already shown here. */
  knows(e) {
    if (e.k !== 'shot' && (e.k !== 'hit' || e.by !== this.me.id)) return false;
    for (let i = 0; i < this.shown.length; i++) {
      const s = this.shown[i];
      if (s.k !== e.k) continue;
      const same = e.k === 'hit' ? s.on === e.on && s.to === e.to && s.kind === e.kind
        : s.type === e.type && abs(s.x - e.x) <= 3.5 && abs(s.y - e.y) <= 3.5;
      if (!same) continue;
      this.shown.splice(i, 1);
      if (e.k === 'hit') this.count.confirmed++;
      return true;
    }
    if (e.k === 'hit') this.count.news++;
    return false;
  }
}

/** What landing a blow does to whoever threw it: a moment's freeze, and the freedom to follow up. */
function feel(me, f) {
  me.hitstop = Math.max(me.hitstop, f.stop);
  me.landed = true;
  if (f.air && !me.ground && me.vy < 0) me.vy *= 0.4;
}
const fair = (me, v) => v !== me && v.team !== me.team && v.out <= 0 && v.inv <= 0 && v.state !== 'dash' && !(v.fx & ASK);
const small = (dmg, dir) => {
  OUT.dmg = dmg;
  OUT.power = clamp(dmg / 42, 0.05, 0.5);
  OUT.ang = dir === 0 ? PI / 2 : dir > 0 ? 0.4 : 2.74;
  return OUT;
};
