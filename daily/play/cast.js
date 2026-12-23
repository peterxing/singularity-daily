/* What's under the game on peterxing.com/play: the heroes and the forecasts behind their powers, what the clock might bring, and the
   breakthroughs, each with today's odds. The words come from the game's own data (clash/data.js) and the odds from the site's
   (daily/data/predictions.json and scorecard.json), exactly as the game reads them, so the page and the game can't disagree. */
import { CARDS, EVENTS, HEROES, HERO_KEYS, RARITY, buildOdds, rarityOf } from './clash/data.js';
import { FALLBACK } from './clash/odds-fallback.js';

const $ = id => document.getElementById(id), curl = t => window.sdCurl(t);
const h = (tag, attrs, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) e.setAttribute(k, v === true ? '' : v);
  e.append(...kids.filter(k => k != null).map(k => (typeof k === 'string' ? curl(k) : k)));
  return e;
};
const SIZE = { overtime: 672, fork: 591, lace: 420, docket: 607, divi: 862, helia: 585, placebo: 796, clickbait: 469 }; // each picture's width; all are 760 tall
const JUDGED = { right: 'judged right', partly: 'judged partly right', wrong: 'judged wrong' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const day = iso => (/^\d{4}-\d\d-\d\d/.test(iso || '') ? `${Number(iso.slice(8, 10))} ${MONTHS[iso.slice(5, 7) - 1]} ${iso.slice(0, 4)}` : '');
const forecast = fid => `./#/forecasts/${fid}`;

function draw(odds) {
  // a judged forecast shows what the game does with it: right always comes true, wrong never does, partly is a coin toss
  const pct = fid => {
    const { settled, odds: p } = odds[fid], word = { right: 'always', wrong: 'never' }[settled];
    return word ? h('b', { class: 'od wd' }, word) : h('b', { class: 'od' }, String(settled ? 50 : Math.round(p * 100)), h('i', null, '%'));
  };
  const when = fid => h('a', { class: 'wn', href: forecast(fid), title: curl(odds[fid].text) }, odds[fid].settled ? JUDGED[odds[fid].settled] : odds[fid].when);
  const power = p => h('li', null, pct(p.fid), h('div', null, h('p', { class: 'nm' }, h('b', null, p.name), when(p.fid)), h('p', null, p.desc), h('p', { class: 'ys' }, 'If it comes true: ', h('span', null, p.yes))));

  $('cast').replaceChildren(...HERO_KEYS.map(k => {
    const o = HEROES[k];
    return h('article', { class: 'hc', style: `--c:${o.color}` },
      h('div', { class: 'hp' }, h('img', { src: `daily/play/clash/art/${k}.webp`, width: SIZE[k], height: 760, alt: `${o.name}: ${o.look.charAt(0).toLowerCase()}${o.look.slice(1)}`, loading: 'lazy' })),
      h('h3', null, o.name),
      h('p', { class: 'rl' }, `${o.role} \u00b7 ${o.level.toLowerCase()} to play`),
      h('p', { class: 'bio' }, o.bio),
      h('details', { class: 'pw', open: true }, h('summary', null, 'Four powers, four forecasts'), h('ol', null, ...['s1', 's2', 's3', 'ult'].map(s => power(o[s])))));
  }));

  $('clock').replaceChildren(...[...EVENTS].sort((a, b) => odds[a.fid].at - odds[b.fid].at).map(e => h('li', null, pct(e.fid),
    h('div', null, h('p', { class: 'nm' }, h('b', null, e.title), when(e.fid)), h('p', null, h('span', { class: 'y' }, 'If it happens: '), e.yes), h('p', { class: 'ys' }, 'If not: ', h('span', null, e.no))))));

  const by = CARDS.map(c => ({ ...c, r: rarityOf(c.fid, odds) })).sort((a, b) => a.r - b.r || odds[b.fid].odds - odds[a.fid].odds);
  $('cards').replaceChildren(...RARITY.map((r, i) => h('section', null, h('h3', null, r.name, h('small', null, [' at 70% or more', ' from 40%', ' from 15%', ' and every horizon'][i])),
    h('ol', null, ...by.filter(c => c.r === i).map(c => h('li', null, pct(c.fid), h('p', null, h('a', { href: forecast(c.fid), title: curl(odds[c.fid].text) }, c.name), h('span', null, ` ${c.desc}`))))))));
}

const json = async name => {
  const r = await fetch(`daily/data/${name}.json`, { cache: 'no-cache' });
  return r.ok ? r.json() : null;
};
const [live, score] = (await Promise.allSettled([json('predictions'), json('scorecard')])).map(x => x.value);
draw(buildOdds(live, score, FALLBACK));
if (live && day(live.updated)) $('asOf').textContent = day(live.updated);
if (innerWidth <= 760) document.querySelectorAll('.pw, .fold').forEach(d => { d.open = false; });
