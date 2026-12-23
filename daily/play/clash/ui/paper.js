// The front page of the future you made, as elements: masthead, headline, photograph, the timeline as a table, the players and a few honours.
import { HEROES } from '../data.js';
import { h } from './dom.js';
import { head } from './art.js';
import { forecastUrl } from './file.js';
import { glyph } from './icons.js';
import { plate } from './print.js';
import { caption, deck, edition, headline, honours, table, tallies, tally, timeline } from './story.js';

const MASTHEAD = 'The Singularity Daily';

/** Everything the page says, gathered once so the page and the share card agree. */
export function gather(report) {
  const { world: w, info, photo, locals, calls } = report, many = locals.length > 1, rows = timeline(w, calls.get(locals[0]) || new Map(), report.book);
  const people = locals.map(slot => ({ name: (w.heroes.find(o => o.slot === slot) || {}).name, calls: calls.get(slot) }));
  return { w, info, photo, rows, headline: headline(w), deck: deck(w), edition: edition(w, info), tally: many ? tallies(rows, people) : tally(rows), many, table: table(w), honours: honours(w, report.known), caption: caption(photo) };
}

const row = many => r => h('li' + (r.yes ? '.yes' : '.no'), null, h('span.fp-date', null, r.date), h('a.fp-title', { href: forecastUrl(r.fid), target: '_blank', rel: 'noopener' }, r.title), h('span.fp-odds', null, r.odds),
  h('span.fp-came', null, r.yes ? 'happened' : 'didn\'t'), many ? null : h('span.fp-call' + (r.call ? (r.right ? '.good' : '.bad') : ''), null, r.call ? [r.call === 1 ? 'yes' : 'no', glyph(r.right ? 'tick' : 'cross', r.right ? 'right' : 'wrong')] : ''));

export class FrontPage {
  constructor(page) {
    this.page = page;
    const { edition: e, w } = page, war = w.war;
    this.line = h('h2.fp-headline', null, h('span', null, page.headline));
    this.print = h('div.fp-print', { role: 'img', 'aria-label': page.caption });
    const board = h('table.fp-table', null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, war ? 'The sides' : 'The field'), h('th', { scope: 'col' }, 'Knockouts'), h('th', { scope: 'col' }, 'Falls'), h('th', { scope: 'col' }, 'Damage'))),
      h('tbody', null, page.table.map((p, i) => h('tr' + (war && i && p.team !== page.table[i - 1].team ? '.fp-other' : ''), null, h('th', { scope: 'row' }, head(p.hero), h('span', null, p.name, p.you ? h('small', null, 'you') : null)),
        h('td', null, String(p.kos)), h('td', null, String(p.falls)), h('td', null, `${p.dmg}%`)))));
    const years = page.rows.length ? h('section.fp-years' + (page.many ? '.is-many' : ''), null, page.tally ? h('p.fp-tally', null, page.tally.text) : null,
      h('div.fp-cols', { 'aria-hidden': 'true' }, h('span', null, 'The timeline'), h('span', null, 'Odds'), h('span', null, 'Came true?'), page.many ? null : h('span', null, 'You said')), h('ol', null, page.rows.map(row(page.many)))) : null;
    this.el = h('article.fpage.paper', { 'aria-label': 'The front page' },
      h('div.fp-top', null, h('span', null, e.date), h('span.fp-made', null, e.made), h('span', null, e.daily || 'peterxing.com/play')),
      h('div.fp-mast', null, MASTHEAD),
      this.line, h('p.fp-deck', null, page.deck),
      h('div.fp-body', null, page.photo ? h('figure.fp-photo', null, this.print, h('figcaption', null, page.caption)) : null, years,
        h('div.fp-under', null, board, page.honours.length ? h('div.fp-honours', null, h('h3', null, 'Also in this future'), page.honours.map(t => h('p', null, t))) : null)));
  }

  /** Set the headline to fill the measure, on one line if it can be big enough and two if not, and print the photograph at its size. */
  set() {
    const box = this.line, words = box.firstChild, wide = box.clientWidth;
    if (!wide) return;
    const low = this.el.closest('.clash').dataset.shape, u = parseFloat(getComputedStyle(this.el).getPropertyValue('--u')) || 1, max = { wide: 132, low: 60, tall: 60 }[low] * u, one = { wide: 84, low: 40, tall: 200 }[low] * u;
    box.style.fontSize = '100px';
    words.style.whiteSpace = 'nowrap';
    const line = (wide / words.offsetWidth) * 100;
    if (line >= one) {
      box.style.fontSize = `${Math.min(max, line * 0.995)}px`;
      return this.expose(u);
    }
    words.style.whiteSpace = 'normal';                 // two lines (three on a phone): the biggest size that still fits them
    let lo = 20, hi = max;
    const lines = low === 'tall' ? 3.3 : 2.3;
    for (let i = 0; i < 9; i++) {
      const mid = (lo + hi) / 2;
      box.style.fontSize = `${mid}px`;
      if (words.offsetHeight <= mid * 0.93 * lines && words.scrollWidth <= wide + 1) lo = mid;
      else hi = mid;
    }
    box.style.fontSize = `${lo}px`;
    this.expose(u);
  }
  expose(u) {
    const { photo } = this.page, w = this.print.clientWidth, t = this.print.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (!photo || !w || w === this.printed) return;
    this.printed = w;
    photo.neg.ready.then(ok => { if (ok && w === this.printed) this.print.replaceChildren(plate(photo.neg, w * dpr, t * dpr, Math.max(3.4, 4 * Math.min(1.25, u)) * dpr)); });
  }
}
export { HEROES };
