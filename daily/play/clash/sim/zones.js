// Areas that last: domes, clouds, walls, the sunbeam, the stampede, and the rings that show who a slow or a freeze reached.
import { BLOWS } from './tune.js';
import { abs, dist2, sqrt } from './math.js';
import { ST, emit, nextId } from './world.js';
import { afflict, blast, heal, swipe } from './combat.js';
import { stageOf } from './stage.js';

const pool = [];

/** Add a zone owned by hero h. x, y is the centre of round ones and the middle of the bottom edge of the others. */
export function addZone(w, type, h, x, y, o) {
  const z = pool.pop() || { box: { x0: 0, x1: 0, y: 0, b: 0 } };
  z.id = nextId(w);
  z.type = type;
  z.team = h ? h.team : -1;
  z.owner = h ? h.id : -1;
  z.x = z.rx = z.px = x;
  z.y = z.ry = z.py = y;
  z.r = z.w = z.h = z.ang = z.t = 0;
  z.dir = 1;
  z.d = 1;
  z.yes = false;
  z.power = 1;
  z.mask = 0;                                          // heroes already hit, as bits
  z.cool = 0;
  Object.assign(z, o);
  w.zones.push(z);
  return z;
}

export function stepZones(w, dt) {
  const list = w.zones, hs = w.heroes;
  for (let i = 0; i < hs.length; i++) hs[i].guard = 1;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const z = list[i];
    z.t += dt;
    if (z.t < z.d) {
      const f = STEP[z.type];
      if (f && w.phase === 'play') f(w, z, dt);
      list[n++] = z;
    } else {
      if (z.type === 'wall' && z.yes && w.phase === 'play') {
        emit(w, { k: 'boom', x: z.x, y: z.y + z.h / 2, r: 4, kind: 'blunt' });
        blast(w, z.x, z.y + z.h / 2, 4, z.owner, z.team, BLOWS.erupt);
      }
      pool.push(z);
    }
  }
  list.length = n;
}

const inside = (z, h) => dist2(z.x, z.y, h.x, h.y + h.h / 2) < (z.r + 0.4) * (z.r + 0.4);

const STEP = {
  dome(w, z) {
    for (let i = 0; i < w.heroes.length; i++) {
      const h = w.heroes[i];
      if (h.team !== z.team || h.out > 0 || !inside(z, h)) continue;
      h.guard = z.yes ? 0 : Math.min(h.guard, 0.5);
      h.st[ST.SHIELDED] = 0.1;
    }
    for (let i = 0; i < w.shots.length; i++) {
      const s = w.shots[i];
      if (s.team === z.team || s.dead || dist2(s.x, s.y, z.x, z.y) > (z.r + s.r) * (z.r + s.r)) continue;
      const dx = s.x - z.x, dy = s.y - z.y, d = sqrt(dx * dx + dy * dy) || 1, dot = (s.vx * dx + s.vy * dy) / d;
      if (dot >= 0) continue;                          // already on its way out
      s.vx -= 2.1 * dot * dx / d;
      s.vy -= 2.1 * dot * dy / d;
      s.team = z.team;
      s.owner = z.owner;
      s.t = Math.min(s.t, s.life * 0.4);
      s.mask = s.structs = 0;
      s.aim = s.aimAgent = -1;
      if (s.type === 'orb') s.dead = true;             // an orb has no way home
      emit(w, { k: 'block', x: s.x, y: s.y, id: z.owner });
    }
  },
  cloud(w, z, dt) {
    for (let i = 0; i < w.heroes.length; i++) {
      const h = w.heroes[i];
      if (h.out > 0 || !inside(z, h)) continue;
      if (h.team === z.team) heal(w, h, 4 * z.power * dt);
      else if (afflict(w, h, ST.POISON, 0.6, z.owner)) h.toxin = 4.5 * z.power;
    }
    for (let i = 0; i < w.agents.length; i++) {
      const a = w.agents[i];
      if (a.team === z.team || a.dead || dist2(z.x, z.y, a.x, a.y + 0.5) > z.r * z.r) continue;
      a.pain += 7 * z.power * dt;
      a.by = z.owner;
    }
  },
  beam(w, z, dt) {
    move(z, 10.4 * dt);
    if ((z.cool -= dt) > 0) return;
    z.cool = 0.1;
    const got = swipe(w, z.x, z.y + z.h / 2, z.w / 2, z.h / 2, z.owner, z.team, BLOWS.beam,
      { dir: z.dir, skip: z.mask, agents: 1.1, structs: 1.1 });
    z.mask |= got;
    for (let i = 0; i < w.heroes.length; i++) if (got & (1 << i)) afflict(w, w.heroes[i], ST.BURN, 2.5, z.owner);
    if (z.t % 0.6 < 0.1) z.mask = got;                 // stay in the light and it hits you again
  },
  stampede(w, z, dt) {
    move(z, 24 * dt);
    const s = stageOf(w.map);
    if (z.x < s.l - 6 || z.x > s.r + 6) z.t = z.d;
    const first = z.cool <= 0;                         // agents and structures are hit now and then, heroes once
    z.cool = first ? 0.2 : z.cool - dt;
    z.mask |= swipe(w, z.x, z.y + z.h / 2, z.w / 2, z.h / 2, z.owner, z.team, BLOWS.stampede,
      { dir: z.dir, skip: z.mask, agents: first ? 1.6 : 0, structs: first ? 0.9 : 0 });
  },
  golden(w, z) {
    const h = w.heroes[z.owner];
    if (h.out > 0) return;
    z.x = h.x;
    z.y = h.y + h.h / 2;
  },
};

function move(z, by) {
  z.x += z.dir * by;
}

/** A link breaks when it runs out, when either end leaves the stage, or when they get far enough apart. */
export function stepTethers(w, dt) {
  const list = w.tethers;
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const t = list[i], a = w.heroes[t.a], b = w.heroes[t.b];
    if ((t.left -= dt) <= 0 || a.out > 0 || b.out > 0 || abs(a.x - b.x) + abs(a.y - b.y) > 30) continue;
    b.st[ST.TETHER] = 0.1;
    if (!t.own) a.st[ST.TETHER] = 0.1;
    list[n++] = t;
  }
  list.length = n;
}
