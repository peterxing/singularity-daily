// Rooms on the real network: create one, join one by its code, or let quick match find one. Loaded only when someone goes online, so
// a match against bots never downloads PeerJS.
import { Link, PREFIX, call, fail, keepOpen, openPeer } from './link.js';
import { ClientRoom, HostRoom, SIZES, kindOf } from './room.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PUBLIC = 8, SEAT = 'clash.seat';
const KNOCK = 7000;                                    // how long a stranger's door gets to open
const LOOK = 12000;                                    // how often somebody waiting alone looks in on the rooms before their own
const PATIENCE = 60000, AGAIN = 2500;                  // how long to keep trying a friend's room, and the rest between tries
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)));
const newCode = () => random(5).map(x => LETTERS[x % LETTERS.length]).join('');
const newToken = () => random(9).map(x => x.toString(16).padStart(2, '0')).join('');

/** This tab's claim on a seat, so a reload or a dropped line can take the same one back. A random number, nothing more. */
function token(code) {
  let old = null;
  try {
    old = JSON.parse(sessionStorage.getItem(SEAT));
  } catch {
    // no storage: this visit only
  }
  if (old && old.code === code && /^[a-f0-9]{18}$/.test(old.token)) return old.token;
  const fresh = newToken();
  try {
    sessionStorage.setItem(SEAT, JSON.stringify({ code, token: fresh }));
  } catch {
    // as above
  }
  return fresh;
}

const checkSupport = () => {
  if (typeof RTCPeerConnection === 'undefined') throw fail('blocked');
};
/** A visible page should say why it can't go online before trying. */
const online = () => {
  checkSupport();
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw fail('offline');
};

function host(peer, code, opts, open) {
  const room = new HostRoom({ ...opts, code, open });
  keepOpen(peer);
  peer.on('connection', conn => room.accept(new Link(conn)));
  room.onleave = () => setTimeout(() => peer.destroy(), 400);
  return room;
}

async function enter(peer, id, code, me, wait) {
  const link = await call(peer, id, wait), room = new ClientRoom(link, { ...me, token: token(code) });
  room.onleave = () => setTimeout(() => peer.destroy(), 400);
  const slow = setTimeout(() => room.no('gone'), 6000);
  try {
    await room.entered;
  } catch (why) {
    room.shut();
    throw fail(typeof why === 'string' ? why : 'gone');
  } finally {
    clearTimeout(slow);
  }
  return room;
}

/** Open a private room. Resolves with it once others can join. */
export async function createRoom(opts) {
  online();
  for (let tries = 0; tries < 6; tries++) {
    const code = newCode();
    try {
      return host(await openPeer(PREFIX + code), code, opts, false);
    } catch (e) {
      if (e.code !== 'taken') throw e;
    }
  }
  throw fail('offline');
}

/** Go into a friend's room. A phone stops a page it isn't showing, so whoever made the room may be away from it, sending the link: keep trying for a while. onStatus is told
 *  'knocking' once a try has failed; stop() says whether to give up. */
export async function joinRoom(code, me, { onStatus = () => {}, stop = () => false } = {}) {
  online();
  const c = String(code || '').toUpperCase().trim(), until = Date.now() + PATIENCE;
  if (c.length !== 5 || [...c].some(l => !LETTERS.includes(l))) throw fail('gone');
  const peer = await openPeer();
  try {
    for (;;) {
      try {
        return await enter(peer, PREFIX + c, c, me);
      } catch (e) {
        if (e.code !== 'gone' || Date.now() > until || stop()) throw e;
      }
      onStatus('knocking');
      await new Promise(ok => setTimeout(ok, AGAIN));
    }
  } catch (e) {
    setTimeout(() => peer.destroy(), 400);
    throw e;
  }
}

const roomId = i => `${PREFIX}pub-${i}`;

/** Two people each waiting in a room of their own would never meet, so for as long as nobody else is in it, the later room's host keeps looking in on the ones before. When one
 *  lets them in, the room says 'moved', with the new one. */
function roam(room, i, me) {
  let busy = false, done = false;
  const look = async () => {
    if (busy || done || room.humans() > 1) return;
    busy = true;
    let peer = null, other = null;
    try {
      peer = await openPeer();
      for (let k = 1; k < i && !other && !done; k++) other = await enter(peer, roomId(k), `pub-${k}`, { ...me, want: '' }, KNOCK).catch(() => null);
    } catch {
      // the matchmaker is out of reach: next time
    }
    busy = false;
    if (other && !done && room.humans() === 1) room.emit('moved', other);
    else if (other) other.leave();
    else if (peer) peer.destroy();
  };
  const timer = setInterval(look, LOOK), leave = room.onleave;
  room.onleave = () => {
    done = true;
    clearInterval(timer);
    leave();
  };
  look();
}

/**
 * Find somebody to play: go into a public room, or open one that others can walk into, whether or not its match has begun. Each public room is a name on the signalling server:
 * claiming it means nobody has it, failing to means somebody does, so go and knock. A room that's playing something else says so. onStatus is told 'looking', 'joining' or
 * 'waiting'.
 */
export async function quickMatch({ onStatus = () => {}, ...opts }) {
  online();
  const mode = SIZES[opts.mode] ? opts.mode : 'war', size = SIZES[mode].includes(opts.size) ? opts.size : 2, me = { ...opts, mode, size };
  let peer = null;
  const spare = () => { if (peer) setTimeout(() => peer.destroy(), 400); };
  try {
    for (const want of [kindOf(mode, size), '']) {     // then anything at all, if every room there is has somebody in it
      for (let i = 1; i <= PUBLIC; i++) {
        onStatus('looking');
        try {
          const room = host(await openPeer(roomId(i)), `pub-${i}`, me, true);
          if (i > 1) roam(room, i, me);
          onStatus('waiting');
          spare();
          return room;
        } catch (e) {
          if (e.code !== 'taken') throw e;
        }
        onStatus('joining');
        peer = peer || await openPeer();
        try {
          const room = await enter(peer, roomId(i), `pub-${i}`, { ...me, want }, KNOCK);
          onStatus('waiting');
          return room;
        } catch (e) {                                  // full, something else on, no way through, or just closed: try the next one
          if (e.code === 'version' || e.code === 'offline') throw e;
        }
      }
    }
    throw fail('full');
  } catch (e) {
    spare();
    throw e;
  }
}
