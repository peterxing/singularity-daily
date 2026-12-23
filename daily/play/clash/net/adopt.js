// When the host leaves mid-match, a player's picture of the world becomes a world of its own: fill in what only the host knew.
import { drawLuck } from '../sim/world.js';
import { clearHero } from '../sim/match.js';
import { spawnAgent } from '../sim/agents.js';

export function adopt(w, me, slow) {
  const waves = slow ? slow.waves : [4, 0, 0, 6], old = w.agents.filter(a => a.owner < 0);
  Object.assign(w, {
    auth: true, quiet: false, past: undefined, plans: undefined, nid: 30000, fallen: null,
    waveT: waves[0], waveN: waves[1], waveX: waves[2], crateT: waves[3],
    agents: [], shots: [], zones: [], tethers: [], crates: [],
  });
  for (const h of w.heroes) {
    h.x = h.px = h.rx;
    h.y = h.py = h.ry;
    if (h !== me) {
      const { pct, out, state } = h;
      clearHero(h);
      h.pct = pct;
      h.out = h.outMax = out;
      h.state = out > 0 ? 'out' : state === 'win' ? 'win' : 'air';
      h.jumps = 1;
      h.bot = true;
      h.ai = null;
      h.y += 0.05;
      for (let i = 0; i < 3; i++) h.cd[i] = h.cdMax[i] * 0.5;
    }
    for (let i = 0; i < 4; i++) drawLuck(w, h, i);
  }
  for (const a of old) {                               // the waves march on; helpers vanish with their maker's plans
    const b = spawnAgent(w, a.type, a.team, a.x, a.y);
    b.hp = Math.max(1, (b.max * a.hp) / a.max);
  }
  if (w.boss) Object.assign(w.boss, { px: w.boss.x, py: w.boss.y, cool: 2, mask: 0, shot: 0, hot: new Array(8).fill(-99) });
}
