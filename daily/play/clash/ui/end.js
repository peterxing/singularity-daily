// The end of a match: the front page slides up over the world, with what to do next always at its foot.
import { load } from '../load.js';
import { animate, h, wait, write } from './dom.js';
import { glyph } from './icons.js';
import { FrontPage, gather } from './paper.js';
import { listen } from './party.js';
import { today } from './save.js';

export class Screen {
  constructor(game, { report }) {
    Object.assign(this, { game, report, name: 'end' });
    this.page = gather(report);
    this.paper = new FrontPage(this.page);
    const { info } = report;
    this.again = h('button.go', { 'data-first': true, onclick: () => this.replay() }, info.why !== 'online' ? 'Play again' : game.room ? 'Back to the room' : 'Find another match');
    if (info.why === 'online' && game.room) this.off = listen(game.room, 'state', s => this.waiting(s));
    this.scroll = h('div.end-scroll', { tabindex: -1 }, this.paper.el);
    this.el = h('section.end', { 'aria-label': 'The end of the match' }, this.scroll, h('div.end-bar', null, this.again,
      info.why === 'online' ? null : h('button.plain', { onclick: () => this.change() }, 'Change hero'), h('button.plain', { onclick: () => this.share() }, glyph('share'), 'Share'), h('button.plain', { onclick: () => this.home() }, 'Back to the title')));
    this.remember();
  }

  /** Count it, and today's match with it. */
  remember() {
    const { memory } = this.game, { info } = this.report, { tally, w } = this.page, me = w.heroes.find(o => o.slot === this.report.locals[0]);
    const won = !!me && (w.war ? me.team === w.winner : me.id === w.winner), t = tally || { right: 0, made: 0 };
    memory.put('counts', { matches: memory.counts.matches + 1, won: memory.counts.won + (won ? 1 : 0), called: memory.counts.called + t.made, right: memory.counts.right + t.right });
    if (info.why === 'daily' && memory.daily.day !== today()) memory.put('daily', { day: info.day, won, headline: this.page.headline, right: t.right, made: t.made });
  }

  async enter() {
    const { game } = this;
    this.paper.set();
    game.say(`${this.page.headline}. ${this.page.deck} ${this.page.tally ? this.page.tally.text : ''}`);
    animate(this.el, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
    this.again.focus({ preventScroll: true });
    await wait(460);
    if (game.screen === this && game.match) game.match.covered = true;
  }
  resize() {
    this.paper.set();
  }
  /** Up and down read the page; the buttons are left and right. */
  menu(act) {
    if (act !== 'up' && act !== 'down') return false;
    this.scroll.scrollBy({ top: (act === 'down' ? 1 : -1) * this.scroll.clientHeight * 0.3, behavior: 'smooth' });
    return true;
  }

  replay() {
    const { game } = this, { info } = this.report;
    game.click('go');
    if (info.why === 'online') return this.toRoom();
    const again = info.again;
    game.endMatch();
    game.play(again ? again() : info);
  }
  change() {
    const { game } = this, { why } = this.report.info;
    game.click('pick');
    game.endMatch();
    game.go(why === 'seats' ? 'seats' : 'pick', { why });
  }
  home() {
    const { game } = this;
    game.click('back');
    if (game.room) {
      game.room.leave();
      game.room = null;
    }
    game.endMatch();
    game.go('title');
  }
  toRoom() {
    const { game } = this;
    game.endMatch();
    game.go(game.room && !game.room.closed ? 'lobby' : 'online');
  }
  /** In a public room the next match starts by itself, so say when; in your own, say if somebody has come in while you were reading. */
  waiting(s) {
    const people = s.slots.filter(o => !o.bot).length;
    if (s.public && s.phase === 'lobby' && s.startsIn != null) write(this.again, `${people > 1 ? 'Rematch' : 'Next match'} in ${s.startsIn}`);
    else if (!s.public && people > (this.people || people)) {
      write(this.again, 'Your opponent\'s here');
      this.game.click('join');
    }
    this.people = people;
  }
  roomGone() {
    write(this.again, 'Find another match');
  }
  close() {
    if (this.off) this.off();
  }
  back() {
    this.home();
  }
  async share() {
    this.game.click('pick');
    const { ShareSheet } = await load('ui/share.js').catch(() => ({}));
    if (ShareSheet) this.game.lay(new ShareSheet(this.game, this.page));
    else this.game.tell();
  }
}
