// One screen, up to four people: press a button on a keyboard half or a gamepad to take a place, choose a hero with the same hand, press again
// when you're ready.
import { FFA_COLORS, HEROES, HERO_KEYS, MAPS, TEAMS } from '../data.js';
import { animate, flag, h, write } from './dom.js';
import { glyph } from './icons.js';
import { Stand } from './lobby.js';
import { dial } from './pick.js';
import { ARENAS, LEVELS, WARS, sharedMatch } from './setup.js';

const MOST = 4;
// What each half of the keyboard does here, by where the key is. The second player's half is whichever they reach for.
const LEFT_HAND = { KeyJ: 'press', Space: 'press', KeyK: 'leave' };
const RIGHT_HAND = { Numpad1: ['press', true], Numpad0: ['press', true], NumpadEnter: ['press', true], Numpad2: ['leave', true], Slash: ['press', false], ShiftRight: ['press', false], Period: ['leave', false] };

class Place {
  constructor(screen, i) {
    this.i = i;
    this.seat = null;
    this.stand = new Stand({ onkick: () => screen.leave(this) });
    this.keys = h('p.se-keys');
    this.empty = h('div.se-empty', null, h('span.anton', null, `Player ${i + 1}`), h('p'));
    this.stand.img.addEventListener('click', () => screen.turn(this, 1));
    this.el = h('div.se-place', null, this.stand.el, this.keys, this.empty);
  }
}

export class Screen {
  constructor(game) {
    Object.assign(this, { game, name: 'seats' });
    const { memory } = game;
    this.how = game.couch || (game.couch = { mode: 'brawl', arena: memory.setup.arena, map: 'meridian', fighters: 4, size: 2, side: 0, level: memory.level, seats: [] });
    for (const s of this.how.seats) s.ready = false;
    this.places = Array.from({ length: MOST }, (_, i) => new Place(this, i));
    this.go = h('button.go.pk-fight', { onclick: () => this.fight() }, 'Fight');
    this.note = h('p.se-note', { 'aria-live': 'polite' });
    this.el = h('section.seats', { 'aria-label': 'Same screen' },
      h('div.se-top', null, h('button.plain', { onclick: () => this.back() }, glyph('back'), 'Back'), h('h2.anton', { tabindex: -1, 'data-first': true }, 'Same screen'), this.note),
      h('div.se-row', null, this.places.map(p => p.el)), h('div.se-foot', null, this.terms(), this.go));
    game.input.hear = e => this.key(e);
    this.draw();
  }
  enter() {
    this.game.asleep = true;
    this.places.forEach((p, i) => animate(p.el, [{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, delay: i * 40, fill: 'backwards' }));
  }
  close() {
    this.game.input.hear = null;
  }

  terms() {
    const { how } = this, war = () => how.mode === 'war', save = o => {
      Object.assign(how, o);
      this.game.click('pick');
      this.draw();
    };
    const maps = () => (war() ? WARS : ARENAS), sizes = () => (war() ? [1, 2, 3, 4].map(n => `${n} a side`) : [2, 3, 4, 5, 6].map(n => `${n} fighters`));
    const map = dial('Map', maps().map(k => MAPS[k].name), Math.max(0, maps().indexOf(war() ? how.map : how.arena)), i => save(war() ? { map: maps()[i] } : { arena: maps()[i] }));
    const size = dial('Size', sizes(), war() ? how.size - 1 : how.fighters - 2, i => save(war() ? { size: i + 1 } : { fighters: i + 2 }));
    const mode = dial('Game', ['Brawl', 'Timeline War'], war() ? 1 : 0, i => {
      save({ mode: i ? 'war' : 'brawl' });
      map.rename(maps().map(k => MAPS[k].name), Math.max(0, maps().indexOf(war() ? how.map : how.arena)));
      map.el.hidden = maps().length < 2;
      size.rename(sizes(), war() ? how.size - 1 : how.fighters - 2);
    });
    map.el.hidden = maps().length < 2;
    return h('div.pk-terms', { role: 'group', 'aria-label': 'What you\'re playing' }, mode.el, map.el, size.el, dial('Bots', LEVELS.map(l => `${l} bots`), how.level, i => save({ level: i })).el);
  }

  // ---------------------------------------------------------------- pressing things
  /** A key that isn't a direction. Returns true if it was somebody's. */
  key(e) {
    if (e.repeat) return false;
    const one = LEFT_HAND[e.code], two = RIGHT_HAND[e.code];
    if (one) return this.act('keys1', one);
    if (!two) return false;
    const { input } = this.game;
    if (two[1] !== input.numpad && !this.at('keys2')) this.game.setting('numpad', two[1]);
    return two[1] === input.numpad && this.act('keys2', two[0]);
  }
  menu(act, device, e) {
    const d = device === 'keys' ? (e && e.code.startsWith('Arrow') ? 'keys2' : 'keys1') : device, p = this.at(d);
    if (device !== 'keys' && act === 'ok') return this.act(d, 'press');
    if (device !== 'keys' && act === 'start' && p) return this.act(d, 'press');
    if (act === 'back' && p && device !== 'keys') return this.leave(p), true;
    if (!p || !['up', 'down', 'left', 'right', 'prev', 'next'].includes(act)) return false;
    if (act === 'up' || act === 'down') this.dress(p, act === 'up' ? 1 : -1);
    else this.turn(p, act === 'right' || act === 'next' ? 1 : -1);
    return true;
  }
  at(device) {
    return this.how.seats.find(s => s.device === device);
  }
  act(device, what) {
    const s = this.at(device);
    if (what === 'leave') return s ? (this.leave(s), true) : false;
    if (!s) return this.sit(device);
    if (!s.ready) {
      s.ready = true;
      this.game.click('go');
    } else if (this.set()) this.fight();
    this.draw();
    return true;
  }
  sit(device) {
    const { seats } = this.how;
    if (seats.length >= MOST) return false;
    const taken = seats.map(s => s.hero), first = seats.length ? null : this.game.memory.me.hero, hero = first || HERO_KEYS.find(k => !taken.includes(k));
    seats.push({ device, hero, skin: 0, ready: false });
    this.game.click('join');
    this.draw();
    return true;
  }
  leave(p) {
    const s = p.seat || p;
    this.how.seats = this.how.seats.filter(o => o !== s);
    this.game.click('back');
    this.draw();
  }
  /** The next hero along that nobody else has. */
  turn(p, by) {
    const s = p.seat || p, taken = this.how.seats.filter(o => o !== s).map(o => o.hero);
    let i = HERO_KEYS.indexOf(s.hero);
    do i = (i + by + 8) % 8; while (taken.includes(HERO_KEYS[i]));
    Object.assign(s, { hero: HERO_KEYS[i], skin: 0, ready: false });
    this.game.click('move');
    this.draw();
  }
  dress(p, by) {
    const s = p.seat || p;
    // one screen can't show both ends of a war, so everybody sharing it is on the same side
    if (this.how.mode === 'war') this.how.side ^= 1;
    else s.skin = (s.skin + by + 4) % 4;
    s.ready = false;
    this.game.click('move');
    this.draw();
  }
  set() {
    const { seats } = this.how;
    return seats.length > 1 && seats.every(s => s.ready);
  }

  // ---------------------------------------------------------------- what's on screen
  draw() {
    const { how, game } = this, { input } = game, war = how.mode === 'war', l = (s, p) => input.label({ slot: 0, device: s.device }, p), k = t => h('span.key', null, t);
    this.places.forEach((p, i) => {
      const s = how.seats[i] || null;
      p.seat = s;
      p.stand.el.hidden = p.keys.hidden = !s;
      p.empty.hidden = !!s;
      if (!s) {
        write(p.empty.lastChild, i === how.seats.length ? 'Press a button on a keyboard or a gamepad' : '');
        flag(p.el, 'is-next', i === how.seats.length);
        return;
      }
      p.stand.set({ slot: i, hero: s.hero, name: HEROES[s.hero].name, note: s.ready ? 'ready' : `Player ${i + 1}${war ? `, ${TEAMS[how.side].name}` : ''}`, ready: s.ready, you: s.ready, flip: war && how.side === 1, color: war ? TEAMS[how.side].color : FFA_COLORS[i], kick: true });
      const pad = s.device.startsWith('pad'), said = [s.device, war, s.ready, l(s, 'attack')].join();
      if (said === p.said) return;
      p.said = said;
      const pair = (word, ...parts) => h('span.se-pair', null, parts.map(q => k(l(s, q))), word);
      p.keys.replaceChildren(...(s.ready ? [pair('start', 'attack')] : [pair('hero', 'left', 'right'), pair(war ? 'side' : 'colours', 'up', 'down'), pair('ready', pad ? 'jump' : 'attack'), pair('leave', 's1')]));
    });
    const n = how.seats.length, set = this.set();
    this.go.disabled = n < 2;
    flag(this.go, 'is-quiet', n > 1 && !set);
    write(this.note, n < 2 ? (n ? 'One more, at least.' : `Player 1: press ${input.label({ slot: 0, device: 'keys1' }, 'attack')}. Player 2: press / or 1 on the number pad. Gamepads: any time.`) : set ? 'Everyone\'s ready. Press again to start.' : war ? 'In a war you\'re all on one side, against bots. Press again when you\'re ready.' : 'Press again when you\'re ready.');
  }
  relabel() {
    for (const p of this.places) p.said = '';
    this.draw();
  }
  back() {
    this.game.go('title');
  }
  fight() {
    const { how, game } = this, war = how.mode === 'war';
    if (how.seats.length < 2) return;
    game.click('go');
    const people = how.seats.map((s, i) => ({ hero: s.hero, skin: s.skin, team: how.side, device: s.device, name: `Player ${i + 1}` }));
    game.play(sharedMatch(people, { mode: how.mode, map: war ? how.map : how.arena, size: war ? Math.max(how.size, people.length) : how.fighters, level: how.level }));
  }
}
