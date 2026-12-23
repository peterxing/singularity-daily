// Settings: a plain list. Each row turns to its next value when pressed; left and right go both ways.
import { flag, h, write } from './dom.js';
import { glyph } from './icons.js';

const ONOFF = [[true, 'On'], [false, 'Off']], BARS = 10;

export class Screen {
  /** back: where to go afterwards, when this is laid over a match. */
  constructor(game, { back = null } = {}) {
    Object.assign(this, { game, name: 'settings', leave: back });
    this.rows = [
      this.level('Music', 'music'), this.level('Sound effects', 'effects'),
      this.choice('Graphics', 'graphics', [['auto', 'Auto'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']], 'Auto keeps it smooth here'),
      this.choice('Camera shake', 'shake', [[1, 'Full'], [0.5, 'Half'], [0, 'Off']]),
      this.choice('Shapes for sides', 'markers', ONOFF, 'A different ring under rivals'),
      this.choice('Hints', 'hints', ONOFF, 'For your first two matches'),
      this.choice('Up also jumps', 'tapjump', ONOFF, 'As well as the jump key'),
      this.choice('Player 2\'s keys', 'numpad', [[true, 'Number pad'], [false, 'Round the arrows']], 'For two on one keyboard'),
    ];
    if (document.fullscreenEnabled || document.webkitFullscreenEnabled) this.rows.push(this.full());
    this.el = h('section.sub.settings', { 'aria-label': 'Settings' }, h('div.scrim'), h('button.plain.to-back', { onclick: () => this.back() }, glyph('back'), 'Back'),
      h('div.sub-in', null, h('h2.sub-name', null, 'Settings'), h('div.menu.se-list', null, this.rows.map(r => r.el))));
    this.rows[0].el.dataset.first = '';
  }

  row(label, note, value, turn, props = {}) {
    const el = h('button.row', { onclick: e => turn(1, e), ...props }, h('b', null, label), note ? h('small', null, note) : null, value);
    return { el, turn };
  }
  /** Loudness, as ten blocks: press one to set it there. */
  level(label, name) {
    const { game } = this, bars = Array.from({ length: BARS }, () => h('i')), box = h('span.se-bars', { 'aria-hidden': 'true' }, bars);
    const show = () => {
      const v = Math.round(game.memory.settings[name] * BARS);
      bars.forEach((b, i) => flag(b, 'is-on', i < v));
      r.el.setAttribute('aria-label', `${label}: ${v} of ${BARS}`);
    };
    const r = this.row(label, '', box, (by, e) => {
      let v = Math.round(game.memory.settings[name] * BARS);
      if (e && e.clientX) {
        const b = box.getBoundingClientRect(), at = Math.ceil(((e.clientX - b.left) / b.width) * BARS);
        v = at < 1 ? (v ? 0 : 6) : Math.min(BARS, at);
      } else v = Math.min(BARS, Math.max(0, v + by));
      game.setting(name, v / BARS);
      show();
      game.click('pick');
    });
    show();
    return r;
  }
  choice(label, name, values, note) {
    const { game } = this, text = h('span.se-value'), at = () => Math.max(0, values.findIndex(v => v[0] === game.memory.settings[name]));
    const show = () => {
      write(text, values[at()][1]);
      r.el.setAttribute('aria-label', `${label}: ${values[at()][1]}`);
    };
    const r = this.row(label, note, text, by => {
      game.setting(name, values[(at() + by + values.length) % values.length][0]);
      show();
      game.click('pick');
    });
    show();
    return r;
  }
  full() {
    const { game } = this, text = h('span.se-value'), on = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
    const r = this.row('Full screen', '', text, () => game.full());
    this.seen = () => {
      write(text, on() ? 'On' : 'Off');
      r.el.setAttribute('aria-label', `Full screen: ${on() ? 'on' : 'off'}`);
    };
    document.addEventListener('fullscreenchange', this.seen);
    this.seen();
    return r;
  }

  menu(act) {
    if (act !== 'left' && act !== 'right') return false;
    const r = this.rows.find(o => o.el === document.activeElement);
    if (!r) return false;
    r.turn(act === 'right' ? 1 : -1);
    return true;
  }
  close() {
    if (this.seen) document.removeEventListener('fullscreenchange', this.seen);
  }
  back() {
    if (this.leave) this.leave();
    else this.game.go('title');
  }
}
