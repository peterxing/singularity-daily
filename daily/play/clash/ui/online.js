// Going online: fight whoever's here, send a friend a link, or use five letters somebody sent you. Says what connecting means before
// anything connects.
import { HEROES } from '../data.js';
import { createRoom, joinRoom, quickMatch } from '../net/index.js';
import { animate, calm, flag, h, write } from './dom.js';
import { head } from './art.js';
import { Flaps } from './flap.js';
import { glyph } from './icons.js';
import { FAILURES, enter } from './party.js';
import { dial } from './pick.js';
import { sizeName } from './setup.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';            // no I or O: they look like numbers
const BUSY = { looking: ['Looking', 'Checking who\'s waiting for a fight'], joining: ['Joining', 'Knocking on the door'], waiting: ['Waiting', 'You\'re first here. Others can join now'], opening: ['Opening', 'Getting a link for your room'],
  knocking: ['Knocking', 'Nobody\'s answered yet. If they\'re busy sending you the link, they\'ll be back in a moment'] };
const SIZES = { war: [2, 6], brawl: [2, 4] };          // to begin with: a room for friends can be made any size
const clean = s => [...String(s).toUpperCase().replace(/^.*#JOIN=/, '')].filter(c => LETTERS.includes(c)).join('').slice(0, 5);

export class Screen {
  /** code: letters from a link (asked: somebody sent it) or typed before. why: what ended the last room, if something did. */
  constructor(game, { code = '', asked = false, why = '' } = {}) {
    Object.assign(this, { game, name: 'online', stage: 'table', turn: 0 });
    this.code = clean(code);
    const { me, setup } = game.memory;
    this.mode = (setup.versus || setup.mode) === 'brawl' ? 'brawl' : 'war';
    this.body = h('div.on-body');
    this.who = h('p.on-who');
    this.field = h('input', { type: 'text', maxlength: 14, value: me.name, autocomplete: 'nickname', spellcheck: 'false', placeholder: 'A made-up one', onchange: () => this.rename(), onkeydown: e => this.typing(e) });
    this.card = h('aside.on-card.paper', null,
      h('div.on-you', null, head(me.hero), h('div', null, this.who, h('button.plain', { onclick: () => this.change() }, 'Change hero'))),
      h('label.on-name', null, h('span', null, 'Your name, in rooms with friends'), this.field),
      h('p.on-note', null, 'Online matches connect players\' devices directly, so the people you play with could see your IP address. Playing with bots or on the same screen never does.'));
    write(this.who, `You're playing ${HEROES[me.hero].name}`);
    this.el = h('section.sub.online', { 'aria-label': 'Versus online' }, h('div.scrim'), h('button.plain.to-back', { onclick: () => this.back() }, glyph('back'), 'Back'),
      h('div.sub-in', null, h('h2.sub-name', null, 'Versus'), this.body), this.card);
    if (why) this.fail(why);
    else if (asked && this.code.length === 5) this.invited();
    else this.choose();
  }
  enter() {
    this.pose();
    if (this.game.view && this.game.scene === this.game.table) this.game.pose(true);
    animate(this.card, [{ transform: 'translateX(106%)' }, { transform: 'none' }], { duration: 230 });
    const first = this.state === 'invited' ? this.body.querySelector('button') : this.code && this.joinBtn;
    if (first) first.focus({ preventScroll: true });
  }
  /** Your hero stands at the right, over your card. */
  pose() {
    const { table, memory } = this.game;
    if (!table) return;
    table.spin = calm() ? 0 : 15;
    table.show(memory.me.hero, memory.me.skin, 0);
  }
  progress(k) {
    if (k >= 1) this.pose();
  }
  shot(w, t) {
    this.pose();
    return this.game.table.shot(w, t, 'right-' + this.game.shape);
  }

  // ---------------------------------------------------------------- the three ways in
  choose(first = 'quick') {
    this.state = 'choose';
    const { memory } = this.game, sizes = () => SIZES[this.mode].map(n => sizeName(this.mode === 'war', n)), at = () => (memory.setup.duel ? 0 : 1), keep = o => {
      memory.put('setup', o);
      this.game.click('move');
    };
    const size = dial('Size', sizes(), at(), i => keep({ duel: !i })), way = dial('Game', ['Timeline War', 'Brawl'], this.mode === 'war' ? 0 : 1, i => {
      this.mode = i ? 'brawl' : 'war';
      keep({ versus: this.mode });
      size.rename(sizes(), at());
    });
    this.flaps = new Flaps(5, { cls: 'on-code', label: false, onturn: () => this.game.click('type') });
    this.input = h('input.on-letters', { type: 'text', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', inputmode: 'text', 'aria-label': 'The room\'s five letters', value: this.code,
      oninput: () => this.letters(), onkeydown: e => this.typing(e), onfocus: () => flag(this.cells, 'is-in', true), onblur: () => flag(this.cells, 'is-in', false) });
    this.at = h('i.on-at');
    this.cells = h('div.on-cells', null, this.flaps.el, this.at, this.input);
    this.joinBtn = h('button.go.on-join', { onclick: () => this.join() }, 'Join');
    this.body.replaceChildren(
      h('div.on-quick', null, h('button.row.row-play', { 'data-first': first === 'quick' && !this.code, onclick: () => this.quick() }, h('b', null, 'Find an opponent'), h('span', null, 'or a bot until one turns up')), h('div.on-dials', null, way.el, size.el)),
      h('button.row', { onclick: () => this.create() }, h('b', null, 'Challenge a friend'), h('span', null, 'you get a link to send them')),
      h('div.on-with', null, h('b', null, 'Join a room'), this.cells, this.joinBtn));
    this.letters(true);
    if (first === 'code') this.input.focus({ preventScroll: true });
  }
  /** Somebody sent the link that brought them here: one thing to press. */
  invited() {
    this.state = 'invited';
    this.body.replaceChildren(h('div.on-fail', null, h('h3.anton', null, 'You\'ve been challenged'), h('p', null, `Somebody's waiting to fight you in room ${this.code}.`),
      h('div.on-next', null, h('button.go', { 'data-first': true, onclick: () => this.join() }, 'Take them on'), h('button.plain', { onclick: () => this.choose() }, 'Other ways in'))));
  }
  letters(now = false) {
    const code = this.input.value = clean(this.input.value);
    this.code = code;
    this.flaps.set(code, { now });
    this.joinBtn.disabled = code.length < 5;
    this.at.style.setProperty('--at', Math.min(4, code.length));
    if (!now && code.length === 5) this.joinBtn.focus({ preventScroll: true });
  }
  /** Keys while typing: Enter goes, Escape and up and down leave the field. */
  typing(e) {
    const act = { Escape: 'back', ArrowUp: 'up', ArrowDown: 'down' }[e.key];
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.target === this.input) this.join();
      else this.rename();
    } else if (act) {
      e.preventDefault();
      e.stopPropagation();
      if (act === 'back') this.body.querySelector('button').focus({ preventScroll: true });
      else this.game.menu(act, 'keys');
    }
  }
  /** On a gamepad the letters turn with up and down. */
  menu(act, device) {
    if (document.activeElement !== this.input || !String(device).startsWith('pad')) return false;
    const last = this.code.slice(-1), i = LETTERS.indexOf(last), n = LETTERS.length;
    if (act === 'up' || act === 'down') this.input.value = this.code.slice(0, -1) + LETTERS[last ? (i + (act === 'up' ? 1 : n - 1)) % n : 0];
    else if (act === 'ok' && this.code.length === 5) return this.join(), true;
    else if ((act === 'right' || act === 'ok') && this.code.length < 5) this.input.value += 'A';
    else if (act === 'left' && this.code) this.input.value = this.code.slice(0, -1);
    else return false;
    this.code = clean(this.input.value);
    this.flaps.set(this.code);
    this.joinBtn.disabled = this.code.length < 5;
    this.at.style.setProperty('--at', Math.min(4, Math.max(0, this.code.length - 1)));
    return true;
  }

  // ---------------------------------------------------------------- connecting
  me() {
    const { me } = this.game.memory;
    return { name: me.name, hero: me.hero, skin: me.skin, odds: this.game.odds };
  }
  /** What's to be played: { mode, size }. */
  get what() {
    return { mode: this.mode, size: SIZES[this.mode][this.game.memory.setup.duel ? 0 : 1] };
  }
  quick() {
    this.last = () => this.quick();
    this.kind = 'quick';
    return this.reach('looking', on => quickMatch({ ...this.me(), ...this.what, onStatus: on }));
  }
  create() {
    this.last = () => this.create();
    this.kind = 'create';
    const { setup, level } = this.game.memory;
    return this.reach('opening', () => createRoom({ ...this.me(), ...this.what, level, map: this.mode === 'war' ? setup.map : setup.arena }));
  }
  join() {
    if (this.code.length < 5) return this.input.focus();
    this.last = () => this.join();
    this.kind = 'join';
    return this.reach('joining', (on, stop) => joinRoom(this.code, this.me(), { onStatus: on, stop }));
  }
  async reach(first, go) {
    const { game } = this, turn = ++this.turn;
    this.state = 'busy';
    game.click('pick');
    const board = new Flaps(8, { cls: 'on-state', bare: true }), words = h('p.on-words'), say = s => {
      if (turn !== this.turn || !BUSY[s]) return;
      board.set(BUSY[s][0]);
      write(words, BUSY[s][1]);
      game.say(BUSY[s][1]);
    };
    this.body.replaceChildren(h('div.on-busy', null, board.el, words, h('button.plain', { 'data-first': true, onclick: () => this.back() }, 'Cancel')));
    this.body.querySelector('button').focus({ preventScroll: true });
    say(first);
    try {
      const room = await go(say, () => turn !== this.turn || game.gone);
      if (turn !== this.turn || game.gone) return room.leave();
      game.click('join');
      enter(game, room);
    } catch (e) {
      if (turn !== this.turn) return;
      if (!e.code) console.error(e);
      this.fail(FAILURES[e.code] ? e.code : 'offline');
    }
  }
  fail(why) {
    this.state = 'failed';
    this.turn++;
    let [title, words, next] = FAILURES[why];
    if (why === 'full' && this.kind === 'quick') [title, words, next] = ['Every room is full', 'There\'s a match on in all of them. One usually ends within a few minutes.', ['again', 'bots']];
    if (!this.last) next = next.filter(n => n !== 'again');
    const DO = {
      again: ['Try again', () => this.last()], bots: ['Play with bots', () => this.game.go('pick', { why: 'play' })], create: ['Challenge a friend', () => this.create()], quick: ['Find an opponent', () => this.quick()],
      retype: ['Type it again', () => { this.code = ''; this.choose('code'); }], reload: ['Reload the page', () => location.reload()],
    };
    this.game.click('no');
    this.game.say(`${title}. ${words}`);
    this.body.replaceChildren(h('div.on-fail', null, h('h3.anton', null, title), h('p', null, words),
      h('div.on-next', null, next.map((n, i) => h(i ? 'button.plain' : 'button.go', { 'data-first': !i, onclick: DO[n][1] }, DO[n][0])), h('button.plain', { onclick: () => this.choose() }, 'Other ways in'))));
    if (this.game.root.contains(document.activeElement)) this.body.querySelector('button').focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- you
  rename() {
    const name = this.field.value.replace(/[^A-Za-z0-9 .'-]/g, '').replace(/ +/g, ' ').trim().slice(0, 14);
    this.field.value = name;
    this.game.memory.put('me', { name });
  }
  change() {
    const { game, code } = this, asked = this.state === 'invited', back = () => game.go('online', { code, asked });
    game.click('pick');
    game.go('pick', { onpick: back, back });
  }
  back() {
    this.turn++;
    if (this.state === 'choose') return this.game.go('title');
    this.choose();
    this.body.querySelector('[data-first], button').focus({ preventScroll: true });
  }
  close() {
    this.turn++;
    this.rename();
  }
}
