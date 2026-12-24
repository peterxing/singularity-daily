// The lobby: who sits where, what they'll play, and the moment it starts. The host's copy is the real one; everyone else shows what they
// are told. Nothing here knows how messages travel (link.js does), so the tests run it over a make-believe network.
import { CALLSIGNS, EVENTS, HEROES, HERO_KEYS, MAPS, USED_FIDS, buildOdds } from '../data.js';
import { FALLBACK } from '../odds-fallback.js';
import { slotOf } from '../sim/index.js';
import { ClientSession } from './client.js';
import { HostSession } from './host.js';
import { PROTO } from './codec.js';

const REJOIN = 60000;                                  // a seat is kept this long for someone who dropped out mid-match
const FIRST = 10000, SECOND = 8000, READY = 4000, AGAIN = 20000;   // a public room starts this long after its first and second player, being full, and its last match
const SOON = 5000;                                     // somebody has turned up while the host was fighting bots: a new match this soon
const AWAY = 90000;                                    // a public room nobody else is in closes once its host has touched nothing for this long
const LINGER = 6;                                      // seconds after the end before the room is a lobby again
const SILENCE = 5000;                                  // no word from the host for this long means it has gone
export const SIZES = { war: [2, 4, 6, 8], brawl: [2, 3, 4, 5, 6] };
/** What's played in a room, in a word: strangers are put together by it. */
export const kindOf = (mode, size) => mode + size;

const roll = n => Math.floor((crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296) * n);
const of = list => list[roll(list.length)];
export const callsign = () => `${of(CALLSIGNS.a)} ${of(CALLSIGNS.b)}`.slice(0, 16);
export const cleanName = (s, most = 14) =>
  String(s ?? '').slice(0, 60).replace(/[^A-Za-z0-9 .'-]/g, '').replace(/ +/g, ' ').trim().slice(0, most).trim();
const int = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const mapsFor = mode => Object.keys(MAPS).filter(k => MAPS[k].mode === mode);
const goodToken = t => typeof t === 'string' && /^[a-z0-9]{8,24}$/.test(t);

class Emitter {
  constructor() {
    this.fns = {};
  }
  on(type, fn) {
    (this.fns[type] || (this.fns[type] = [])).push(fn);
    return () => { this.fns[type] = (this.fns[type] || []).filter(f => f !== fn); };
  }
  emit(type, arg) {
    for (const f of [...(this.fns[type] || [])]) f(arg);
  }
}

/** A message from the other side, or null if it isn't one. */
function parse(data) {
  if (typeof data !== 'string' || data.length > 6000) return null;
  try {
    const m = JSON.parse(data);
    return m && typeof m === 'object' && typeof m.t === 'string' ? m : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- the host
export class HostRoom extends Emitter {
  constructor({ code, open = false, name, hero, skin = 0, mode = 'war', map, odds, level = 1, size = 0 }) {
    super();
    this.code = code;
    this.isHost = true;
    this.public = open;
    this.odds = odds && Object.keys(odds).length ? odds : buildOdds(null, null, FALLBACK);
    this.set0 = { mode: SIZES[mode] ? mode : 'war', level: int(level, 0, 2) ? level : 1 };
    this.set0.map = MAPS[map] && MAPS[map].mode === this.set0.mode ? map : of(mapsFor(this.set0.mode));
    this.phase = 'lobby';
    this.seats = [];
    this.resize(SIZES[this.set0.mode].includes(size) ? size : this.set0.mode === 'war' ? 6 : 4);
    Object.assign(this.seats[0], {
      kind: 'host', name: (!open && cleanName(name)) || callsign(), hero: HEROES[hero] ? hero : 'overtime',
      skin: int(skin, 0, 3) ? skin : 0, ready: true,
    });
    this.waiting = new Set();                          // links that haven't said hello yet
    this.banned = new Set();
    this.session = null;
    this.deadline = open ? Date.now() + FIRST : 0;
    this.touched = Date.now();                         // when the host last pressed anything
    this.dirty = true;
    this.pulse = setInterval(() => this.pump(), 100);
    this.onleave = null;
    this.refresh();
  }

  // ---- seats
  bot(slot) {
    const taken = this.seats.map(s => s && s.hero), free = HERO_KEYS.filter(k => !taken.includes(k));
    const hero = of(free.length ? free : HERO_KEYS);
    return { slot, kind: 'bot', link: null, name: callsign(), hero, skin: roll(4), ready: true, token: null, missing: 0 };
  }
  resize(n) {
    while (this.seats.length < n) this.seats.push(this.bot(this.seats.length));
    for (let i = this.seats.length - 1; i >= n; i--) {
      const s = this.seats[i];
      if (s.kind !== 'bot') {                          // people keep their place: move them to a bot's
        const free = this.seats.find((o, k) => k < n && o.kind === 'bot');
        if (!free) return;
        this.swap(s.slot, free.slot);
      }
      this.seats.pop();
    }
  }
  swap(a, b) {
    const x = this.seats[a], y = this.seats[b];
    this.seats[a] = y;
    this.seats[b] = x;
    y.slot = a;
    x.slot = b;
  }
  team(slot) {
    return this.set0.mode === 'war' ? slot % 2 : slot;
  }
  /** No two alike while there are heroes to go round: bots give way to people. */
  spread() {
    for (const s of this.seats) {
      if (s.kind !== 'bot' || !this.seats.some(o => o !== s && o.hero === s.hero && (o.kind !== 'bot' || o.slot < s.slot))) continue;
      const free = HERO_KEYS.filter(k => !this.seats.some(o => o.hero === k));
      if (free.length) s.hero = of(free);
    }
  }
  humans() {
    return this.seats.filter(s => s.kind !== 'bot').length;
  }
  get kind() {
    return kindOf(this.set0.mode, this.seats.length);
  }
  /** The host is there and playing. */
  awake() {
    this.touched = Date.now();
  }

  refresh() {
    const s = this.set0, waits = this.phase === 'lobby' && this.deadline;
    this.state = {
      phase: this.phase, mode: s.mode, map: s.map, level: s.level, size: this.seats.length, public: this.public,
      startsIn: waits ? Math.max(0, Math.ceil((this.deadline - Date.now()) / 1000)) : null,
      slots: this.seats.map(o => ({
        slot: o.slot, name: o.name, hero: o.hero, skin: o.skin, team: this.team(o.slot), bot: o.kind === 'bot', ready: o.ready,
        host: o.kind === 'host', you: o.kind === 'host', ping: this.pingOf(o),
      })),
    };
    return this.state;
  }
  pingOf(o) {
    const p = this.session && this.session.peers.find(q => q.slot === o.slot);
    return p ? Math.round(p.rtt) : 0;
  }

  /** Ten times a second: countdowns, the end of a match, and telling everyone what changed. */
  pump() {
    const now = Date.now();
    if (this.public && now - this.touched > AWAY && this.humans() === 1) {
      this.emit('closed', 'away');                     // whoever comes looking for a match should find a person
      return this.leave();
    }
    if (this.phase === 'lobby' && this.deadline) {
      const left = Math.ceil((this.deadline - now) / 1000);
      if (left !== this.state.startsIn) this.dirty = true;
      if (now >= this.deadline) this.start();
    }
    if (this.session && this.phase === 'playing') {
      for (const s of this.seats) if (s.missing && now - s.missing > REJOIN) s.missing = 0;
      if (this.session.world.phase === 'over' && this.session.world.overT > LINGER) this.finish();
      else if (this.session.left && this.phase === 'playing') this.finish();
      if (now - (this.pinged || 0) > 2000) {
        this.pinged = now;
        this.dirty = true;
      }
    }
    if (!this.dirty) return;
    this.dirty = false;
    if (this.phase === 'lobby') this.spread();
    this.refresh();
    this.emit('state', this.state);
    for (const s of this.seats) if (s.link) this.tell(s);
  }
  tell(s) {
    const r = { ...this.state, slots: this.state.slots.map(o => ({ ...o, you: o.slot === s.slot })) };
    s.link.send(JSON.stringify({ t: 'room', room: r }), true);
  }

  // ---- people
  /** Somebody has called. They have a few seconds to say who they are. */
  accept(link) {
    if (this.waiting.size > 12) return link.close();
    this.waiting.add(link);
    const timer = setTimeout(() => this.drop(link), 8000);
    link.onclose = () => {
      clearTimeout(timer);
      this.waiting.delete(link);
    };
    link.onmessage = (data, reliable) => {
      const m = reliable ? parse(data) : null;
      if (!m || m.t !== 'hello') return;
      clearTimeout(timer);
      this.waiting.delete(link);
      this.hello(link, m);
    };
  }
  drop(link) {
    this.waiting.delete(link);
    link.close();
  }
  deny(link, why) {
    link.onmessage = null;
    link.send(JSON.stringify({ t: 'deny', why }), true);
    setTimeout(() => link.close(), 600);
  }

  hello(link, m) {
    if (m.v !== PROTO) return this.deny(link, 'version');
    if (!goodToken(m.token)) return this.deny(link, 'gone');
    if (this.banned.has(m.token)) return this.deny(link, 'kicked');
    const on = this.phase === 'playing', back = on && this.seats.find(o => o.missing && o.token === m.token);
    if (back) {
      this.seat(back, link);
      back.missing = 0;
      back.kind = 'peer';
      link.send(this.opening(back), true);
      this.session.attach(back.slot, link);
      return;
    }
    if (this.public && m.want && m.want !== this.kind) return this.deny(link, 'other');
    const alone = this.humans() === 1 && !this.seats.some(o => o.missing);
    if (on && !alone) return this.stepIn(link, m);
    const s = this.free();
    if (!s) return this.deny(link, 'full');
    if (on) this.phase = 'lobby';                      // the host was only fighting bots: that can stop where it is
    this.take(s, m);
    Object.assign(s, { hero: HEROES[m.hero] ? m.hero : of(HERO_KEYS), skin: int(m.skin, 0, 3) ? m.skin : 0 });
    this.seat(s, link);
    const now = Date.now(), n = this.humans();
    if (on) {
      this.deadline = now + SOON;
      this.emit('challenge', { name: s.name, hero: s.hero, secs: SOON / 1000 });
    } else if (this.public) this.deadline = n === 2 ? now + SECOND : n >= this.seats.length ? Math.min(this.deadline, now + READY) : this.deadline;
  }
  /** A bot's place for somebody new, on the side with fewer people. */
  free(good = () => true) {
    const free = this.seats.filter(s => s.kind === 'bot' && !s.missing && good(s)), crowd = s => this.seats.filter(o => o.kind !== 'bot' && this.team(o.slot) === this.team(s.slot)).length;
    if (this.set0.mode === 'war') free.sort((a, b) => crowd(a) - crowd(b) || a.slot - b.slot);
    return free[0];
  }
  take(s, m) {
    Object.assign(s, { kind: 'peer', token: m.token, name: (!this.public && cleanName(m.name)) || callsign(), ready: this.public, missing: 0 });
  }
  /** Into a match people are already playing, in a bot's place and as whoever the bot was being. */
  stepIn(link, m) {
    const w = this.session.world, s = w.phase === 'over' ? null : this.free(o => w.war || slotOf(w, o.slot).stocks > 0);   // in a brawl, not one that's already out
    if (!s) return this.deny(link, 'full');
    this.take(s, m);
    Object.assign(this.match.players.find(p => p.slot === s.slot), { name: s.name, bot: false });
    slotOf(w, s.slot).name = s.name;
    this.seat(s, link);
    link.send(this.opening(s), true);
    this.session.attach(s.slot, link);
  }

  seat(s, link) {
    s.link = link;
    link.onclose = () => this.lost(s, link);
    link.onmessage = (data, reliable) => this.hear(s, link, data, reliable);
    link.send(JSON.stringify({ t: 'welcome', slot: s.slot, code: this.code, public: this.public }), true);
    this.dirty = true;
  }

  hear(s, link, data, reliable) {
    if (s.link !== link) return;
    if (!reliable) {
      if (this.session && this.phase === 'playing' && data instanceof ArrayBuffer) this.session.receive(s.slot, data);
      return;
    }
    const m = parse(data);
    if (!m) return;
    if (m.t === 'leave') {
      s.quit = true;
      link.close();
      this.lost(s, link);
    } else if (m.t === 'set' && this.phase === 'lobby') this.change(s, m);
  }

  change(s, m) {
    if (HEROES[m.hero]) s.hero = m.hero;
    if (int(m.skin, 0, 3)) s.skin = m.skin;
    if (typeof m.ready === 'boolean') s.ready = m.ready;
    if (this.set0.mode === 'war' && int(m.team, 0, 1) && this.team(s.slot) !== m.team) {
      const free = this.seats.find(o => o.kind === 'bot' && this.team(o.slot) === m.team);
      if (free) this.swap(s.slot, free.slot);
    }
    this.dirty = true;
  }

  /** A player has gone: a bot takes over, and mid-match their seat is kept for a while. */
  lost(s, link) {
    if (s.link !== link) return;
    s.link = null;
    this.dirty = true;
    if (this.phase === 'playing') {
      if (this.session) this.session.detach(s.slot);
      s.kind = 'bot';
      s.missing = s.quit ? 0 : Date.now();
      s.quit = false;
      return;
    }
    const i = this.seats.indexOf(s);
    if (i >= 0) this.seats[i] = this.bot(s.slot);
  }

  // ---- what the menus call
  set(o) {
    const s = this.seats.find(q => q.kind === 'host');
    if (this.phase === 'lobby') this.change(s, o);
  }
  hostSet({ mode, map, level, size } = {}) {
    if (this.phase !== 'lobby') return;
    const s = this.set0;
    if (SIZES[mode] && mode !== s.mode) {
      s.mode = mode;
      s.map = of(mapsFor(mode));
      this.resize(this.seats.length === 2 ? 2 : mode === 'war' ? 6 : 4);
      if (!SIZES[mode].includes(this.seats.length)) this.resize(mode === 'war' ? 8 : 6);
    }
    if (MAPS[map] && MAPS[map].mode === s.mode) s.map = map;
    if (int(level, 0, 2)) s.level = level;
    if (SIZES[s.mode].includes(size) && size >= this.humans()) this.resize(size);
    this.dirty = true;
  }
  kick(slot) {
    const s = this.seats[slot];
    if (!s || s.kind !== 'peer') return;
    this.banned.add(s.token);
    s.link.send(JSON.stringify({ t: 'kick' }), true);
    const link = s.link;
    s.quit = true;
    this.lost(s, link);
    link.onclose = link.onmessage = null;
    setTimeout(() => link.close(), 400);
  }

  start() {
    if (this.phase === 'playing') return;
    const s = this.set0;
    if (this.session) this.session.leave();
    this.phase = 'playing';
    this.deadline = 0;
    const who = o => ({ slot: o.slot, name: o.name, hero: o.hero, skin: o.skin, team: this.team(o.slot), bot: o.kind === 'bot' });
    this.match = { seed: roll(0x7fffffff), mode: s.mode, map: s.map, level: s.level, players: this.seats.map(who) };
    this.cover = roll(0x7fffffff);                     // what guests are told instead of the seed: whoever has that can read the future
    const me = this.seats.find(o => o.kind === 'host').slot, players = this.match.players.map(p => ({ ...p, bot: p.slot !== me }));
    this.session = new HostSession({ ...this.match, odds: this.odds, players });
    for (const o of this.seats) {
      if (!o.link) continue;
      o.link.send(this.opening(o), true);
      this.session.attach(o.slot, o.link);
    }
    this.dirty = true;
    this.emit('start', this.session);
  }
  opening(s) {
    const odds = USED_FIDS.map(f => Math.round((this.odds[f] || { p: 0.5 }).p * 1000));
    const at = EVENTS.map(e => Math.round(((this.odds[e.fid] || {}).at ?? 2035) * 1000));
    return JSON.stringify({ t: 'start', ...this.match, seed: this.cover, you: s.slot, odds, at });
  }

  finish() {
    for (const s of this.seats) if (s.link) s.link.send(JSON.stringify({ t: 'end' }), true);
    this.session.peers.length = 0;
    this.phase = 'lobby';
    for (const s of this.seats) {
      if (s.kind === 'bot' && s.token) this.seats[s.slot] = this.bot(s.slot);   // whoever left is gone: a new face for the next match
      else if (s.kind === 'peer') s.ready = this.public;
    }
    this.deadline = this.public ? Date.now() + AGAIN : 0;
    this.dirty = true;
    this.emit('end');
  }

  leave() {
    clearInterval(this.pulse);
    for (const s of this.seats) {
      if (!s.link) continue;
      s.link.send(JSON.stringify({ t: 'bye' }), true);
      const link = s.link;
      link.onclose = link.onmessage = null;
      setTimeout(() => link.close(), 300);
    }
    for (const l of this.waiting) l.close();
    if (this.session) this.session.leave();
    if (this.onleave) this.onleave();
    this.fns = {};
  }
}

// ---------------------------------------------------------------- everyone else
export class ClientRoom extends Emitter {
  constructor(link, me) {
    super();
    this.link = link;
    this.isHost = this.public = false;
    this.code = '';
    this.state = null;
    this.session = null;
    this.odds = me.odds;
    this.closed = false;
    this.onleave = null;
    link.onmessage = (d, reliable) => this.hear(d, reliable);
    link.onclose = () => this.lost();
    this.pulse = setInterval(() => this.watch(), 500);
    this.entered = new Promise((ok, no) => {
      this.ok = ok;
      this.no = no;
    });
    this.entered.catch(() => {});
    link.send(JSON.stringify({ t: 'hello', v: PROTO, name: cleanName(me.name), hero: me.hero, skin: me.skin | 0, token: me.token, want: me.want || '' }), true);
  }

  hear(data, reliable) {
    if (this.closed) return;
    if (!reliable) {
      if (this.session && data instanceof ArrayBuffer) this.session.receive(data);
      return;
    }
    const m = parse(data);
    if (!m) return;
    if (m.t === 'welcome') {
      this.code = typeof m.code === 'string' ? m.code.replace(/[^A-Za-z0-9-]/g, '').slice(0, 12) : '';
      this.public = m.public === true;
      this.ok(this);
    } else if (m.t === 'deny') {
      this.no(['full', 'gone', 'version', 'other', 'kicked'].includes(m.why) ? m.why : 'gone');
      this.shut();
    } else if (m.t === 'room') {
      const s = readRoom(m.room);
      if (!s) return;
      this.state = s;
      if (this.session && s.phase === 'playing') for (const o of s.slots) {   // somebody may have taken a bot's place
        const h = this.session.world.heroes.find(q => q.slot === o.slot);
        if (h) h.name = o.name;
      }
      this.emit('state', s);
    } else if (m.t === 'start') {
      const s = readStart(m, this.odds);
      if (!s) return;
      if (this.session) this.session.leave();
      this.session = new ClientSession(s, this.link);
      this.emit('start', this.session);
    } else if (m.t === 'slow') {
      const s = readSlow(m);
      if (s && this.session) this.session.keep(s);
    } else if (m.t === 'end') {
      this.over = true;
      this.emit('end');
    } else if (m.t === 'kick') this.end('kicked');
    else if (m.t === 'bye') this.lost();
  }

  /** The host has gone quiet for good. */
  watch() {
    const s = this.session;
    if (s && !s.left && !s.gone && !this.over && s.heard && performance.now() - s.heard > SILENCE) this.lost();
  }

  lost() {
    if (this.closed) return;
    this.no('gone');
    if (this.session && !this.session.left && this.session.latest && this.session.world.phase !== 'over') this.session.carryOn();
    this.end('host');
  }
  end(why) {
    this.shut();
    this.emit('closed', why);
  }
  shut() {
    this.closed = true;
    clearInterval(this.pulse);
    this.link.close();
    if (this.onleave) this.onleave();
  }

  set({ hero, skin, team, ready } = {}) {
    this.over = false;
    this.link.send(JSON.stringify({ t: 'set', hero, skin, team, ready }), true);
  }
  hostSet() {}
  awake() {}
  kick() {}
  start() {}
  leave() {
    if (this.session) this.session.leave();
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.pulse);
    this.link.send(JSON.stringify({ t: 'leave' }), true);
    const link = this.link;
    link.onclose = link.onmessage = null;
    setTimeout(() => link.close(), 300);
    if (this.onleave) this.onleave();
    this.fns = {};
  }
}

// ---------------------------------------------------------------- what a host may tell us: checked field by field
function readPlayer(p, mode) {
  if (!p || !int(p.slot, 0, 7) || !HEROES[p.hero]) return null;
  const team = mode === 'war' ? (p.team === 1 ? 1 : 0) : p.slot, skin = int(p.skin, 0, 3) ? p.skin : 0;
  return { slot: p.slot, name: cleanName(p.name, 16) || 'Player', hero: p.hero, skin, team, bot: p.bot === true };   // a call sign can be longer than a name people type
}
function readRoom(r) {
  if (!r || !SIZES[r.mode] || !MAPS[r.map] || !['lobby', 'playing'].includes(r.phase)) return null;
  if (!Array.isArray(r.slots) || r.slots.length > 8) return null;
  const slots = r.slots.map(o => {
    const p = readPlayer(o, r.mode);
    return p && { ...p, ready: o.ready === true, host: o.host === true, you: o.you === true, ping: int(o.ping, 0, 9999) ? o.ping : 0 };
  });
  if (slots.includes(null)) return null;
  return {
    phase: r.phase, mode: r.mode, map: r.map, level: int(r.level, 0, 2) ? r.level : 1, size: slots.length, public: r.public === true,
    startsIn: int(r.startsIn, 0, 60) ? r.startsIn : null, slots,
  };
}
function readStart(m, own) {
  if (!SIZES[m.mode] || !MAPS[m.map] || MAPS[m.map].mode !== m.mode || !int(m.seed, 0, 0x7fffffff)) return null;
  if (!Array.isArray(m.players) || m.players.length < 2 || m.players.length > 8) return null;
  const players = m.players.map(p => readPlayer(p, m.mode));
  if (players.includes(null) || !players.some(p => p.slot === m.you)) return null;
  if (new Set(players.map(p => p.slot)).size !== players.length) return null;
  const base = own && Object.keys(own).length ? own : buildOdds(null, null, FALLBACK), odds = {};
  USED_FIDS.forEach((f, i) => {
    const told = Array.isArray(m.odds) && int(m.odds[i], 0, 1000);
    odds[f] = { ...base[f], p: told ? m.odds[i] / 1000 : (base[f] || { p: 0.5 }).p };
  });
  if (Array.isArray(m.at)) {
    EVENTS.forEach((e, i) => {
      if (int(m.at[i], 2000000, 2200000)) odds[e.fid] = { ...odds[e.fid], at: m.at[i] / 1000 };
    });
  }
  return { mode: m.mode, map: m.map, seed: m.seed, level: int(m.level, 0, 2) ? m.level : 1, players, you: m.you, odds };
}
const nums = (a, n) => Array.isArray(a) && a.length <= n && a.every(x => typeof x === 'number' && Math.abs(x) < 1e7);
const rows = (a, n, good) => Array.isArray(a) && a.length <= n && a.every(good);
const goodCall = c => int(c, 1, EVENTS.length * 8 - 1) && (c & 3) > 0 && (c & 3) < 3;
function readSlow(m) {
  if (!nums(m.waves, 4) || m.waves.length !== 4 || !rows(m.stats, 8, r => nums(r, 24))) return null;
  if (!rows(m.sides, 2, r => nums(r, 12) && r.length >= 7) || m.sides.length !== 2) return null;
  if (!rows(m.calls, 8, r => nums(r, EVENTS.length) && r.every(goodCall))) return null;
  const calls = m.calls.map(r => r.map(c => ({ i: c >> 3, call: c & 3, right: (c & 4) !== 0 })));
  return { waves: m.waves, stats: m.stats, sides: m.sides, calls };
}
