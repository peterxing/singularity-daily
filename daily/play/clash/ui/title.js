// The title: the words and the menu, usable before anything else has arrived. The year beside the name is the one the world behind is in.
import { h } from './dom.js';
import { Flaps } from './flap.js';
import { glyph } from './icons.js';
import { today } from './save.js';

const FORECASTS = 'https://peterxing.com/#/forecasts';

export class Title {
  constructor(game) {
    this.name = 'title';
    this.game = game;
    this.flap = new Flaps(4, { cls: 't-year', text: '2026', label: false });
    this.asOf = h('span', null, 'today\'s odds');
    this.daily = h('span', null, this.dailyWords());
    const row = (label, words, go, cls = '', first = false) => h('button.row' + cls, { onclick: go, 'data-first': first }, h('b', null, label), words && (words.nodeType ? words : h('span', null, words)));
    this.menuEl = h('nav.menu', { 'aria-label': 'Menu' },
      row('Play', '3 a side with bots, about six minutes', () => this.to('pick', { why: 'play' }), '.row-play', true),
      row('Versus online', 'fight a friend or a stranger', () => this.to('online')),
      row('Today\'s match', this.daily, () => this.to('pick', { why: 'daily' })),
      row('Same screen', '2 to 4 players', () => this.to('seats')),
      row('Practice', 'nobody hits back', () => this.to('pick', { why: 'practice' })),
      row('How to play', '', () => this.to('howto')),
      row('Settings', '', () => this.to('settings')));
    this.foot = h('p.t-foot', null, 'Every power here is one of Peter Xing\'s dated forecasts about AI, rolled at ', this.asOf, '. ',
      h('a', { href: FORECASTS, target: '_blank', rel: 'noopener' }, 'Read the forecasts'));
    const full = document.fullscreenEnabled || document.webkitFullscreenEnabled ? h('button.plain.t-full', { 'aria-label': 'Full screen', title: 'Full screen', onclick: () => game.full() }, glyph('full')) : null;
    this.el = h('section.title', { 'aria-label': 'Singularity: Clash of Futures' }, h('div.scrim'), full,
      h('div.t-in', null,
        h('h1', null, h('span.t-name', null, 'Singularity', h('span.sr', null, ': '), this.flap.el), h('span.t-big', null, h('span', null, 'Clash of '), h('span', null, 'Futures'))),
        this.menuEl, this.foot));
    this.data();
  }
  to(name, params) {
    this.game.click('pick');
    this.game.go(name, params);
  }
  dailyWords() {
    const d = this.game.memory.daily;
    if (d.day !== today()) return 'the same future for everyone';
    return `${d.won ? 'won' : 'lost'} today, ${d.right} of ${d.made} called right`;
  }
  /** The live forecasts are in: say how fresh the odds are. */
  data() {
    if (this.game.asOf) this.asOf.textContent = `its real odds as of ${this.game.asOf}`;
  }
  /** While the world loads, the board counts towards it. */
  progress(k) {
    if (this.lit) return;
    if (k >= 1) this.lit = true;
    this.flap.set(String(2026 + Math.round(14 * k)));
  }
  year(y) {
    this.flap.set(String(Math.min(2040, Math.floor(y))));
  }
  /** No 3D in this browser: say so, and show who you'd be playing. */
  flat(why) {
    if (this.sorry) return;
    this.sorry = h('p.t-sorry', null, why === 'nogl' ? 'This game is drawn in 3D with WebGL 2, and this browser doesn\'t have it or has it turned off. A current Chrome, Edge, Firefox or Safari will run it.'
      : 'The 3D picture couldn\'t start. Reloading the page usually fixes it. ', why === 'nogl' ? null : h('button.go', { onclick: () => location.reload() }, 'Reload the page'));
    this.menuEl.replaceWith(this.sorry);
    this.el.classList.add('is-flat');
    this.el.prepend(h('div.t-cast', { 'aria-hidden': 'true' }, ['helia', 'docket', 'overtime', 'divi', 'lace'].map(k => h('img', { src: new URL(`../art/${k}.webp`, import.meta.url).href, alt: '' }))));
  }
}
export { Title as Screen };
