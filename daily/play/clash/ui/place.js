// Things pinned to places on the stage: which of the heroes is yours, what you could do where you're standing, and markers at the edge of the
// picture for whoever is out of view. Everything here moves every frame, so it's only ever transforms.
import { AGES, BUILDINGS, FFA_COLORS, FX, IN, PAD_CHOICES, TEAMS } from '../data.js';
import { buildCost } from '../sim/index.js';
import { flag, h, svg, write } from './dom.js';
import { head } from './art.js';
import { glyph } from './icons.js';
import { heatOf } from './you.js';

const AT = { x: 0, y: 0 };
const hold = (input, bit, el) => {
  const set = on => { input.touch = on ? input.touch | bit : input.touch & ~bit; };
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    set(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) el.addEventListener(type, () => set(false));
};

/** What the ground you're on offers one player: an age at the Core, a building on a pad, the Singularity on the last one. */
export class Offer {
  constructor(hud, seat, id) {
    Object.assign(this, { hud, seat, id });
    const input = hud.game.input;
    this.useKey = h('span.key');
    this.useWhat = h('b');
    this.useCost = h('span.of-cost');
    this.ring = h('i.of-ring', null, this.useKey);
    this.use = h('button.of-use', { tabindex: -1 }, this.ring, h('span.of-words', null, this.useWhat, this.useCost));
    hold(input, IN.USE, this.use);
    this.picks = PAD_CHOICES.map((what, i) => {
      const key = h('span.key'), cost = h('span.of-cost'), el = h('button.of-pick', { tabindex: -1 }, glyph(what), h('b', null, BUILDINGS[what].name), cost, key);
      hold(input, [IN.PICK1, IN.PICK2, IN.PICK3][i], el);
      return { what, el, key, cost, price: -1, ok: null };
    });
    this.pad = h('div.of-pad', null, this.picks.map(p => p.el));
    this.el = h('div.offer', { hidden: true }, this.use, this.pad);
    this.kind = '';
    this.fill = -1;
    this.relabel();
  }
  relabel() {
    const l = p => this.hud.game.input.label(this.seat, p);
    write(this.useKey, l('use'));
    this.picks.forEach((p, i) => write(p.key, l('pick' + (i + 1))));
    this.said = '';
  }

  /** Whether somebody else is being offered something at the same place. */
  shares(other, w) {
    const mine = w.heroes[this.id].near, near = w.heroes[other.id].near;   // either may have just walked away
    return !!mine && !!near && near.type !== 'site' && mine.id === near.id;
  }
  /** up: how many offers at the same place go under this one; others: how many there are besides it. */
  update(w, view, up = 0, others = 0) {
    const o = w.heroes[this.id], near = o.near, kind = near && o.out <= 0 && !o.draft && near.type !== 'site' && w.time > 0.9 ? near.type : '';   // the match says "Fight" first
    if (kind !== this.kind) {
      this.kind = kind;
      this.el.hidden = !kind;
      this.use.hidden = kind === 'pad';
      this.pad.hidden = kind !== 'pad';
      this.said = '';
      this.tall = 0;
    }
    if (!kind) return;
    const s = w.structs[near.id], team = w.teams[o.team], money = Math.floor(team.compute);
    if (kind === 'pad') for (const p of this.picks) {
      const price = buildCost(w, o.team, p.what), ok = money >= price, short = ok ? 0 : price - money;
      if (price === p.price && ok === p.ok && short === p.short) continue;
      Object.assign(p, { price, ok, short });
      write(p.cost, ok ? String(price) : `${short} more`);
      flag(p.el, 'poor', !ok);
    } else {
      const short = near.ok ? 0 : Math.ceil(near.cost - team.compute), said = `${kind}${team.age}|${near.cost}|${short}`;
      if (said !== this.said) {
        this.said = said;
        const verb = this.hud.game.input.device === 'touch' ? 'Hold: ' : 'Hold for the ';
        write(this.useWhat, (short ? '' : verb) + (kind === 'core' ? AGES[team.age + 1].name : BUILDINGS.wonder.name.replace('The ', '')));
        write(this.useCost, short ? `${short} more` : String(near.cost));
        flag(this.use, 'poor', short > 0);
      }
      const fill = Math.round(o.use * 60);
      if (fill !== this.fill) {
        this.fill = fill;
        this.ring.style.setProperty('--fill', `${fill * 6}deg`);
      }
    }
    view.project(s.x, s.y + (kind === 'core' ? 8.1 : kind === 'wonder' ? 4.2 : 3.6), 0, AT);
    const { game, room } = this.hud, { u } = game, gap = 8 * u;
    if (!this.tall) {                                  // its size, read once as it appears
      const box = kind === 'pad' ? this.pad : this.use;
      this.tall = box.offsetHeight + (kind === 'pad' ? 14 * u : 0);
      this.half = box.offsetWidth / 2 + gap;
    }
    // clear of the board above, and of the buttons under a right thumb
    const step = this.tall + gap, x = Math.max(this.half, Math.min(game.w - this.hud.thumb - this.half, AT.x)), y = Math.max(room.mid + gap + this.tall + others * step, AT.y) - up * step;
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
}

const LOOK = 1.6;                                      // seconds the word stays: long enough to find yourself
const OVERHEAD = FX.STUN | FX.SILENCE | FX.REVERSE | FX.STEERED | FX.SLOWTIME;   // what the view draws just over a head (view/actors.js)
/** Which of them is you: a pointer over the hero of whoever plays here, as warm as their percent. As a match begins, and each time they're back
 *  on the stage, it says so in a word. after: what it goes on saying, when several people share the screen. */
export class Mark {
  constructor(hud, id, word, after = '') {
    Object.assign(this, { hud, id, word, after });
    this.name = h('b');
    this.el = h('div.mark', { 'aria-hidden': 'true', hidden: true }, h('p', null, this.name, svg('<path d="M4 2h20L14 14.500z"/>', { box: '0 0 28 17', cls: 'mk-tip' })));
    this.until = LOOK;
    this.up = 0;
  }
  back(w) {
    this.until = w.time + LOOK;
  }
  /** talking: a hint is up, and points at them already. */
  update(w, view, dt, talking) {
    const o = w.heroes[this.id], { game } = this.hud, seen = o.out <= 0 && !talking && view.project(o.rx, o.ry + o.h + 0.75 + this.up, 0, AT) && AT.x > 0 && AT.x < game.w && AT.y > 0 && AT.y < game.h;
    if (seen !== this.seen) {
      this.seen = seen;
      this.el.hidden = !seen;
    }
    const pad = !!o.near && !o.draft && (o.near.type === 'pad' || o.near.type === 'wonder');   // what's on offer there hangs low: stay under it
    this.up += ((pad ? -0.4 : o.fx & OVERHEAD ? 0.8 : 0) - this.up) * Math.min(1, dt * 14);
    if (!seen) return;
    const saying = w.phase === 'ready' || w.time < this.until, heat = heatOf(o.pct);
    if (heat !== this.heat) {
      this.heat = heat;
      this.el.style.setProperty('--heat', heat);
    }
    flag(this.el, 'is-saying', saying || !!this.after);
    write(this.name, saying || !this.after ? this.word : this.after);
    this.el.style.transform = `translate(${AT.x.toFixed(1)}px, ${AT.y.toFixed(1)}px)`;
  }
}

const byHeight = (a, b) => a.cy - b.cy;
/** Who's out of the picture, and which way. */
export class Edges {
  constructor() {
    this.el = h('div.edges', { 'aria-hidden': 'true' });
    this.list = [];
    this.side = [];
  }
  begin(w, locals) {
    this.list = w.heroes.filter(o => !locals.includes(o.slot)).map(o => {
      const arrow = h('i.ed-arrow'), color = w.war ? TEAMS[o.team].color : FFA_COLORS[o.team % FFA_COLORS.length];
      return { id: o.id, on: false, arrow, el: h('div.edge', { hidden: true, style: { '--side': color } }, arrow, head(o.hero)) };
    });
    this.el.replaceChildren(...this.list.map(m => m.el));
  }
  /** room: how far down the panels at the sides and the board in the middle reach, so a marker never sits on either. reach: how much of the
   *  right belongs to a thumb. */
  update(w, view, game, room, reach) {
    const u = game.u, low = game.shape === 'low', touch = reach > 0, thumb = touch ? game.w - reach : Infinity, pad = (low ? 32 : 41) * u, foot = game.h - (low ? 96 : 128) * u, right = game.w - pad, size = (low ? 34 : 54) * u;
    for (const m of this.list) {
      const o = w.heroes[m.id], here = o.out <= 0 && !(o.fx & 512);
      let show = false;
      if (here) {
        view.project(o.rx, o.ry + 1, 0, AT);
        m.x = AT.x;
        m.y = AT.y;
        show = m.x < -8 || m.x > game.w + 8 || m.y < -8 || m.y > game.h + 8;
      }
      if (show !== m.on) {
        m.on = show;
        m.el.hidden = !show;
      }
      if (!show) continue;
      m.cx = Math.min(right, Math.max(pad, m.x));
      if (m.cx > game.w - 211 * u && !touch) m.cx = right;   // round the outside of the knockouts, on whichever side they are
      else if (m.cx < 165 * u && touch) m.cx = pad;
      m.top = (m.cx < room.wide ? room.left : m.cx > game.w - room.wide ? room.right : room.mid) + pad;
      m.cy = Math.min(foot, Math.max(m.top, m.y));
      m.flat = m.cx > thumb;                           // the right thumb's buttons are there: keep to the strip above them, side by side
      if (m.flat) m.cy = room.right + size / 2 + 4 * u;
      m.tail = false;
    }
    // two or more leaving by the same way stand one above the other
    let row = 0;
    for (const m of this.list) if (m.on && m.flat) {
      m.cx = right - row * size;
      m.tail = row++ > 0;                              // the one on the end points the way for them all
    }
    for (const left of [true, false]) {
      const side = this.side;
      side.length = 0;
      for (const m of this.list) if (m.on && !m.flat && (m.cx < game.w / 2) === left && (m.cx <= pad + 1 || m.cx >= right - 1)) side.push(m);
      side.sort(byHeight);
      for (let i = 1; i < side.length; i++) side[i].cy = Math.max(side[i].cy, side[i - 1].cy + size);
      for (let i = side.length - 1, low = foot; i >= 0; i--, low -= size) side[i].cy = Math.min(side[i].cy, low);
    }
    for (const m of this.list) if (m.on) {
      flag(m.el, 'is-tail', m.tail);
      m.el.style.transform = `translate(${m.cx.toFixed(1)}px, ${m.cy.toFixed(1)}px)`;
      m.arrow.style.transform = `rotate(${Math.atan2(m.y - m.cy, m.x - m.cx).toFixed(2)}rad)`;
    }
  }
}
