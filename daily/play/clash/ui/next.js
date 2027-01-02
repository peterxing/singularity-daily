// The top of the picture: the match clock on flaps, the years to 2040 with a mark for every forecast, and one tile for the next forecast,
// which you can call. As the clock gets there its odds become a needle; it settles, and the board says what happened.
import { EVENTS, RULES } from '../data.js';
import { animate, calm, flag, h, percent, press, shortDate, write } from './dom.js';
import { Flaps } from './flap.js';
import { glyph } from './icons.js';

const LEAD = 0.75, SETTLE = 0.34, HOLD = 1.75;         // seconds the needle swings before the clock arrives, takes to settle, and the answer stays
const JUDGED = { right: 'judged right', wrong: 'judged wrong', partly: 'judged partly right' };
const CLOSING = 'The horizon is closing in. The last Core standing wins.';

export class Next {
  constructor(hud) {
    this.hud = hud;
    this.month = new Flaps(3, { label: false });
    this.year = new Flaps(4, { label: false });
    this.clock = h('div.nx-clock', { 'aria-hidden': 'true' }, this.month.el, this.year.el);
    this.head = h('i.nx-now');
    this.track = h('div.nx-line', { 'aria-hidden': 'true' }, this.head);
    this.date = h('span.nx-date');
    this.title = h('b.nx-title');
    this.odds = new Flaps(3, { label: false, align: 'right', tone: 'hot', bare: true });
    this.judged = h('span.nx-judged');
    this.yes = this.button(1, 'yes');
    this.no = this.button(2, 'no');
    this.needle = h('i.nx-needle');
    this.share = h('i.nx-share');
    this.gauge = h('div.nx-gauge', null, this.share, h('span', null, 'yes'), h('span', null, 'no'), this.needle);
    this.mark = h('span.nx-mark');
    this.answer = new Flaps(11, { label: false, stagger: 16, turns: 1, bare: true });
    this.what = h('p.nx-what');
    this.mine = h('b.nx-mine');
    this.calls = h('div.nx-calls', null, this.yes, this.no);
    this.tile = h('div.nx-tile', { hidden: true }, h('div.nx-row', null, this.date, this.title, this.odds.el, this.judged, this.calls, this.gauge, h('span.nx-said', null, this.mark, this.answer.el)),
      h('div.nx-after', null, this.what, this.mine));
    this.el = h('div.next', null, this.clock, this.track, this.tile);
    this.marks = new Map();
    this.at = null;                                    // the forecast on the tile
    this.state = 'wait';
    this.t = 0;
    this.px = -1;
  }

  button(call, word) {
    const key = h('span.key'), b = press(h('button.nx-call', { tabindex: -1, 'aria-label': `Call it: ${word}` }, key, h('b', null, word)), () => this.hud.call(call));
    b.key = key;
    return b;
  }
  relabel() {
    write(this.yes.key, this.hud.label('yes'));
    write(this.no.key, this.hud.label('no'));
  }

  /** The line for this match: where each forecast falls between the first year and the last. */
  begin(w) {
    const { start } = w.rules || RULES.war, end = 2041, place = y => `${((y - start) / (end - start)) * 100}%`;
    this.span = [start, end - start];
    for (const m of this.marks.values()) m.remove();
    this.marks.clear();
    for (const y of [2030, 2035, 2040]) this.track.append(h('i.nx-yr', { style: { left: place(y) } }));
    for (const e of w.timeline) {
      const m = h('i.nx-tick', { style: { left: place(e.at) } });
      this.marks.set(e.i, m);
      this.track.append(m);
    }
    this.track.hidden = !w.timeline.length;
    this.clock.hidden = w.mode === 'practice';
  }

  update(w, dt) {
    const [m, y] = shortDate(w.year);
    if (this.said !== m) {
      this.said = m;
      this.month.set(m);
      this.year.set(y);
    }
    const left = Math.round(((w.year - this.span[0]) / this.span[1]) * 600);
    if (left !== this.px) {
      this.px = left;
      this.head.style.transform = `translateX(${left / 6}%)`;
    }
    if (!w.timeline.length) return;
    this.t += dt;
    let next = null;
    for (let i = 0; i < w.timeline.length && !next; i++) if (w.timeline[i].state === 'next') next = w.timeline[i];
    const secs = next ? ((next.at - w.year) / this.span[1]) * w.rules.seconds : Infinity;
    if (this.state === 'answer') {
      if (this.t < HOLD && (this.t < 1.1 || secs > LEAD)) return;
      this.close();
    }
    if (this.state === 'wait') {
      if (next !== this.at || (!next && this.shut !== w.closing > 0)) this.show(next, w);
      if (next && secs < LEAD && w.phase === 'play') this.swing(next);
    }
    if (this.state === 'swing') this.needleAt(0.5 + 0.46 * Math.sin(this.t * 9) * (calm() ? 0 : 1));
    this.lamps(w);
  }

  /** Put the next forecast on the tile; when there are none left, what the end of the clock means. One the site has already judged right or wrong is
   *  news, not a question: it asks nobody for a call. */
  show(e, w) {
    this.at = e;
    this.shut = w.closing > 0;
    const book = (e && this.hud.game.odds[e.fid]) || {}, known = book.settled === 'right' || book.settled === 'wrong';
    this.tile.className = 'nx-tile' + (e ? '' : ' plain-words') + (known ? ' known' : '');
    this.tile.hidden = !e && !this.shut;
    if (!e) return void write(this.title, CLOSING);
    const [m, y] = shortDate(e.at), judged = JUDGED[book.settled];
    write(this.date, `${m} ${y}`);
    write(this.title, EVENTS[e.i].title);
    write(this.judged, judged || '');
    this.calls.hidden = known;
    this.odds.el.hidden = !!judged;
    if (!judged) this.odds.set(percent(e.odds));
    this.hud.game.say(`Next: ${EVENTS[e.i].title}, ${m} ${y}, ${judged || percent(e.odds)}.${known ? '' : ' Will it happen?'}`);
    this.lit = -1;
  }
  /** Keep the player's own call lit. */
  lamps(w) {
    const me = this.hud.me(w), call = me ? me.call | 0 : 0;
    if (call === this.lit) return;
    this.lit = call;
    flag(this.yes, 'is-on', call === 1);
    flag(this.no, 'is-on', call === 2);
    flag(this.tile, 'called', call > 0);
  }

  swing(e) {
    this.state = 'swing';
    this.t = 0;
    write(this.title, EVENTS[e.i].title);
    this.share.style.width = percent(e.odds);
    this.answer.set('', { now: true });
    write(this.what, '');
    write(this.mine, '');
    this.tile.className = 'nx-tile swing';
    this.tile.hidden = false;
    this.hud.sound('clock', { k: 0.8 });
  }
  needleAt(x) {
    this.needle.style.left = `${(x * 100).toFixed(1)}%`;
    this.x = x;
  }

  /** The clock has passed a forecast: settle the needle, then turn the answer over. */
  world(e, w) {
    const ev = EVENTS[e.i], entry = w.timeline.find(t => t.i === e.i), p = entry ? entry.odds : 0.5, mark = this.marks.get(e.i), me = this.hud.me(w), call = this.lit;
    if (mark) mark.classList.add(e.yes ? 'yes' : 'no');
    if (this.state !== 'swing') this.swing(entry || { i: e.i, odds: p });
    this.state = 'answer';
    this.t = 0;
    const share = Math.min(0.97, Math.max(0.03, p)), to = e.yes ? share * (0.25 + 0.5 * Math.random()) : share + (1 - share) * (0.25 + 0.5 * Math.random()), from = this.x || 0.5;
    this.x = to;
    this.needle.style.left = `${to * 100}%`;
    animate(this.needle, [from, to + (to - from) * 0.12, to - (to - from) * 0.05, to].map(x => ({ left: `${x * 100}%` })), { duration: SETTLE * 1000, easing: 'ease-out' });
    const right = me && e.right ? e.right.indexOf(me.id) : -1, called = me && (right >= 0 || call > 0), turn = this.turn = (this.turn || 0) + 1;
    this.at = null;
    setTimeout(() => {
      if (this.gone || turn !== this.turn) return;
      this.tile.className = 'nx-tile said ' + (e.yes ? 'yes' : 'no');
      this.answer.set(e.yes ? 'It happened' : 'It didn\'t', { tone: e.yes ? 'yes' : 'no' });
      this.mark.replaceChildren(glyph(e.yes ? 'tick' : 'cross'));
      write(this.what, e.yes ? ev.yes : ev.no);
      if (called) {
        const pay = right >= 0 && e.pay ? e.pay[right] : 0;
        this.mine.className = 'nx-mine ' + (right >= 0 ? 'good' : 'bad');
        write(this.mine, right < 0 ? 'You called it wrong' : w.war ? `You called it: +${pay}` : 'You called it');
        animate(this.mine, [{ transform: 'scale(1.35)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 140, delay: 120, fill: 'backwards' });
      }
      this.hud.game.say(`${ev.title}: ${e.yes ? 'it happened' : 'it didn\'t'}. ${e.yes ? ev.yes : ev.no}`);
    }, calm() ? 0 : SETTLE * 1000);
  }
  close() {
    this.state = 'wait';
    this.at = null;
    this.tile.hidden = true;
  }
  destroy() {
    this.gone = true;
  }
}
export { SETTLE };
