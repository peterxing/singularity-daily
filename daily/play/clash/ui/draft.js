// The breakthrough draft: three tickets slide up over the deck, you keep fighting, and the one you take flies to your head.
import { CARDS, IN, RARITY, rarityOf } from '../data.js';
import { animate, h, percent, write } from './dom.js';

const CARD = Object.fromEntries(CARDS.map(c => [c.fid, c]));
const PICKS = [IN.PICK1, IN.PICK2, IN.PICK3], AT = { x: 0, y: 0 };

export class Draft {
  constructor(hud, seat, id) {
    Object.assign(this, { hud, seat, id });
    this.line = h('i');
    this.row = h('div.dr-row');
    this.el = h('div.draft', { hidden: true, 'aria-label': 'Pick a breakthrough' }, this.row, h('div.dr-line', null, this.line));
    this.opts = '';
    this.fill = -1;
  }
  relabel() {
    if (this.keys) this.keys.forEach((k, i) => write(k, this.hud.game.input.label(this.seat, 'pick' + (i + 1))));
  }

  update(w) {
    const d = w.heroes[this.id].draft, key = d ? d.opts.join() : '';
    if (key !== this.opts) {
      this.opts = key;
      const { choosing } = this.hud.game.input;
      if (d) {
        choosing.add(this.seat.slot);
        this.deal(d.opts);
      } else {
        choosing.delete(this.seat.slot);
        this.el.hidden = true;
      }
    }
    if (!d) return;
    const fill = Math.ceil((d.left / 12) * 120);
    if (fill !== this.fill) {
      this.fill = fill;
      this.line.style.transform = `scaleX(${fill / 120})`;
    }
  }

  deal(opts) {
    const { odds, input } = this.hud.game;
    this.keys = [];
    this.fids = opts;
    this.row.replaceChildren(...opts.map((fid, i) => {
      const c = CARD[fid], r = rarityOf(fid, odds), key = h('span.key'), card = h('button.ticket.r' + r, { tabindex: -1 }, h('span.tk-odds', null, h('b', null, percent((odds[fid] || {}).odds ?? 0.5)), h('i', null, RARITY[r].name)),
        h('span.tk-what', null, h('b', null, c.name), h('span', null, c.desc)), key);
      this.keys.push(key);
      card.addEventListener('pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        input.touch |= PICKS[i];
        setTimeout(() => { input.touch &= ~PICKS[i]; }, 90);
      });
      return card;
    }));
    this.relabel();
    this.el.hidden = false;
    [...this.row.children].forEach((c, i) => animate(c, [{ transform: `translateY(${this.hud.game.shape === 'wide' && input.device !== 'touch' ? 140 : -140}%)` }, { transform: 'translateY(-4%)', offset: 0.8 }, { transform: 'none' }], { duration: 230, delay: i * 45, fill: 'backwards' }));
  }

  /** A card has been taken: send it to its owner's head. */
  taken(fid, w) {
    const i = this.fids ? this.fids.indexOf(fid) : -1, from = i >= 0 && this.row.children[i];
    if (!from || this.el.hidden || !this.hud.view) return;
    const o = w.heroes[this.id], from0 = from.getBoundingClientRect(), root = this.hud.game.root.getBoundingClientRect(), k = this.hud.game.w / root.width, fly = from.cloneNode(true);
    const left = (from0.left - root.left) * k, top = (from0.top - root.top) * k, wide = from0.width * k, tall = from0.height * k;
    this.hud.view.project(o.rx, o.ry + 2.4, 0, AT);
    Object.assign(fly.style, { position: 'absolute', left: `${left}px`, top: `${top}px`, width: `${wide}px`, height: `${tall}px`, margin: 0 });
    fly.classList.add('flying');
    this.hud.el.append(fly);
    const x = AT.x - (left + wide / 2), y = AT.y - (top + tall / 2);
    animate(fly, [{ transform: 'none' }, { transform: 'translateY(-14%) rotate(-3deg)', offset: 0.25 }, { transform: `translate(${x}px, ${y}px) rotate(14deg) scale(0.08)` }], { duration: 330, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' }).then(() => fly.remove());
  }
}
