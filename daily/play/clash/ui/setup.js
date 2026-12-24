// Who's in a match and on what: line-ups for playing alone, today's match, practice and one screen shared.
import { HEROES, HERO_KEYS, MAPS } from '../data.js';
import { dice, seedOf, shuffled, today } from './save.js';

export const WARS = Object.keys(MAPS).filter(k => MAPS[k].mode === 'war'), ARENAS = Object.keys(MAPS).filter(k => MAPS[k].mode === 'brawl');
export const LEVELS = ['Chill', 'Sharp', 'Superhuman'];
export const MODES = { war: 'Timeline War', brawl: 'Brawl', practice: 'Practice' };
/** How many are fighting, in words. */
export const sizeName = (war, n) => (n === 2 ? '1 v 1' : war ? `${n / 2} a side` : `${n} fighters`);

const fresh = () => Math.floor(Math.random() * 0x7fffffff);

/**
 * Fill the seats round the people playing. humans: [{ hero, skin, team, device, name }]; n: fighters altogether. Slots alternate between
 * the sides, so slot 0 is on the left.
 */
function seat(humans, n, war, roll) {
  const taken = new Set(humans.map(p => p.hero)), rest = shuffled(HERO_KEYS, roll).filter(k => !taken.has(k)), free = Array.from({ length: n }, (_, i) => i), players = [], seats = [];
  for (const p of humans) {
    let i = war ? free.findIndex(s => s % 2 === (p.team || 0)) : 0;
    if (i < 0) i = 0;
    const slot = free.splice(i, 1)[0];
    players.push({ slot, name: p.name || 'You', hero: p.hero, skin: p.skin || 0, team: war ? slot % 2 : slot, bot: false });
    seats.push({ slot, device: p.device || 'any' });
  }
  for (const slot of free) {
    const hero = rest.length ? rest.shift() : HERO_KEYS[roll(HERO_KEYS.length)];
    players.push({ slot, name: HEROES[hero].name, hero, skin: roll(4), team: war ? slot % 2 : slot, bot: true });
  }
  return { players: players.sort((a, b) => a.slot - b.slot), seats };
}

/** A match against bots, from the player's hero and the settings on the pick screen. */
export function soloMatch(memory) {
  const { me, setup } = memory, war = setup.mode === 'war', roll = dice(fresh());
  return { why: 'play', mode: setup.mode, map: war ? setup.map : setup.arena, level: memory.level, seed: fresh(), again: () => soloMatch(memory),
    ...seat([{ hero: me.hero, skin: me.skin }], war ? setup.size * 2 : setup.brawlers, war, roll) };
}

/** Today's match: the same future, allies and rivals for everyone on this date. Only your own hero is yours to choose. */
export function dailyMatch(memory, day = today()) {
  const seed = seedOf('clash ' + day), roll = dice(seed), five = shuffled(HERO_KEYS, roll).slice(0, 5), { me } = memory;
  const players = [{ slot: 0, name: 'You', hero: me.hero, skin: me.skin, team: 0, bot: false }, ...five.map((hero, i) => ({ slot: i + 1, name: HEROES[hero].name, hero, skin: hero === me.hero ? (me.skin + 1 + roll(3)) % 4 : roll(4), team: (i + 1) % 2, bot: true }))];
  return { why: 'daily', day, mode: 'war', map: 'meridian', level: 1, seed, players, seats: [{ slot: 0, device: 'any' }] };
}
/** Who you'd be with and against today. */
export const dailyCast = (day = today()) => {
  const five = shuffled(HERO_KEYS, dice(seedOf('clash ' + day))).slice(0, 5);
  return { allies: [five[1], five[3]], rivals: [five[0], five[2], five[4]] };
};

export function practiceMatch(memory) {
  const roll = dice(fresh()), { me } = memory;
  return { why: 'practice', mode: 'practice', map: 'meridian', level: 0, seed: fresh(), ...seat([{ hero: me.hero, skin: me.skin }], 2, true, roll) };
}

/** People sharing this screen. people: [{ hero, skin, team, device, name }]. */
export function sharedMatch(people, { mode, map, size, level }) {
  const war = mode === 'war', roll = dice(fresh());
  return { why: 'seats', mode, map, level, seed: fresh(), again: () => sharedMatch(people, { mode, map, size, level }), ...seat(people, war ? size * 2 : Math.max(size, people.length), war, roll) };
}
