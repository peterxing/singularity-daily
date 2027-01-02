// A hero's file, on paper: who they are, and each power with the forecast behind it, its odds and its date. The entry in focus opens to
// the forecast's own words.
import { HEROES } from '../data.js';
import { SLOT } from '../sim/world.js';
import { flag, h, percent, sure, write } from './dom.js';
import { Flaps } from './flap.js';
import { powerIcon } from './icons.js';

const JUDGED = { right: 'Judged right on the site, so it always comes true here.', wrong: 'Judged wrong on the site, so it never comes true here.', partly: 'Judged partly right on the site, so it\'s a coin toss here.' };
const JUDGE = { right: 'judged right', wrong: 'judged wrong', partly: 'judged partly right' };
export const forecastUrl = fid => `https://peterxing.com/#/forecasts/${fid}`;

export class HeroFile {
  constructor(game) {
    this.game = game;
    this.name = h('h2.hf-name');
    this.role = h('p.hf-role');
    this.bio = h('p.hf-bio');
    this.entries = SLOT.map((slot, i) => this.entry(slot, i));
    this.el = h('article.hf.paper', { 'aria-live': 'polite' }, h('header', null, this.name, h('div', null, this.role, this.bio)), h('div.hf-list', null, this.entries.map(e => e.el)));
  }

  entry(slot, i) {
    const e = { slot, i, odds: new Flaps(3, { align: 'right', label: false, stagger: 18 }), icon: h('span.hf-icon'), title: h('b.hf-title'), desc: h('p.hf-desc'), yes: h('span'), sure: h('b.hf-sure'), date: h('span.hf-date'), words: h('p.hf-words') };
    e.top = h('button.hf-top', { 'aria-expanded': 'false', onfocus: () => this.open(i) }, e.icon, e.title, e.date, h('span.hf-odds', null, e.odds.el, e.sure));
    e.el = h('div.hf-entry', { onpointerenter: ev => ev.pointerType === 'mouse' && this.open(i), onclick: () => this.open(i) }, e.top, h('div.hf-more', null, e.desc, ' ', h('p.hf-yes', null, h('i', null, 'If it comes true: '), e.yes), e.words));
    return e;
  }

  show(hero) {
    const d = HEROES[hero];
    this.hero = hero;
    write(this.name, d.name);
    write(this.role, `${d.role}, ${{ Easy: 'easy to play', Medium: 'takes a little practice', Hard: 'hard to master' }[d.level] || d.level}`);
    write(this.bio, d.bio);
    for (const e of this.entries) {
      const a = d[e.slot], o = this.game.odds[a.fid] || { p: 0.5, when: '', text: '' }, known = o.p >= 1 || o.p <= 0;
      e.icon.replaceChildren(powerIcon(hero, e.slot));
      write(e.title, a.name);
      write(e.desc, a.desc);
      write(e.yes, a.yes);
      e.odds.el.hidden = known;                        // the chance it's really rolled at: a judged forecast always or never comes true
      if (!known) e.odds.set(percent(o.p));
      write(e.sure, known ? sure(o.p) : '');
      write(e.date, o.settled ? JUDGE[o.settled] : o.when.replace('~', 'around '));
      e.top.setAttribute('aria-label', [a.name, sure(o.p), o.settled ? JUDGE[o.settled] : o.when.replace('~', 'around ')].filter(Boolean).join(', '));   // the flaps are a picture: say the odds
      e.words.replaceChildren(o.settled || !o.when ? '' : h('b.hf-when', null, o.when.replace('~', 'Around ') + ': '), h('span', null, o.text.replace(/\.?$/, '. ')), o.settled ? h('b', null, JUDGED[o.settled] + ' ') : '', h('a', { href: forecastUrl(a.fid), target: '_blank', rel: 'noopener' }, 'Read the forecast'));
    }
    this.open(this.opened ?? 0);
  }
  open(i) {
    this.opened = i;
    this.entries.forEach((e, k) => {
      flag(e.el, 'is-open', k === i);
      e.top.setAttribute('aria-expanded', String(k === i));
    });
  }
}
