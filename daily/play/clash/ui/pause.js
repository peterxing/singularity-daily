// Pause: carry on, change a setting, or leave, beside the whole timeline so far and what's still to come.
import { EVENTS } from '../data.js';
import { load } from '../load.js';
import { animate, h, percent, shortDate } from './dom.js';
import { glyph } from './icons.js';

export class Pause {
  constructor(game, play) {
    Object.assign(this, { game, play });
    const w = play.session.world, online = play.session.kind !== 'local';
    this.list = h('ol.ps-line', null, w.timeline.map(e => {
      const [m, y] = shortDate(e.at), done = e.state !== 'next';
      return h('li' + (done ? '.' + e.state : ''), null, h('span.ps-date', null, `${m} ${y}`), h('span.ps-what', null, EVENTS[e.i].title),
        done ? h('span.ps-out', null, glyph(e.state === 'yes' ? 'tick' : 'cross'), e.state === 'yes' ? 'happened' : 'didn\'t') : h('span.ps-odds', null, percent(e.odds)));
    }));
    const { wide } = play, words = wide ? 'Leave full screen' : 'Fill the screen';
    this.menu1 = h('div.ps-menu', null, h('button.go', { 'data-first': true, onclick: () => this.back() }, online ? 'Back to the match' : 'Carry on'), h('button.plain', { onclick: () => this.settings() }, 'Settings'),
      wide === null ? null : h('button.plain', { onclick: () => this.widen(!wide) }, words), h('button.plain', { onclick: () => this.leave() }, online ? 'Leave the match' : 'Give up'));
    this.el = h('section.pause', { 'aria-label': 'Paused' }, h('div.ps-side', null, h('h2.anton', null, online ? 'Menu' : 'Paused'), online ? h('p', null, 'The match carries on while you\'re here.') : null, this.menu1),
      w.timeline.length ? h('div.ps-paper.paper', null, h('h3', null, 'The timeline'), this.list) : null);
  }
  enter() {
    animate(this.el, [{ transform: 'translateX(-3%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160 });
    const at = this.list.querySelector('li:not(.yes):not(.no)');
    if (at) this.list.scrollTop = at.offsetTop - this.list.clientHeight * 0.4;
  }
  back() {
    this.play.resume();
  }
  widen(on) {
    this.play.widen(on);
    this.back();
  }
  menu(act) {
    if (act !== 'start') return false;
    this.back();
    return true;
  }
  async settings() {
    const { Screen } = await load('ui/settings.js').catch(() => ({}));
    if (Screen) this.game.lay(new Screen(this.game, { back: () => this.game.lay(this) }));
    else this.game.tell();
  }
  /** Leaving asks once. */
  leave() {
    this.game.click('pick');
    this.menu1.replaceChildren(h('p.ps-ask', null, 'Leave this future unfinished?'), h('button.go', { 'data-first': true, onclick: () => this.back() }, 'Stay'), h('button.plain', { onclick: () => this.quit() }, 'Leave'));
    this.menu1.querySelector('button').focus({ preventScroll: true });
  }
  quit() {
    const { game } = this;
    game.lay(null);
    if (game.room) {
      game.room.leave();
      game.room = null;
    }
    game.endMatch();
    game.go('title');
  }
}
