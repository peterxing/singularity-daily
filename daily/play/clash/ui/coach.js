// Teaching by doing, for somebody's first two matches: one hint at a time, near the player, gone the moment they've done it.
import { FX, IN } from '../data.js';
import { ageCost, stageOf } from '../sim/index.js';
import { animate, flag, h } from './dom.js';

const AT = { x: 0, y: 0 }, MAX = 9, GAP = 1.1;         // seconds a hint may stay, and seconds of peace after one
const MOVE = IN.LEFT | IN.RIGHT, POWER = IN.S1 | IN.S2 | IN.S3;

// Each lesson: when it's worth saying, the words, which keys to show, and how to tell it's been learned. t is seconds since the match began.
const LESSONS = [
  { id: 'move', when: s => s.t > 0.4, words: 'Move', keys: ['left', 'right'], touch: 'Move with your left thumb', done: s => s.moved > 0.7 },
  { id: 'jump', when: s => s.t > 2, words: 'Jump, and again in the air', keys: ['jump'], touch: 'Jump, and again in the air', done: s => s.jumps >= 2 },
  { id: 'up', when: s => s.vain > 1, words: 'Jump is this one', keys: ['jump'], touch: '', done: s => s.jumps > s.jumpsWas },
  { id: 'hit', when: s => s.foe < 6, words: 'Hit', keys: ['attack'], touch: 'Hit', done: s => s.hits >= 2 },
  { id: 'back', when: s => s.below, words: 'Get back: jump, or dodge towards the stage', keys: ['jump', 'dash'], touch: 'Get back: jump, or dodge towards the stage', done: s => !s.below, now: true },
  { id: 'power', when: s => s.foe < 11 && s.t > 9, words: 'Use a power. It always works, and does more if its forecast comes true', keys: ['s1', 's2'], touch: 'Tap a power. It does more if its forecast comes true', done: s => s.casts >= 1 },
  { id: 'smash', when: s => s.foe < 4 && s.hits > 5, words: 'Hold, then let go, to smash', keys: ['attack'], touch: 'Hold, then let go, to smash', done: s => s.smashes >= 1 },
  { id: 'call', when: s => s.t > 14 && s.next > 4 && s.next < 14, words: 'Will the next forecast come true? Call it and get paid', keys: ['yes', 'no'], touch: 'Will the next forecast come true? Tap yes or no', done: s => s.called },
  { id: 'dodge', when: s => s.hurt > 3 && s.foe < 5, words: 'Dodge through a blow', keys: ['dash'], touch: 'Dodge through a blow', done: s => s.dodges >= 1 },
  { id: 'robots', war: true, when: s => s.t > 22 && s.foe > 9, words: 'Go with your robots. Towers only break when they\'re beside you', keys: [], touch: 'Go with your robots. Towers only break when they\'re beside you', done: s => s.held > 5 },
  { id: 'core', war: true, when: s => s.rich, words: 'You can afford the next age. Go back to your Core', keys: ['use'], touch: 'You can afford the next age. Go back to your Core', done: s => s.aged },
];

export class Coach {
  constructor(hud, seat, id) {
    Object.assign(this, { hud, seat, id });
    this.el = h('div.coach', { hidden: true });
    this.learned = new Set(); this.again = new Set();
    this.lesson = null;
    this.rest = 0;
    this.s = { t: 0, moved: 0, jumps: 0, jumpsWas: 0, hits: 0, casts: 0, smashes: 0, dodges: 0, hurt: 0, vain: 0, held: 0, foe: 99, next: 99, below: false, called: false, rich: false, aged: false };
    this.was = 0;
  }

  /** Whether a hint is over the player's head, or still folding away. */
  get talking() {
    return !this.el.hidden && !!this.seen;
  }

  event(e) {
    const { s, id } = this;
    if (e.k === 'jump' && e.id === id) s.jumps++;
    else if (e.k === 'hit' && e.by === id && e.to !== id) s.hits++;
    else if (e.k === 'hit' && e.to === id && e.on === 'hero') s.hurt++;
    else if (e.k === 'cast' && e.id === id) s.casts++;
    else if (e.k === 'swing' && e.id === id && e.act === 'smash') s.smashes++;
    else if (e.k === 'dodge' && e.id === id) s.dodges++;
    else if (e.k === 'call' && e.id === id) s.called = true;
    else if (e.k === 'age' && e.team === this.hud.ours) s.aged = true;
    else if (e.k === 'ko' && e.id === id && this.lesson && this.lesson.id === 'back') this.stop(false);
  }

  /** What the player is up to and what's around them. */
  look(w, dt, bits) {
    const { s } = this, me = w.heroes[this.id], press = bits & ~this.was, stage = stageOf(w.map);
    this.was = bits;
    s.t = w.time;
    if (bits & MOVE) s.moved += dt;
    if (press & IN.UP && me.ground && !(bits & (IN.ATTACK | POWER))) s.vain++;
    s.foe = 99;
    for (const o of w.heroes) if (o.team !== me.team && o.out <= 0 && !(o.fx & FX.INVIS)) s.foe = Math.min(s.foe, Math.hypot(o.rx - me.rx, o.ry - me.ry));
    let floor = 0, over = false;
    for (const b of stage.solids) {
      floor = b.y;
      over = over || (me.rx > b.x0 && me.rx < b.x1);
    }
    s.below = me.out <= 0 && !me.ground && me.ry < floor + 0.5 && !over;
    s.next = 99;
    for (const e of w.timeline) if (e.state === 'next') { s.next = ((e.at - w.year) / (w.rules.end - w.rules.start)) * w.rules.seconds; break; }
    if (!w.war) return;
    const team = w.teams[me.team], cost = team.age < 3 ? ageCost(w, me.team) : Infinity;
    s.rich = team.compute >= cost && Math.abs(me.rx - w.structs[me.team].x) > 8 && w.time > 20;
  }

  update(w, dt, bits, view) {
    this.look(w, dt, bits);
    const { s } = this, me = w.heroes[this.id], building = me.near && (me.near.type === 'pad' || me.near.type === 'wonder'), seen = me.out <= 0 && !me.draft && !building && view.project(me.rx, me.ry + 3.5, 0, AT) && AT.x > 0 && AT.x < this.hud.game.w && AT.y > -40 && AT.y < this.hud.game.h;
    if (seen !== this.seen) {                          // nothing to say while they're out, off the picture, or choosing a card or a building
      this.seen = seen;
      this.el.classList.toggle('is-away', !seen);
    }
    if (!seen) return;
    const urgent = LESSONS.find(o => o.now && !this.learned.has(o.id) && o.when(s));
    if (urgent && urgent !== this.lesson) this.start(urgent);
    else if (this.lesson) {
      this.up += dt;
      if (this.lesson.id === 'robots') s.held = this.up;
      if (this.lesson.done(s)) this.stop(true);
      else if (this.up > MAX) this.stop(false);
    } else if (w.phase === 'play' && (this.rest -= dt) < 0) {
      const l = LESSONS.find(o => !this.learned.has(o.id) && (!o.war || w.war) && !o.done(s) && o.when(s));
      if (l) this.start(l);
    }
    if (this.el.hidden) return;
    const half = this.half, x = Math.max(half, Math.min(this.hud.game.w - this.hud.thumb - half, AT.x)), least = this.hud.room.mid + this.tall + 14 * this.hud.game.u;
    let y = AT.y;
    const under = y < least;                           // no room over their head: say it below their feet instead
    if (under) {
      view.project(me.rx, me.ry - 0.5, 0, AT);
      y = AT.y + this.tall + 14 * this.hud.game.u;
    }
    flag(this.el, 'is-under', under);
    y = Math.min(this.hud.game.h * 0.68, Math.max(least, y));
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }
  start(l) {
    const { input } = this.hud.game, touch = input.device === 'touch';
    if (touch && !l.touch) return void this.learned.add(l.id);
    this.lesson = l;
    this.up = 0;
    this.s.jumpsWas = this.s.jumps;
    const words = h('span', null, touch ? l.touch : l.words), lines = document.createRange();
    this.box = h('p', null, words, touch ? null : l.keys.map(k => h('span.key', null, input.label(this.seat, k))));
    this.el.replaceChildren(this.box);
    this.el.hidden = false;
    lines.selectNodeContents(words);                   // evened-out lines leave the box as wide as the uneven ones were: close it up round the longest
    words.style.width = `${Math.ceil(Math.max(...Array.from(lines.getClientRects(), b => b.width))) + 1}px`;
    this.half = this.box.offsetWidth / 2 + 12;
    this.tall = this.box.offsetHeight;
    animate(this.box, [{ transform: 'translate(-50%, 30%)', opacity: 0 }, { transform: 'translate(-50%, -100%)', opacity: 1 }], { duration: 160 });
    this.hud.game.say(l.words);
  }
  /** Learned, or time to let it go. One that wasn't learned may come back once. */
  stop(well) {
    const l = this.lesson;
    if (well || this.again.has(l.id)) this.learned.add(l.id);
    this.again.add(l.id);
    this.lesson = null;
    this.rest = well ? GAP : GAP * 6;
    const box = this.box;
    if (well) box.classList.add('well');
    animate(box, [{ transform: 'translate(-50%, -100%)' }, { transform: 'translate(-50%, -100%) scaleY(0)' }], { duration: 120, delay: well ? 260 : 0, easing: 'ease-in', fill: 'forwards' }).then(() => {
      if (this.box === box && !this.lesson) this.el.hidden = true;
    });
  }
  relabel() {
    if (this.lesson) this.start(this.lesson);
  }
}
