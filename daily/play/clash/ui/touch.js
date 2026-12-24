// Touch controls: a stick that appears under the left thumb, and attack, jump and dodge under the right. The powers' tiles are their own
// buttons (you.js), so there's never a second copy of anything.
import { IN } from '../data.js';
import { h } from './dom.js';

const { LEFT, RIGHT, UP, DOWN, JUMP, ATTACK, DASH } = IN, AIM = LEFT | RIGHT | UP | DOWN | JUMP;
const REACH = 46, DEAD = 0.26;                         // how far the stick travels (in --t), and the part of that which does nothing

export class Touch {
  constructor(hud) {
    this.hud = hud;
    this.input = hud.game.input;
    this.knob = h('i');
    this.base = h('div.th-stick', null, this.knob);
    this.zone = h('div.th-zone', { 'aria-hidden': 'true' }, this.base);
    this.id = null;
    this.zone.addEventListener('pointerdown', e => this.down(e));
    this.zone.addEventListener('pointermove', e => this.move(e));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) this.zone.addEventListener(type, e => this.up(e));
    this.el = h('div.thumbs', null, this.zone, this.button('attack', 'Hit', ATTACK), this.button('jump', 'Jump', JUMP), this.button('dash', 'Dodge', DASH));
  }
  button(cls, word, bit) {
    const b = h('button.th-' + cls, { tabindex: -1 }, word), set = on => {
      this.input.touch = on ? this.input.touch | bit : this.input.touch & ~bit;
      b.classList.toggle('down', on);
    };
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      set(true);
      if (navigator.vibrate) navigator.vibrate(6);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, () => set(false));
    return b;
  }

  down(e) {
    if (this.id !== null) return;
    e.preventDefault();
    this.id = e.pointerId;
    this.zone.setPointerCapture(e.pointerId);
    const w = this.zone.offsetWidth, t = this.zone.offsetHeight, r = REACH * this.hud.game.thumb;
    this.r = r;
    this.box = this.zone.getBoundingClientRect();
    this.k = w / this.box.width;
    const [x, y] = this.at(e);
    this.x = Math.max(r * 1.1, Math.min(w, x));
    this.y = Math.min(t - r * 1.1, y);
    this.put();
    this.base.classList.add('is-on');
    this.zone.classList.add('is-held');
    this.calmAt = e.timeStamp;
    this.jumping = false;
    this.move(e);
  }
  /** Where a touch is in the stick's area, in the game's own pixels: on a page that was zoomed the game is drawn smaller to fit (see fit in main.js). */
  at(e) {
    return [(e.clientX - this.box.left) * this.k, (e.clientY - this.box.top) * this.k];
  }
  put() {
    this.base.style.transform = `translate(${this.x}px, ${this.y}px)`;
  }
  move(e) {
    if (e.pointerId !== this.id) return;
    const [x, y] = this.at(e);
    let dx = (x - this.x) / this.r, dy = (y - this.y) / this.r;
    const len = Math.hypot(dx, dy);
    if (len > 1.35) {                                  // the base follows a thumb that wanders
      this.x += dx * this.r * (1 - 1.35 / len);
      this.y += dy * this.r * (1 - 1.35 / len);
      this.put();
    }
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    this.knob.style.transform = `translate(${dx * 100}%, ${dy * 100}%)`;
    let bits = 0;
    if (len > DEAD) {
      const a = Math.max(Math.abs(dx), Math.abs(dy));
      if (Math.abs(dx) > a * 0.42) bits |= dx < 0 ? LEFT : RIGHT;
      if (Math.abs(dy) > a * 0.5 && Math.abs(dy) > 0.34) bits |= dy < 0 ? UP : DOWN;
    }
    // a flick up is a jump; easing the stick up only aims
    if (dy > -0.45) {
      this.calmAt = e.timeStamp;
      this.jumping = false;
    } else if (dy < -0.62 && e.timeStamp - this.calmAt < 130) this.jumping = true;
    if (this.jumping) bits |= JUMP;
    this.set(bits);
  }
  up(e) {
    if (e.pointerId !== this.id) return;
    this.id = null;
    this.base.classList.remove('is-on');
    this.zone.classList.remove('is-held');
    this.knob.style.transform = '';
    this.set(0);
  }
  /** The stick's own bits, leaving the buttons' alone: a jump may come from either. */
  set(bits) {
    const held = this.el.querySelector('.th-jump.down') ? JUMP : 0;
    this.input.touch = (this.input.touch & ~AIM) | bits | held;
  }
}
