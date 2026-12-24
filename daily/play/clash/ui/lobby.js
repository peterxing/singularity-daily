// The lobby: two sides facing each other across the code, or a brawl's whole field. The host chooses what's played and starts it; in a
// public room the clock does.
import { FFA_COLORS, HEROES, MAPS, TEAMS } from '../data.js';
import { animate, flag, h, listOf, plural, write } from './dom.js';
import { portraitUrl } from './art.js';
import { Flaps } from './flap.js';
import { glyph } from './icons.js';
import { LINK, canShare, copy, listen, share } from './party.js';
import { dial, skinColours, strip } from './pick.js';
import { ARENAS, LEVELS, MODES, WARS, sizeName } from './setup.js';

const SIZES = { war: [2, 4, 6, 8], brawl: [2, 3, 4, 5, 6] };

/** Somebody's place on the stage: who they are, what they're playing and whether they're ready. */
export class Stand {
  constructor({ onkick } = {}) {
    this.img = h('img', { alt: '', draggable: 'false' });
    this.name = h('b.st-name');
    this.note = h('span.st-note');
    this.kick = h('button.st-kick', { hidden: true, onclick: () => onkick(this.slot) }, glyph('cross'));
    this.el = h('li.stand', null, this.img, h('div.st-card', null, this.name, this.note), this.kick);
  }
  /** o: { slot, name, hero, note, ready, you, color, flip, kick } */
  set(o) {
    this.slot = o.slot;
    if (o.hero !== this.hero) {
      this.hero = o.hero;
      this.img.src = portraitUrl(o.hero);
      animate(this.img, [{ transform: `translateY(8%)${o.flip ? ' scaleX(-1)' : ''}`, opacity: 0 }, { transform: o.flip ? 'scaleX(-1)' : 'none', opacity: 1 }], { duration: 160 });
    }
    flag(this.img, 'flip', !!o.flip);
    flag(this.el, 'is-you', !!o.you);
    flag(this.el, 'bot', !!o.bot);
    flag(this.el, 'ready', !!o.ready);
    if (o.color) this.el.style.setProperty('--side', o.color);
    write(this.name, o.name);
    flag(this.name, 'is-long', o.name.length > 8);     // up to fourteen letters, in a place that may be narrow
    write(this.note, o.note);
    this.kick.hidden = !o.kick;
    if (o.kick) this.kick.setAttribute('aria-label', `Take ${o.name} out of the room`);
  }
}

export class Screen {
  constructor(game) {
    const room = game.room;
    Object.assign(this, { game, room, name: 'lobby', off: [], stands: [] });
    this.code = room.public ? null : new Flaps(5, { cls: 'lb-code', text: '     ' });
    this.secs = room.public ? new Flaps(2, { cls: 'lb-code', align: 'right' }) : null;
    this.here = h('p.lb-here');
    this.copied = h('span', null, 'Copy the link');
    this.top = h('div.lb-top', null, h('div.lb-left', null, h('button.plain', { onclick: () => this.back() }, glyph('back'), 'Leave'), this.here),
      room.public ? h('div.lb-key', null, h('span', null, 'Starts in'), this.secs.el) : h('div.lb-key', null, h('span', null, 'Room'), this.code.el),
      h('div.lb-send', null, room.public ? null : h('button.plain', { onclick: () => this.copy() }, glyph('copy'), this.copied), !room.public && canShare() ? h('button.plain', { onclick: () => this.send() }, glyph('share'), 'Send it') : null));
    this.sides = [0, 1].map(t => {
      const list = h('ul.lb-seats');
      return { list, el: h('section.lb-side.s' + t, { style: { '--side': TEAMS[t].color, '--deep': TEAMS[t].deep }, 'aria-label': TEAMS[t].name }, h('b.lb-big', { 'aria-hidden': 'true' }, TEAMS[t].name), list) };
    });
    this.field = h('div.lb-field', null, this.sides.map(s => s.el));
    this.strip = strip((k, focus) => this.hero(k, focus));
    this.swatches = h('div.pk-skins', { role: 'group', 'aria-label': 'Colours' });
    this.swap = h('button.plain.lb-swap', { onclick: () => this.change() }, 'Switch sides');
    this.terms = h('div.pk-terms', { role: 'group', 'aria-label': 'What\'s being played' });
    this.go = room.public ? null : h('button.go.pk-fight', { 'data-first': true, onclick: () => this.press() });
    this.wait = h('p.lb-wait');
    this.el = h('section.lobby', { 'aria-label': 'The room' }, this.top, this.field, h('div.lb-foot', null, h('div.lb-mine', null, h('div.lb-look', null, this.swatches, this.swap), this.strip.el), h('div.lb-play', null, this.terms, this.go, this.wait)));
    if (room.isHost && !room.public) this.dials();
    this.off.push(listen(room, 'state', s => this.show(s)));
    if (room.state) this.show(room.state);
  }
  enter() {
    if (this.code) setTimeout(() => this.code.set(this.room.code, { turns: 4 }), 180);
    this.sides.forEach((s, t) => animate(s.el, [{ transform: `translateX(${t ? 100 : -100}%)` }, { transform: 'none' }], { duration: 260 }));
    this.game.asleep = true;                           // the lobby covers the world, so it needn't be drawn
  }
  close() {
    for (const f of this.off) f();
  }

  // ---------------------------------------------------------------- what the host changes
  dials() {
    const { room, game } = this, set = o => {
      game.click('pick');
      room.hostSet(o);
    };
    const s = room.state, war = () => room.state.mode === 'war', maps = () => (war() ? WARS : ARENAS), people = () => room.state.slots.filter(o => !o.bot).length, sizes = () => SIZES[room.state.mode].filter(n => n >= people());
    const sizeWords = () => sizes().map(n => sizeName(war(), n));
    this.set = {
      mode: dial('Game', ['Timeline War', 'Brawl'], s.mode === 'war' ? 0 : 1, i => set({ mode: i ? 'brawl' : 'war' })),
      map: dial('Map', maps().map(k => MAPS[k].name), 0, i => set({ map: maps()[i] })),
      size: dial('Size', sizeWords(), 0, i => set({ size: sizes()[i] })),
      level: dial('Bots', LEVELS.map(l => `${l} bots`), s.level, i => set({ level: i })),
    };
    this.words = { maps, sizes, sizeWords };
    this.terms.replaceChildren(...Object.values(this.set).map(d => d.el));
  }

  // ---------------------------------------------------------------- what the room says
  show(s) {
    const war = s.mode === 'war', { room } = this, me = s.slots.find(o => o.you), people = s.slots.filter(o => !o.bot), bots = s.slots.length - people.length;
    this.me = me;
    flag(this.el, 'brawl', !war);
    flag(this.el, 'duel', s.slots.length === 2);
    while (this.stands.length < s.slots.length) this.stands.push(new Stand({ onkick: i => room.kick(i) }));
    s.slots.forEach((o, i) => {
      const st = this.stands[i], home = this.sides[war ? o.team : 0].list, note = o.bot ? 'bot' : o.host ? (o.you ? 'you, the host' : 'the host') : o.ready ? (o.you ? 'you, ready' : 'ready') : o.you ? 'you' : 'choosing';
      if (st.el.parentNode !== home) home.append(st.el);
      st.set({ slot: o.slot, hero: o.hero, name: o.bot || room.public ? HEROES[o.hero].name : o.name, note: room.public && !o.bot ? (o.you ? 'you' : o.name) : note, bot: o.bot, you: o.you, ready: o.ready && !o.bot, flip: war && o.team === 1, color: war ? TEAMS[o.team].color : FFA_COLORS[i % FFA_COLORS.length], kick: room.isHost && !room.public && !o.bot && !o.you });
    });
    for (const st of this.stands.splice(s.slots.length)) st.el.remove();
    for (const side of this.sides) side.list.dataset.n = side.list.children.length;

    if (this.secs && s.startsIn != null) {
      if (s.startsIn <= 3 && s.startsIn > 0 && s.startsIn !== this.left) this.game.click('tick');
      this.left = s.startsIn;
      this.secs.set(String(s.startsIn));
    }
    write(this.here, people.length < 2 ? (room.public ? 'Nobody else is here yet. Fight a bot until somebody turns up.' : 'Send a friend the link. You can fight a bot until they turn up.')
      : s.slots.length === 2 ? 'Your opponent\'s here.' : `${plural(people.length, 'person', 'people')} here.${bots ? ' Bots take the empty places.' : ''}`);
    if (people.length > (this.were || people.length)) this.game.click('join');
    this.were = people.length;
    if (this.set) {
      const { maps, sizes, sizeWords } = this.words;
      this.set.mode.set(war ? 0 : 1);
      this.set.map.rename(maps().map(k => MAPS[k].name), Math.max(0, maps().indexOf(s.map)));
      this.set.map.el.hidden = maps().length < 2;
      this.set.size.rename(sizeWords(), Math.max(0, sizes().indexOf(s.slots.length)));
      this.set.level.set(s.level);
    } else {
      const said = [MODES[s.mode], sizeName(war, s.slots.length), war ? '' : MAPS[s.map].name, bots ? `${LEVELS[s.level]} bots` : ''].filter(Boolean).join(', ');
      if (said !== this.said) {
        this.said = said;
        this.terms.replaceChildren(h('p', null, said));
      }
    }
    this.swap.hidden = !war || !s.slots.some(o => o.bot && me && o.team !== me.team);   // it's a bot you change places with
    if (me && !this.mine && !room.isHost && me.hero !== this.game.memory.me.hero) room.set({ hero: this.game.memory.me.hero, skin: this.game.memory.me.skin });   // back from standing in for a bot
    if (me && (me.hero !== this.mine || me.skin !== this.skin)) {
      this.mine = me.hero;
      this.skin = me.skin;
      this.strip.mark(me.hero);
      this.colours();
    }
    if (!this.go) return;
    const late = people.filter(o => !o.ready && !o.host).map(o => o.name), soon = s.startsIn != null && !room.isHost;   // they walked in on the host fighting bots: it starts by itself
    write(this.go, soon ? `Starting in ${s.startsIn}` : room.isHost ? 'Start' : me && me.ready ? 'Not ready after all' : 'I\'m ready');
    flag(this.go, 'is-quiet', soon || (!room.isHost && !!me && me.ready));
    write(this.wait, soon ? '' : room.isHost ? (late.length ? `Waiting for ${listOf(late)}, or start without waiting.` : '') : me && me.ready ? 'The host starts the match.' : '');
  }

  // ---------------------------------------------------------------- what you change
  hero(k, focus) {
    if (focus || k === this.mine) return;
    this.game.click('move');
    this.game.memory.put('me', { hero: k, skin: 0 });
    this.room.set({ hero: k, skin: 0 });
  }
  colours() {
    this.swatches.replaceChildren(...skinColours(this.game, this.mine).map(([a, b], i) => h('button.pk-skin' + (i === this.skin ? '.is-on' : ''), { 'aria-label': `Colours ${i + 1}`, style: { '--a': a, '--b': b },
      onclick: () => {
        this.game.click('pick');
        this.game.memory.put('me', { skin: i });
        this.room.set({ skin: i });
      } })));
  }
  change() {
    this.game.click('pick');
    this.room.set({ team: this.me.team ^ 1 });
  }
  press() {
    this.game.click('go');
    if (this.room.isHost) this.room.start();
    else this.room.set({ ready: !(this.me && this.me.ready) });
  }
  async copy() {
    const ok = await copy(LINK + this.room.code);
    this.game.click(ok ? 'pick' : 'no');
    write(this.copied, ok ? 'Copied' : 'Send them the letters');
    setTimeout(() => write(this.copied, 'Copy the link'), 1800);
  }
  send() {
    this.game.click('pick');
    share({ title: 'Singularity: Clash of Futures', text: `Join my match. The room is ${this.room.code}.`, url: LINK + this.room.code });
  }
  back() {
    const { game, room } = this;
    room.leave();
    if (game.room === room) game.room = null;
    game.go('online');
  }
}
