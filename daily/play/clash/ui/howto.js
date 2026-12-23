// How to play: one sheet of paper. Six things worth knowing, each with a picture from the game, and the keys for every device.
import { controlsFor } from '../input.js';
import { h } from './dom.js';
import { glyph } from './icons.js';

const TIPS = [
  ['fly', 'Damage is a percentage. The higher yours is, the further you fly.', 'Docket\'s stamp sends Overtime flying off the edge'],
  ['edge', 'Knock rivals off the edge. To get back yourself: jump again, dodge towards the stage, grab the ledge.', 'Lace climbs back to a platform over open water'],
  ['odds', 'Every ability is a forecast. It always works. If the forecast comes true, it does more.', 'Helia\'s sunbeam strikes from the sky'],
  ['robots', 'In a war, go with your robots. Break the towers, then the Core.', 'Divi and a wave of blue robots reach an orange tower'],
  ['core', 'Spend compute. At your Core, reach the next age and pick a breakthrough. On a pad, build.', 'Placebo at the Observatory, beside a data centre'],
  ['call', 'Call the future. Before the clock reaches a forecast, press Y or N. Get it right and it pays; long shots pay most.', 'The board: 50% growth, 30%, yes or no'],
];
const SEATS = [['keys', 'Keyboard', 'any'], ['pad', 'Gamepad', 'pad'], ['touch', 'Touch', 'touch'], ['keys', 'Two on one keyboard', 'keys2']];
const TOUCH = [['Move', 'Left thumb, anywhere'], ['Jump', 'Jump, or flick up'], ['Attack, hold to smash', 'Hit'], ['Powers and ultimate', 'Their own tiles'], ['Dodge', 'Dodge'], ['Use your Core, build, call', 'Tap the words']];

export class Screen {
  constructor(game, { back = null } = {}) {
    Object.assign(this, { game, name: 'howto', leave: back });
    this.tabs = SEATS.map(([icon, name, device]) => h('button.ht-tab', { role: 'tab', 'aria-selected': 'false', onclick: () => this.keys(device, true), onfocus: () => this.keys(device) }, glyph(icon), name));
    this.table = h('dl.ht-keys');
    this.scroll = h('div.ht-scroll', { tabindex: -1 }, h('article.ht-page.paper', null, h('h2.ht-name', null, 'How to play'),
      h('ol.ht-tips', null, TIPS.map(([key, words, alt]) => h('li', null, h('img', { src: new URL(`../art/how-${key}.webp`, import.meta.url).href, alt, width: 560, height: 350 }), h('p', null, words)))),
      h('section.ht-foot', null, h('div.ht-tabs', { role: 'tablist', 'aria-label': 'Controls' }, this.tabs), this.table)));
    this.el = h('section.howto', { 'aria-label': 'How to play' }, this.scroll, h('button.plain.to-back', { onclick: () => this.back() }, glyph('back'), 'Back'));
    this.keys(game.input.device === 'pad' ? 'pad' : game.input.device === 'touch' ? 'touch' : 'any');
  }
  enter() {
    this.game.asleep = !this.leave;
  }
  /** Show one device's keys. */
  keys(device, press = false) {
    if (device === this.device) return;
    this.device = device;
    SEATS.forEach(([, , d], i) => this.tabs[i].setAttribute('aria-selected', String(d === device)));
    const { input } = this.game, pad = 'pad' + input.padId, plugged = !!input.pads[input.padId];
    let list = TOUCH;
    if (device === 'any') list = controlsFor(input, { slot: 0, device: 'any' });
    else if (device === 'pad') list = plugged ? controlsFor(input, { slot: 0, device: pad }) : controlsFor(STAND_IN(input), { slot: 0, device: 'pad0' });
    else if (device === 'keys2') {
      const a = controlsFor(input, { slot: 0, device: 'keys1' }), b = controlsFor(input, { slot: 1, device: 'keys2' });
      list = a.map(([what, keys], i) => [what, keys, b[i][1]]);
    }
    this.table.classList.toggle('pair', device === 'keys2');
    this.table.replaceChildren(...list.map(([what, ...keys]) => h('div', null, h('dt', null, what), keys.map(k => h('dd', null, k)))));
    if (press) this.game.click('pick');
  }
  menu(act) {
    if (act !== 'up' && act !== 'down') return false;
    this.scroll.scrollBy({ top: (act === 'down' ? 1 : -1) * this.scroll.clientHeight * 0.4, behavior: 'smooth' });
    return true;
  }
  back() {
    if (this.leave) this.leave();
    else this.game.go('title');
  }
}
/** With no gamepad plugged in, show the letters most of them have. */
const STAND_IN = input => ({ label: (seat, part) => input.label.call({ pads: [{ kind: 'xbox' }], device: 'pad', padId: 0 }, seat, part) });
