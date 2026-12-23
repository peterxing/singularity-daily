// Being in an online room: what happens, wherever you are in the game, when its match starts, ends, or the room goes away.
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

/** Take a room we've just made or joined, and go to its lobby. */
export function enter(game, room) {
  if (game.room && game.room !== room) game.room.leave();
  game.room = room;
  room.on('start', session => start(game, session));
  room.on('closed', why => closed(game, room, why));
  return game.go('lobby');
}

/** A match begins whatever you were looking at: the lobby, or the front page of the last one. */
function start(game, session) {
  game.lay(null);
  return game.play({ why: 'online', mode: session.world.mode, map: session.world.map, session, players: session.world.heroes.length, seats: [{ slot: session.locals[0], device: 'any' }] });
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
  full: ['No room', 'It\'s full, or its match has already begun.', ['again', 'create']],
  gone: ['Nobody\'s there', 'A code works for as long as the person who made it stays in the room. Check the five letters with them.', ['retype', 'create']],
  version: ['Different versions', 'One of you has an older copy of the game. Both reload this page, then try the code again.', ['reload']],
  blocked: ['Blocked here', 'This browser or network won\'t let players connect to each other directly. Another browser, or a phone\'s own connection, often will.', ['bots']],
  host: ['The host has left', 'The room closed when they did.', ['quick', 'create']],
  kicked: ['You\'re out', 'The host took you out of that room.', ['quick', 'create']],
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
