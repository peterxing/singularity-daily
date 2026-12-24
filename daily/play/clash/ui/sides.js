// The two sides, top left and right: name and age, the Core and the towers in front of it, compute and what it earns, and everyone's
// heads with their percent or the seconds until they're back. In a brawl there are no sides, so each fighter gets a block along the foot.
import { AGES, FFA_COLORS, TEAMS } from '../data.js';
import { ageCost } from '../sim/index.js';
import { flag, h, write } from './dom.js';
import { head } from './art.js';
import { Flaps } from './flap.js';

const DANGER = [[60, 'is-warm'], [105, 'is-hot']];
/** Which of the percent colours a number has reached. */
export const heat = pct => (pct >= DANGER[1][0] ? DANGER[1][1] : pct >= DANGER[0][0] ? DANGER[0][1] : '');

/** A fighter's head with a number under it: percent while they're up, seconds while they're out. */
class Mug {
  constructor(hero, me, flip) {
    this.id = hero.id;
    this.num = h('b');
    this.el = h('div.mug' + (me ? '.me' : ''), null, head(hero.hero, { flip }), this.num);
    this.pct = this.out = -1;
  }
  update(o) {
    const out = o.out > 0 ? Math.ceil(o.out) : 0, pct = Math.round(o.pct);
    if (out === this.out && pct === this.pct) return;
    this.out = out;
    this.pct = pct;
    write(this.num, out ? `${out} s` : `${pct}%`);
    flag(this.el, 'is-out', !!out);
    flag(this.el, 'is-warm', !out && heat(pct) === 'is-warm');
    flag(this.el, 'is-hot', !out && heat(pct) === 'is-hot');
  }
}

export class Sides {
  constructor(hud) {
    this.hud = hud;
    this.el = h('div.sides');
    this.list = [];
  }
  begin(w, locals) {
    this.el.replaceChildren();
    this.list = [0, 1].map(t => {
      const team = TEAMS[t], s = { t, ours: w.heroes.some(o => o.team === t && locals.includes(o.slot)), age: -1, money: -1, rate: -1, core: -1, ready: null, towers: [], mugs: [] };
      s.towers = w.structs.filter(o => o.type === 'tower' && (o.home ?? o.team) === t).sort((a, b) => a.tier - b.tier).map(o => ({ id: o.id, el: h('i.sd-tower', null, h('i')), hp: -1 }));
      s.home = w.structs.findIndex(o => o.type === 'core' && (o.home ?? o.team) === t);
      s.coreEl = h('i');
      s.coreNum = h('b');
      s.moneyEl = h('b.sd-money');
      s.rateEl = h('span.sd-rate');
      s.ageEl = h('span.sd-age');
      s.steps = AGES.slice(1).map(() => h('i', null, h('i')));
      s.next = h('span.sd-next');
      s.secs = new Flaps(2, { align: 'right', label: false });
      s.wonderEl = h('b');
      s.wonder = h('div.sd-wonder', { hidden: true }, s.wonderEl, s.secs.el);
      s.grand = w.structs.findIndex(o => o.type === 'pad' && o.wonder && (o.home ?? o.team) === t);
      for (const o of w.heroes) if (o.team === t) s.mugs.push(new Mug(o, locals.includes(o.slot), t === 1));
      const el = h('section.side.s' + t, { style: { '--side': team.color }, 'aria-label': team.long },
        h('div.sd-top', null, h('b.sd-name', null, team.name), h('div.sd-core', null, ...s.towers.map(o => o.el), h('span.sd-hp', null, s.coreEl), s.coreNum)),
        h('div.sd-mid', null, s.moneyEl, h('div.sd-econ', null, s.rateEl, h('div.sd-ages', null, ...s.steps), h('div.sd-words', null, s.ageEl, s.next))),
        h('div.sd-mugs', null, s.mugs.map(m => m.el)), s.wonder);
      this.el.append(el);
      s.el = el;
      return s;
    });
  }

  update(w) {
    for (const s of this.list) {
      const team = w.teams[s.t], money = Math.floor(team.compute), rate = Math.round(team.income * 10);
      if (money !== s.money) {
        s.money = money;
        write(s.moneyEl, String(money));
      }
      if (rate !== s.rate) {
        s.rate = rate;
        write(s.rateEl, `+${(rate / 10).toFixed(1)} a second`);
      }
      if (team.age !== s.age) {
        s.age = team.age;
        write(s.ageEl, AGES[team.age].name);
        s.fill = -1;
        s.steps.forEach((el, i) => flag(el, 'done', i < team.age));
      }
      if (team.age < 3) {
        const cost = ageCost(w, s.t), fill = Math.min(40, Math.floor((money / cost) * 40)), ready = s.ours && money >= cost;
        if (fill !== s.fill) {
          s.fill = fill;
          s.steps[team.age].firstChild.style.transform = `scaleX(${fill / 40})`;
        }
        if (ready !== s.ready || s.shownAge !== team.age) {
          s.ready = ready;
          s.shownAge = team.age;
          write(s.next, !s.ours ? '' : ready ? 'Next age: at your Core' : `next at ${cost}`);
          flag(s.el, 'ready', ready);
          this.hud.stale = true;                       // the panel has grown or shrunk
        }
      } else if (s.ready !== 'top') {
        s.ready = 'top';
        write(s.next, '');
        flag(s.el, 'ready', false);
      }
      for (const o of s.towers) {
        const t = w.structs[o.id], hp = t ? Math.ceil((t.hp / t.max) * 12) : 0;
        if (hp === o.hp) continue;
        o.hp = hp;
        o.el.firstChild.style.transform = `scaleY(${hp / 12})`;
        flag(o.el, 'down', hp <= 0);
      }
      const core = w.structs[s.home], hp = core ? Math.max(0, Math.ceil((core.hp / core.max) * 100)) : 0;
      if (hp !== s.core) {
        s.core = hp;
        s.coreEl.style.transform = `scaleX(${hp / 100})`;
        write(s.coreNum, `${hp}%`);
        flag(s.el, 'danger', hp < 35);
      }
      for (const m of s.mugs) m.update(w.heroes[m.id]);
      this.grand(s, team, w.structs[s.grand]);
    }
  }
  /** How far down each panel reaches, in pixels. */
  bottoms() {
    return this.list.map(s => s.el.offsetTop + s.el.offsetHeight);
  }
  /** A Singularity going up, or counting down to the end of the match: it stays on its side's panel until it's settled. */
  grand(s, team, pad) {
    const o = team.wonder, left = o ? Math.max(0, Math.ceil(o.left)) : -1, rising = !o && !!pad && pad.build === 'wonder', stuck = !!o && !!o.contested, key = o ? `${left}${stuck ? '!' : ''}` : rising ? 'up' : '';
    if (key === s.saidWonder) return;
    s.saidWonder = key;
    if (s.wonder.hidden !== (key === '')) this.hud.stale = true;
    s.wonder.hidden = key === '';
    s.secs.el.hidden = left < 0;
    if (left >= 0) s.secs.set(String(left));
    write(s.wonderEl, rising ? 'Building the Singularity' : stuck ? (s.ours ? 'Stopped: clear them off' : 'You\'ve stopped it') : s.ours ? 'Hold the Singularity' : 'Break their Singularity');
    flag(s.wonder, 'near', left >= 0 && left <= 10 && !stuck);
  }
}

/** Brawl: everyone along the foot of the screen, with percent and the lives they have left. */
export class Row {
  constructor(hud) {
    this.hud = hud;
    this.el = h('div.brawlers');
  }
  begin(w, locals) {
    const others = w.heroes.filter(o => !locals.includes(o.slot));   // whoever plays here has a block of their own (you.js)
    flag(this.el, 'is-crowd', others.length > 3 || locals.length > 2);
    this.blocks = others.map(o => {
      const b = { id: o.id, pct: -1, out: -1, stocks: -1, num: h('b.bw-pct'), lives: h('span.bw-lives') };
      b.name = h('span.bw-name', null, o.name);
      b.el = h('div.brawler', { style: { '--side': FFA_COLORS[o.team % FFA_COLORS.length] } }, head(o.hero), h('div.bw-in', null, b.num, b.name, b.lives));
      return b;
    });
    const half = Math.ceil(others.length / 2), els = this.blocks.map(b => b.el);
    this.el.replaceChildren(h('div.bw-side', null, els.slice(0, half)), h('div.bw-side', null, els.slice(half)));   // half on each side of whoever's in the middle
  }
  /** On a phone they're along the top; otherwise the corners up there are empty. */
  bottoms() {
    const low = this.el.offsetTop < this.hud.game.h / 2 ? this.el.offsetTop + this.el.offsetHeight : 0;
    return [low, low];
  }
  update(w) {
    for (const b of this.blocks) {
      const o = w.heroes[b.id], out = o.out > 0 ? 1 : 0, pct = Math.round(o.pct);
      write(b.name, o.name);                           // online, somebody can take a bot's place
      if (pct !== b.pct || out !== b.out) {
        b.pct = pct;
        b.out = out;
        write(b.num, out ? (o.stocks > 0 || !w.rules || !w.rules.stocks ? '...' : 'Out') : `${pct}%`);
        flag(b.el, 'gone', !!out);
        flag(b.num, 'is-warm', !out && heat(pct) === 'is-warm');
        flag(b.num, 'is-hot', !out && heat(pct) === 'is-hot');
      }
      if (o.stocks !== b.stocks) {
        b.stocks = o.stocks;
        b.lives.setAttribute('aria-label', `${o.stocks} lives left`);
        b.lives.replaceChildren(...Array.from({ length: Math.max(0, Math.min(5, o.stocks)) }, () => h('i')));
      }
    }
  }
}
