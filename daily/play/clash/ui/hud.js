// Everything laid over the fight: puts the parts together, hands them the world once a frame, and passes on what happens in it.
import { FFA_COLORS, IN, TEAMS } from '../data.js';
import { animate, h, press } from './dom.js';
import { Coach } from './coach.js';
import { Draft } from './draft.js';
import { glyph } from './icons.js';
import { Feed, Moments } from './moments.js';
import { Next } from './next.js';
import { Edges, Mark, Offer } from './place.js';
import { Row, Sides } from './sides.js';
import { Touch } from './touch.js';
import { You } from './you.js';

export class Hud {
  constructor(game, play, w) {
    Object.assign(this, { game, play, view: game.view, seats: play.seats, locals: play.session.locals });
    const mine = this.locals.map(slot => w.heroes.find(o => o.slot === slot)), war = w.war, many = mine.length > 1;
    this.odds = w.odds || game.odds;                   // online, the host's
    this.meId = mine[0] ? mine[0].id : -1;
    this.ours = war && mine.length && mine.every(o => o.team === mine[0].team) ? mine[0].team : null;
    this.next = new Next(this);
    this.sides = war ? new Sides(this) : new Row(this);
    this.moments = new Moments(this);
    this.feed = new Feed(this);
    this.edges = new Edges();
    this.you = mine.map((o, i) => new You(this, this.seats[i], o, war, { small: many, color: war ? TEAMS[o.team].color : FFA_COLORS[o.team % FFA_COLORS.length] }));
    this.marks = mine.map((o, i) => (many ? new Mark(this, o.id, o.name, String(i + 1)) : new Mark(this, o.id, 'You')));
    this.offers = war ? mine.map((o, i) => new Offer(this, this.seats[i], o.id)) : [];
    this.drafts = mine.map((o, i) => new Draft(this, this.seats[i], o.id));
    const { settings, counts } = game.memory;
    this.coach = !many && settings.hints && counts.matches < 2 ? new Coach(this, this.seats[0], this.meId) : null;
    this.touch = many ? null : new Touch(this);
    const foot = many ? h('div.hud-foot.is-many', null, h('div.yours', { 'data-n': mine.length }, this.you.map((y, i) => h('div.yo-col', null, this.drafts[i].el, y.el))))
      : h('div.hud-foot', null, this.drafts.map(d => d.el), h('div.yours', null, this.you.map(y => y.el)));
    this.pauseBtn = press(h('button.hud-pause', { 'aria-label': 'Pause', tabindex: -1 }, glyph('pause')), () => play.pause());
    this.noteEl = h('p.hud-note', { hidden: true, 'aria-live': 'polite' });
    this.el = h('div.hud' + (war ? '.war' : '.brawl'), null, this.marks.map(m => m.el), this.edges.el, this.offers.map(o => o.el), this.coach && this.coach.el, this.sides.el, this.next.el, this.feed.el, foot, this.touch && this.touch.el, this.moments.el, this.noteEl, this.pauseBtn);
    this.next.begin(w);
    this.sides.begin(w, this.locals);
    this.edges.begin(w, many ? [] : this.locals);      // sharing a screen, one of you can be left outside it
    this.relabel();
    this.resize();
  }
  me(w) {
    return this.meId >= 0 ? w.heroes[this.meId] : null;
  }
  label(part) {
    return this.seats[0] ? this.game.input.label(this.seats[0], part) : '';
  }
  sound(name, o) {
    if (this.game.sound) this.game.sound.play(name, 0, o);
  }
  /** A line on paper under the board, for news about the match itself rather than from it. */
  note(text, ms = 6000) {
    this.noteEl.textContent = text;
    this.noteEl.hidden = false;
    animate(this.noteEl, [{ transform: 'translate(-50%, -140%)' }, { transform: 'translate(-50%, 0)' }], { duration: 200 });
    this.resize();
    clearTimeout(this.noteOff);
    this.noteOff = setTimeout(() => {
      this.noteEl.hidden = true;
      this.resize();
    }, ms);
  }
  resize() {
    const { u, shape, input } = this.game, [wide, mid] = shape === 'wide' ? [340, 150] : [188, 104];   // the side panels' width, and how far down the board comes with its second line
    const { noteEl } = this, note = noteEl.hidden ? 0 : noteEl.offsetTop + noteEl.offsetHeight;   // what's pinned to the stage keeps clear of a note too
    this.room = { wide: wide * u, mid: Math.max(mid * u, note), left: 0, right: 0 };
    this.top = (mid + 30) * u;
    this.thumb = input.device === 'touch' ? 262 * this.game.thumb : 0;   // how much of the right belongs to the right thumb's buttons
    this.stale = true;
  }
  /** Where the side panels end. They grow when they've something to say, so look again when that changes, not every frame. */
  measure() {
    const [left, right] = this.sides.bottoms(), p = this.pauseBtn;
    this.stale = false;
    this.el.style.setProperty('--under', `${left}px`);  // what hangs below the left one on a phone: the pause button and the knockouts
    this.room.left = Math.max(left, p.offsetHeight ? p.offsetTop + p.offsetHeight : 0);
    this.room.right = right;
  }
  relabel() {
    this.next.relabel();
    for (const y of this.you) y.relabel();
    for (const o of this.offers) o.relabel();
    for (const d of this.drafts) d.relabel();
    if (this.coach) this.coach.relabel();
    this.resize();
  }
  /** Yes (1) or no (2), from a click or a tap. */
  call(which) {
    const { input } = this.game, bit = which === 1 ? IN.YES : IN.NO;
    input.touch |= bit;
    setTimeout(() => { input.touch &= ~bit; }, 80);
    this.game.click('pick');
  }

  update(w, dt, now, bits) {
    this.next.update(w, dt, now);
    this.sides.update(w);
    if (this.stale) this.measure();
    for (const y of this.you) y.update(w);
    for (let i = 0; i < this.offers.length; i++) {     // two people at the same Core: one offer above the other
      let up = 0, others = 0;
      for (let k = 0; k < this.offers.length; k++) if (k !== i && this.offers[k].shares(this.offers[i], w)) {
        others++;
        if (k < i) up++;
      }
      this.offers[i].update(w, this.view, up, others);
    }
    for (const d of this.drafts) d.update(w);
    this.edges.update(w, this.view, this.game, this.room, this.thumb);
    this.moments.update(w, now);
    if (this.coach) this.coach.update(w, dt, bits, this.view);
    for (const m of this.marks) m.update(w, this.view, dt, !!this.coach && this.coach.talking);
  }

  /** Something happened in the match (the director passes everything on). */
  event(e, w) {
    if (this.coach) this.coach.event(e);
    switch (e.k) {
      case 'hit':
        if (e.on === 'hero' || e.on === undefined) for (const y of this.you) if (y.id === e.to) y.hit(e);
        break;
      case 'roll':
        if (e.yes) for (const y of this.you) if (y.id === e.id) {
          const p = (this.odds[e.fid] || {}).p ?? 0.5;
          if (p < 1) y.came(p);                        // what always comes true is no news
        }
        break;
      case 'ko':
        this.feed.ko(e, w);
        if (!w.war && w.heroes[e.id] && w.heroes[e.id].stocks <= 0 && w.heroes.filter(o => o.stocks > 0).length <= 1) this.moments.shout('Last knockout', { now: true });
        break;
      case 'spawn':
        for (const m of this.marks) if (m.id === e.id) m.back(w);
        break;
      case 'card':
        for (const d of this.drafts) if (d.id === e.id) d.taken(e.fid, w);
        break;
      case 'world':
        this.next.world(e, w);
        break;
      default:
        this.moments.event(e, w);
    }
    this.play.event(e, w);
  }
  destroy() {
    clearTimeout(this.noteOff);
    this.next.destroy();
    this.game.input.choosing.clear();
    this.el.remove();
  }
}
