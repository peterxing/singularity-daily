// Brawls: crates float down with a breakthrough card inside, yours until you're knocked out.
import { MAPS, RULES } from '../data.js';
import { abs, approach, rint, rrange } from './math.js';
import { nextId } from './world.js';
import { floorAt, stageOf } from './stage.js';
import { BRAWL_CARDS, giveCard } from './economy.js';

const MOST = 3;

export function stepCrates(w, dt) {
  if (w.war || w.mode === 'practice') return;
  const stage = stageOf(w.map);
  if ((w.crateT -= dt) <= 0) {
    w.crateT = RULES.brawl.crateEvery;
    if (w.crates.length < MOST) {
      const b = MAPS[w.map].blocks[rint(w, MAPS[w.map].blocks.length)];
      w.crates.push({ id: nextId(w), x: rrange(w, b.x0 + 2, b.x1 - 2), y: stage.t - 6, fid: BRAWL_CARDS[rint(w, BRAWL_CARDS.length)].fid });
    }
  }
  let n = 0;
  for (let i = 0; i < w.crates.length; i++) {
    const c = w.crates[i], floor = floorAt(stage, c.x, c.y + 0.3, w.time);
    c.y = floor < -900 ? c.y - 6 * dt : approach(c.y, floor, (c.y < floor ? 20 : 6) * dt);
    let taken = false;
    for (let j = 0; j < w.heroes.length && !taken; j++) {
      const h = w.heroes[(j + w.tick) % w.heroes.length];
      if (h.out > 0 || h.hit > 0 || h.cards.includes(c.fid)) continue;
      if (abs(h.x - c.x) > 0.7 + h.w / 2 || h.y > c.y + 1.4 || h.y + h.h < c.y) continue;
      giveCard(w, h, c.fid);
      taken = true;
    }
    if (!taken && c.y > stage.b) w.crates[n++] = c;
  }
  w.crates.length = n;
}
