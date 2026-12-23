// Rooms on the real network: create one, join one by its code, or let quick match find one. Loaded only when someone goes online, so
// a match against bots never downloads PeerJS.
import { Link, PREFIX, call, fail, keepOpen, openPeer } from './link.js';
import { ClientRoom, HostRoom, SIZES } from './room.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ', PUBLIC = 6, SEAT = 'clash.seat';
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

async function enter(peer, id, code, me) {
  const link = await call(peer, id), room = new ClientRoom(link, { ...me, token: token(code) });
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

export async function joinRoom(code, me) {
  online();
  const c = String(code || '').toUpperCase().trim();
  if (c.length !== 5 || [...c].some(l => !LETTERS.includes(l))) throw fail('gone');
  const peer = await openPeer();
  try {
    return await enter(peer, PREFIX + c, c, me);
  } catch (e) {
    setTimeout(() => peer.destroy(), 400);
    throw e;
  }
}

/**
 * Join a public room with a free seat, or open one. Each public room is a name on the signalling server: claiming it means nobody has it,
 * failing to means somebody does, so go and knock. onStatus is told 'looking', 'joining' or 'waiting'.
 */
export async function quickMatch({ onStatus = () => {}, ...opts }) {
  online();
  const mode = SIZES[opts.mode] ? opts.mode : 'war';
  let peer = null, last = fail('offline');
  try {
    for (let round = 0; round < 2; round++) {
      for (let i = 1; i <= PUBLIC; i++) {
        const id = `${PREFIX}pub-${mode}-${i}`;
        onStatus('looking');
        try {
          const room = host(await openPeer(id), `pub-${mode}-${i}`, { ...opts, mode }, true);
          onStatus('waiting');
          return room;
        } catch (e) {
          last = e;
          if (e.code !== 'taken') throw e;
        }
        onStatus('joining');
        peer = peer || await openPeer();
        try {
          const room = await enter(peer, id, id, opts);
          onStatus('waiting');
          return room;
        } catch (e) {
          last = e;                                    // full, playing, or just closed: try the next one
          if (e.code === 'version' || e.code === 'offline') throw e;
        }
      }
    }
    throw last.code === 'full' || last.code === 'gone' ? fail('full') : last;
  } catch (e) {
    if (peer) setTimeout(() => peer.destroy(), 400);
    throw e;
  }
}
