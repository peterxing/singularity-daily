// The hero pick: the hero turning on the stage, their file on paper beside them, all eight along the foot, and one big button. What you're
// playing is a line on the board above it: press a part to turn it over to the next choice.
import { HEROES, HERO_KEYS, MAPS } from '../data.js';
import { animate, calm, flag, h, longDay, write } from './dom.js';
import { head } from './art.js';
import { HeroFile } from './file.js';
import { glyph } from './icons.js';
import { ARENAS, LEVELS, WARS, dailyCast, dailyMatch, practiceMatch, soloMatch } from './setup.js';
import { today } from './save.js';

/** A row of heads to choose from. */
export function strip(onpick) {
  const tiles = HERO_KEYS.map(k => h('button.pk-tile', { 'aria-label': `${HEROES[k].name}, ${HEROES[k].role}`, 'aria-pressed': 'false', onclick: () => onpick(k), onfocus: () => onpick(k, true) }, head(k), h('b', { 'aria-hidden': 'true' }, HEROES[k].name)));
  return { el: h('div.pk-strip', { role: 'group', 'aria-label': 'Heroes' }, tiles), mark: hero => tiles.forEach((t, i) => {
    flag(t, 'is-on', HERO_KEYS[i] === hero);
    t.setAttribute('aria-pressed', String(HERO_KEYS[i] === hero));
  }) };
}

/** The two main colours of each of a hero's four variants, from the model itself. */
export function skinColours(game, hero) {
  const cast = game.view && game.view.cast, d = HEROES[hero];
  if (!cast) return [0, 1, 2, 3].map(() => [d.color, d.ink]);
  const { skins } = cast.model(hero).def, body = ['MAIN', 'LIGHT'].find(k => new Set(skins.map(s => s[k])).size > 1 && skins.some(s => s[k])), trim = ['SECOND', 'DARK', 'SKIN'].find(k => new Set(skins.map(s => s[k])).size > 1);
  return skins.map(s => [(body && s[body]) || d.color, (trim && s[trim]) || d.ink]);
}

/** A choice you turn over: pressing it moves to the next one. */
export function dial(label, words, value, onturn) {
  const text = h('b', null, words[value]), el = h('button.dial', { onclick: () => turn(1) }, text);
  let at = value;
  const set = i => {
    at = i;
    write(text, words[at]);
    el.setAttribute('aria-label', `${label}: ${words[at]}. Press for the next`);
  };
  const turn = by => {
    set((at + by + words.length) % words.length);
    animate(text, [{ transform: 'rotateX(90deg)' }, { transform: 'none' }], { duration: 130 });
    onturn(at);
  };
  set(value);
  return { el, set, turn, rename: (list, i) => { words = list; set(i); } };
}

export class Screen {
  constructor(game, { why = 'play', onpick = null, back = null } = {}) {
    Object.assign(this, { game, why, onpick, name: 'pick', stage: 'table', leave: back });
    const { memory } = game;
    this.hero = HEROES[memory.me.hero] ? memory.me.hero : 'docket';
    this.skin = memory.me.skin;
    this.file = new HeroFile(game);
    this.strip = strip((k, focus) => this.choose(k, focus));
    this.quote = h('p.pk-quote', { 'aria-hidden': 'true' });
    this.swatches = h('div.pk-skins', { role: 'group', 'aria-label': 'Colours' });
    this.go = h('button.go.pk-fight', { 'data-first': true, onclick: () => this.fight() }, onpick ? 'Take this one' : why === 'practice' ? 'Practise' : 'Fight');
    this.el = h('section.pick', { 'aria-label': 'Choose your hero' }, h('button.plain.to-back', { onclick: () => this.back() }, glyph('back'), 'Back'),
      this.quote, this.swatches, this.file.el, this.strip.el, h('div.pk-foot', null, this.terms(), this.go));
    this.choose(this.hero, false, true);
  }

  /** What's being played, and how to change it. */
  terms() {
    const { memory } = this.game, { setup } = memory;
    if (this.onpick) return null;
    if (this.why === 'daily') {
      const { allies, rivals } = dailyCast(), heads = list => list.map(k => head(k, { label: HEROES[k].name }));
      return h('div.pk-terms.daily', null, h('span', null, `Today's match, ${longDay(today() + 'T12:00')}`), h('span.pk-cast', null, 'with', heads(allies), 'against', heads(rivals)));
    }
    if (this.why === 'practice') return h('div.pk-terms', null, h('p', null, 'Your powers come back fast, and your rival hardly ever hits.'));
    const save = o => {
      memory.put('setup', o);
      this.game.click('pick');
    };
    const war = () => setup.mode === 'war', sizes = () => (war() ? [1, 2, 3, 4].map(n => `${n} a side`) : [2, 3, 4, 5, 6].map(n => `${n} fighters`));
    const maps = () => (war() ? WARS : ARENAS).map(k => MAPS[k].name), mapAt = () => Math.max(0, war() ? WARS.indexOf(setup.map) : ARENAS.indexOf(setup.arena)), sizeAt = () => (war() ? setup.size - 1 : setup.brawlers - 2);
    const map = dial('Map', maps(), mapAt(), i => save(war() ? { map: WARS[i] } : { arena: ARENAS[i] }));
    const size = dial('Size', sizes(), sizeAt(), i => save(war() ? { size: i + 1 } : { brawlers: i + 2 }));
    const mode = dial('Game', ['Timeline War', 'Brawl'], war() ? 0 : 1, i => {
      save({ mode: i ? 'brawl' : 'war' });
      map.rename(maps(), mapAt());
      size.rename(sizes(), sizeAt());
      map.el.hidden = maps().length < 2;
    });
    const level = dial('Bots', LEVELS.map(l => `${l} bots`), memory.level, i => save({ level: i }));
    map.el.hidden = maps().length < 2;                 // one map is no choice
    this.dials = [mode, map, size, level];
    return h('div.pk-terms', { role: 'group', 'aria-label': 'What you\'re playing' }, this.dials.map(d => d.el));
  }

  /** Show a hero. Moving along the strip with keys shows them at once; pressing one a second time is the same as Fight. */
  choose(hero, focus = false, first = false) {
    if (hero === this.hero && !first) return void (focus || this.go.focus({ preventScroll: true }));
    if (hero !== this.hero) this.skin = 0;
    this.hero = hero;
    this.strip.mark(hero);
    this.file.show(hero);
    this.colours();
    write(this.quote, `“${HEROES[hero].lines.pick}”`);
    animate(this.quote, [{ transform: 'translateX(-12%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 170, delay: first ? 260 : 90, fill: 'backwards' });
    this.keep();
    if (!first) this.game.click('move');
  }
  colours() {
    const cols = skinColours(this.game, this.hero);
    this.swatches.replaceChildren(...cols.map(([a, b], i) => h('button.pk-skin' + (i === this.skin ? '.is-on' : ''), { 'aria-label': `Colours ${i + 1}`, 'aria-pressed': String(i === this.skin), style: { '--a': a, '--b': b }, onclick: () => this.dress(i) })));
  }
  dress(i) {
    this.skin = i;
    [...this.swatches.children].forEach((s, k) => {
      flag(s, 'is-on', k === i);
      s.setAttribute('aria-pressed', String(k === i));
    });
    this.keep();
    this.game.click('pick');
  }
  keep() {
    this.game.memory.put('me', { hero: this.hero, skin: this.skin });
    this.pose();
  }
  pose() {
    const { table } = this.game;
    if (!table) return;
    table.spin = calm() ? 0 : 15;
    table.show(this.hero, this.skin, 0);
  }

  enter() {
    this.pose();
    if (this.game.view && this.game.scene === this.game.table) this.game.pose(true);
    animate(this.file.el, [{ transform: 'translateX(104%)' }, { transform: 'none' }], { duration: 240 });
    animate(this.strip.el, [{ transform: 'translateY(130%)' }, { transform: 'none' }], { duration: 220 });
  }
  /** The world has arrived after we did. */
  progress(k) {
    if (k >= 1 && !this.lit && this.game.view) {
      this.lit = true;
      this.colours();
      this.pose();
    }
  }
  data() {
    this.file.show(this.hero);
  }
  shot(w, t) {
    this.pose();
    return this.game.table.shot(w, t, this.game.shape);
  }
  menu(act) {
    if (act !== 'prev' && act !== 'next') return false;
    const i = HERO_KEYS.indexOf(this.hero);
    this.choose(HERO_KEYS[(i + (act === 'next' ? 1 : 7)) % 8]);
    return true;
  }
  back() {
    if (this.leave) this.leave();
    else this.game.go('title');
  }
  fight() {
    const { game } = this;
    if (this.onpick) return this.onpick(this.hero, this.skin);
    game.click('go');
    if (game.table) game.table.react();
    this.go.disabled = true;
    const match = this.why === 'daily' ? dailyMatch(game.memory) : this.why === 'practice' ? practiceMatch(game.memory) : soloMatch(game.memory);
    game.play(match).then(() => { this.go.disabled = false; });    // still here if the match couldn't be had: let them try again
  }
}
