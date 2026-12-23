// What a side's bots agree on (what to buy next and who goes), which breakthrough card suits a hero, and how bots call the future.
import { HEROES, IN, rarityOf } from '../data.js';
import { abs, rnd } from './math.js';
import { CARD } from './world.js';
import { ageCost, buildCost } from './economy.js';
import { upNext } from './clock.js';

/** Styles of play, drawn once a side: grow first, build robots, or grow behind a wall. What goes on the pads, in order; the last may
 * stand on the Singularity's own pad until that is needed. */
const ORDER = [['datacenter', 'datacenter', 'foundry'], ['foundry', 'datacenter', 'datacenter'], ['datacenter', 'firewall', 'datacenter']];

const newPlan = w => ({ style: Math.floor(rnd(w, 'rb') * 3), patient: rnd(w, 'rb'), who: -1, what: null, struct: -1, x: 0, since: -1 });

export function plan(w) {
  if (!w.plans) w.plans = [newPlan(w), newPlan(w)];
  for (let t = 0; t < 2; t++) side(w, t, w.plans[t]);
}

/** What the side wants next: an age, a building, or the Singularity. */
function want(w, team, p) {
  const t = w.teams[team], pads = w.structs.filter(s => s.type === 'pad' && s.home === team);
  const built = pads.filter(s => s.build && s.build !== 'wonder').length, grand = pads.find(s => s.wonder);
  const growing = t.age < 3 && w.time < 190, empty = pads.filter(s => !s.build && (!s.wonder || (growing && built > 1)));
  const order = ORDER[p.style], wanted = (k, i) => order.slice(0, i + 1).filter(o => o === k).length;
  const next = order.find((k, i) => pads.filter(s => s.build === k).length < wanted(k, i)) || 'foundry';
  if (t.age === 3 && !t.wonder && grand.build !== 'wonder') {
    if (t.compute >= buildCost(w, team, 'wonder')) return pick(p, 'wonder', grand);
    if (p.patient > 0.45 && (built || !empty.length)) return null;     // saving up for it
  }
  const early = t.age === 0 && w.time < 70 && built === 0 && p.style !== 1;
  if (empty.length && (early || (t.age > 0 && built < t.age + 1) || t.age === 3)) {
    const far = empty.sort((a, b) => abs(b.x) - abs(a.x));
    if (t.compute >= buildCost(w, team, next)) return pick(p, next, far[next === 'firewall' ? far.length - 1 : 0]);
    if (early || t.age === 3) return null;
  }
  if (t.age < 3 && t.compute >= ageCost(w, team)) return pick(p, 'age', w.structs[team]);
  return null;
}

function pick(p, what, s) {
  if (p.what !== what || p.struct !== s.id) p.since = -1;
  p.what = what;
  p.struct = s.id;
  p.x = s.x;
  return p;
}

function side(w, team, p) {
  if (!want(w, team, p)) {
    p.who = p.struct = -1;
    p.what = null;
    return;
  }
  if (p.since < 0) p.since = w.time;
  let human = false, best = -1, bs = 1e9;
  for (const h of w.heroes) {
    if (h.team !== team) continue;
    if (!h.bot) {
      human = true;
      continue;
    }
    if (h.out > 0 && h.out > 4) continue;
    const s = abs(h.x - p.x) * (h.out > 0 ? 0 : 1) - h.pct * 0.25 - (h.id === p.who ? 12 : 0) + (h.ai && h.ai.goal === 'boss' ? 15 : 0);
    if (s < bs) {
      bs = s;
      best = h.id;
    }
  }
  // leave a human the chance to choose first, unless a bot is passing anyway
  p.who = human && w.time - p.since < 9 && bs > 14 ? -1 : best;
}

// ---------------------------------------------------------------- cards
const RARE = [1, 1.25, 1.55, 1.75];
const LIKES = {
  Bruiser: { '2030-5': 0.5, '2036-3': 0.5, '2027-1': 0.4, '2039-0': 0.3 },
  Duelist: { '2027-1': 0.5, '2027-5': 0.4, '2034-3': 0.2 },
  Assassin: { '2028-3': 0.4, '2031-5': 0.5, '2027-3': 0.4, 'horizon-transcension-hypothesis': 0.4 },
  Guardian: { '2036-6': 0.4, '2038-0': 0.4, '2039-0': 0.4 },
  Support: { '2036-6': 0.6, '2033-2': 0.4, '2032-2': 0.4, '2037-0': 0.3 },
  Artillery: { '2027-5': 0.4, '2027-1': 0.3, '2037-5': 0.3 },
  Medic: { '2036-6': 0.6, '2037-0': 0.5, '2038-0': 0.3 },
  Trickster: { '2027-5': 0.4, '2035-6': 0.5, '2037-4': 0.2 },
};
/** The index of the offered card a sensible player would take. */
export function choose(w, h) {
  const likes = LIKES[HEROES[h.hero].role] || {}, late = w.time / w.rules.seconds;
  let best = 0, bs = -1;
  h.draft.opts.forEach((fid, i) => {
    const c = CARD[fid];
    let v = RARE[rarityOf(fid, w.odds)] + (likes[fid] || 0) + rnd(w, 'rb') * 0.7;
    if (c.mod && (c.mod.now || c.mod.income || c.mod.xlast)) v += late < 0.5 ? 0.3 : -0.4;
    if (c.special === 'learning' || c.special === 'doubling') v -= late * 0.8;
    if (v > bs) {
      bs = v;
      best = i;
    }
  });
  return best;
}

// ---------------------------------------------------------------- calling the future
const KEEN = [0.55, 0.8, 0.9], GAMBLE = 0.22;          // how often a bot calls at all, by level; and how often it takes the longer odds
/** Yes or No on the forecast coming up, pressed once after a moment's thought. A bot reads the same odds you do, and knows no more. */
export function forecast(w, h, ai) {
  if ((w.tick + h.id) % 6) return 0;
  const e = upNext(w);
  if (!e || ai.called === e.i) return 0;
  if (ai.asked !== e.i) {
    ai.asked = e.i;
    ai.callT = w.tick + 80 + Math.floor(rnd(w, 'rb') * 300);
  }
  if (w.tick < ai.callT) return 0;
  ai.called = e.i;
  if (rnd(w, 'rb') > KEEN[w.level]) return 0;
  const yes = e.odds >= 0.5 ? rnd(w, 'rb') >= GAMBLE : rnd(w, 'rb') < GAMBLE;
  return yes ? IN.YES : IN.NO;
}
