// The words of the front page, worked out from how the match went: the headline, a sentence of history, how the calls compared, and a
// few honours. No drawing here, so it can be tested on its own.
import { ENDINGS, EVENTS, HEROES, STORY } from '../data.js';
import { listOf, longDate, longDay, percent, plural, shortDate, span } from './dom.js';

const ARRIVALS = new Set(EVENTS.filter(e => e.effect === 'boss').map(e => e.fid));
export const nameOf = h => HEROES[h.hero].name;
const upper = s => s[0].toUpperCase() + s.slice(1);

/** The headline: who won, and how it was told. */
export function headline(w) {
  const e = ENDINGS[w.reason] || ENDINGS.core;
  if (Array.isArray(e)) return e[w.winner === 1 ? 1 : 0];
  return e.replace('{hero}', nameOf(w.heroes[w.winner] || w.heroes[0]));
}

/** How unlikely an outcome was: 0.82 for an 18% chance that came in. */
const surprise = e => (e.state === 'yes' ? 1 - e.odds : e.odds);
export const settled = w => w.timeline.filter(e => e.state !== 'next');

/** One sentence: the most surprising three or four things that did or didn't happen, in the order they came. */
export function deck(w, most = 4) {
  const done = settled(w).filter(e => STORY[e.fid]);
  if (!done.length) return 'It was over before the future had a chance to begin.';
  // superintelligence gets one clause however many chances it had
  const came = done.filter(e => ARRIVALS.has(e.fid)), pick = came.find(e => e.state === 'yes') || came.sort((a, b) => surprise(b) - surprise(a))[0];
  const rest = done.filter(e => !ARRIVALS.has(e.fid) || e === pick).sort((a, b) => surprise(b) - surprise(a)).slice(0, most).sort((a, b) => a.at - b.at);
  return `${upper(listOf(rest.map(e => STORY[e.fid][e.state === 'yes' ? 0 : 1])))}.`;
}

/** The dateline under the masthead. */
export function edition(w, info = {}) {
  return { date: longDate(w.year), made: `One possible future, made in ${span(w.time)}`, daily: info.day ? `Today's match, ${longDay(info.day + 'T12:00')}` : '' };
}

/** Every forecast the clock passed, with your call. calls: a Map from the event's index to { call, right }. book: the site's own odds and rulings. */
export const timeline = (w, calls, book = {}) => settled(w).map(e => {
  const [m, y] = shortDate(e.at), c = calls.get(e.i), known = !!(book[e.fid] || {}).settled;
  return { i: e.i, fid: e.fid, date: `${m} ${y}`, at: e.at, title: EVENTS[e.i].title.replace(/-/g, '-\u2060'), odds: known ? 'judged' : percent(e.odds), p: e.odds, yes: e.state === 'yes', call: c ? c.call : 0, right: c ? c.right : false };
});

/** 'You called 9 of 13. The favourite would have got 8.' */
export function tally(rows) {
  const made = rows.filter(r => r.call), right = made.filter(r => r.right).length, fav = list => list.filter(r => (r.p >= 0.5) === r.yes).length;
  if (!rows.length) return null;
  if (!made.length) return { right: 0, made: 0, fav: fav(rows), text: `You didn't call any. The favourite would have got ${fav(rows)} of ${rows.length}.` };
  return { right, made: made.length, fav: fav(made), text: `You called ${right} of ${made.length}. The favourite would have got ${fav(made)}.` };
}

/** The same for several people round one screen: 'Player 1 called 3 of 5 and Player 2 called 2 of 4. The favourite would have got 4 of 6.' people: [{ name, calls }]. */
export function tallies(rows, people) {
  if (!rows.length) return null;
  const fav = rows.filter(r => (r.p >= 0.5) === r.yes).length, said = people.map(p => ({ name: p.name, made: p.calls.size, right: [...p.calls.values()].filter(c => c.right).length })).filter(p => p.made);
  const text = said.length ? `${listOf(said.map(p => `${p.name} called ${p.right} of ${p.made}`))}.` : 'Nobody called any.';
  return { right: 0, made: 0, fav, text: `${text} The favourite would have got ${fav} of ${rows.length}.` };
}

/** The players, best first. */
export function table(w) {
  return w.heroes.map(h => ({ id: h.id, hero: h.hero, name: h.name === 'You' || h.name === nameOf(h) ? nameOf(h) : h.name, you: h.name === 'You', team: h.team, kos: h.kos, falls: h.falls, dmg: Math.round(h.dmg || (w.stats.heroes[h.id] || {}).dmg || 0),
    won: w.war ? h.team === w.winner : h.id === w.winner })).sort((a, b) => (w.war ? b.won - a.won : (b.id === w.winner) - (a.id === w.winner)) || b.kos - a.kos || a.falls - b.falls || b.dmg - a.dmg);
}

/** Count a power's roll against its own odds. */
export function rolled(rolls, e, odds) {
  const r = rolls.get(e.id) || rolls.set(e.id, { n: 0, came: 0, hope: 0 }).get(e.id);
  r.n++;
  r.came += e.yes ? 1 : 0;
  r.hope += (odds[e.fid] || {}).p ?? 0.5;
}
/** How many more of a hero's powers came true than their odds said would. */
const luck = (known, h) => {
  const r = known.rolls && known.rolls.get(h.id);
  return r ? r.came - r.hope : 0;
};

// Each honour: what it counts, the least worth printing, how big the best in a match usually is (measured over 40 bot matches with
// clash-dev\view\honours.mjs), and the words. The ones furthest above the usual get printed.
const HONOURS = [
  { of: (s, h, x) => (h.id === x.claimed ? 1.2 : 0), least: 1, usual: 1, say: n => `${n} won over the Superintelligence.` },
  { of: s => s.combo, least: 6, usual: 14, say: (n, v) => `${n} landed ${v} blows in one string.` },
  { of: s => s.kos, least: 3, usual: 6, say: (n, v) => `${n} sent ${v} rivals flying.` },
  { of: s => s.pits, least: 2, usual: 1.5, say: (n, v) => `${n} walked into the pit ${v === 2 ? 'twice' : `${v} times`}.` },
  { of: (s, h, x) => luck(x, h), least: 3, usual: 5, say: (n, v, r) => `Fortune favoured ${n}: ${r.came} of ${r.n} powers came true, ${Math.round(v)} more than the odds said.` },
  { of: (s, h, x) => -luck(x, h), least: 3, usual: 5, say: (n, v, r) => `The odds were unkind to ${n}: ${r.came} of ${r.n} powers came true, ${Math.round(v)} fewer than they said.` },
  { of: s => s.perfect, least: 3, usual: 9, say: (n, v) => `${n} slipped ${v} blows at the last instant.` },
  { of: s => s.sites, least: 3, usual: 5, say: (n, v) => `${n} took ${v} power sites.` },
  { of: s => s.last, least: 12, usual: 34, say: (n, v) => `${n} scrapped ${v} robots.` },
  { of: s => s.healed, least: 150, usual: 895, say: (n, v) => `${n} shook off ${Math.round(v)}% of damage.` },
  { of: s => s.taken, least: 300, usual: 1450, say: (n, v) => `${n} took ${Math.round(v)}% of punishment and kept going.` },
];

/**
 * Two or three things worth saying about somebody, each about someone different. known: what only the match's events tell, as { claimed: the
 * id of whoever won the Superintelligence over, rolls: a Map from a hero's id to { n, came, hope } }.
 */
export function honours(w, known = {}, most = 3) {
  const list = [];
  for (const o of HONOURS) {
    let best = null, top = 0, tie = false;
    for (const h of w.heroes) {
      const s = w.stats.heroes[h.id];
      if (!s) continue;
      const v = o.of(s, h, known) || 0;
      if (v > top) {
        top = v;
        best = h;
        tie = false;
      } else if (v === top && v > 0) tie = true;
    }
    if (best && top >= o.least && !tie) list.push({ id: best.id, score: top / o.usual, text: o.say(nameOf(best), top, (known.rolls && known.rolls.get(best.id)) || {}) });
  }
  const out = [], seen = new Set();
  for (const h of list.sort((a, b) => b.score - a.score)) {
    if (seen.has(h.id) || out.length >= most) continue;
    seen.add(h.id);
    out.push(h.text);
  }
  return out;
}

/** What the photograph shows. */
export function caption(photo) {
  if (!photo) return '';
  const when = longDate(photo.year);
  if (photo.kind === 'ko' && photo.whom) return `${photo.who} settles it with ${photo.whom} at ${photo.place}, ${when}.`;
  return `${photo.who} at ${photo.place}, ${when}.`;
}

/** What to say when sharing it. */
export function shareText(w, info, count) {
  const e = edition(w, info), calls = count && count.made ? ` I called ${count.right} of ${count.made} forecasts.` : '';
  return `${headline(w)}: ${e.date}, in a future I made in ${span(w.time)}.${calls}${e.daily ? ` ${e.daily}.` : ''}`;
}
export { plural };
