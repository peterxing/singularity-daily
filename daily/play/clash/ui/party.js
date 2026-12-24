// Being in an online room: what happens, wherever you are in the game, when its match starts, ends, somebody turns up, or the room goes away.
import { HEROES } from '../data.js';
import { listOf } from './dom.js';

export const LINK = 'https://peterxing.com/play#join=';

/** Listen to a room until told to stop. A room forgets its listeners once it's left, and asking it to forget one again throws. */
export function listen(room, type, fn) {
  let on = true;
  const off = room.on(type, arg => { if (on) fn(arg); });
  return () => {
    on = false;
    try {
      off();
    } catch {
      // the room was left first: there was nothing to undo
    }
  };
}

/** Take a room we've just made or joined, and go to its lobby, or straight into its match if that's under way. */
export function enter(game, room) {
  if (game.room && game.room !== room) game.room.leave();
  game.room = room;
  let was = null;
  room.on('start', session => start(game, session));
  room.on('closed', why => closed(game, room, why));
  room.on('challenge', who => challenged(game, who));
  room.on('moved', next => moved(game, room, next));
  room.on('state', s => {
    if (was) news(game, was, s);
    was = s;
  });
  return room.session ? start(game, room.session) : game.go('lobby');
}

/** A match begins whatever you were looking at: the lobby, or the front page of the last one. */
function start(game, session) {
  game.lay(null);
  return game.play({ why: 'online', mode: session.world.mode, map: session.world.map, session, players: session.world.heroes.length, seats: [{ slot: session.locals[0], device: 'any' }], words: against(game, session) });
}

/** Who you're up against, to be told as the match begins. */
function against(game, { world: w, locals }) {
  const me = w.heroes.find(o => o.slot === locals[0]), others = w.heroes.filter(o => !o.bot && o !== me), foes = others.filter(o => !w.war || o.team !== me.team), mates = others.filter(o => !foes.includes(o)), names = list => listOf(list.map(o => o.name));
  const mine = me.hero === game.memory.me.hero ? '' : `You've taken a bot's place: you're ${HEROES[me.hero].name}. `;
  if (!others.length) return w.heroes.length > 2 ? 'Bots for now. Anyone who turns up can join in.' : 'You\'re fighting a bot until somebody turns up.';
  return `${mine}${mates.length ? `You're with ${names(mates)}. ` : ''}${foes.length ? `You're fighting ${names(foes)}.` : ''}`.trim();
}

/** Somebody has turned up while you were fighting bots. That match is as good as over, so say so across it. */
function challenged(game, { name, hero, secs }) {
  const { match } = game;
  if (!match || !match.hud || match.overAt) return;
  game.click('join');
  match.hud.moments.shout('A challenger', { ms: 1900, now: true });
  match.hud.note(`${name} has come to fight you as ${HEROES[hero].name}. A new match starts in ${secs} seconds.`, secs * 1000);
}
/** We were waiting alone in one room and there's somebody in another: go there. */
function moved(game, room, next) {
  if (game.room !== room) return next.leave();
  game.lay(null);
  game.endMatch();
  return enter(game, next);
}
/** Who's come into a match under way, and who's gone from it. */
function news(game, was, s) {
  const { match } = game;
  if (was.phase !== 'playing' || s.phase !== 'playing' || !match || !match.hud || match.overAt) return;
  const said = s.slots.filter(o => !o.you && was.slots[o.slot] && was.slots[o.slot].bot !== o.bot).map(o => (o.bot ? `${was.slots[o.slot].name} has gone. A bot has taken over.` : `${o.name} has joined in.`));
  if (said.length) match.hud.note(said.join(' '), 4500);
}

function closed(game, room, why) {
  if (game.room !== room) return;
  game.room = null;
  const { match, screen } = game;
  // the session plays on by itself with bots, but only if it had heard enough of the match to go on with: then it calls itself local
  if (match && !match.done && why === 'host' && match.session.kind === 'local') {
    if (match.hud) match.hud.note('The host has left. You\'re playing on, with bots for everyone else.');
    return;
  }
  if (screen && screen.name === 'end') return void (screen.roomGone && screen.roomGone());
  game.endMatch();
  game.go('online', { why });
}

/** What to say when going online fails, and what to do about it: the first thing in `next` is the one to press. */
export const FAILURES = {
  offline: ['Can\'t reach the matchmaker', 'You may be offline, or the free server that introduces players may be down. Matches against bots don\'t need it.', ['again', 'bots']],
  full: ['No room', 'There\'s a person in every place already.', ['again', 'create']],
  gone: ['Nobody\'s there', 'A code works for as long as the person who made it stays in the room. Check the five letters with them.', ['again', 'retype', 'create']],
  version: ['Different versions', 'One of you has an older copy of the game. Both reload this page, then try the code again.', ['reload']],
  blocked: ['No way through', 'One of your networks won\'t let players connect to each other directly. It usually works with at least one of you on Wi-Fi rather than mobile data.', ['again', 'bots']],
  host: ['The host has left', 'The room closed when they did.', ['quick', 'create']],
  kicked: ['You\'re out', 'The host took you out of that room.', ['quick', 'create']],
  away: ['Still there?', 'Nobody touched the game for a while, so your room closed to make way for somebody else.', ['quick', 'bots']],
};

/** Copy some text. Resolves with whether it worked. */
export async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const t = Object.assign(document.createElement('textarea'), { value: text });
    t.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
    document.body.append(t);
    t.select();
    const ok = document.execCommand('copy');
    t.remove();
    return ok;
  }
}
/** The device's own share sheet, where there is one. */
export const canShare = () => typeof navigator.share === 'function';
export async function share(what) {
  try {
    await navigator.share(what);
    return true;
  } catch {
    return false;                                      // closed without choosing anything
  }
}
