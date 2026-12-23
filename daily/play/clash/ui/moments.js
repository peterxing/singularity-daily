// The big moments across the middle, one at a time and short, and the knockout feed.
import { AGES, FFA_COLORS, TEAMS } from '../data.js';
import { animate, h } from './dom.js';
import { head } from './art.js';
import { glyph } from './icons.js';

export class Moments {
  constructor(hud) {
    this.hud = hud;
    this.word = h('div.mo-word', { 'aria-hidden': 'true', hidden: true });
    this.el = h('div.moments', null, this.word);
    this.queue = [];
    this.until = 0;
  }
  /** Say something across the middle. now: don't wait for what's up there already. */
  shout(text, { ms = 950, cls = '', now = false, color = '' } = {}) {
    if (now) {
      this.queue.length = 0;
      this.until = 0;
    }
    if (this.queue.length < 3) this.queue.push({ text, ms, cls, color });
    this.hud.game.say(text);
  }

  update(w, now) {
    if (this.until && now > this.until) {
      this.until = 0;
      this.word.hidden = true;
    }
    if (this.until || !this.queue.length) return;
    const m = this.queue.shift(), at = 'translate(-50%, -50%)';
    this.word.className = 'mo-word' + (m.cls ? ' ' + m.cls : '');
    this.word.textContent = m.text;
    this.word.style.color = m.color;
    this.word.hidden = false;
    this.until = now + m.ms;
    animate(this.word, [{ transform: `${at} scale(1.55)`, opacity: 0 }, { transform: `${at} scale(0.97)`, opacity: 1, offset: 0.75 }, { transform: at }], { duration: 170 });
    if (m.ms > 500) animate(this.word, [{ transform: at }, { transform: `${at} scaleY(0)` }], { duration: 110, delay: m.ms - 110, easing: 'ease-in' });
  }

  event(e) {
    const us = e.team === this.hud.ours, color = TEAMS[e.team] ? TEAMS[e.team].color : '';
    switch (e.k) {
      case 'ready':
        this.shout(e.n > 0 ? String(e.n) : 'Fight', { ms: e.n > 0 ? 700 : 750, cls: e.n > 0 ? 'is-count' : 'fight', now: true });
        break;
      case 'age':
        if (us) this.shout(AGES[e.age].name, { color });
        break;
      case 'boss':
        if (e.what === 'arrive') this.shout('The Superintelligence is here', { cls: 'is-long' });
        else if (e.what === 'claim') this.shout(us ? 'It\'s on your side' : 'It\'s on their side', { cls: 'is-long', color });
        break;
      case 'build':
        if (e.what === 'wonder') this.shout(us ? 'You\'re building the Singularity' : 'They\'re building the Singularity', { cls: 'is-long', color });
        break;
      case 'wonder':
        if (e.what === 'broken') this.shout(us ? 'Your Singularity is broken' : 'Their Singularity is broken', { cls: 'is-long' });
        break;
      case 'closing':
        this.shout('The horizon closes in', { cls: 'is-long' });
        break;
      default:
    }
  }
}

const TURN = { r: 0, b: 90, l: 180, t: -90 };
/** Who knocked out whom, and which way they went. */
export class Feed {
  constructor(hud) {
    this.hud = hud;
    this.el = h('ol.feed', { 'aria-hidden': 'true' });
  }
  ko(e, w) {
    const o = w.heroes[e.id], by = w.heroes[e.by], color = q => (w.war ? TEAMS[q.team].color : FFA_COLORS[q.team % FFA_COLORS.length]);
    if (!o) return;
    const arrow = glyph('on'), mine = this.hud.locals.includes(o.slot) || (by && this.hud.locals.includes(by.slot));
    arrow.style.transform = `rotate(${TURN[e.edge] ?? 0}deg)`;
    const li = h('li' + (mine ? '.mine' : ''), null, by ? h('span.fd-by', { style: { '--side': color(by) } }, head(by.hero)) : h('span.fd-fell', null, 'fell'), arrow, h('span.fd-to', { style: { '--side': color(o) } }, head(o.hero)));
    this.el.append(li);
    while (this.el.children.length > 4) this.el.firstChild.remove();
    // they fall open like a flap: sliding in from the side would cross the markers at the edge
    animate(li, [{ transform: 'scaleY(0)' }, { transform: 'none' }], { duration: 170 });
    setTimeout(() => animate(li, [{ transform: 'none' }, { transform: 'scaleY(0)' }], { duration: 150, easing: 'ease-in', fill: 'forwards' }).then(() => li.remove()), mine ? 4400 : 3200);
  }
}
