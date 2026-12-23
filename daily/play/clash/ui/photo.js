// The match photographer: presses the shutter while a big blow has both fighters held still and the sparks are flying, and keeps the best one
// that turned out to be a knockout. If you never land one, it's the winner cheering.
import { HEROES, MAPS } from '../data.js';

const KEEP = 3.5;                                      // seconds a blow has to become a knockout
const REST = 0.7;                                      // seconds between pictures

export class Photos {
  constructor(game) {
    this.game = game;
    this.film = [];                                    // negatives to use again: each is ten megabytes
    this.held = [];                                    // big blows that may yet be knockouts
    this.top = null;                                   // the best knockout so far
    this.last = null;                                  // the winner cheering, if there was no knockout
    this.due = null;                                   // the picture about to be taken
    this.next = 0;
  }

  event(e, w, locals) {
    const mine = id => w.heroes[id] && locals.includes(w.heroes[id].slot);
    if (e.k === 'hit' && e.on === 'hero' && e.by >= 0 && e.by !== e.to && mine(e.by) && !this.due && w.time > this.next && e.power > Math.max(0.36, this.top ? this.top.power : 0)) {
      this.due = { frames: 2, kind: 'blow', id: e.to, by: e.by, power: e.power, at: w.time };
    } else if (e.k === 'ko' && mine(e.by) && e.id !== e.by) this.settle(e, w);
  }
  /** Somebody we photographed has been knocked out: that one's a keeper, if it beats the last. */
  settle(e, w) {
    const i = this.held.findIndex(o => o.id === e.id && o.by === e.by && w.time - o.at < KEEP), b = this.held[i];
    if (!b || (this.top && b.power < this.top.power)) return;
    if (this.top) this.film.push(this.top.neg);
    this.held.splice(i, 1);
    this.top = { ...b, kind: 'ko' };
  }

  /** Called once a frame, after the picture is drawn. */
  frame(w) {
    for (let i = this.held.length - 1; i >= 0; i--) if (w.time - this.held[i].at > KEEP + 0.5) this.film.push(this.held.splice(i, 1)[0].neg);
    const d = this.due;
    if (!d || (--d.frames > 0 && w.time - d.at < 0.03)) return;
    this.due = null;
    this.next = w.time + REST;
    const a = w.heroes[d.by], b = w.heroes[d.id];
    if (!a || !b || a.out > 0 || b.out > 0) return;
    // both of them, close: near enough to know their faces, wide enough to see where it was
    const dx = Math.abs(a.rx - b.rx), dy = Math.abs(a.ry - b.ry), far = dx > 7 || dy > 5, who = far ? [b] : [a, b], mid = k => who.reduce((s, h) => s + h[k], 0) / who.length;
    const shot = this.take(w, mid('rx'), mid('ry') + 1.15, far ? 7.2 : Math.min(12.5, Math.max(7, dx + 5, (dy + 3.3) * 1.6)));
    if (shot.neg) this.held.push({ ...d, ...shot });
  }
  take(w, x, y, wide) {
    return { neg: this.game.view.photo(x, y, wide, this.film.pop()), year: w.year, place: placeOf(w, x, y) };
  }
  /** If you never landed a knockout, it's the winner cheering: you, if you won, or whoever did. */
  cheer(w, locals) {
    if (this.party || this.top) return;
    const won = w.heroes.filter(o => o.out <= 0 && (w.war ? o.team === w.winner : o.id === w.winner)), h = won.find(o => locals.includes(o.slot)) || won.find(o => o.ground) || won[0];
    if (!h) return;                                    // they're all still falling: ask again next frame
    this.party = true;
    this.last = { kind: 'cheer', id: h.id, by: h.id, ...this.take(w, h.rx, h.ry + 1.15, 7) };
  }

  /** The picture for the front page, and what it shows. */
  best(w) {
    const p = this.top || this.last;
    if (!p || !p.neg) return null;
    const a = w.heroes[p.by], b = w.heroes[p.id], name = h => HEROES[h.hero].name;
    return { neg: p.neg, year: p.year, place: p.place, kind: p.kind, who: name(a), whom: b !== a ? name(b) : '' };
  }
}

/** Where on the stage something happened, in words that follow 'at' or 'over'. */
export function placeOf(w, x, y) {
  if (!w.war) return { rooftop: 'the Server Rooftop', orbit: 'the Orbital Deck', reef: 'the Reef Data Centre' }[w.map] || MAPS[w.map].name;
  if (Math.abs(x) < 11 && y > 12) return 'the Horizon';
  if (Math.abs(x) > 64) return x < 0 ? 'the Observatory' : 'the Accelerator';
  if (Math.abs(Math.abs(x) - 46.5) < 5 && y > 7) return x < 0 ? 'the West grid' : 'the East grid';
  return 'the Meridian Line';
}
