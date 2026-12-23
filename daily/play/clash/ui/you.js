// You: your percent, very large, your face beside it, and your three powers and ultimate as tiles. On a phone the tiles are the buttons.
import { AGES, HEROES, IN } from '../data.js';
import { SLOT } from '../sim/world.js';
import { animate, flag, h, percent, sure, write } from './dom.js';
import { head } from './art.js';
import { powerIcon } from './icons.js';

const NEEDS = [0, 0, 1, 2];                            // the age that opens each power in a war
const BITS = [IN.S1, IN.S2, IN.S3, IN.ULT], PARTS = ['s1', 's2', 's3', 'ult'];
const PAPER = [245, 243, 239], AMBER = [255, 190, 60], RED = [255, 66, 40];
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(' ')})`;
/** Percent warms from paper through amber to red. Forty steps are plenty. */
const HEAT = Array.from({ length: 41 }, (_, i) => (i < 5 ? mix(PAPER, PAPER, 0) : i < 20 ? mix(PAPER, AMBER, (i - 5) / 15) : mix(AMBER, RED, Math.min(1, (i - 20) / 16))));
export const heatOf = pct => HEAT[Math.min(40, Math.max(0, Math.floor(pct / 4)))];

export class You {
  /** One player's own corner. small: several people share the screen, so everything is tighter. */
  constructor(hud, seat, hero, war, { small = false, color } = {}) {
    Object.assign(this, { hud, seat, war, id: hero.id });
    this.data = HEROES[hero.hero];
    this.num = h('b');
    this.pctEl = h('div.yo-pct', { 'aria-hidden': 'true' }, this.num, h('i', null, '%'));
    this.stamp = h('div.yo-true', { hidden: true });
    this.tiles = SLOT.map((s, i) => this.tile(hero, s, i));
    this.lives = h('div.yo-lives', { hidden: war });
    this.el = h('section.you' + (small ? '.tight' : ''), { 'aria-label': 'You', style: { '--side': color, '--hero': this.data.color } },
      h('div.yo-me', null, head(hero.hero), h('div.yo-num', null, this.pctEl, this.lives), this.stamp), h('div.yo-tiles', null, this.tiles.map(t => t.el)));
    this.pct = this.out = this.stocks = -1;
    this.relabel();
  }

  tile(hero, slot, i) {
    const d = this.data[slot], t = { i, slot, d, cd: -1, state: '', sweep: h('i.tl-sweep'), key: h('span.key'), left: h('b.tl-left'), lock: h('span.tl-lock') };
    t.odds = h('span.tl-odds', null, sure((this.hud.odds[d.fid] || {}).p ?? 0.5));   // what it's rolled at, which for a judged forecast isn't what the site once said
    t.el = h('button.tile.t' + i, { tabindex: -1, 'aria-label': d.name }, powerIcon(hero.hero, slot), t.sweep, t.left, t.odds, t.key, t.lock);
    const press = on => { this.hud.game.input.touch = on ? this.hud.game.input.touch | BITS[i] : this.hud.game.input.touch & ~BITS[i]; };
    t.el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (e.pointerType === 'touch') t.el.setPointerCapture(e.pointerId);
      press(true);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) t.el.addEventListener(type, () => press(false));
    return t;
  }
  relabel() {
    for (let i = 0; i < 4; i++) write(this.tiles[i].key, this.hud.game.input.label(this.seat, PARTS[i]));
  }

  update(w) {
    const o = w.heroes[this.id], pct = Math.round(o.pct), out = o.out > 0 ? (o.out > 100 ? -2 : Math.ceil(o.out)) : 0;
    if (pct !== this.pct || out !== this.out) {
      this.pct = pct;
      this.out = out;
      write(this.num, out === -2 ? 'Out' : out ? String(out) : String(pct));
      this.num.style.color = out ? '' : heatOf(pct);
      flag(this.el, 'is-out', !!out);
    }
    if (o.stocks !== this.stocks && !this.war) {
      this.stocks = o.stocks;
      this.lives.replaceChildren(...Array.from({ length: Math.max(0, Math.min(5, o.stocks)) }, () => h('i')));
      this.lives.setAttribute('aria-label', `${o.stocks} lives left`);
    }
    const age = this.war ? w.teams[o.team].age : 3;
    for (let i = 0; i < 4; i++) {
      const t = this.tiles[i], locked = age < NEEDS[i];
      let cd = 0;
      if (i < 3) cd = o.cdMax[i] > 0 ? Math.ceil((o.cd[i] / o.cdMax[i]) * 60) : 0;
      else cd = 60 - Math.floor(o.ult * 0.6 + 1e-3);
      const state = locked ? 'locked' : cd > 0 ? 'wait' : 'ready';
      if (state !== t.state) {
        const was = t.state;
        t.state = state;
        t.el.dataset.state = state;
        write(t.lock, locked ? AGES[NEEDS[i]].name : '');
        if (state === 'ready' && was === 'wait') this.kick(t);
      }
      if (cd !== t.cd) {
        t.cd = cd;
        t.sweep.style.setProperty('--left', `${cd * 6}deg`);
      }
      const secs = !locked && i < 3 && o.cd[i] > 0 ? Math.ceil(o.cd[i]) : 0;
      if (secs !== t.secs) {
        t.secs = secs;
        write(t.left, secs ? String(secs) : '');
      }
    }
  }
  /** Ready again: the tile jumps. */
  kick(t) {
    animate(t.el, [{ transform: 'none' }, { transform: 'translateY(-14%) scale(1.08)' }, { transform: 'none' }], { duration: 210 });
  }

  /** You were hit: the number jolts, harder for harder blows. */
  hit(e) {
    const k = 3 + e.power * 26, a = (e.ang || 0) + Math.PI, x = -Math.cos(a) * k, y = Math.sin(a) * k;
    animate(this.pctEl, [{ transform: `translate(${x}px, ${y}px) rotate(${x > 0 ? 3 : -3}deg) scale(${1.04 + e.power * 0.24})` }, { transform: `translate(${-x * 0.4}px, ${-y * 0.4}px)` }, { transform: 'none' }],
      { duration: 160 + e.power * 200, easing: 'ease-out' });
  }
  /** A forecast behind one of your powers came true. Long shots stay up longer. */
  came(p) {
    const long = p < 0.4;
    this.stamp.className = 'yo-true' + (long ? ' is-long' : '');
    this.stamp.replaceChildren(h('b', null, 'Came true'), h('span', null, percent(p)));
    this.stamp.hidden = false;
    clearTimeout(this.gone);
    animate(this.stamp, [{ transform: 'scale(1.7) rotate(-9deg)', opacity: 0 }, { transform: 'scale(0.94) rotate(-4deg)', opacity: 1 }, { transform: 'rotate(-4deg)' }], { duration: 170 });
    this.gone = setTimeout(() => { this.stamp.hidden = true; }, long ? 1900 : 1000);
  }
}
